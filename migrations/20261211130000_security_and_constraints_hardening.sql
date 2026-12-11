-- Security, RLS, audit log retention, and constraint hardening.

-- 1. Helper to read current user's role without RLS recursion
create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid()) limit 1;
$$;

-- 2. Promote owner account to admin and auto-promote on future signup
update public.profiles
set role = 'admin'
where lower(email) = 'juanmiguelsalasrdguez@gmail.com'
  and role <> 'admin';

create or replace function private.promote_owner_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(new.email) = 'juanmiguelsalasrdguez@gmail.com' then
    new.role := 'admin';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_promote_owner_admin on public.profiles;
create trigger trg_promote_owner_admin
  before insert on public.profiles
  for each row execute function private.promote_owner_admin();

-- 3. Profiles RLS: prevent self-promotion to admin, allow own name update
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or private.current_user_role() in ('admin', 'recruiter')
  );

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (
    (select auth.uid()) = id
    and (
      role = 'recruiter'
      or (lower(email) = 'juanmiguelsalasrdguez@gmail.com' and role = 'admin')
    )
  );

drop policy if exists "profiles_update_own_name" on public.profiles;
create policy "profiles_update_own_name" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = private.current_user_role()
  );

-- 4. User Settings: revoke client SELECT on plaintext API key columns
revoke select on public.user_settings from authenticated;
grant select (
  user_id,
  updated_at,
  ai_provider,
  nvidia_model,
  amazon_enabled,
  amazon_model,
  mistral_enabled,
  mistral_model,
  eu_ai_only
) on public.user_settings to authenticated;

-- 5. Tighten SELECT policies to active staff (admin / recruiter)
drop policy if exists "job_profiles_select_authenticated" on public.job_profiles;
create policy "job_profiles_select_authenticated" on public.job_profiles
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "documents_select_authenticated" on public.documents;
create policy "documents_select_authenticated" on public.documents
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "candidate_scores_select_authenticated" on public.candidate_scores;
create policy "candidate_scores_select_authenticated" on public.candidate_scores
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "candidate_notes_select_authenticated" on public.candidate_notes;
create policy "candidate_notes_select_authenticated" on public.candidate_notes
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "ai_model_logs_select_authenticated" on public.ai_model_logs;
create policy "ai_model_logs_select_authenticated" on public.ai_model_logs
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "ai_model_logs_insert_authenticated" on public.ai_model_logs;
create policy "ai_model_logs_insert_authenticated" on public.ai_model_logs
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and private.current_user_role() in ('admin', 'recruiter')
  );

drop policy if exists "scorecards_select_authenticated" on public.candidate_scorecards;
create policy "scorecards_select_authenticated" on public.candidate_scorecards
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "stage_events_select_authenticated" on public.candidate_stage_events;
create policy "stage_events_select_authenticated" on public.candidate_stage_events
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "stage_events_insert_authenticated" on public.candidate_stage_events;
create policy "stage_events_insert_authenticated" on public.candidate_stage_events
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      private.current_user_role() = 'admin'
      or exists (
        select 1 from public.documents d
        where d.id = candidate_id and d.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "interview_guides_select_authenticated" on public.interview_guides;
create policy "interview_guides_select_authenticated" on public.interview_guides
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "interview_guides_insert_authenticated" on public.interview_guides;
create policy "interview_guides_insert_authenticated" on public.interview_guides
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      private.current_user_role() = 'admin'
      or exists (
        select 1 from public.documents d
        where d.id = candidate_id and d.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "interview_guides_update_authenticated" on public.interview_guides;
create policy "interview_guides_update_authenticated" on public.interview_guides
  for update to authenticated
  using (
    private.current_user_role() = 'admin'
    or (select auth.uid()) = user_id
    or exists (
      select 1 from public.documents d
      where d.id = candidate_id and d.user_id = (select auth.uid())
    )
  )
  with check (
    private.current_user_role() = 'admin'
    or (select auth.uid()) = user_id
    or exists (
      select 1 from public.documents d
      where d.id = candidate_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "cv_versions_select_authenticated" on public.cv_versions;
create policy "cv_versions_select_authenticated" on public.cv_versions
  for select to authenticated
  using (private.current_user_role() in ('admin', 'recruiter'));

drop policy if exists "cv_versions_insert_authenticated" on public.cv_versions;
create policy "cv_versions_insert_authenticated" on public.cv_versions
  for insert to authenticated
  with check (
    private.current_user_role() = 'admin'
    or exists (
      select 1 from public.documents d
      where d.id = candidate_id and d.user_id = (select auth.uid())
    )
  );

-- 6. Preserve EU AI Act Art. 12 audit logs when documents/jobs are deleted/purged
alter table public.ai_model_logs
  drop constraint if exists ai_model_logs_candidate_id_fkey;

alter table public.ai_model_logs
  add constraint ai_model_logs_candidate_id_fkey
  foreign key (candidate_id) references public.documents(id) on delete set null;

alter table public.ai_model_logs
  drop constraint if exists ai_model_logs_job_profile_id_fkey;

alter table public.ai_model_logs
  add constraint ai_model_logs_job_profile_id_fkey
  foreign key (job_profile_id) references public.job_profiles(id) on delete set null;

-- 7. Missing defaults and check/unique constraints
alter table public.candidate_scorecards
  alter column user_id set default auth.uid();

alter table public.interview_guides
  alter column user_id set default auth.uid();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cv_versions_candidate_version_unique'
  ) then
    alter table public.cv_versions
      add constraint cv_versions_candidate_version_unique unique (candidate_id, version_number);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'user_settings_ai_provider_check'
  ) then
    alter table public.user_settings
      add constraint user_settings_ai_provider_check
      check (ai_provider in ('nvidia', 'amazon', 'mistral'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'candidate_stage_events_to_stage_check'
  ) then
    alter table public.candidate_stage_events
      add constraint candidate_stage_events_to_stage_check
      check (to_stage in ('new', 'reviewed', 'phone_screen', 'interview', 'offer', 'hired', 'rejected'));
  end if;
end $$;
