import { useState } from "react";
import { JobProfileRow, DocumentRow, PIPELINE_STAGES, getStageMeta, PipelineStage } from "../lib/supabase";
import { UseCandidatesReturn, SortField, SortDir } from "../hooks/useCandidates";
import { UseBatchSelectionReturn } from "../hooks/useBatchSelection";
import { exportCandidatesCsv } from "../lib/exportCsv";
import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport } from "../lib/anonymize";
import CandidateDetailModal from "./CandidateDetailModal";
import BatchActionBar from "./BatchActionBar";
import ScoreRing from "./ScoreRing";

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

  if (loading) return <p className="empty-state">Loading candidates…</p>;
  if (sortedCandidates.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon">{selectedOnly ? "⭐" : "📄"}</span>
        <span className="empty-state-title">
          {selectedOnly ? "No candidates selected yet" : "No resumes uploaded yet"}
        </span>
        <span className="empty-state-sub">
          {selectedOnly
            ? "Star candidates from the main view to see them here."
            : "Drop your first PDF in the upload area to get started."}
        </span>
      </div>
    );
  }

  const candidateIds = sortedCandidates.map((c) => c.id);
  const allChecked = batch.isAllChecked(candidateIds);
  const someChecked = batch.isSomeChecked(candidateIds);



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
    if (!confirm(`Delete ${candidates.length} candidate(s)? This cannot be undone.`)) return;
    candidates.forEach((c) => remove(c, true));
    batch.clearAll();
  }

  function handleBatchScore(force: boolean) {
    if (onScore) {
      onScore(force);
      batch.clearAll();
    }
  }

  function SortHeader({ field, children }: { field: SortField; children: React.ReactNode }) {
    const active = sortField === field;
    return (
      <th
        className="th-sortable"
        onClick={() => onSort?.(field)}
        title={`Sort by ${field}`}
      >
        {children}
        {active && (
          <span className="sort-arrow">{sortDir === "asc" ? " ▲" : " ▼"}</span>
        )}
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
                  title="Select all"
                  aria-label="Select all candidates"
                />
              </th>
              <th className="col-num">#</th>
              <SortHeader field="name">Candidate</SortHeader>
              <th className="col-contact">Contact</th>
              <SortHeader field="experience">Exp.</SortHeader>
              <th className="col-edu">Education</th>
              <th>Skills</th>
              <SortHeader field="stage">Stage</SortHeader>
              {jobOpening && <SortHeader field="score">Score</SortHeader>}
              <th>Status</th>
              <th>Notes</th>
              <th title="Select">★</th>
              <th></th>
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
                <tr key={c.id} className={`${c.selected ? "row-selected" : ""} ${isChecked ? "row-selected" : ""}`}>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      className="table-checkbox"
                      checked={isChecked}
                      onChange={() => batch.toggleOne(c.id)}
                      aria-label={`Select ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                    />
                  </td>
                  <td className="col-num">{i + 1}</td>
                  <td className="col-name" onClick={() => setDetailCandidate(c)} style={{ cursor: "pointer" }}>
                    <strong>{blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}</strong>
                    {score?.status === "done" && score.reasoning && (
                      <p className="tabla-justificacion">{score.reasoning}</p>
                    )}
                    {semanticResults?.[c.id] && (
                      <div className="semantic-badge semantic-badge--table" title={semanticResults[c.id].reason}>
                        <span className="semantic-badge-score">AI Match: {semanticResults[c.id].relevance}/5</span>
                        <span className="semantic-badge-reason-inline"> — {semanticResults[c.id].reason}</span>
                      </div>
                    )}
                  </td>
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
                      ? `${c.campos.yearsExperience} yrs`
                      : "—"}
                  </td>
                  <td className="col-edu">{c.campos?.educationLevel || "—"}</td>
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
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  {jobOpening && (
                    <td className="col-puntaje">
                      <div style={{ display: "flex", justifyContent: "center" }}>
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
                      title={`${noteCount} note(s) — click to view`}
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
                      title={c.selected ? "Deselect" : "Select"}
                      aria-label={c.selected ? "Remove from selected" : "Add to selected"}
                    >
                      {c.selected ? "★" : "☆"}
                    </button>
                  </td>
                  <td className="col-actions">
                    <button
                      className="tabla-btn-ver"
                      onClick={() => {
                        setDetailCandidate(c);
                        setDetailInitialShowResume(true);
                      }}
                      title="View resume"
                      aria-label={`View resume of ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                    >
                      View resume
                    </button>
                    <button
                      className="tabla-btn-del"
                      onClick={() => remove(c)}
                      title="Delete candidate"
                      aria-label={`Delete ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                    >
                      ✕
                    </button>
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

      {detailCandidate && (
        <CandidateDetailModal
          candidate={detailCandidate}
          score={jobOpening ? scores[detailCandidate.id] ?? null : null}
          photoUrl={photos[detailCandidate.id] ?? null}
          notes={notes[detailCandidate.id] ?? []}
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
