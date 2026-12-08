-- Keep direct database access aligned with the Whisper API.
BEGIN;

REVOKE UPDATE ON TABLE public.whispers FROM PUBLIC, anon, authenticated;
GRANT UPDATE (listened_at) ON TABLE public.whispers TO authenticated;

DROP POLICY IF EXISTS "Pair members can update listened_at" ON public.whispers;
DROP POLICY IF EXISTS "Recipients can acknowledge whispers" ON public.whispers;
CREATE POLICY "Recipients can acknowledge whispers"
  ON public.whispers FOR UPDATE TO authenticated
  USING (
    sender_id <> auth.uid()
    AND pair_id IN (
      SELECT id FROM public.pairs
      WHERE (user_a_id = auth.uid() OR user_b_id = auth.uid()) AND status = 'active'
    )
  )
  WITH CHECK (
    sender_id <> auth.uid() AND listened_at IS NOT NULL
    AND pair_id IN (
      SELECT id FROM public.pairs
      WHERE (user_a_id = auth.uid() OR user_b_id = auth.uid()) AND status = 'active'
    )
  );

DROP POLICY IF EXISTS "Pair members can insert whispers" ON public.whispers;
CREATE POLICY "Pair members can insert whispers"
  ON public.whispers FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid() AND listened_at IS NULL
    AND pair_id IN (
      SELECT id FROM public.pairs
      WHERE (user_a_id = auth.uid() OR user_b_id = auth.uid()) AND status = 'active'
    )
  );

COMMIT;
