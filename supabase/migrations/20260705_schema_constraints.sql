-- Migration: Add CHECK constraints for status/stage columns and missing UPDATE policy
-- Date: 2026-07-05

-- ── CHECK constraints ──────────────────────────────────────────────────────────

-- documents.status: only allow valid status values
ALTER TABLE documents ADD CONSTRAINT valid_status
  CHECK (status IN ('pending', 'processing', 'done', 'error'));

-- documents.stage: only allow valid pipeline stage values
ALTER TABLE documents ADD CONSTRAINT valid_stage
  CHECK (stage IN ('new', 'reviewed', 'phone_screen', 'interview', 'offer', 'hired', 'rejected'));

-- candidate_scores.status: only allow valid status values
ALTER TABLE candidate_scores ADD CONSTRAINT valid_score_status
  CHECK (status IN ('pending', 'processing', 'done', 'error'));

-- ── Missing RLS policy ─────────────────────────────────────────────────────────

-- candidate_notes was missing an UPDATE policy (only had SELECT, INSERT, DELETE)
CREATE POLICY "users update own notes" ON candidate_notes
  FOR UPDATE USING (auth.uid() = user_id);
