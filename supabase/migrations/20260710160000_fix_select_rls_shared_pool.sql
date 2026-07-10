-- Migration: Fix all RLS SELECT policies — shared-pool with mandatory authentication
-- Replaces all previous SELECT policies that used USING (true) or auth.role() = 'authenticated'
-- Rule: Any logged-in user (recruiter or admin) can read all data.
--       Anonymous / unauthenticated users are completely blocked.
--       Write operations (INSERT/UPDATE/DELETE) remain owner-scoped.
-- Date: 2026-07-10

-- ── 1. documents ──────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "usuarios ven sus documentos" ON public.documents;
CREATE POLICY "usuarios ven sus documentos" ON public.documents
  FOR SELECT USING ((select auth.uid()) IS NOT NULL);

-- ── 2. job_profiles ───────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "usuarios ven sus vacantes" ON public.job_profiles;
CREATE POLICY "usuarios ven sus vacantes" ON public.job_profiles
  FOR SELECT USING ((select auth.uid()) IS NOT NULL);

-- ── 3. candidate_scores ───────────────────────────────────────────────────────
DROP POLICY IF EXISTS "usuarios ven sus puntajes" ON public.candidate_scores;
CREATE POLICY "usuarios ven sus puntajes" ON public.candidate_scores
  FOR SELECT USING ((select auth.uid()) IS NOT NULL);

-- ── 4. candidate_notes ────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "users see own notes" ON public.candidate_notes;
CREATE POLICY "users see own notes" ON public.candidate_notes
  FOR SELECT USING ((select auth.uid()) IS NOT NULL);

-- ── 5. profiles ───────────────────────────────────────────────────────────────
-- Any logged-in user can read the profiles list (needed for user management UI).
-- Anonymous access is blocked.
DROP POLICY IF EXISTS "Anyone can read profiles" ON public.profiles;
CREATE POLICY "Anyone can read profiles" ON public.profiles
  FOR SELECT USING ((select auth.uid()) IS NOT NULL);

-- ── 6. Storage — pdfs bucket SELECT ──────────────────────────────────────────
-- Any logged-in user can view any PDF or thumbnail (collaborative review model).
-- Anonymous access is blocked.
DROP POLICY IF EXISTS "usuarios leen su carpeta" ON storage.objects;
CREATE POLICY "usuarios leen su carpeta" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'pdfs'
    AND (select auth.uid()) IS NOT NULL
  );
