-- Migration: Secure RLS policies and enable collaborative storage read access
-- Date: 2026-07-10

-- ── 1. Secure Database RLS SELECT Policies to require authenticated users ──

-- 1.1 documents
DROP POLICY IF EXISTS "usuarios ven sus documentos" ON public.documents;
CREATE POLICY "usuarios ven sus documentos" ON public.documents
  FOR SELECT USING (auth.role() = 'authenticated');

-- 1.2 job_profiles
DROP POLICY IF EXISTS "usuarios ven sus vacantes" ON public.job_profiles;
CREATE POLICY "usuarios ven sus vacantes" ON public.job_profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- 1.3 candidate_scores
DROP POLICY IF EXISTS "usuarios ven sus puntajes" ON public.candidate_scores;
CREATE POLICY "usuarios ven sus puntajes" ON public.candidate_scores
  FOR SELECT USING (auth.role() = 'authenticated');

-- 1.4 candidate_notes
DROP POLICY IF EXISTS "users see own notes" ON public.candidate_notes;
CREATE POLICY "users see own notes" ON public.candidate_notes
  FOR SELECT USING (auth.role() = 'authenticated');


-- ── 2. Update Storage SELECT Policy to allow all authenticated users to read PDFs ──

DROP POLICY IF EXISTS "usuarios leen su carpeta" ON storage.objects;
CREATE POLICY "usuarios leen su carpeta" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'pdfs' AND auth.role() = 'authenticated'
  );


-- ── 3. Add User Sync Update Trigger ──

CREATE OR REPLACE FUNCTION public.handle_update_user()
RETURNS trigger AS $$
DECLARE
  display_name text;
  updated_role text;
BEGIN
  -- Extract display name from metadata, fall back to email prefix
  IF new.raw_user_meta_data->>'full_name' IS NOT NULL THEN
    display_name := new.raw_user_meta_data->>'full_name';
  ELSIF new.raw_user_meta_data->>'name' IS NOT NULL THEN
    display_name := new.raw_user_meta_data->>'name';
  ELSE
    display_name := split_part(new.email, '@', 1);
  END IF;

  -- Extract role from metadata if present
  IF new.raw_user_meta_data->>'role' IS NOT NULL THEN
    updated_role := new.raw_user_meta_data->>'role';
  END IF;

  UPDATE public.profiles
  SET email = new.email,
      name = COALESCE(display_name, public.profiles.name),
      role = COALESCE(updated_role, public.profiles.role)
  WHERE id = new.id;

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_update_user();
