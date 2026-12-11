-- Add AI provider selection and Amazon Nova settings to user_settings
alter table public.user_settings
  add column if not exists ai_provider text not null default 'nvidia',
  add column if not exists nvidia_model text not null default 'nvidia/nemotron-3.5-bolt-e4b',
  add column if not exists amazon_enabled boolean not null default false,
  add column if not exists amazon_model text not null default 'nova-2-lite-v1',
  add column if not exists amazon_api_key text;
