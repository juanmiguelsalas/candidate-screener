-- Migration: Collaborative Media Management (Delete & Update RLS)
-- Date: 2026-08-04

-- ── 1. Collaborative DELETE policy on candidate_media ─────────────────────────
-- Allows recruiters and administrators with document access to delete photos and videos
DROP POLICY IF EXISTS "usuarios eliminan multimedia de sus candidatos" ON public.candidate_media;
CREATE POLICY "usuarios eliminan multimedia de sus candidatos" ON public.candidate_media
  FOR DELETE USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = candidate_media.candidate_id
      AND (
        d.user_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid()
          AND p.role IN ('admin', 'recruiter')
        )
      )
    )
  );

-- ── 2. Collaborative UPDATE policy on candidate_media ─────────────────────────
-- Allows recruiters and administrators to update candidate media details
DROP POLICY IF EXISTS "usuarios actualizan multimedia de sus candidatos" ON public.candidate_media;
CREATE POLICY "usuarios actualizan multimedia de sus candidatos" ON public.candidate_media
  FOR UPDATE USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = candidate_media.candidate_id
      AND (
        d.user_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid()
          AND p.role IN ('admin', 'recruiter')
        )
      )
    )
  );

-- ── 3. Collaborative Storage DELETE Policy for Candidate Media Bucket ─────────
DROP POLICY IF EXISTS "usuarios eliminan sus archivos de candidate-media" ON storage.objects;
CREATE POLICY "usuarios eliminan sus archivos de candidate-media" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'candidate-media'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'recruiter')
      )
    )
  );
