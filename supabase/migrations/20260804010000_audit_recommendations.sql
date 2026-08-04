-- Migration: Audit Recommendations (GDPR Storage Cascade & Collaborative Media RLS)
-- Date: 2026-08-04

-- ── 1. Enhanced Storage Cascade Cleanup Trigger ──────────────────────────────
-- Extends delete_document_storage_files() to clean up candidate_media storage
-- objects from both candidate-media and pdfs storage buckets upon document deletion or GDPR purge.
CREATE OR REPLACE FUNCTION public.delete_document_storage_files()
RETURNS trigger AS $$
BEGIN
  -- Delete the main PDF file from storage
  IF old.storage_path IS NOT NULL THEN
    DELETE FROM storage.objects 
    WHERE bucket_id = 'pdfs' AND name = old.storage_path;
  END IF;

  -- Delete the thumbnail image from storage
  IF old.thumbnail_path IS NOT NULL THEN
    DELETE FROM storage.objects 
    WHERE bucket_id = 'pdfs' AND name = old.thumbnail_path;
  END IF;

  -- Delete any candidate media files (photos/videos) from candidate-media & pdfs buckets
  DELETE FROM storage.objects
  WHERE (bucket_id = 'candidate-media' OR bucket_id = 'pdfs')
    AND (
      name LIKE '%/' || old.id || '/%'
      OR name IN (SELECT storage_path FROM public.candidate_media WHERE candidate_id = old.id)
    );

  RETURN old;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-attach trigger to documents table
DROP TRIGGER IF EXISTS on_document_deleted ON public.documents;
CREATE TRIGGER on_document_deleted
  BEFORE DELETE ON public.documents
  FOR EACH ROW EXECUTE PROCEDURE public.delete_document_storage_files();

-- ── 2. Collaborative RLS for Candidate Media ─────────────────────────────────
-- Allows recruiters and team members with access to candidate documents to view candidate photos & videos.

DROP POLICY IF EXISTS "usuarios ven multimedia de sus candidatos" ON public.candidate_media;
CREATE POLICY "usuarios ven multimedia de sus candidatos" ON public.candidate_media
  FOR SELECT USING (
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

-- ── 3. Collaborative Storage Access Policy for Candidate Media Bucket ───────
DROP POLICY IF EXISTS "usuarios leen sus archivos de candidate-media" ON storage.objects;
CREATE POLICY "usuarios leen sus archivos de candidate-media" ON storage.objects
  FOR SELECT USING (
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
