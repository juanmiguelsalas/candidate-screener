import { useState } from "react";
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
  const { t } = useLanguage();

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
    <div className="batch-bar">
      <span className="batch-bar-count">
        {t("selectedCount", { count })}
      </span>

      <span className="batch-bar-divider" />

      <div className="batch-bar-actions">
        {/* Stage change dropdown */}
        <div style={{ position: "relative" }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowStageMenu((v) => !v)}
          >
            {t("stageAction")}
          </button>
          {showStageMenu && (
            <div
              style={{
                position: "absolute",
                bottom: "100%",
                left: 0,
                marginBottom: 6,
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                padding: "4px 0",
                minWidth: 150,
                boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                zIndex: 100,
              }}
            >
              {PIPELINE_STAGES.map((s) => (
                <button
                  key={s.value}
                  className="btn btn-ghost btn-sm"
                  style={{
                    width: "100%",
                    justifyContent: "flex-start",
                    borderRadius: 0,
                    color: s.color,
                    padding: "8px 14px",
                  }}
                  onClick={() => {
                    onStageChange(s.value);
                    setShowStageMenu(false);
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: s.color,
                      display: "inline-block",
                      marginRight: 8,
                    }}
                  />
                  {getTranslatedStage(s.value)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Score dropdown */}
        {onScore && (
          <div style={{ position: "relative" }}>
            <button
              className="btn btn-accent btn-sm"
              onClick={() => setShowScoreMenu((v) => !v)}
            >
              {t("scoreAction")}
            </button>
            {showScoreMenu && (
              <div
                style={{
                  position: "absolute",
                  bottom: "100%",
                  left: 0,
                  marginBottom: 6,
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                  padding: "4px 0",
                  minWidth: 170,
                  boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                  zIndex: 100,
                }}
              >
                <button
                  className="btn btn-ghost btn-sm"
                  style={{
                    width: "100%",
                    justifyContent: "flex-start",
                    borderRadius: 0,
                    padding: "8px 14px",
                    border: "none",
                  }}
                  onClick={() => {
                    onScore(false);
                    setShowScoreMenu(false);
                  }}
                >
                  {t("scoreUnscoredOnly")}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{
                    width: "100%",
                    justifyContent: "flex-start",
                    borderRadius: 0,
                    padding: "8px 14px",
                    border: "none",
                  }}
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
          className="btn btn-ghost btn-sm"
          onClick={onDelete}
          style={{ color: "var(--danger)" }}
        >
          {t("deleteAction")}
        </button>
      </div>

      <button className="batch-bar-close" onClick={onClear} title={t("clearSelection")}>
        ✕
      </button>
    </div>
  );
}

