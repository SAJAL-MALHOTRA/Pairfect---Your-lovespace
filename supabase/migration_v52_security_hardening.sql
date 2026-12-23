-- Migration v52: Idempotent, Table-Safe RLS & SECURITY DEFINER Hardening
-- Safe to run regardless of which earlier optional feature migrations (e.g. v36, v37, v41) are applied.
-- 1. Remove open WAITING booth enumeration/hijack in photo_booth_sessions RLS
-- 2. Drop legacy join_pair_by_code RPC that bypassed v47 invite verifier & rate limits
-- 3. Enforce auth.uid() pair membership on record_pair_activity & REVOKE FROM PUBLIC
-- 4. Enforce pending_purge + 14-day window / partner consent on execute_purge_pair_history
-- 5. Enforce dual-lock on journal_entries SELECT RLS (if journal_entries exists)
-- 6. Require status = 'live' on story_saves / story_helpful / story_reports INSERT RLS (if v41 exists)

-- =====================================================================
-- 1. PHOTO BOOTH SESSIONS: REMOVE OPEN WAITING ENUMERATION / HIJACK
-- =====================================================================

DO $$
BEGIN
  IF to_regclass('public.photo_booth_sessions') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Members can view booth sessions" ON public.photo_booth_sessions;
    CREATE POLICY "Members can view booth sessions"
      ON public.photo_booth_sessions FOR SELECT TO authenticated
      USING (
        host_user_id = auth.uid()
        OR guest_user_id = auth.uid()
        OR (
          pair_id IS NOT NULL AND pair_id IN (
            SELECT id FROM public.pairs
            WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid())
          )
        )
      );

    DROP POLICY IF EXISTS "Members can update booth sessions" ON public.photo_booth_sessions;
    CREATE POLICY "Members can update booth sessions"
      ON public.photo_booth_sessions FOR UPDATE TO authenticated
      USING (
        host_user_id = auth.uid()
        OR guest_user_id = auth.uid()
      )
      WITH CHECK (
        host_user_id = auth.uid()
        OR guest_user_id = auth.uid()
      );
  ELSE
    RAISE NOTICE 'Skipping photo_booth_sessions policies (table does not exist yet)';
  END IF;
END $$;

-- =====================================================================
-- 2. DROP LEGACY INVITE-BYPASS RPC
-- =====================================================================

DROP FUNCTION IF EXISTS public.join_pair_by_code(text);

-- =====================================================================
-- 3. HARDEN record_pair_activity WITH PAIR MEMBERSHIP CHECK
-- =====================================================================

