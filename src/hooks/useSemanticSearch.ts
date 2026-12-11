import { useState, useCallback, useRef } from "react";
import { supabase, DocumentRow } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";

export interface SemanticSearchResult {
  id: string;
  relevance: number; // 0 to 5
  reason: string;
}

export function useSemanticSearch() {
  const [semanticQuery, setSemanticQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [semanticResults, setSemanticResults] = useState<Record<string, SemanticSearchResult> | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const { language } = useLanguage();

  const requestSeqRef = useRef(0);

  const handleSemanticSearch = useCallback(async (query: string, candidates: DocumentRow[]) => {
    const seq = ++requestSeqRef.current;
    if (!query.trim()) {
      setSemanticResults(null);
      setSemanticQuery("");
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setSemanticQuery(query);

    try {
      const { data, error } = await supabase.functions.invoke("semantic-search", {
        body: {
          query,
          candidates: candidates.map((c) => ({
            id: c.id,
            name: c.campos?.fullName || c.file_name,
            campos: c.campos,
          })),
          lang: language,
        },
      });

      if (seq !== requestSeqRef.current) return;
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const resultsArray: SemanticSearchResult[] = data?.results ?? [];
      const resultMap: Record<string, SemanticSearchResult> = {};
      resultsArray.forEach((r) => {
        resultMap[r.id] = r;
      });

      setSemanticResults(resultMap);
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current) return;
      console.error("Semantic search failed:", err);
      setSearchError(err instanceof Error ? err.message : "Failed to perform semantic search.");
      setSemanticResults(null);
    } finally {
      if (seq === requestSeqRef.current) {
        setIsSearching(false);
      }
    }
  }, [language]);

  const clearSemanticSearch = useCallback(() => {
    requestSeqRef.current += 1;
    setIsSearching(false);
    setSemanticQuery("");
    setSemanticResults(null);
    setSearchError(null);
  }, []);

  return {
    semanticQuery,
    isSearching,
    semanticResults,
    searchError,
    handleSemanticSearch,
    clearSemanticSearch,
  };
}
