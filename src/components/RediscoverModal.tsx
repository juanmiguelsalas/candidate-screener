import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";

export interface RediscoverMatch {
  id: string;
  name: string;
  stage: string;
  skills: string[];
  yearsExperience: number | null;
  relevance: number;
  reason: string;
}

interface Props {
  jobProfileId: string;
  jobTitle: string;
  onClose: () => void;
  onImported: () => void;
}

export default function RediscoverModal({
  jobProfileId,
  jobTitle,
  onClose,
  onImported,
}: Props) {
  const { language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<RediscoverMatch[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  async function runSearch() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/functions/rediscover-candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "search",
          job_profile_id: jobProfileId,
          lang: language,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `Failed to search talent pool (HTTP ${res.status})`);
      }
      const json = (await res.json()) as { matches?: RediscoverMatch[]; error?: string };
      setMatches(json.matches ?? []);
      setSelectedIds(new Set());
      setHasSearched(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function handleImport() {
    if (selectedIds.size === 0) {
      return;
    }
    setImporting(true);
    setError(null);
    try {
      const res = await fetch("/api/functions/rediscover-candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import",
          job_profile_id: jobProfileId,
          candidate_ids: Array.from(selectedIds),
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `Import failed (HTTP ${res.status})`);
      }
      const json = (await res.json()) as { importedCount?: number; error?: string };
      onImported();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="detail-overlay" role="dialog" aria-modal="true" aria-labelledby="rediscover-title" onClick={onClose}>
      <div
        className="compare-modal rediscover-modal"
        style={{ maxWidth: 680, width: "92%", height: "auto", maxHeight: "88dvh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="compare-header">
          <div>
            <h3 id="rediscover-title">Silver Medalists — {jobTitle}</h3>
            <p className="muted" style={{ fontSize: "0.85rem", marginTop: 4 }}>
              Discover compatible candidates from previous job openings.
            </p>
          </div>
          <button type="button" className="compare-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="rediscover-body" style={{ display: "flex", flexDirection: "column", gap: 12, padding: "16px 20px", overflowY: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={runSearch}
              disabled={loading || importing}
            >
              {loading ? "Scanning talent pool..." : hasSearched ? "Re-scan talent pool" : "Scan talent pool"}
            </button>

            {selectedIds.size > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleImport}
                disabled={importing}
              >
                {importing ? "Importing..." : `Import ${selectedIds.size} candidate(s)`}
              </button>
            )}
          </div>

          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}

          {hasSearched && matches.length === 0 && !loading && (
            <p className="muted" style={{ textAlign: "center", padding: "24px 0" }}>
              No compatible candidates found in other job openings.
            </p>
          )}

          {matches.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 380, overflowY: "auto" }}>
              {matches.map((m) => {
                const checked = selectedIds.has(m.id);
                return (
                  <label
                    key={m.id}
                    style={{
                      display: "flex",
                      gap: 12,
                      alignItems: "flex-start",
                      padding: 12,
                      borderRadius: 8,
                      border: "1px solid var(--border-color, #e2e8f0)",
                      cursor: "pointer",
                      background: checked ? "rgba(59,130,246,0.06)" : "transparent",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(m.id)}
                      style={{ marginTop: 4 }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <strong>{m.name}</strong>
                        <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                          Match {m.relevance}/5 · {m.stage}
                        </span>
                      </div>
                      <p style={{ fontSize: "0.85rem", margin: "4px 0" }}>{m.reason}</p>
                      {m.skills.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {m.skills.slice(0, 6).map((s) => (
                            <span key={s} className="skill-tag" style={{ fontSize: "0.75rem" }}>
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
