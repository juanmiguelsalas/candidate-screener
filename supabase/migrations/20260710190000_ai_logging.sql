-- Migration: AI Act logging tables and Human Override columns
-- Date: 2026-07-10

-- ── 1. Add Human Override Columns to candidate_scores ────────────────────────
ALTER TABLE public.candidate_scores
  ADD COLUMN IF NOT EXISTS is_human_reviewed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS human_override_score int CHECK (human_override_score >= 0 AND human_override_score <= 100),
  ADD COLUMN IF NOT EXISTS reviewer_notes text;

-- ── 2. Create ai_model_logs Table ────────────────────────────────────────────
-- Automatically records details of every AI execution (e.g. candidate scoring).
CREATE TABLE IF NOT EXISTS public.ai_model_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  candidate_id uuid REFERENCES public.documents(id) ON DELETE CASCADE,
  job_profile_id uuid REFERENCES public.job_profiles(id) ON DELETE CASCADE,
  model_name text NOT NULL,
  prompt_version text NOT NULL,
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexing for performance
CREATE INDEX IF NOT EXISTS ai_model_logs_user_idx ON public.ai_model_logs(user_id);
CREATE INDEX IF NOT EXISTS ai_model_logs_candidate_idx ON public.ai_model_logs(candidate_id);
CREATE INDEX IF NOT EXISTS ai_model_logs_job_idx ON public.ai_model_logs(job_profile_id);

-- ── 3. Enable RLS and Policies for ai_model_logs ──────────────────────────────
ALTER TABLE public.ai_model_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone authenticated can view logs" ON public.ai_model_logs;
CREATE POLICY "Anyone authenticated can view logs" ON public.ai_model_logs
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Service role or users can insert logs" ON public.ai_model_logs;
CREATE POLICY "Service role or users can insert logs" ON public.ai_model_logs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL OR auth.role() = 'service_role');
