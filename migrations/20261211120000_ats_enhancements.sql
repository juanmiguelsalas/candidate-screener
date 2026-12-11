-- Amplify Gen 3 PostgreSQL Migration: ATS Enhancements (Ideas 1-6)

-- 1. Documents: PDF security audit flags (Idea 1) & client OCR indicator (Idea 5)
alter table public.documents
  add column if not exists security_flags jsonb not null default '[]'::jsonb,
  add column if not exists ocr_used boolean not null default false;

-- 2. Job Profiles: structured requirements (Idea 2), per-job scorecard criteria (Idea 4),
--    and opt-in contextual pre-screening on public apply (Idea 6)
alter table public.job_profiles
  add column if not exists structured_requirements jsonb not null default '{"mustHave":[],"niceToHave":[]}'::jsonb,
  add column if not exists scorecard_criteria jsonb not null default '[]'::jsonb,
  add column if not exists enable_contextual_screening boolean not null default false;

-- 3. Candidate Scores: evidence-cited requirement breakdown (Idea 2)
alter table public.candidate_scores
  add column if not exists criteria_breakdown jsonb not null default '[]'::jsonb;
