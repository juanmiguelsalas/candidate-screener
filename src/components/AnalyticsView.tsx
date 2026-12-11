import { useEffect, useMemo, useState } from "react";
import {
  supabase,
  type CandidateScoreRow,
  type DocumentRow,
  type JobProfileRow,
  type StageEventRow,
} from "../lib/supabase";
import { computeFunnelMetrics } from "../lib/analytics";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidates: DocumentRow[];
  scores: Record<string, CandidateScoreRow>;
  jobOpening: JobProfileRow;
}

export default function AnalyticsView({ candidates, scores, jobOpening }: Props) {
  const { t } = useLanguage();
  const [events, setEvents] = useState<StageEventRow[]>([]);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const candidateIdsKey = useMemo(
    () => candidates.map((c) => c.id).sort().join(","),
    [candidates]
  );

  useEffect(() => {
    let active = true;
    const ids = candidateIdsKey ? candidateIdsKey.split(",") : [];
    if (ids.length === 0) {
      setEvents([]);
      setEventsError(null);
      return;
    }
    setEventsError(null);
    supabase
      .from("candidate_stage_events")
      .select("*")
      .in("candidate_id", ids)
      .then(
        ({ data, error }) => {
          if (!active) return;
          if (error) {
            console.error("[AnalyticsView] Failed to load stage events:", error.message);
            setEventsError("Failed to load stage history.");
            return;
          }
          setEvents((data as StageEventRow[]) ?? []);
        },
        (err) => {
          if (!active) return;
          console.error("[AnalyticsView] Failed to load stage events:", err);
          setEventsError("Failed to load stage history.");
        }
      );
    return () => {
      active = false;
    };
  }, [candidateIdsKey]);

  const metrics = useMemo(
    () => computeFunnelMetrics(candidates, scores, events),
    [candidates, scores, events]
  );

  const maxCount = Math.max(1, ...metrics.stages.map((s) => s.count));

  return (
    <section className="analytics-view">
      <div className="analytics-header">
        <h2>{t("analyticsTitle")} — {jobOpening.titulo}</h2>
      </div>

      <div className="analytics-kpi-grid">
        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">{t("totalCandidatesLabel")}</span>
          <strong className="analytics-kpi-value">{metrics.totalCandidates}</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">{t("shortlistedLabel")}</span>
          <strong className="analytics-kpi-value">{metrics.shortlistedCount}</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">{t("hiredLabel")}</span>
          <strong className="analytics-kpi-value">{metrics.hiredCount}</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">{t("rejectedLabel")}</span>
          <strong className="analytics-kpi-value">{metrics.rejectedCount}</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="analytics-kpi-label">{t("avgAiScoreLabel")}</span>
          <strong className="analytics-kpi-value">
            {metrics.avgScore != null ? `${metrics.avgScore}/100` : "—"}
          </strong>
        </div>
      </div>

      <div className="analytics-funnel-card">
        <h3>{t("funnelByStageTitle")}</h3>
        <div className="analytics-funnel-list">
          {metrics.stages.map((st) => {
            const widthPct = Math.round((st.count / maxCount) * 100);
            return (
              <div key={st.stage} className="analytics-funnel-row">
                <div className="analytics-funnel-meta">
                  <span style={{ color: st.color, fontWeight: 600 }}>{st.label}</span>
                  <span>
                    {st.count}
                    {st.conversionPct != null ? ` (${st.conversionPct}%)` : ""}
                    {st.avgHoursInStage != null ? ` · ~${st.avgHoursInStage}h` : ""}
                  </span>
                </div>
                <div className="analytics-funnel-track">
                  <div
                    className="analytics-funnel-fill"
                    style={{ width: `${widthPct}%`, backgroundColor: st.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
