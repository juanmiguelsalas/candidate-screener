-- Add Mistral AI (EU) provider columns and opt-in EU AI Restriction Mode to user_settings
alter table public.user_settings
  add column if not exists mistral_enabled boolean not null default false,
  add column if not exists mistral_model text,
  add column if not exists mistral_api_key text,
  add column if not exists eu_ai_only boolean not null default false;
