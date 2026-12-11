import { useEffect, useState } from "react";
import type {
  ScorecardCriterion,
  ScorecardCriterionConfig,
  ScorecardRecommendation,
  ScorecardRow,
} from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";

const DEFAULT_CRITERIA = ["Technical", "Experience", "Communication", "Role Fit"];
const RATING_SCALE = [1, 2, 3, 4, 5];

interface Props {
  scorecards: ScorecardRow[];
  currentUserId: string;
  jobProfileId: string | null;
  jobCriteria?: ScorecardCriterionConfig[];
  saving: boolean;
  onSave: (params: {
    criteria: ScorecardCriterion[];
    recommendation: ScorecardRecommendation;
    summary: string;
  }) => Promise<boolean>;
}

/** Blind evaluation: peer ratings stay hidden until the current user submits theirs. */
export function isScorecardLocked(
  scorecards: ScorecardRow[],
  currentUserId: string
): boolean {
  return scorecards.length > 0 && !scorecards.some((s) => s.user_id === currentUserId);
}

/** Compute min/max spread across reviewer averages for calibration visibility. */
export function computeRatingSpread(scorecards: ScorecardRow[]): number | null {
  const cardAvgs: number[] = [];
  for (const sc of scorecards) {
    const valid = (sc.criteria ?? []).filter((c) => typeof c.rating === "number" && c.rating > 0);
    if (valid.length === 0) continue;
    const sum = valid.reduce((acc, c) => acc + c.rating, 0);
    cardAvgs.push(sum / valid.length);
  }
  if (cardAvgs.length < 2) {
    return null;
  }
  const spread = Math.max(...cardAvgs) - Math.min(...cardAvgs);
  return Math.round(spread * 10) / 10;
}

/** Compute average rating across all criteria of all submitted scorecards. */
export function computeAvgRating(scorecards: ScorecardRow[]): number | null {
  let sum = 0;
  let count = 0;
  for (const sc of scorecards) {
    for (const c of sc.criteria ?? []) {
      if (typeof c.rating === "number" && c.rating > 0) {
        sum += c.rating;
        count += 1;
      }
    }
  }
  if (count === 0) {
    return null;
  }
  return Math.round((sum / count) * 10) / 10;
}

export default function ScorecardPanel({
  scorecards,
  currentUserId,
  jobProfileId,
  jobCriteria,
  saving,
  onSave,
}: Props) {
  const { t } = useLanguage();
  const myCard = scorecards.find((s) => s.user_id === currentUserId);
  const configuredNames =
    jobCriteria && jobCriteria.length > 0
      ? jobCriteria.map((c) => c.name).filter(Boolean)
      : DEFAULT_CRITERIA;

  const [criteria, setCriteria] = useState<ScorecardCriterion[]>(() =>
    configuredNames.map((name) => ({ name, rating: 3 }))
  );
  const [recommendation, setRecommendation] = useState<ScorecardRecommendation>("yes");
  const [summary, setSummary] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (myCard) {
      setCriteria(
        myCard.criteria.length > 0
          ? myCard.criteria
          : configuredNames.map((name) => ({ name, rating: 3 }))
      );
      setRecommendation(myCard.overall_recommendation);
      setSummary(myCard.summary ?? "");
      return;
    }
    setCriteria(configuredNames.map((name) => ({ name, rating: 3 })));
    setRecommendation("yes");
    setSummary("");
  }, [myCard, jobProfileId]);

  if (!jobProfileId) {
    return <p className="detail-empty">{t("selectJobForScorecard")}</p>;
  }

  const blindLocked = isScorecardLocked(scorecards, currentUserId);
  const avg = blindLocked ? null : computeAvgRating(scorecards);
  const spread = blindLocked ? null : computeRatingSpread(scorecards);

  function setRating(index: number, rating: number) {
    setCriteria((prev) => prev.map((c, i) => (i === index ? { ...c, rating } : c)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await onSave({ criteria, recommendation, summary });
    if (ok) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    }
  }

  return (
    <div className="scorecard-panel">
      {blindLocked && (
        <div className="scorecard-summary-bar" style={{ background: "rgba(245,158,11,0.12)" }}>
          <span>
            Blind mode: {scorecards.length} peer evaluation(s) hidden until you submit yours.
          </span>
        </div>
      )}

      {avg != null && (
        <div className="scorecard-summary-bar">
          <span>
            {t("teamScorecardAvg")}: <strong>{avg} / 5</strong> ({scorecards.length})
            {spread != null && ` · Spread: ${spread}`}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="scorecard-form">
        {criteria.map((c, idx) => (
          <div key={c.name} className="scorecard-criterion-row">
            <span className="scorecard-criterion-name">{c.name}</span>
            <div className="scorecard-stars">
              {RATING_SCALE.map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`btn btn-sm ${c.rating >= val ? "btn-accent" : "btn-ghost"}`}
                  onClick={() => setRating(idx, val)}
                  aria-label={`${c.name}: ${val}`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        ))}

        <div className="scorecard-rec-row">
          <label className="detail-label">{t("recommendationLabel")}</label>
          <select
            className="input"
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value as ScorecardRecommendation)}
          >
            <option value="strong_yes">{t("recStrongYes")}</option>
            <option value="yes">{t("recYes")}</option>
            <option value="no">{t("recNo")}</option>
            <option value="strong_no">{t("recStrongNo")}</option>
          </select>
        </div>

        <textarea
          className="input note-input"
          rows={2}
          placeholder={t("scorecardSummaryPlaceholder")}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />

        <div className="scorecard-actions">
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? t("saving") : t("saveScorecard")}
          </button>
          {savedNotice && <span className="scorecard-saved">{t("savedLabel")}</span>}
        </div>
      </form>

      {!blindLocked && scorecards.length > 0 && (
        <div className="scorecard-list">
          <label className="detail-label">{t("submittedScorecards")}</label>
          {scorecards.map((sc) => (
            <div key={sc.id} className="note-item">
              <div className="note-meta">
                <span>{sc.profiles?.name || sc.profiles?.email || sc.user_id.slice(0, 8)}</span>
                <span>{sc.overall_recommendation.replace("_", " ").toUpperCase()}</span>
              </div>
              {sc.summary && <p className="note-content">{sc.summary}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
