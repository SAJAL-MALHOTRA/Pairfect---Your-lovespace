BEGIN;

CREATE TABLE IF NOT EXISTS public.pair_cleanup_queue (
  pair_id uuid PRIMARY KEY,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.request_limits (
  user_id uuid NOT NULL,
  scope text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL,
  PRIMARY KEY (user_id, scope)
);
ALTER TABLE public.pair_cleanup_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pair_cleanup_queue, public.request_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pair_cleanup_queue, public.request_limits TO service_role;

-- The pair deletion and durable cleanup record succeed or roll back together.
CREATE OR REPLACE FUNCTION public.queue_pair_deletion(target uuid, actor uuid, sole_only boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  DELETE FROM public.pairs WHERE id = target AND (user_a_id = actor OR user_b_id = actor)
    AND (NOT sole_only OR user_b_id IS NULL);
  IF NOT FOUND THEN
    RETURN EXISTS (SELECT 1 FROM public.pair_cleanup_queue WHERE pair_id = target AND actor_id = actor);
  END IF;
  INSERT INTO public.pair_cleanup_queue(pair_id, actor_id) VALUES (target, actor);
  RETURN true;
END;
$$;
DO $$
BEGIN
  IF to_regprocedure('public.unlink_and_delete_pair(uuid)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.unlink_and_delete_pair(uuid) FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.take_request_slot(actor uuid, purpose text)
RETURNS boolean LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  count_now integer;
  current_time_slot timestamptz := date_trunc('minute', clock_timestamp());
BEGIN
  IF purpose NOT IN ('order', 'judge') THEN RETURN false; END IF;
  INSERT INTO public.request_limits AS limits (user_id, scope, window_start, hits)
    VALUES (actor, purpose, current_time_slot, 1)
    ON CONFLICT (user_id, scope) DO UPDATE SET
      hits = CASE WHEN limits.window_start < current_time_slot THEN 1 ELSE least(limits.hits + 1, 7) END,
      window_start = greatest(limits.window_start, current_time_slot)
    RETURNING hits INTO count_now;
  RETURN count_now <= CASE WHEN purpose = 'order' THEN 5 ELSE 6 END;
END;
$$;

CREATE OR REPLACE FUNCTION public.fulfil_pair_order(
  order_ref text, actor uuid, plan_ref text, days integer, lifetime boolean
) RETURNS boolean LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  payment public.payments%ROWTYPE;
  target public.pairs%ROWTYPE;
  tier text;
  expiry timestamptz;
BEGIN
  SELECT * INTO STRICT payment FROM public.payments WHERE order_id = order_ref AND user_id = actor FOR UPDATE;
  IF payment.status <> 'paid' OR payment.metadata->>'plan_id' IS DISTINCT FROM plan_ref THEN
    RAISE EXCEPTION 'Order not confirmed';
  END IF;
  IF payment.metadata->>'subscription_granted' = 'true' THEN RETURN true; END IF;
  SELECT * INTO STRICT target FROM public.pairs WHERE status = 'active'
    AND (user_a_id = actor OR user_b_id = actor)
    AND (payment.metadata->>'pair_id' IS NULL OR id::text = payment.metadata->>'pair_id')
    ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF target.subscription_order_id = order_ref THEN
    tier := target.subscription_tier;
    expiry := target.subscription_expires_at;
  ELSE
    IF lifetime OR target.subscription_tier = 'forever' THEN
      tier := 'forever';
    ELSE
      IF days IS NULL OR days NOT BETWEEN 1 AND 365 THEN RAISE EXCEPTION 'Invalid duration'; END IF;
      tier := 'plus';
      expiry := greatest(now(), target.subscription_expires_at) + make_interval(days => days);
    END IF;
    UPDATE public.pairs SET subscription_tier = tier, subscription_status = 'active',
      subscription_expires_at = expiry, subscription_order_id = order_ref, subscription_updated_at = now()
      WHERE id = target.id;
  END IF;
  UPDATE public.payments SET metadata = coalesce(metadata, '{}'::jsonb) ||
    jsonb_build_object('subscription_granted', true, 'pair_id', target.id, 'granted_at', now(),
      'tier', tier, 'expires_at', expiry), updated_at = now() WHERE id = payment.id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_pair_deletion(uuid,uuid,boolean), public.take_request_slot(uuid,text),
  public.fulfil_pair_order(text,uuid,text,integer,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_pair_deletion(uuid,uuid,boolean), public.take_request_slot(uuid,text),
  public.fulfil_pair_order(text,uuid,text,integer,boolean) TO service_role;
COMMIT;
