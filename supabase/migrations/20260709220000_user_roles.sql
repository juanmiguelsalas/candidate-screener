-- Migration: Add user roles, profile tracking, and update RLS policies
-- Date: 2026-07-09

-- ── 1. Create Profiles Table ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text NOT NULL,
  role text NOT NULL DEFAULT 'recruiter' CHECK (role IN ('admin', 'recruiter')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Link job_profiles with profiles for PostgREST joins
ALTER TABLE public.job_profiles
  DROP CONSTRAINT IF EXISTS fk_job_profiles_profiles,
  ADD CONSTRAINT fk_job_profiles_profiles FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- ── 2. Create User Sync Trigger ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  default_role text := 'recruiter';
  display_name text;
BEGIN
  -- Extract role from raw_user_meta_data if present
  IF new.raw_user_meta_data->>'role' IS NOT NULL THEN
    default_role := new.raw_user_meta_data->>'role';
  END IF;

  -- Extract display name from metadata, fall back to email prefix
  IF new.raw_user_meta_data->>'full_name' IS NOT NULL THEN
    display_name := new.raw_user_meta_data->>'full_name';
  ELSIF new.raw_user_meta_data->>'name' IS NOT NULL THEN
    display_name := new.raw_user_meta_data->>'name';
  ELSE
    display_name := split_part(new.email, '@', 1);
  END IF;

  INSERT INTO public.profiles (id, email, name, role)
  VALUES (new.id, new.email, display_name, default_role)
  ON CONFLICT (id) DO UPDATE
  SET email = excluded.email,
      name = COALESCE(display_name, public.profiles.name, excluded.name),
      role = COALESCE(public.profiles.role, excluded.role);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-create trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ── 3. Seed Existing Users as Admin ────────────────────────────────────────────
INSERT INTO public.profiles (id, email, name, role)
SELECT 
  id, 
  email, 
  COALESCE(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1)) AS name, 
  'admin' AS role
FROM auth.users
ON CONFLICT (id) DO UPDATE
SET role = 'admin';

-- ── 4. RLS Policies for Profiles ──────────────────────────────────────────────
DROP POLICY IF EXISTS "Anyone can read profiles" ON public.profiles;
CREATE POLICY "Anyone can read profiles" ON public.profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles" ON public.profiles
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ── 5. Update RLS Policies for Other Tables ───────────────────────────────────

-- ── 5.1 job_profiles ──
DROP POLICY IF EXISTS "usuarios ven sus vacantes" ON job_profiles;
CREATE POLICY "usuarios ven sus vacantes" ON job_profiles 
  FOR SELECT USING (true); -- Anyone authenticated can see job openings

DROP POLICY IF EXISTS "usuarios crean sus vacantes" ON job_profiles;
CREATE POLICY "usuarios crean sus vacantes" ON job_profiles 
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "usuarios actualizan sus vacantes" ON job_profiles;
CREATE POLICY "usuarios actualizan sus vacantes" ON job_profiles 
  FOR UPDATE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "usuarios borran sus vacantes" ON job_profiles;
CREATE POLICY "usuarios borran sus vacantes" ON job_profiles 
  FOR DELETE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ── 5.2 documents ──
DROP POLICY IF EXISTS "usuarios ven sus documentos" ON documents;
CREATE POLICY "usuarios ven sus documentos" ON documents 
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "usuarios insertan sus documentos" ON documents;
CREATE POLICY "usuarios insertan sus documentos" ON documents 
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "usuarios actualizan sus documentos" ON documents;
CREATE POLICY "usuarios actualizan sus documentos" ON documents 
  FOR UPDATE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "usuarios borran sus documentos" ON documents;
CREATE POLICY "usuarios borran sus documentos" ON documents 
  FOR DELETE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ── 5.3 candidate_scores ──
DROP POLICY IF EXISTS "usuarios ven sus puntajes" ON candidate_scores;
CREATE POLICY "usuarios ven sus puntajes" ON candidate_scores 
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "usuarios crean sus puntajes" ON candidate_scores;
CREATE POLICY "usuarios crean sus puntajes" ON candidate_scores 
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "usuarios actualizan sus puntajes" ON candidate_scores;
CREATE POLICY "usuarios actualizan sus puntajes" ON candidate_scores 
  FOR UPDATE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "usuarios borran sus puntajes" ON candidate_scores;
CREATE POLICY "usuarios borran sus puntajes" ON candidate_scores 
  FOR DELETE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ── 5.4 candidate_notes ──
DROP POLICY IF EXISTS "users see own notes" ON candidate_notes;
CREATE POLICY "users see own notes" ON candidate_notes 
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "users insert own notes" ON candidate_notes;
CREATE POLICY "users insert own notes" ON candidate_notes 
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users delete own notes" ON candidate_notes;
CREATE POLICY "users delete own notes" ON candidate_notes 
  FOR DELETE USING (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
