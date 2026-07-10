-- Migration: GDPR data retention policy and cascade delete for storage objects
-- Date: 2026-07-10

-- ── 1. Storage Cleanup Trigger ────────────────────────────────────────────────
-- Automatically delete the associated PDF and thumbnail files from storage.objects
-- when a document record is deleted from public.documents.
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

  RETURN old;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_document_deleted ON public.documents;
CREATE TRIGGER on_document_deleted
  BEFORE DELETE ON public.documents
  FOR EACH ROW EXECUTE PROCEDURE public.delete_document_storage_files();

-- ── 2. Data Purge Function (6-month retention) ────────────────────────────────
-- A utility function to purge candidate records older than 6 months.
-- This can be called via Postgres RPC or triggered by pg_cron.
CREATE OR REPLACE FUNCTION public.purge_old_candidates()
RETURNS int AS $$
DECLARE
  deleted_count int;
BEGIN
  -- Deleting from documents triggers public.delete_document_storage_files()
  -- and cascades deletes to candidate_scores and candidate_notes.
  DELETE FROM public.documents
  WHERE created_at < now() - interval '6 months';
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
