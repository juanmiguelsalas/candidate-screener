-- Initial Screener schema migrated from Supabase to Amplify Gen 3 PostgreSQL.
-- Adapts auth.users(uuid) -> auth."user"(text), adds explicit role grants,
-- and drops Supabase-only storage.objects / auth.users triggers.

create schema if not exists private;

-- ---------- Shared trigger helper ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- ---------- Profiles ----------
create table public.profiles (
  id text primary key references auth."user"(id) on delete cascade,
  email text not null,
  name text not null,
  role text not null default 'recruiter' check (role in ('admin', 'recruiter')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_admin" on public.profiles
  for update to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  ));

grant select, insert, update on public.profiles to authenticated;

-- ---------- User Settings ----------
create table public.user_settings (
  user_id text primary key default auth.uid() references auth."user"(id) on delete cascade,
  nvidia_api_key text,
  updated_at timestamptz not null default now()
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

alter table public.user_settings enable row level security;

create policy "user_settings_select_own" on public.user_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_settings_insert_own" on public.user_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_settings_update_own" on public.user_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_settings_delete_own" on public.user_settings
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_settings to authenticated;

-- ---------- Job Profiles ----------
create table public.job_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  titulo text not null,
  requisitos text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fk_job_profiles_profiles foreign key (user_id) references public.profiles(id) on delete cascade
);

create index job_profiles_user_id_idx on public.job_profiles (user_id);

create trigger job_profiles_set_updated_at
  before update on public.job_profiles
  for each row execute function public.set_updated_at();

alter table public.job_profiles enable row level security;

create policy "job_profiles_select_authenticated" on public.job_profiles
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "job_profiles_insert_own" on public.job_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "job_profiles_update_own_or_admin" on public.job_profiles
  for update to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  )
  with check (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

create policy "job_profiles_delete_own_or_admin" on public.job_profiles
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

grant select, insert, update, delete on public.job_profiles to authenticated;

-- ---------- Documents (Candidates) ----------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  job_profile_id uuid references public.job_profiles(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  thumbnail_path text,
  status text not null default 'pending' constraint valid_status check (status in ('pending', 'processing', 'done', 'error')),
  stage text not null default 'new' constraint valid_stage check (stage in ('new', 'reviewed', 'phone_screen', 'interview', 'offer', 'hired', 'rejected')),
  campos jsonb default '{}'::jsonb,
  seleccionado boolean not null default false,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index documents_user_id_idx on public.documents (user_id);
create index documents_job_profile_id_idx on public.documents (job_profile_id);

create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

alter table public.documents enable row level security;

create policy "documents_select_authenticated" on public.documents
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "documents_insert_own" on public.documents
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "documents_update_own_or_admin" on public.documents
  for update to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  )
  with check (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

create policy "documents_delete_own_or_admin" on public.documents
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

grant select, insert, update, delete on public.documents to authenticated;

-- ---------- Candidate Scores ----------
create table public.candidate_scores (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  candidate_id uuid not null references public.documents(id) on delete cascade,
  job_profile_id uuid not null references public.job_profiles(id) on delete cascade,
  puntaje integer check (puntaje >= 0 and puntaje <= 100),
  fortalezas text,
  alertas text,
  justificacion text,
  status text not null default 'pending' constraint valid_score_status check (status in ('pending', 'processing', 'done', 'error')),
  error_message text,
  is_human_reviewed boolean not null default false,
  human_override_score integer check (human_override_score >= 0 and human_override_score <= 100),
  reviewer_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (candidate_id, job_profile_id)
);

create index candidate_scores_user_job_idx on public.candidate_scores (user_id, job_profile_id);

create trigger candidate_scores_set_updated_at
  before update on public.candidate_scores
  for each row execute function public.set_updated_at();

alter table public.candidate_scores enable row level security;

create policy "candidate_scores_select_authenticated" on public.candidate_scores
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "candidate_scores_insert_own_or_admin" on public.candidate_scores
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

create policy "candidate_scores_update_own_or_admin" on public.candidate_scores
  for update to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  )
  with check (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

create policy "candidate_scores_delete_own_or_admin" on public.candidate_scores
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

grant select, insert, update, delete on public.candidate_scores to authenticated;

-- ---------- Candidate Notes ----------
create table public.candidate_notes (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  candidate_id uuid not null references public.documents(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index candidate_notes_candidate_idx on public.candidate_notes (candidate_id);
create index candidate_notes_user_id_idx on public.candidate_notes (user_id);

alter table public.candidate_notes enable row level security;

create policy "candidate_notes_select_authenticated" on public.candidate_notes
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "candidate_notes_insert_own" on public.candidate_notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "candidate_notes_immutable_update" on public.candidate_notes
  for update to authenticated
  using (false)
  with check (false);

create policy "candidate_notes_delete_own_or_admin" on public.candidate_notes
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  );

grant select, insert, delete on public.candidate_notes to authenticated;

-- ---------- Candidate Media ----------
create table public.candidate_media (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.documents(id) on delete cascade,
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  media_type text not null check (media_type in ('photo', 'video')),
  mime_type text not null,
  file_size bigint default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index candidate_media_candidate_id_idx on public.candidate_media (candidate_id);
create index candidate_media_user_id_idx on public.candidate_media (user_id);

create trigger candidate_media_set_updated_at
  before update on public.candidate_media
  for each row execute function public.set_updated_at();

alter table public.candidate_media enable row level security;

create policy "candidate_media_select_team" on public.candidate_media
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.documents d
      where d.id = candidate_media.candidate_id
        and (
          d.user_id = (select auth.uid())
          or exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role in ('admin', 'recruiter')
          )
        )
    )
  );

create policy "candidate_media_insert_own" on public.candidate_media
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "candidate_media_update_team" on public.candidate_media
  for update to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.documents d
      where d.id = candidate_media.candidate_id
        and (
          d.user_id = (select auth.uid())
          or exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role in ('admin', 'recruiter')
          )
        )
    )
  )
  with check (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.documents d
      where d.id = candidate_media.candidate_id
        and (
          d.user_id = (select auth.uid())
          or exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role in ('admin', 'recruiter')
          )
        )
    )
  );

