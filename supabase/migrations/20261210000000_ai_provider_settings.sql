-- Migration: Add AI provider, model selection, and Amazon Nova settings
-- Date: 2026-12-10

ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS ai_provider text NOT NULL DEFAULT 'nvidia',
  ADD COLUMN IF NOT EXISTS nvidia_model text NOT NULL DEFAULT 'nvidia/nemotron-3.5-bolt-e4b',
  ADD COLUMN IF NOT EXISTS amazon_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS amazon_api_key text,
  ADD COLUMN IF NOT EXISTS amazon_model text NOT NULL DEFAULT 'nova-2-lite-v1';

-- Keep sensitive API key columns restricted while allowing authenticated users
-- to read non-secret preferences and update all of their own settings.
REVOKE ALL ON public.user_settings FROM authenticated, anon;
GRANT SELECT(
  user_id,
  ai_provider,
  nvidia_model,
  amazon_enabled,
  amazon_model,
  updated_at
) ON public.user_settings TO authenticated;

GRANT INSERT(
  user_id,
  ai_provider,
  nvidia_model,
  nvidia_api_key,
  amazon_enabled,
  amazon_model,
  amazon_api_key,
  updated_at
) ON public.user_settings TO authenticated;

GRANT UPDATE(
  ai_provider,
  nvidia_model,
  nvidia_api_key,
  amazon_enabled,
  amazon_model,
  amazon_api_key,
  updated_at
) ON public.user_settings TO authenticated;

GRANT DELETE ON public.user_settings TO authenticated;

-- Safe RPC for the frontend to read AI settings without exposing plaintext API keys.
CREATE OR REPLACE FUNCTION public.get_user_ai_settings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
  rec public.user_settings%ROWTYPE;
BEGIN
  SELECT * INTO rec
  FROM public.user_settings
  WHERE user_id = auth.uid();

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ai_provider', 'nvidia',
      'nvidia_model', 'nvidia/nemotron-3.5-bolt-e4b',
      'has_nvidia_key', false,
      'amazon_enabled', false,
      'amazon_model', 'nova-2-lite-v1',
      'has_amazon_key', false
    );
  END IF;

  RETURN jsonb_build_object(
    'ai_provider', COALESCE(rec.ai_provider, 'nvidia'),
    'nvidia_model', COALESCE(rec.nvidia_model, 'nvidia/nemotron-3.5-bolt-e4b'),
    'has_nvidia_key', (rec.nvidia_api_key IS NOT NULL AND rec.nvidia_api_key <> ''),
    'amazon_enabled', COALESCE(rec.amazon_enabled, false),
    'amazon_model', COALESCE(rec.amazon_model, 'nova-2-lite-v1'),
    'has_amazon_key', (rec.amazon_api_key IS NOT NULL AND rec.amazon_api_key <> '')
  );
END;
$$;
