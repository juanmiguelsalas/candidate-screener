-- Migration: Fix ownership triggers and relaxed RLS policies for collaborative model
-- Date: 2026-07-09

-- ── 1. Drop restrictive triggers ────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_verify_document_job_profile_ownership ON public.documents;
DROP FUNCTION IF EXISTS public.verify_document_job_profile_ownership();

DROP TRIGGER IF EXISTS trg_verify_candidate_score_ownership ON public.candidate_scores;
DROP FUNCTION IF EXISTS public.verify_candidate_score_ownership();

-- ── 2. Update candidate_scores RLS ──────────────────────────────────────────────
DROP POLICY IF EXISTS "usuarios crean sus puntajes" ON public.candidate_scores;
CREATE POLICY "usuarios crean sus puntajes" ON public.candidate_scores 
  FOR INSERT WITH CHECK (
    auth.uid() = user_id OR 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ── 3. Update storage object policies to allow Admin operations ───────────────

-- 3.1 Select
DROP POLICY IF EXISTS "usuarios leen su carpeta" ON storage.objects;
CREATE POLICY "usuarios leen su carpeta" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'pdfs' AND (
      (storage.foldername(name))[1] = auth.uid()::text OR
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
      )
    )
  );

-- 3.2 Insert
DROP POLICY IF EXISTS "usuarios suben a su carpeta" ON storage.objects;
CREATE POLICY "usuarios suben a su carpeta" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'pdfs' AND (
      (storage.foldername(name))[1] = auth.uid()::text OR
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
      )
    )
  );

-- 3.3 Update
DROP POLICY IF EXISTS "usuarios actualizan su carpeta" ON storage.objects;
CREATE POLICY "usuarios actualizan su carpeta" ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'pdfs' AND (
      (storage.foldername(name))[1] = auth.uid()::text OR
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
      )
    )
  );

-- 3.4 Delete
DROP POLICY IF EXISTS "usuarios borran su carpeta" ON storage.objects;
CREATE POLICY "usuarios borran su carpeta" ON storage.objects FOR DELETE
  USING (
    bucket_id = 'pdfs' AND (
      (storage.foldername(name))[1] = auth.uid()::text OR
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
      )
    )
  );
