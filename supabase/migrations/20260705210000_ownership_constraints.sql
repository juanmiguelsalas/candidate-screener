-- Migration: Add cross-table ownership triggers for security integrity
-- Date: 2026-07-06

-- ── 1. Document Job Profile Ownership Verification ───────────────────────────

CREATE OR REPLACE FUNCTION verify_document_job_profile_ownership()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.job_profile_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM job_profiles
      WHERE id = NEW.job_profile_id AND user_id = NEW.user_id
    ) THEN
      RAISE EXCEPTION 'Ownership violation: Referenced job profile does not belong to the same user.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_verify_document_job_profile_ownership ON documents;
CREATE TRIGGER trg_verify_document_job_profile_ownership
  BEFORE INSERT OR UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION verify_document_job_profile_ownership();

-- ── 2. Candidate Score Ownership Verification ───────────────────────────────

CREATE OR REPLACE FUNCTION verify_candidate_score_ownership()
RETURNS TRIGGER AS $$
BEGIN
  -- Verify document owner matches score owner
  IF NOT EXISTS (
    SELECT 1 FROM documents
    WHERE id = NEW.candidate_id AND user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Ownership violation: Referenced candidate document does not belong to the same user.';
  END IF;

  -- Verify job profile owner matches score owner
  IF NOT EXISTS (
    SELECT 1 FROM job_profiles
    WHERE id = NEW.job_profile_id AND user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Ownership violation: Referenced job profile does not belong to the same user.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_verify_candidate_score_ownership ON candidate_scores;
CREATE TRIGGER trg_verify_candidate_score_ownership
  BEFORE INSERT OR UPDATE ON candidate_scores
  FOR EACH ROW EXECUTE FUNCTION verify_candidate_score_ownership();