CREATE OR REPLACE FUNCTION public.record_pair_activity(p_pair_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_pair RECORD;
  v_today DATE := CURRENT_DATE;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  SELECT * INTO v_pair
  FROM public.pairs
  WHERE id = p_pair_id
    AND status = 'active'
    AND (user_a_id = v_user_id OR user_b_id = v_user_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Pair not found or unauthorized');
  END IF;

  IF v_pair.last_active_date = v_today THEN
    RETURN jsonb_build_object(
      'success', true,
      'current_streak', v_pair.current_streak,
      'is_paused', v_pair.is_paused,
      'status', 'already_logged_today'
    );
  END IF;

  IF v_pair.last_active_date IS NULL THEN
    UPDATE public.pairs
    SET
      current_streak = 1,
      longest_streak = GREATEST(longest_streak, 1),
      last_active_date = v_today,
      is_paused = false,
      paused_streak_value = 0
    WHERE id = p_pair_id;

    RETURN jsonb_build_object('success', true, 'current_streak', 1, 'is_paused', false, 'status', 'started');
  END IF;

  IF v_pair.last_active_date = (v_today - INTERVAL '1 day')::DATE THEN
    IF v_pair.is_paused THEN
      UPDATE public.pairs
      SET
        current_streak = v_pair.paused_streak_value + 1,
        longest_streak = GREATEST(v_pair.longest_streak, v_pair.paused_streak_value + 1),
        last_active_date = v_today,
        is_paused = false,
        paused_streak_value = 0
      WHERE id = p_pair_id;

      RETURN jsonb_build_object('success', true, 'current_streak', v_pair.paused_streak_value + 1, 'is_paused', false, 'status', 'resumed');
    ELSE
      UPDATE public.pairs
      SET
        current_streak = v_pair.current_streak + 1,
        longest_streak = GREATEST(v_pair.longest_streak, v_pair.current_streak + 1),
        last_active_date = v_today,
        is_paused = false
      WHERE id = p_pair_id;

      RETURN jsonb_build_object('success', true, 'current_streak', v_pair.current_streak + 1, 'is_paused', false, 'status', 'incremented');
    END IF;
  END IF;

  UPDATE public.pairs
  SET
    paused_streak_value = GREATEST(v_pair.current_streak, v_pair.paused_streak_value),
    is_paused = true,
    last_active_date = v_today
  WHERE id = p_pair_id;

  RETURN jsonb_build_object(
    'success', true,
    'current_streak', GREATEST(v_pair.current_streak, v_pair.paused_streak_value),
    'is_paused', true,
    'status', 'paused'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_pair_activity(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_pair_activity(UUID) TO authenticated;

-- =====================================================================
-- 4. HARDEN execute_purge_pair_history: ENFORCE PENDING PURGE + CONSENT OR 14-DAY WINDOW
-- =====================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pairs' AND column_name = 'purge_status'
  ) THEN
    CREATE OR REPLACE FUNCTION public.execute_purge_pair_history(p_pair_id UUID)
    RETURNS JSONB
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public, pg_temp
    AS $fn$
    DECLARE
      v_user_id UUID := auth.uid();
      v_pair RECORD;
    BEGIN
      IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
      END IF;

      SELECT * INTO v_pair
      FROM public.pairs
      WHERE id = p_pair_id
        AND (user_a_id = v_user_id OR user_b_id = v_user_id)
      FOR UPDATE;

      IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Pair not found');
      END IF;

      IF v_pair.purge_status IS DISTINCT FROM 'pending_purge' THEN
        RETURN jsonb_build_object('success', false, 'error', 'No purge request is pending for this pair');
      END IF;

      IF v_pair.purge_requested_by = v_user_id
         AND (v_pair.purge_scheduled_at IS NULL OR v_pair.purge_scheduled_at > now()) THEN
        RETURN jsonb_build_object(
          'success', false,
          'error', 'Purge requires partner confirmation or completion of the 14-day objection window'
        );
      END IF;

      DELETE FROM storage.objects
      WHERE bucket_id = 'memories' AND (storage.foldername(name))[1] = p_pair_id::text;

      DELETE FROM public.pairs WHERE id = p_pair_id;

      RETURN jsonb_build_object('success', true, 'purged_pair_id', p_pair_id);
    END;
    $fn$;

    REVOKE ALL ON FUNCTION public.execute_purge_pair_history(UUID) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.execute_purge_pair_history(UUID) TO authenticated;
  ELSE
    RAISE NOTICE 'Skipping execute_purge_pair_history (purge_status column not present)';
  END IF;
END $$;

-- =====================================================================
-- 5. DAILY JOURNAL DUAL-LOCK ENFORCEMENT AT RLS LEVEL
-- =====================================================================

DO $$
BEGIN
  IF to_regclass('public.journal_entries') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Pair members can read journal entries" ON public.journal_entries;
    DROP POLICY IF EXISTS "Users can view their pair's journal entries" ON public.journal_entries;
    DROP POLICY IF EXISTS "Pair members can read unlocked journal entries" ON public.journal_entries;

    CREATE POLICY "Pair members can read unlocked journal entries"
      ON public.journal_entries FOR SELECT TO authenticated
      USING (
        pair_id IN (
          SELECT id FROM public.pairs
          WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid())
        )
        AND (
          user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.journal_entries AS own_entry
            WHERE own_entry.pair_id = journal_entries.pair_id
              AND own_entry.prompt_date = journal_entries.prompt_date
              AND own_entry.user_id = auth.uid()
          )
        )
      );
  ELSE
    RAISE NOTICE 'Skipping journal_entries policy (table does not exist yet)';
  END IF;
END $$;

-- =====================================================================
-- 6. REQUIRE LIVE STATUS FOR EXPLORE STORY INTERACTIONS (IF v41 APPLIED)
-- =====================================================================

DO $$
BEGIN
  IF to_regclass('public.explore_stories') IS NOT NULL
     AND to_regclass('public.story_saves') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can save stories" ON public.story_saves;
    DROP POLICY IF EXISTS "Users can save live stories" ON public.story_saves;
    CREATE POLICY "Users can save live stories"
      ON public.story_saves FOR INSERT TO authenticated
      WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.explore_stories es
          WHERE es.id = story_saves.explore_story_id AND es.status = 'live'
        )
      );
  ELSE
    RAISE NOTICE 'Skipping story_saves policy (table does not exist yet)';
  END IF;

  IF to_regclass('public.explore_stories') IS NOT NULL
     AND to_regclass('public.story_helpful') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can mark stories helpful" ON public.story_helpful;
    DROP POLICY IF EXISTS "Users can mark live stories helpful" ON public.story_helpful;
    CREATE POLICY "Users can mark live stories helpful"
      ON public.story_helpful FOR INSERT TO authenticated
      WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.explore_stories es
          WHERE es.id = story_helpful.explore_story_id AND es.status = 'live'
        )
      );
  ELSE
    RAISE NOTICE 'Skipping story_helpful policy (table does not exist yet)';
  END IF;

  IF to_regclass('public.explore_stories') IS NOT NULL
     AND to_regclass('public.story_reports') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can report stories" ON public.story_reports;
    DROP POLICY IF EXISTS "Users can report live stories" ON public.story_reports;
    CREATE POLICY "Users can report live stories"
      ON public.story_reports FOR INSERT TO authenticated
      WITH CHECK (
        reporter_user_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.explore_stories es
          WHERE es.id = story_reports.explore_story_id AND es.status = 'live'
        )
      );
  ELSE
    RAISE NOTICE 'Skipping story_reports policy (table does not exist yet)';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
