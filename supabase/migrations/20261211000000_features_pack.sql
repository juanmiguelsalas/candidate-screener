-- Migration: Features Pack (Ideas 2, 3, 4, 5, 7)
-- Date: 2026-12-11

-- 1. Job Profiles: opt-in/opt-out public portal & screening questions (Idea 4)
ALTER TABLE public.job_profiles
  ADD COLUMN IF NOT EXISTS is_public_apply boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS public_slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS screening_questions jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Documents: content hash, CV versioning (Idea 5), and screening answers (Idea 4)
ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS file_hash text,
  ADD COLUMN IF NOT EXISTS cv_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS screening_answers jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS documents_job_hash_idx
  ON public.documents(job_profile_id, file_hash);

-- 3. Candidate Scorecards (Idea 2)
CREATE TABLE IF NOT EXISTS public.candidate_scorecards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  job_profile_id uuid NOT NULL REFERENCES public.job_profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  overall_recommendation text NOT NULL CHECK (
    overall_recommendation IN ('strong_yes', 'yes', 'no', 'strong_no')
  ),
  summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, job_profile_id, user_id)
);

CREATE INDEX IF NOT EXISTS candidate_scorecards_candidate_idx
  ON public.candidate_scorecards(candidate_id, job_profile_id);

DROP TRIGGER IF EXISTS candidate_scorecards_set_updated_at ON public.candidate_scorecards;
CREATE TRIGGER candidate_scorecards_set_updated_at
  BEFORE UPDATE ON public.candidate_scorecards
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.candidate_scorecards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth users read scorecards" ON public.candidate_scorecards;
CREATE POLICY "auth users read scorecards" ON public.candidate_scorecards
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "users insert own scorecards" ON public.candidate_scorecards;
CREATE POLICY "users insert own scorecards" ON public.candidate_scorecards
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users update own scorecards" ON public.candidate_scorecards;
CREATE POLICY "users update own scorecards" ON public.candidate_scorecards
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users delete own scorecards" ON public.candidate_scorecards;
CREATE POLICY "users delete own scorecards" ON public.candidate_scorecards
  FOR DELETE USING (auth.uid() = user_id);

-- 4. Candidate Stage Events for Timeline & Funnel Analytics (Ideas 2 & 7)
CREATE TABLE IF NOT EXISTS public.candidate_stage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  from_stage text,
  to_stage text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS candidate_stage_events_candidate_idx
  ON public.candidate_stage_events(candidate_id, created_at);

ALTER TABLE public.candidate_stage_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth users read stage events" ON public.candidate_stage_events;
CREATE POLICY "auth users read stage events" ON public.candidate_stage_events
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "auth users insert stage events" ON public.candidate_stage_events;
CREATE POLICY "auth users insert stage events" ON public.candidate_stage_events
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE OR REPLACE FUNCTION public.log_document_stage_change()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.candidate_stage_events (candidate_id, user_id, from_stage, to_stage)
    VALUES (NEW.id, COALESCE(auth.uid(), NEW.user_id), NULL, COALESCE(NEW.stage, 'new'));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' AND NEW.stage IS DISTINCT FROM OLD.stage THEN
    INSERT INTO public.candidate_stage_events (candidate_id, user_id, from_stage, to_stage)
    VALUES (NEW.id, COALESCE(auth.uid(), NEW.user_id), OLD.stage, NEW.stage);
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_document_stage_change ON public.documents;
CREATE TRIGGER on_document_stage_change
  AFTER INSERT OR UPDATE OF stage ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.log_document_stage_change();

-- 5. AI Interview Guides (Idea 3)
CREATE TABLE IF NOT EXISTS public.interview_guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  job_profile_id uuid NOT NULL REFERENCES public.job_profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  model_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, job_profile_id)
);

DROP TRIGGER IF EXISTS interview_guides_set_updated_at ON public.interview_guides;
CREATE TRIGGER interview_guides_set_updated_at
  BEFORE UPDATE ON public.interview_guides
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.interview_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth users read interview guides" ON public.interview_guides;
CREATE POLICY "auth users read interview guides" ON public.interview_guides
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "auth users write interview guides" ON public.interview_guides;
CREATE POLICY "auth users write interview guides" ON public.interview_guides
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 6. CV Versions (Idea 5)
CREATE TABLE IF NOT EXISTS public.cv_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  file_hash text,
  campos jsonb,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cv_versions_candidate_idx
  ON public.cv_versions(candidate_id, version_number DESC);

ALTER TABLE public.cv_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth users read cv versions" ON public.cv_versions;
CREATE POLICY "auth users read cv versions" ON public.cv_versions
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "auth users insert cv versions" ON public.cv_versions;
CREATE POLICY "auth users insert cv versions" ON public.cv_versions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');
