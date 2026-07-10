import { useState, useEffect, useRef } from "react";
import { PIPELINE_STAGES, PipelineStage } from "../lib/supabase";
import { CandidateFilters } from "../hooks/useCandidates";
import { useLanguage } from "../context/LanguageContext";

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
  const { t } = useLanguage();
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

  function getTranslatedEdu(edu: string): string {
    switch (edu) {
      case "High School": return t("edu_high_school");
      case "Technical": return t("edu_technical");
      case "Bachelor's": return t("edu_bachelors");
      case "Master's": return t("edu_masters");
      case "Doctorate": return t("edu_doctorate");
      default: return edu;
    }
  }

  function getTranslatedStage(value: string): string {
    switch (value) {
      case "new": return t("stage_new");
      case "reviewed": return t("stage_reviewed");
      case "phone_screen": return t("stage_phone_screen");
      case "interview": return t("stage_interview");
      case "offer": return t("stage_offer");
      case "hired": return t("stage_hired");
      case "rejected": return t("stage_rejected");
      default: return value;
    }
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
          <label className="filter-label">{t("aiSemanticSearch")}</label>
          <div className="filter-semantic-input-group">
            <input
              type="text"
              className="filter-search"
              placeholder={t("semanticSearchPlaceholder")}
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
              {isSearchingSemantic ? t("searching") : t("search")}
            </button>
            {semanticQuery && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSemanticInput("");
                  onClearSemanticSearch?.();
                }}
              >
                {t("clear")}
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
          placeholder={t("searchGeneralPlaceholder")}
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
      </div>

      {/* Experience */}
      <div className="filter-group">
        <label className="filter-label">{t("experienceYrs")}</label>
        <div className="filter-range">
          <input
            type="number"
            className="filter-input-sm"
            placeholder={t("minPlaceholder")}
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
            placeholder={t("maxPlaceholder")}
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
        <label className="filter-label">{t("educationLabel")}</label>
        <div className="filter-chips">
          {EDUCATION_OPTIONS.map((edu) => (
            <button
              key={edu}
              className={`filter-chip ${filters.educationLevels.includes(edu) ? "filter-chip--active" : ""}`}
              onClick={() => update({ educationLevels: toggleArrayItem(filters.educationLevels, edu) })}
            >
              {getTranslatedEdu(edu)}
            </button>
          ))}
        </div>
      </div>

      {/* Stage */}
      <div className="filter-group">
        <label className="filter-label">{t("stageLabel")}</label>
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
              {getTranslatedStage(s.value)}
            </button>
          ))}
        </div>
      </div>

      {/* Score */}
      {showScoreFilter && (
        <div className="filter-group">
          <label className="filter-label">{t("scoreLabel")}</label>
          <div className="filter-range">
            <input
              type="number"
              className="filter-input-sm"
              placeholder={t("minPlaceholder")}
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
              placeholder={t("maxPlaceholder")}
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
          {t("clearFilters")}
        </button>
      )}
    </div>
  );
}

