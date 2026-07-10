-- Migration: Add updated_at column to candidate_scores and job_profiles
-- These tables were missing updated_at, making it impossible to track when
-- a score was last re-calculated or when job requirements last changed.
-- Date: 2026-07-10

-- ── 1. candidate_scores ───────────────────────────────────────────────────────
ALTER TABLE public.candidate_scores
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Backfill updated_at with created_at for existing rows
UPDATE public.candidate_scores SET updated_at = created_at WHERE updated_at = now();

DROP TRIGGER IF EXISTS candidate_scores_set_updated_at ON public.candidate_scores;
CREATE TRIGGER candidate_scores_set_updated_at
  BEFORE UPDATE ON public.candidate_scores
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── 2. job_profiles ───────────────────────────────────────────────────────────
ALTER TABLE public.job_profiles
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Backfill updated_at with created_at for existing rows
UPDATE public.job_profiles SET updated_at = created_at WHERE updated_at = now();

DROP TRIGGER IF EXISTS job_profiles_set_updated_at ON public.job_profiles;
CREATE TRIGGER job_profiles_set_updated_at
  BEFORE UPDATE ON public.job_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
