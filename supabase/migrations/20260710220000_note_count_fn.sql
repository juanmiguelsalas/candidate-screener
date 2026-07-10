-- Migration: Add server-side note count aggregation function
-- Date: 2026-07-10
-- Replaces the "download all rows, count client-side" pattern with a
-- lightweight RPC that returns counts per candidate_id in a single query.

CREATE OR REPLACE FUNCTION public.get_note_counts(candidate_ids uuid[])
RETURNS TABLE(candidate_id uuid, note_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT candidate_id, COUNT(*) AS note_count
  FROM public.candidate_notes
  WHERE candidate_id = ANY(candidate_ids)
  GROUP BY candidate_id;
$$;
