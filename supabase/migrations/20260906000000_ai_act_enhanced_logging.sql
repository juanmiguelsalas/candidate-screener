-- Migration: EU AI Act Enhanced Logging (Article 12 Compliance)
-- Date: 2026-09-06

-- ── 1. Enhance ai_model_logs table ──────────────────────────────────────────
-- Record operation_type ('classification' | 'scoring') and status.
ALTER TABLE public.ai_model_logs
  ADD COLUMN IF NOT EXISTS operation_type text NOT NULL DEFAULT 'scoring',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'success';

-- Ensure candidate_id can be logged even if job_profile_id is null (e.g. initial CV classification)
ALTER TABLE public.ai_model_logs
  ALTER COLUMN job_profile_id DROP NOT NULL;

-- Indexing for operation type queries & compliance reporting
CREATE INDEX IF NOT EXISTS ai_model_logs_operation_idx ON public.ai_model_logs(operation_type);
CREATE INDEX IF NOT EXISTS ai_model_logs_created_at_idx ON public.ai_model_logs(created_at DESC);
