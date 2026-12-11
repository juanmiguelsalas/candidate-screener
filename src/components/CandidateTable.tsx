import { useState } from "react";
import { JobProfileRow, DocumentRow, PIPELINE_STAGES, getStageMeta, PipelineStage } from "../lib/supabase";
import { UseCandidatesReturn, SortField, SortDir } from "../hooks/useCandidates";
import { UseBatchSelectionReturn } from "../hooks/useBatchSelection";
import { exportCandidatesCsv } from "../lib/exportCsv";
import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport } from "../lib/anonymize";
import CandidateDetailModal from "./CandidateDetailModal";
import BatchActionBar from "./BatchActionBar";
import ConfirmModal from "./ConfirmModal";
import ScoreRing from "./ScoreRing";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidates: UseCandidatesReturn;
  batch: UseBatchSelectionReturn;
  jobOpening: JobProfileRow | null;
  selectedOnly: boolean;
  sortField?: SortField;
  sortDir?: SortDir;
  onSort?: (field: SortField) => void;
  blindScreening?: boolean;
  onCompare?: () => void;
  semanticResults?: Record<string, import("../hooks/useSemanticSearch").SemanticSearchResult> | null;
  onScore?: (force: boolean) => void;
}

export default function CandidateTable({
  candidates: {
    loading,
    sortedCandidates,
    scores,
    notes,
    noteCounts,
    photos,
    toggleSelection,
    updateStage,
    fetchNotes,
    addNote,
    deleteNote,
    remove,
    requestRemove,
    getSignedUrl,
    updateHumanOverride,
  },
  batch,
  jobOpening,
  selectedOnly,
  sortField = "date",
  sortDir = "desc",
  onSort,
  blindScreening = false,
  onCompare,
  semanticResults,
  onScore,
}: Props) {
  const [detailCandidate, setDetailCandidate] = useState<DocumentRow | null>(null);
  const [detailInitialShowResume, setDetailInitialShowResume] = useState(false);
  const [pendingBatchDelete, setPendingBatchDelete] = useState<DocumentRow[] | null>(null);
  const { t } = useLanguage();

  if (loading) return <p className="empty-state">{t("loadingCandidates")}</p>;
  if (sortedCandidates.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon">{selectedOnly ? "⭐" : "📄"}</span>
        <span className="empty-state-title">
          {selectedOnly ? t("noCandidatesSelected") : t("noResumesUploaded")}
        </span>
        <span className="empty-state-sub">
          {selectedOnly
            ? t("starCandidatesTip")
            : t("dropPdfsTip")}
        </span>
      </div>
    );
  }

  const candidateIds = sortedCandidates.map((c) => c.id);
  const allChecked = batch.isAllChecked(candidateIds);
  const someChecked = batch.isSomeChecked(candidateIds);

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

  function handleBatchStageChange(stage: PipelineStage) {
    batch.checkedIds.forEach((id) => updateStage(id, stage));
    batch.clearAll();
  }

  function handleBatchToggleStar() {
    const candidates = sortedCandidates.filter((c) => batch.checkedIds.has(c.id));
    candidates.forEach((c) => toggleSelection(c));
    batch.clearAll();
  }

  function handleBatchExportCsv() {
    const candidates = sortedCandidates.filter((c) => batch.checkedIds.has(c.id));
    exportCandidatesCsv(candidates, scores, jobOpening?.titulo ?? null, blindScreening);
  }

  function handleBatchDelete() {
    const candidates = sortedCandidates.filter((c) => batch.checkedIds.has(c.id));
    if (candidates.length === 0) return;
    setPendingBatchDelete(candidates);
  }

  function confirmBatchDelete() {
    if (!pendingBatchDelete) return;
    pendingBatchDelete.forEach((c) => remove(c));
    batch.clearAll();
    setPendingBatchDelete(null);
  }

  function handleBatchScore(force: boolean) {
    if (onScore) {
      onScore(force);
      batch.clearAll();
    }
  }

  function SortHeader({ field, children, className = "" }: { field: SortField; children: React.ReactNode; className?: string }) {
    const active = sortField === field;
    const ariaSort = active ? (sortDir === "asc" ? "ascending" : "descending") : "none";
    return (
      <th className={`th-sortable ${className}`} aria-sort={ariaSort}>
        <button
          type="button"
          className="th-sort-btn"
          onClick={() => onSort?.(field)}
          title={`${t("sortBy")} ${field}`}
        >
          {children}
          {active && (
            <span className="sort-arrow">{sortDir === "asc" ? " ▲" : " ▼"}</span>
          )}
        </button>
      </th>
    );
  }

  return (
    <>
      <div className="table-wrapper">
        <table className="candidates-table">
          <thead>
            <tr>
              <th className="col-check">
                <input
                  type="checkbox"
                  className={`table-checkbox ${someChecked ? "table-checkbox--indeterminate" : ""}`}
                  checked={allChecked}
                  onChange={() => batch.toggleAll(candidateIds)}
                  title={t("selectAllCandidatesLabel")}
                  aria-label={t("selectAllCandidatesLabel")}
                />
              </th>
              <SortHeader field="name" className="col-name">{t("colCandidate")}</SortHeader>
              <th className="col-num">#</th>
              <th className="col-contact">{t("contactHeader")}</th>
              <SortHeader field="experience" className="col-exp">{t("colExperience")}</SortHeader>
              <th className="col-edu">{t("colEducation")}</th>
              <th className="col-skills">{t("colSkills")}</th>
              <SortHeader field="stage" className="col-stage">{t("colStage")}</SortHeader>
              {jobOpening && <SortHeader field="score" className="col-puntaje">{t("colFitScore")}</SortHeader>}
              <th className="col-status">{t("colStatus")}</th>
              <th className="col-notes">{t("notesHeader")}</th>
              <th className="col-star" title="Select">★</th>
              <th className="col-actions"></th>
            </tr>
          </thead>
          <tbody>
            {sortedCandidates.map((c, i) => {
              const score = jobOpening ? scores[c.id] : null;
              const skills = c.campos?.skills ?? [];
              const stageMeta = getStageMeta(c.stage);
              const noteCount = noteCounts[c.id] ?? 0;
              const isChecked = batch.checkedIds.has(c.id);

              return (
                <tr key={c.id} className={`${c.selected ? "row-starred" : ""} ${isChecked ? "row-selected" : ""}`}>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      className="table-checkbox"
                      checked={isChecked}
                      onChange={() => batch.toggleOne(c.id)}
                      aria-label={`Select ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                    />
                  </td>
                  <td className="col-name">
                    <button
                      type="button"
                      className="table-name-btn"
                      onClick={() => setDetailCandidate(c)}
                    >
                      <strong>{blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}</strong>
                    </button>
                    {score?.status === "done" && score.reasoning && (
                      <p className="tabla-justificacion">{score.reasoning}</p>
                    )}
                    {semanticResults?.[c.id] && (
                      <div className="semantic-badge semantic-badge--table" title={semanticResults[c.id].reason}>
                        <span className="semantic-badge-score">{t("aiMatchBadge", { score: semanticResults[c.id].relevance })}</span>
                        <span className="semantic-badge-reason-inline"> — {semanticResults[c.id].reason}</span>
                      </div>
                    )}
                  </td>
                  <td className="col-num">{i + 1}</td>
                  <td className="col-contact">
                    {c.campos?.email && <div>{blindScreening ? anonymizeEmail() : c.campos.email}</div>}
                    {c.campos?.phone && (
                      <div className="text-muted">{blindScreening ? anonymizePhone() : c.campos.phone}</div>
                    )}
                    {c.campos?.passport && (
                      <div className="text-muted">🪪 {blindScreening ? anonymizePassport() : c.campos.passport}</div>
                    )}
                  </td>
                  <td className="col-exp">
                    {c.campos?.yearsExperience != null
                      ? c.campos.yearsExperience === 0
                        ? t("noExperience")
                        : `${c.campos.yearsExperience} ${c.campos.yearsExperience === 1 ? t("yearSuffix") : t("yearsSuffix")}`
                      : "—"}
                  </td>
                  <td className="col-edu">{c.campos?.educationLevel ? getTranslatedEdu(c.campos.educationLevel) : "—"}</td>
                  <td className="col-skills">
                    <div className="habilidades-tags">
                      {skills.slice(0, 3).map((h, idx) => (
                        <span key={`${h}-${idx}`} className="skill-tag">{h}</span>
                      ))}
                      {skills.length > 3 && (
                        <span className="skill-tag skill-tag--extra">
                          +{skills.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="col-stage">
                    <select
                      className="stage-select"
                      value={c.stage}
                      onChange={(e) => updateStage(c.id, e.target.value as PipelineStage)}
                      style={{ color: stageMeta.color, borderColor: stageMeta.color }}
                      aria-label={`Stage for ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                    >
                      {PIPELINE_STAGES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {getTranslatedStage(s.value)}
                        </option>
                      ))}
                    </select>
                    {(c.security_flags?.length ?? 0) > 0 && (
                      <span
                        title={(c.security_flags ?? []).map((f) => f.detail).join("; ")}
                        style={{ marginLeft: 6, color: "#ef4444", fontSize: "0.78rem", fontWeight: 600 }}
                      >
                        ⚠ {c.security_flags?.length ?? 0}
                      </span>
                    )}
                    {c.ocr_used && (
                      <span style={{ marginLeft: 4, color: "#64748b", fontSize: "0.75rem" }}>
                        OCR
                      </span>
                    )}
                  </td>
                  {jobOpening && (
                    <td className="col-puntaje">
                      <div className="table-score-cell">
                        {score?.status === "done" && score.score !== null ? (
                          <ScoreRing score={score.score} size="sm" />
                        ) : score?.status === "processing" ? (
                          <ScoreRing score={null} size="sm" status="processing" />
                        ) : (
                          "—"
                        )}
                      </div>
                    </td>
                  )}
                  <td className="col-status">
                    <span className={`status-dot status--${c.status}`} title={c.status} />
                  </td>
                  <td className="col-notes">
                    <button
                      className="notes-count-btn"
                      onClick={() => setDetailCandidate(c)}
                      title={t("notesTooltip", { count: noteCount })}
                      aria-label={`${noteCount} notes for ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                    >
                      📝 {noteCount}
                    </button>
                  </td>
                  <td className="col-star">
                    <button
                      id={`star-table-${c.id}`}
                      className="estrella-btn"
                      onClick={() => toggleSelection(c)}
                      title={c.selected ? t("deselectTooltip") : t("selectTooltip")}
                      aria-label={c.selected ? "Remove from selected" : "Add to selected"}
                    >
                      {c.selected ? "★" : "☆"}
                    </button>
                  </td>
                  <td className="col-actions">
                    <div className="table-actions-group">
                      <button
                        className="tabla-btn-ver"
                        onClick={() => {
                          setDetailCandidate(c);
                          setDetailInitialShowResume(true);
                        }}
                        title={t("viewResumeBtn")}
                        aria-label={`View resume of ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                      >
                        {t("viewResumeBtn")}
                      </button>
                      <button
                        className="tabla-btn-del"
                        onClick={() => requestRemove(c)}
                        title={t("deleteCandidateTooltip")}
                        aria-label={`Delete ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                      >
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

        </table>
      </div>

      <BatchActionBar
        count={batch.checkedIds.size}
        onStageChange={handleBatchStageChange}
        onToggleStar={handleBatchToggleStar}
        onExportCsv={handleBatchExportCsv}
        onDelete={handleBatchDelete}
        onClear={batch.clearAll}
        onCompare={onCompare}
        onScore={onScore ? handleBatchScore : undefined}
      />

      {/* Batch delete confirmation modal */}
      {pendingBatchDelete && (
        <ConfirmModal
          title={t("deleteCandidatesTitle")}
          message={t("deleteCandidatesConfirm", { count: pendingBatchDelete.length })}
          confirmLabel={t("deleteAction")}
          cancelLabel={t("cancelEditBtn")}
          danger
          onConfirm={confirmBatchDelete}
          onCancel={() => setPendingBatchDelete(null)}
        />
      )}

      {detailCandidate && (
        <CandidateDetailModal
          candidate={detailCandidate}
          score={jobOpening ? scores[detailCandidate.id] ?? null : null}
          photoUrl={photos[detailCandidate.id] ?? null}
          notes={notes[detailCandidate.id] ?? []}
          jobTitle={jobOpening?.titulo}
          jobCriteria={jobOpening?.scorecard_criteria}
          onClose={() => {
            setDetailCandidate(null);
            setDetailInitialShowResume(false);
          }}
          onStageChange={(id, stage) => {
            updateStage(id, stage);
            setDetailCandidate((prev) => prev ? { ...prev, stage } : null);
          }}
          onAddNote={addNote}
          onDeleteNote={deleteNote}
          getSignedUrl={getSignedUrl}
          onFetchNotes={fetchNotes}
          blindScreening={blindScreening}
          initialShowResume={detailInitialShowResume}
          onUpdateHumanOverride={updateHumanOverride}
        />
      )}
    </>
  );
}