create policy "candidate_media_delete_team" on public.candidate_media
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.documents d
      where d.id = candidate_media.candidate_id
        and (
          d.user_id = (select auth.uid())
          or exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role in ('admin', 'recruiter')
          )
        )
    )
  );

grant select, insert, update, delete on public.candidate_media to authenticated;

-- ---------- AI Model Logs ----------
create table public.ai_model_logs (
  id uuid primary key default gen_random_uuid(),
  user_id text references auth."user"(id) on delete set null,
  candidate_id uuid references public.documents(id) on delete cascade,
  job_profile_id uuid references public.job_profiles(id) on delete cascade,
  model_name text not null,
  prompt_version text not null,
  parameters jsonb not null default '{}'::jsonb,
  operation_type text not null default 'scoring',
  status text not null default 'success',
  created_at timestamptz not null default now()
);

create index ai_model_logs_candidate_idx on public.ai_model_logs (candidate_id);
create index ai_model_logs_created_at_idx on public.ai_model_logs (created_at desc);
create index ai_model_logs_job_idx on public.ai_model_logs (job_profile_id);
create index ai_model_logs_operation_idx on public.ai_model_logs (operation_type);
create index ai_model_logs_user_idx on public.ai_model_logs (user_id);

alter table public.ai_model_logs enable row level security;

create policy "ai_model_logs_select_authenticated" on public.ai_model_logs
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "ai_model_logs_insert_authenticated" on public.ai_model_logs
  for insert to authenticated
  with check ((select auth.uid()) is not null);

create policy "ai_model_logs_immutable_update" on public.ai_model_logs
  for update to authenticated
  using (false)
  with check (false);

create policy "ai_model_logs_immutable_delete" on public.ai_model_logs
  for delete to authenticated
  using (false);

grant select, insert on public.ai_model_logs to authenticated;

-- ---------- RPC & Utility Functions ----------
create or replace function public.get_note_counts(candidate_ids uuid[])
returns table(candidate_id uuid, note_count bigint)
language sql
stable
set search_path = ''
as $$
  select cn.candidate_id, count(*) as note_count
  from public.candidate_notes cn
  where cn.candidate_id = any(candidate_ids)
  group by cn.candidate_id;
$$;

grant execute on function public.get_note_counts(uuid[]) to authenticated;

create or replace function public.get_masked_nvidia_api_key()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  key_val text;
begin
  select us.nvidia_api_key into key_val
  from public.user_settings us
  where us.user_id = (select auth.uid());

  if key_val is null or key_val = '' then
    return null;
  end if;

  return 'nvapi-••••••••';
end;
$$;

grant execute on function public.get_masked_nvidia_api_key() to authenticated;

create or replace function private.purge_old_candidates()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_count int;
begin
  delete from public.documents
  where created_at < pg_catalog.now() - interval '6 months';

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;
