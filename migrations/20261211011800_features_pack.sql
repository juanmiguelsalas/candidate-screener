-- Amplify Gen 3 PostgreSQL Migration: Features Pack (Ideas 2, 3, 4, 5, 7)

-- 1. Job Profiles: opt-in/opt-out public portal & screening questions (Idea 4)
alter table public.job_profiles
  add column if not exists is_public_apply boolean not null default false,
  add column if not exists public_slug text unique,
  add column if not exists screening_questions jsonb not null default '[]'::jsonb;

-- 2. Documents: content hash, CV versioning (Idea 5), and screening answers (Idea 4)
alter table public.documents
  add column if not exists file_hash text,
  add column if not exists cv_version integer not null default 1,
  add column if not exists screening_answers jsonb not null default '[]'::jsonb;

create index if not exists documents_job_hash_idx
  on public.documents(job_profile_id, file_hash);

-- 3. Candidate Scorecards (Idea 2)
create table if not exists public.candidate_scorecards (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.documents(id) on delete cascade,
  job_profile_id uuid not null references public.job_profiles(id) on delete cascade,
  user_id text not null references auth."user"(id) on delete cascade,
  criteria jsonb not null default '[]'::jsonb,
  overall_recommendation text not null check (
    overall_recommendation in ('strong_yes', 'yes', 'no', 'strong_no')
  ),
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (candidate_id, job_profile_id, user_id)
);

create index if not exists candidate_scorecards_candidate_idx
  on public.candidate_scorecards(candidate_id, job_profile_id);

drop trigger if exists candidate_scorecards_set_updated_at on public.candidate_scorecards;
create trigger candidate_scorecards_set_updated_at
  before update on public.candidate_scorecards
  for each row execute function public.set_updated_at();

alter table public.candidate_scorecards enable row level security;

create policy "scorecards_select_authenticated" on public.candidate_scorecards
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "scorecards_insert_own" on public.candidate_scorecards
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "scorecards_update_own" on public.candidate_scorecards
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "scorecards_delete_own" on public.candidate_scorecards
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.candidate_scorecards to authenticated;

-- 4. Candidate Stage Events for Timeline & Funnel Analytics (Ideas 2 & 7)
create table if not exists public.candidate_stage_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.documents(id) on delete cascade,
  user_id text references auth."user"(id) on delete set null,
  from_stage text,
  to_stage text not null,
  created_at timestamptz not null default now()
);

create index if not exists candidate_stage_events_candidate_idx
  on public.candidate_stage_events(candidate_id, created_at);

alter table public.candidate_stage_events enable row level security;

create policy "stage_events_select_authenticated" on public.candidate_stage_events
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "stage_events_insert_authenticated" on public.candidate_stage_events
  for insert to authenticated
  with check ((select auth.uid()) is not null);

grant select, insert on public.candidate_stage_events to authenticated;

create or replace function public.log_document_stage_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if TG_OP = 'INSERT' then
    insert into public.candidate_stage_events (candidate_id, user_id, from_stage, to_stage)
    values (new.id, coalesce(auth.uid(), new.user_id), null, coalesce(new.stage, 'new'));
    return new;
  elsif TG_OP = 'UPDATE' and new.stage is distinct from old.stage then
    insert into public.candidate_stage_events (candidate_id, user_id, from_stage, to_stage)
    values (new.id, coalesce(auth.uid(), new.user_id), old.stage, new.stage);
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists on_document_stage_change on public.documents;
create trigger on_document_stage_change
  after insert or update of stage on public.documents
  for each row execute function public.log_document_stage_change();

-- 5. AI Interview Guides (Idea 3)
create table if not exists public.interview_guides (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.documents(id) on delete cascade,
  job_profile_id uuid not null references public.job_profiles(id) on delete cascade,
  user_id text not null references auth."user"(id) on delete cascade,
  questions jsonb not null default '[]'::jsonb,
  model_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (candidate_id, job_profile_id)
);

drop trigger if exists interview_guides_set_updated_at on public.interview_guides;
create trigger interview_guides_set_updated_at
  before update on public.interview_guides
  for each row execute function public.set_updated_at();

alter table public.interview_guides enable row level security;

create policy "interview_guides_select_authenticated" on public.interview_guides
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "interview_guides_insert_authenticated" on public.interview_guides
  for insert to authenticated
  with check ((select auth.uid()) is not null);

create policy "interview_guides_update_authenticated" on public.interview_guides
  for update to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

grant select, insert, update on public.interview_guides to authenticated;

-- 6. CV Versions (Idea 5)
create table if not exists public.cv_versions (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.documents(id) on delete cascade,
  version_number integer not null,
  file_name text not null,
  storage_path text not null,
  file_hash text,
  campos jsonb,
  uploaded_by text references auth."user"(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists cv_versions_candidate_idx
  on public.cv_versions(candidate_id, version_number desc);

alter table public.cv_versions enable row level security;

create policy "cv_versions_select_authenticated" on public.cv_versions
  for select to authenticated
  using ((select auth.uid()) is not null);

create policy "cv_versions_insert_authenticated" on public.cv_versions
  for insert to authenticated
  with check ((select auth.uid()) is not null);

grant select, insert on public.cv_versions to authenticated;
