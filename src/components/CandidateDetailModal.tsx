import { useState, useEffect, useCallback } from "react";
import {
  DocumentRow,
  CandidateScoreRow,
  CandidateNoteRow,
  PipelineStage,
  PIPELINE_STAGES,
  getStageMeta,
} from "../lib/supabase";

import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport, anonymizeAvatar } from "../lib/anonymize";
import PdfViewerModal from "./PdfViewerModal";
import ScoreRing from "./ScoreRing";

interface Props {
  candidate: DocumentRow;
  score: CandidateScoreRow | null;
  photoUrl: string | null;
  notes: CandidateNoteRow[];
  onClose: () => void;
  onStageChange: (candidateId: string, stage: PipelineStage) => void;
  onAddNote: (candidateId: string, content: string) => Promise<CandidateNoteRow | null>;
  onDeleteNote: (noteId: string, candidateId: string) => void;
  getSignedUrl: (storagePath: string) => Promise<string>;
  onFetchNotes: (candidateId: string) => void;
  blindScreening?: boolean;
  initialShowResume?: boolean;
}

export default function CandidateDetailModal({
  candidate,
  score,
  photoUrl,
  notes,
  onClose,
  onStageChange,
  onAddNote,
  onDeleteNote,
  getSignedUrl,
  onFetchNotes,
  blindScreening = false,
  initialShowResume = false,
}: Props) {
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  const [showResumeSplit, setShowResumeSplit] = useState(initialShowResume);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingPdfUrl, setLoadingPdfUrl] = useState(false);

  const fetchPdfUrl = useCallback(async () => {
    if (signedUrl) return;
    try {
      setLoadingPdfUrl(true);
      const url = await getSignedUrl(candidate.storage_path);
      setSignedUrl(url);
    } catch (err) {
      console.error("Failed to load PDF resume url:", err);
    } finally {
      setLoadingPdfUrl(false);
    }
  }, [candidate.storage_path, getSignedUrl, signedUrl]);

  useEffect(() => {
    if (showResumeSplit) {
      fetchPdfUrl();
    }
  }, [showResumeSplit, fetchPdfUrl]);

  // Load URL on mount if initialShowResume is true
  useEffect(() => {
    if (initialShowResume) {
      setShowResumeSplit(true);
      fetchPdfUrl();
    }
  }, [initialShowResume, fetchPdfUrl]);

  // Reset signed URL when candidate ID changes
  useEffect(() => {
    setSignedUrl(null);
  }, [candidate.id]);

  const handleToggleResume = () => {
    setShowResumeSplit((prev) => !prev);
  };
  const campos = candidate.campos;
  const meta = getStageMeta(candidate.stage);
  const skills = campos?.skills ?? [];

  // Fetch notes when modal opens
  useEffect(() => {
    onFetchNotes(candidate.id);
  }, [candidate.id, onFetchNotes]);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleAddNote() {
    if (!noteText.trim()) return;
    setAddingNote(true);
    await onAddNote(candidate.id, noteText.trim());
    setNoteText("");
    setAddingNote(false);
  }

  return (
    <div className="detail-overlay" onClick={onClose}>
      <div className={`detail-modal ${showResumeSplit ? "detail-modal--resume-only" : ""}`} onClick={(e) => e.stopPropagation()}>
        <button className="detail-close" onClick={onClose} title="Close">
          ✕
        </button>

        <div className="detail-modal-layout">
          {!showResumeSplit && (
            <div className="detail-modal-info-pane">
              {/* Header */}
              <div className="detail-header">
                <div className="detail-photo">
                  {photoUrl && !blindScreening ? (
                    <img src={photoUrl} alt={blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)} />
                  ) : (
                    <div className="detail-photo-empty">
                      <span>{anonymizeAvatar(candidate.id)}</span>
                    </div>
                  )}
                </div>
                <div className="detail-header-info">
                  <h2>{blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)}</h2>
                  <div className="detail-contact">
                    {campos?.email && <span>✉ {blindScreening ? anonymizeEmail() : campos.email}</span>}
                    {campos?.phone && <span>☎ {blindScreening ? anonymizePhone() : campos.phone}</span>}
                    {campos?.passport && <span>🪪 {blindScreening ? anonymizePassport() : campos.passport}</span>}
                    {!blindScreening && campos?.age != null && <span>{campos.age} yrs old</span>}
                  </div>
                  <div className="detail-meta-row">
                    {campos?.yearsExperience != null && (
                      <span className="detail-meta-chip">{campos.yearsExperience} yrs experience</span>
                    )}
                    {campos?.educationLevel && (
                      <span className="detail-meta-chip">{campos.educationLevel}</span>
                    )}
                  </div>
                </div>
              </div>

              {candidate.status === "error" && (
                <div className="auth-error" style={{ margin: "16px 0", wordBreak: "break-word" }}>
                  <strong>Error processing resume:</strong>
                  <p style={{ marginTop: "4px", fontSize: "0.85rem" }}>
                    {candidate.error_message || "An unknown error occurred during AI analysis."}
                  </p>
                </div>
              )}

              {/* Stage selector */}
              <div className="detail-stage-section">
                <label className="detail-label">Pipeline Stage</label>
                <div className="detail-stage-pills">
                  {PIPELINE_STAGES.map((s) => (
                    <button
                      key={s.value}
                      className={`stage-pill ${candidate.stage === s.value ? "stage-pill--active" : ""}`}
                      style={{
                        "--pill-color": s.color,
                        borderColor: candidate.stage === s.value ? s.color : undefined,
                        background: candidate.stage === s.value ? `${s.color}22` : undefined,
                        color: candidate.stage === s.value ? s.color : undefined,
                      } as React.CSSProperties}
                      onClick={() => onStageChange(candidate.id, s.value)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skills */}
              {skills.length > 0 && (
                <div className="detail-section">
                  <label className="detail-label">Skills</label>
                  <div className="habilidades-tags">
                    {skills.map((h, i) => (
                      <span key={`${h}-${i}`} className="skill-tag">
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary */}
              {campos?.summary && (
                <div className="detail-section">
                  <label className="detail-label">Summary</label>
                  <p className="detail-text">{campos.summary}</p>
                </div>
              )}

              {/* Score breakdown */}
              {score?.status === "done" && score.score != null && (
                <div className="detail-section">
                  <label className="detail-label">AI Score</label>
                  <div className="detail-score-header" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <ScoreRing score={score.score} size="lg" />
                    <span className="detail-score-label">/100</span>
                  </div>
                  {score.strengths && (
                    <p className="detail-score-item strengths">✓ {score.strengths}</p>
                  )}
                  {score.flags && score.flags.toLowerCase() !== "none" && (
                    <p className="detail-score-item flags">⚠ {score.flags}</p>
                  )}
                  {score.reasoning && (
                    <p className="detail-score-item detail-text-muted">{score.reasoning}</p>
                  )}
                </div>
              )}

              {/* Notes */}
              <div className="detail-section">
                <label className="detail-label">Notes ({notes.length})</label>
                <div className="note-form">
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add a note about this candidate…"
                    rows={2}
                  />
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleAddNote}
                    disabled={addingNote || !noteText.trim()}
                  >
                    {addingNote ? "Adding…" : "Add Note"}
                  </button>
                </div>
                {notes.length > 0 && (
                  <div className="notes-list">
                    {notes.map((note) => (
                      <div key={note.id} className="note-item">
                        <p className="note-content">{note.content}</p>
                        <div className="note-footer">
                          <span className="note-date">
                            {new Date(note.created_at).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <button
                            className="note-delete"
                            onClick={() => onDeleteNote(note.id, candidate.id)}
                            title="Delete note"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="detail-footer">
                <button
                  className="btn btn-ghost"
                  onClick={handleToggleResume}
                >
                  View full resume →
                </button>
                <span
                  className="stage-badge-inline"
                  style={{ color: meta.color, borderColor: meta.color }}
                >
                  {meta.label}
                </span>
              </div>
            </div>
          )}

          {showResumeSplit && (
            <div className="detail-modal-pdf-pane">
              {loadingPdfUrl ? (
                <div className="pdf-loading">Loading resume…</div>
              ) : signedUrl ? (
                <PdfViewerModal
                  candidate={candidate}
                  score={score}
                  signedUrl={signedUrl}
                  blindScreening={blindScreening}
                  onClose={() => setShowResumeSplit(false)}
                  inline={true}
                />
              ) : (
                <div className="pdf-error">Failed to load resume.</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
