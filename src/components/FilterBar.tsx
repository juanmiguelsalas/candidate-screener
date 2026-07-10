import { useState, useEffect, useRef } from "react";
import { PIPELINE_STAGES, PipelineStage } from "../lib/supabase";
import { CandidateFilters } from "../hooks/useCandidates";

const EDUCATION_OPTIONS = [
  "High School",
  "Technical",
  "Bachelor's",
  "Master's",
  "Doctorate",
];

interface Props {
  filters: CandidateFilters;
  onChange: (filters: CandidateFilters) => void;
  showScoreFilter: boolean;
  semanticQuery?: string;
  isSearchingSemantic?: boolean;
  semanticError?: string | null;
  onSemanticSearch?: (query: string) => void;
  onClearSemanticSearch?: () => void;
}

export default function FilterBar({
  filters,
  onChange,
  showScoreFilter,
  semanticQuery = "",
  isSearchingSemantic = false,
  semanticError = null,
  onSemanticSearch,
  onClearSemanticSearch,
}: Props) {
  // Debounced search: local state updates immediately, parent state after 250ms
  const [localSearch, setLocalSearch] = useState(filters.searchQuery);
  const [semanticInput, setSemanticInput] = useState(semanticQuery);

  useEffect(() => {
    setSemanticInput(semanticQuery);
  }, [semanticQuery]);

  useEffect(() => {
    setLocalSearch(filters.searchQuery);
  }, [filters.searchQuery]);

  const latestFilters = useRef(filters);
  const latestOnChange = useRef(onChange);

  useEffect(() => {
    latestFilters.current = filters;
    latestOnChange.current = onChange;
  }, [filters, onChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== latestFilters.current.searchQuery) {
        latestOnChange.current({ ...latestFilters.current, searchQuery: localSearch });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [localSearch]);

  function update(patch: Partial<CandidateFilters>) {
    onChange({ ...filters, ...patch });
  }

  function toggleArrayItem<T>(arr: T[], item: T): T[] {
    return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
  }

  const hasFilters =
    filters.searchQuery.trim() !== "" ||
    filters.experienceMin != null ||
    filters.experienceMax != null ||
    filters.educationLevels.length > 0 ||
    filters.stages.length > 0 ||
    filters.scoreMin != null ||
    filters.scoreMax != null ||
    !!semanticQuery;

  return (
    <div className="filter-bar">
      {/* AI Semantic Search */}
      {onSemanticSearch && (
        <div className="filter-group filter-group--semantic">
          <label className="filter-label">AI Semantic Search</label>
          <div style={{ display: "flex", gap: "8px", width: "100%" }}>
            <input
              type="text"
              className="filter-search"
              placeholder="e.g., worked with React and has led teams..."
              value={semanticInput}
              onChange={(e) => setSemanticInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isSearchingSemantic) {
                  onSemanticSearch(semanticInput);
                }
              }}
            />
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onSemanticSearch(semanticInput)}
              disabled={isSearchingSemantic || !semanticInput.trim()}
            >
              {isSearchingSemantic ? "Searching…" : "Search"}
            </button>
            {semanticQuery && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSemanticInput("");
                  onClearSemanticSearch?.();
                }}
              >
                Clear
              </button>
            )}
          </div>
          {semanticError && <p className="score-error" style={{ margin: "4px 0 0" }}>{semanticError}</p>}
        </div>
      )}

      {/* Search */}
      <div className="filter-group filter-group--search">
        <input
          type="text"
          className="filter-search"
          placeholder="Search name, email, skills…"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
      </div>

      {/* Experience */}
      <div className="filter-group">
        <label className="filter-label">Experience (yrs)</label>
        <div className="filter-range">
          <input
            type="number"
            className="filter-input-sm"
            placeholder="Min"
            min={0}
            value={filters.experienceMin ?? ""}
            onChange={(e) =>
              update({ experienceMin: e.target.value ? Number(e.target.value) : null })
            }
          />
          <span className="filter-range-sep">–</span>
          <input
            type="number"
            className="filter-input-sm"
            placeholder="Max"
            min={0}
            value={filters.experienceMax ?? ""}
            onChange={(e) =>
              update({ experienceMax: e.target.value ? Number(e.target.value) : null })
            }
          />
        </div>
      </div>

      {/* Education */}
      <div className="filter-group">
        <label className="filter-label">Education</label>
        <div className="filter-chips">
          {EDUCATION_OPTIONS.map((edu) => (
            <button
              key={edu}
              className={`filter-chip ${filters.educationLevels.includes(edu) ? "filter-chip--active" : ""}`}
              onClick={() => update({ educationLevels: toggleArrayItem(filters.educationLevels, edu) })}
            >
              {edu}
            </button>
          ))}
        </div>
      </div>

      {/* Stage */}
      <div className="filter-group">
        <label className="filter-label">Stage</label>
        <div className="filter-chips">
          {PIPELINE_STAGES.map((s) => (
            <button
              key={s.value}
              className={`filter-chip ${filters.stages.includes(s.value) ? "filter-chip--active" : ""}`}
              style={
                filters.stages.includes(s.value)
                  ? { borderColor: s.color, color: s.color, background: `${s.color}18` }
                  : undefined
              }
              onClick={() => update({ stages: toggleArrayItem(filters.stages, s.value as PipelineStage) })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Score */}
      {showScoreFilter && (
        <div className="filter-group">
          <label className="filter-label">Score</label>
          <div className="filter-range">
            <input
              type="number"
              className="filter-input-sm"
              placeholder="Min"
              min={0}
              max={100}
              value={filters.scoreMin ?? ""}
              onChange={(e) =>
                update({ scoreMin: e.target.value ? Number(e.target.value) : null })
              }
            />
            <span className="filter-range-sep">–</span>
            <input
              type="number"
              className="filter-input-sm"
              placeholder="Max"
              min={0}
              max={100}
              value={filters.scoreMax ?? ""}
              onChange={(e) =>
                update({ scoreMax: e.target.value ? Number(e.target.value) : null })
              }
            />
          </div>
        </div>
      )}

      {/* Clear */}
      {hasFilters && (
        <button
          className="btn btn-ghost btn-sm filter-clear"
          onClick={() => {
            setSemanticInput("");
            onClearSemanticSearch?.();
            onChange({
              searchQuery: "",
              experienceMin: null,
              experienceMax: null,
              educationLevels: [],
              stages: [],
              scoreMin: null,
              scoreMax: null,
            });
          }}
        >
          ✕ Clear filters
        </button>
      )}
    </div>
  );
}
