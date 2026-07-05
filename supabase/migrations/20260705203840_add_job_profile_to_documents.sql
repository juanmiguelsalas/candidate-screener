-- Migration: Link candidate documents to job profiles
-- Date: 2026-07-06

ALTER TABLE documents 
  ADD COLUMN IF NOT EXISTS job_profile_id uuid REFERENCES job_profiles(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS documents_job_profile_id_idx ON documents(job_profile_id);
