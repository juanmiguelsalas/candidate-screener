-- Migration: Secure user settings API keys and add masking function
-- Date: 2026-07-10

-- ── 1. Update RLS policies for user_settings ──
-- Users can still insert/update/delete their own settings, but SELECT is restricted.
DROP POLICY IF EXISTS "Users can manage their own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users can insert own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users can update own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users can delete own settings" ON public.user_settings;

CREATE POLICY "Users can insert own settings" ON public.user_settings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own settings" ON public.user_settings
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own settings" ON public.user_settings
  FOR DELETE USING (auth.uid() = user_id);

-- Restrict SELECT on public.user_settings by revoking direct table-level SELECT on the sensitive column from authenticated/anon roles.
-- We grant SELECT on user_id and updated_at so standard upsert (which has conflict clauses) and select checks can verify row existence.
REVOKE ALL ON public.user_settings FROM authenticated, anon;
GRANT SELECT(user_id, updated_at) ON public.user_settings TO authenticated;
GRANT INSERT(user_id, nvidia_api_key, updated_at), UPDATE(nvidia_api_key, updated_at), DELETE ON public.user_settings TO authenticated;

-- ── 2. Create masked API key check function ──
-- Frontend will call this RPC to verify if a key exists without exposing the plaintext value.
CREATE OR REPLACE FUNCTION public.get_masked_nvidia_api_key()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
  key_val text;
BEGIN
  SELECT nvidia_api_key INTO key_val
  FROM public.user_settings
  WHERE user_id = auth.uid();
  
  IF key_val IS NULL OR key_val = '' THEN
    RETURN NULL;
  END IF;
  
  -- Return a masked value
  RETURN 'nvapi-••••••••';
END;
$$;
