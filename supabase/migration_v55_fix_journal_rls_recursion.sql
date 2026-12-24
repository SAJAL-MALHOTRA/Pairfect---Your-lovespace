-- Fix Postgres 42P17 ("infinite recursion detected in policy for relation journal_entries")
-- caused by the self-referencing EXISTS subquery inside the SELECT policy from migration_v52.

CREATE OR REPLACE FUNCTION public.has_written_journal_entry(
  p_pair_id uuid,
  p_prompt_date date
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries
    WHERE pair_id = p_pair_id
      AND prompt_date = p_prompt_date
      AND user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.has_written_journal_entry(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_written_journal_entry(uuid, date) TO authenticated;

DROP POLICY IF EXISTS "Pair members can read unlocked journal entries" ON public.journal_entries;

CREATE POLICY "Pair members can read unlocked journal entries"
  ON public.journal_entries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.pairs p
      WHERE p.id = journal_entries.pair_id
        AND p.status = 'active'
        AND (p.user_a_id = auth.uid() OR p.user_b_id = auth.uid())
    )
    AND (
      journal_entries.user_id = auth.uid()
      OR public.has_written_journal_entry(journal_entries.pair_id, journal_entries.prompt_date)
    )
  );
