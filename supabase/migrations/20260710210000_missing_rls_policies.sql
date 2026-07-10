-- Migration: Close missing RLS policy gaps
-- Date: 2026-07-10
--
-- Gap 1: candidate_notes had no UPDATE policy.
--   Notes are write-once (no edit UI exists). Explicitly deny UPDATE
--   so no one can modify notes via direct API calls.
--
-- Gap 2: ai_model_logs had no DELETE policy.
--   Audit logs must be immutable. Explicitly deny DELETE.

-- ── 1. Deny UPDATE on candidate_notes ────────────────────────────────────────
-- RLS with no UPDATE policy already blocks it implicitly when RLS is enabled,
-- but an explicit REVOKE closes the gap for any future policy changes.
DO $$
BEGIN
  REVOKE UPDATE ON public.candidate_notes FROM authenticated;
EXCEPTION WHEN others THEN
  -- May already be revoked; ignore
  NULL;
END;
$$;

-- Belt-and-suspenders: explicitly deny via a restrictive policy
DROP POLICY IF EXISTS "notes are immutable - no update allowed" ON public.candidate_notes;
CREATE POLICY "notes are immutable - no update allowed" ON public.candidate_notes
  FOR UPDATE USING (false);

-- ── 2. Deny DELETE on ai_model_logs ──────────────────────────────────────────
-- Audit trail must be immutable. No user (including admin) can delete logs
-- via the API. Use purge_old_candidates() for GDPR compliance instead.
DO $$
BEGIN
  REVOKE DELETE ON public.ai_model_logs FROM authenticated;
EXCEPTION WHEN others THEN
  NULL;
END;
$$;

DROP POLICY IF EXISTS "ai logs are immutable - no delete allowed" ON public.ai_model_logs;
CREATE POLICY "ai logs are immutable - no delete allowed" ON public.ai_model_logs
  FOR DELETE USING (false);

-- ── 3. Also deny UPDATE on ai_model_logs (audit logs are read-only) ───────────
DO $$
BEGIN
  REVOKE UPDATE ON public.ai_model_logs FROM authenticated;
EXCEPTION WHEN others THEN
  NULL;
END;
$$;

DROP POLICY IF EXISTS "ai logs are immutable - no update allowed" ON public.ai_model_logs;
CREATE POLICY "ai logs are immutable - no update allowed" ON public.ai_model_logs
  FOR UPDATE USING (false);
