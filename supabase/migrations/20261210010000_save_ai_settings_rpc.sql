-- Migration: Add SECURITY DEFINER RPCs for saving and resetting user AI settings
-- Date: 2026-12-10

CREATE OR REPLACE FUNCTION public.save_user_ai_settings(
  p_ai_provider text DEFAULT 'nvidia',
  p_nvidia_model text DEFAULT 'nvidia/nemotron-3.5-bolt-e4b',
  p_nvidia_api_key text DEFAULT NULL,
  p_amazon_enabled boolean DEFAULT false,
  p_amazon_model text DEFAULT 'nova-2-lite-v1',
  p_amazon_api_key text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_provider text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_provider := CASE
    WHEN p_ai_provider = 'amazon' AND COALESCE(p_amazon_enabled, false) THEN 'amazon'
    ELSE 'nvidia'
  END;

  INSERT INTO public.user_settings (
    user_id,
    ai_provider,
    nvidia_model,
    nvidia_api_key,
    amazon_enabled,
    amazon_model,
    amazon_api_key,
    updated_at
  )
  VALUES (
    v_uid,
    v_provider,
    COALESCE(NULLIF(p_nvidia_model, ''), 'nvidia/nemotron-3.5-bolt-e4b'),
    NULLIF(p_nvidia_api_key, ''),
    COALESCE(p_amazon_enabled, false),
    COALESCE(NULLIF(p_amazon_model, ''), 'nova-2-lite-v1'),
    NULLIF(p_amazon_api_key, ''),
    now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    ai_provider = EXCLUDED.ai_provider,
    nvidia_model = EXCLUDED.nvidia_model,
    nvidia_api_key = COALESCE(NULLIF(p_nvidia_api_key, ''), public.user_settings.nvidia_api_key),
    amazon_enabled = EXCLUDED.amazon_enabled,
    amazon_model = EXCLUDED.amazon_model,
    amazon_api_key = COALESCE(NULLIF(p_amazon_api_key, ''), public.user_settings.amazon_api_key),
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_user_ai_settings()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.user_settings WHERE user_id = v_uid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_user_ai_settings(text, text, text, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_user_ai_settings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_ai_settings() TO authenticated;
