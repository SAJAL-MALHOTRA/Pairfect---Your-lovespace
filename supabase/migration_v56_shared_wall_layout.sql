-- Migration v56: Cross-Device Shared Wall Layout Persistence
-- Adds public.pairs.wall_layout (jsonb) and hardened SECURITY DEFINER RPCs
-- for reading and saving Shared Wall pin positions, paper styles, and magnets.

-- 1. Add wall_layout column to public.pairs
ALTER TABLE public.pairs
  ADD COLUMN IF NOT EXISTS wall_layout jsonb DEFAULT '{}'::jsonb;

-- 2. Secure RPC: Save Shared Wall layout for an active pair member
CREATE OR REPLACE FUNCTION public.save_pair_wall_layout(
  p_pair_id uuid,
  p_layout jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_pair_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  IF p_layout IS NULL OR jsonb_typeof(p_layout) <> 'object' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid wall layout object');
  END IF;

  IF octet_length(p_layout::text) > 65536 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Wall layout payload exceeds size limit');
  END IF;

  SELECT id INTO v_pair_id
  FROM public.pairs
  WHERE id = p_pair_id
    AND status = 'active'
    AND (user_a_id = v_user_id OR user_b_id = v_user_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Pair not found or unauthorized');
  END IF;

  UPDATE public.pairs
  SET wall_layout = p_layout
  WHERE id = p_pair_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- 3. Secure RPC: Read Shared Wall layout for a pair member
CREATE OR REPLACE FUNCTION public.get_pair_wall_layout(
  p_pair_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_layout jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(wall_layout, '{}'::jsonb)
  INTO v_layout
  FROM public.pairs
  WHERE id = p_pair_id
    AND (user_a_id = v_user_id OR user_b_id = v_user_id);

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN v_layout;
END;
$$;

-- 4. Lock down execute privileges strictly to authenticated users
REVOKE ALL ON FUNCTION public.save_pair_wall_layout(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_pair_wall_layout(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.save_pair_wall_layout(uuid, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.get_pair_wall_layout(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_pair_wall_layout(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_pair_wall_layout(uuid) TO authenticated;

-- 5. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
