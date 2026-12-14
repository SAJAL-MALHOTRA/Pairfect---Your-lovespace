-- Scheduled content remains unavailable through direct REST and Realtime access.
BEGIN;
REVOKE UPDATE ON TABLE public.love_letters FROM PUBLIC, anon, authenticated;
GRANT UPDATE (is_opened, opened_at) ON TABLE public.love_letters TO authenticated;

DROP POLICY IF EXISTS "Scheduled letters stay sealed" ON public.love_letters;
CREATE POLICY "Scheduled letters stay sealed" ON public.love_letters AS RESTRICTIVE
FOR SELECT TO authenticated USING (
  pair_id IN (SELECT id FROM public.pairs WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid()))
  AND (sender_id = auth.uid() OR unseal_at IS NULL OR unseal_at <= now())
);
DROP POLICY IF EXISTS "Letter opening receipts" ON public.love_letters;
CREATE POLICY "Letter opening receipts" ON public.love_letters FOR UPDATE TO authenticated
USING (sender_id <> auth.uid() AND (unseal_at IS NULL OR unseal_at <= now()) AND
  pair_id IN (SELECT id FROM public.pairs WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid())))
WITH CHECK (is_opened = true AND opened_at IS NOT NULL AND sender_id <> auth.uid() AND
  (unseal_at IS NULL OR unseal_at <= now()) AND
  pair_id IN (SELECT id FROM public.pairs WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid())));
DROP POLICY IF EXISTS "Letter receipt restrictions" ON public.love_letters;
CREATE POLICY "Letter receipt restrictions" ON public.love_letters AS RESTRICTIVE FOR UPDATE TO authenticated
USING (sender_id <> auth.uid() AND (unseal_at IS NULL OR unseal_at <= now()) AND
  pair_id IN (SELECT id FROM public.pairs WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid())))
WITH CHECK (is_opened = true AND opened_at IS NOT NULL AND sender_id <> auth.uid() AND (unseal_at IS NULL OR unseal_at <= now()) AND
  pair_id IN (SELECT id FROM public.pairs WHERE status = 'active' AND (user_a_id = auth.uid() OR user_b_id = auth.uid())));
DROP POLICY IF EXISTS "Letter send restrictions" ON public.love_letters;
CREATE POLICY "Letter send restrictions" ON public.love_letters AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (sender_id = auth.uid() AND is_opened = false AND opened_at IS NULL AND
  EXISTS (SELECT 1 FROM public.pairs p WHERE p.id = love_letters.pair_id AND p.status = 'active' AND
    (p.user_a_id = auth.uid() OR p.user_b_id = auth.uid()) AND
    (unseal_at IS NULL OR (unseal_at > now() AND (p.subscription_tier = 'forever' OR
      (p.subscription_tier = 'plus' AND p.subscription_status = 'active' AND p.subscription_expires_at > now()))))));
-- The memory resurfacing function must honor letter RLS as well.
DO $$ BEGIN
  IF to_regprocedure('public.get_on_this_day(uuid,date,integer)') IS NOT NULL THEN
    ALTER FUNCTION public.get_on_this_day(uuid, date, integer) SECURITY INVOKER;
  END IF;
END $$;
COMMIT;
