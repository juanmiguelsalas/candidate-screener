import { useEffect, useRef, useState } from "react";
import { PipelineStage, PIPELINE_STAGES } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  count: number;
  onStageChange: (stage: PipelineStage) => void;
  onToggleStar: () => void;
  onExportCsv: () => void;
  onDelete: () => void;
  onClear: () => void;
  onCompare?: () => void;
  onScore?: (force: boolean) => void;
}

export default function BatchActionBar({
  count,
  onStageChange,
  onToggleStar,
  onExportCsv,
  onDelete,
  onClear,
  onCompare,
  onScore,
}: Props) {
  const [showStageMenu, setShowStageMenu] = useState(false);
  const [showScoreMenu, setShowScoreMenu] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const { t } = useLanguage();

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setShowStageMenu(false);
        setShowScoreMenu(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowStageMenu(false);
        setShowScoreMenu(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  if (count === 0) return null;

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

  return (
    <div className="batch-bar" ref={barRef}>
      <span className="batch-bar-count">
        {t("selectedCount", { count })}
      </span>

      <span className="batch-bar-divider" />

      <div className="batch-bar-actions">
        {/* Stage change dropdown */}
        <div className="batch-dropdown-anchor">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setShowStageMenu((v) => !v);
              setShowScoreMenu(false);
            }}
          >
            {t("stageAction")}
          </button>
          {showStageMenu && (
            <div className="batch-dropdown-menu">
              {PIPELINE_STAGES.map((s) => (
                <button
                  key={s.value}
                  className="btn btn-ghost btn-sm batch-dropdown-item"
                  style={{ color: s.color }}
                  onClick={() => {
                    onStageChange(s.value);
                    setShowStageMenu(false);
                  }}
                >
                  <span
                    className="batch-stage-dot"
                    style={{ background: s.color }}
                  />
                  {getTranslatedStage(s.value)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Score dropdown */}
        {onScore && (
          <div className="batch-dropdown-anchor">
            <button
              className="btn btn-accent btn-sm"
              onClick={() => {
                setShowScoreMenu((v) => !v);
                setShowStageMenu(false);
              }}
            >
              {t("scoreAction")}
            </button>
            {showScoreMenu && (
              <div className="batch-dropdown-menu batch-dropdown-menu--wide">
                <button
                  className="btn btn-ghost btn-sm batch-dropdown-item"
                  onClick={() => {
                    onScore(false);
                    setShowScoreMenu(false);
                  }}
                >
                  {t("scoreUnscoredOnly")}
                </button>
                <button
                  className="btn btn-ghost btn-sm batch-dropdown-item"
                  onClick={() => {
                    onScore(true);
                    setShowScoreMenu(false);
                  }}
                >
                  {t("forceReScore")}
                </button>
              </div>
            )}
          </div>
        )}

        <button className="btn btn-ghost btn-sm" onClick={onToggleStar}>
          {t("toggleStarAction")}
        </button>

        {onCompare && count >= 2 && count <= 4 && (
          <button className="btn btn-accent btn-sm" onClick={onCompare}>
            {t("compareAction")}
          </button>
        )}

        <button className="btn btn-ghost btn-sm" onClick={onExportCsv}>
          {t("exportAction")}
        </button>

        <button
          className="btn btn-ghost btn-sm batch-delete-btn"
          onClick={onDelete}
        >
          {t("deleteAction")}
        </button>
      </div>

      <button type="button" className="batch-bar-close" onClick={onClear} title={t("clearSelection")} aria-label={t("clearSelection")}>
        ✕
      </button>
    </div>
  );
}

