import { useState } from "react";
import { JobProfileRow } from "../lib/supabase";
import { UploadProgress, FailedUpload } from "../hooks/useUpload";
import UploadIssuesPanel from "./UploadIssuesPanel";

interface Props {
  // Upload
  uploading: boolean;
  uploadProgress: UploadProgress | null;
  uploadError: string | null;
  isDragOver: boolean;
  setIsDragOver: (v: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleDrop: (e: React.DragEvent) => void;
  failedUploads: FailedUpload[];
  skippedDuplicates: string[];
  retryUpload: (index: number) => void;
  retryAll: () => void;
  dismissFailed: (index: number) => void;
  clearFailed: () => void;
  clearSkipped: () => void;

  // Job Openings
  jobOpenings: JobProfileRow[];
  jobOpening: JobProfileRow | null;
  setJobOpening: (v: JobProfileRow | null) => void;
  showNewJobOpeningForm: boolean;
  setShowNewJobOpeningForm: (v: boolean) => void;
  newJobTitle: string;
  setNewJobTitle: (v: string) => void;
  newJobRequirements: string;
  setNewJobRequirements: (v: string) => void;
  creatingJob: boolean;
  jobError: string | null;
  jobListError: string | null;
  deletingJobId: string | null;
  editingJobId: string | null;
  setEditingJobId: (v: string | null) => void;
  editJobTitle: string;
  setEditJobTitle: (v: string) => void;
  editJobRequirements: string;
  setEditJobRequirements: (v: string) => void;
  savingJob: boolean;
  editJobError: string | null;
  handleCreateJob: (e: React.FormEvent) => void;
  handleDeleteJob: (v: JobProfileRow) => void;
  startEditJob: (v: JobProfileRow) => void;
  handleSaveEditJob: (e: React.FormEvent) => void;

  closeSidebarOnMobile: () => void;

  userRole: "admin" | "recruiter" | null;
  currentUserId: string;
  onManageUsersClick: () => void;
}

export default function Sidebar({
  uploading,
  uploadProgress,
  uploadError,
  isDragOver,
  setIsDragOver,
  fileInputRef,
  handleFileInput,
  handleDrop,
  failedUploads,
  skippedDuplicates,
  retryUpload,
  retryAll,
  dismissFailed,
  clearFailed,
  clearSkipped,
  jobOpenings,
  jobOpening,
  setJobOpening,
  showNewJobOpeningForm,
  setShowNewJobOpeningForm,
  newJobTitle,
  setNewJobTitle,
  newJobRequirements,
  setNewJobRequirements,
  creatingJob,
  jobError,
  jobListError,
  deletingJobId,
  editingJobId,
  setEditingJobId,
  editJobTitle,
  setEditJobTitle,
  editJobRequirements,
  setEditJobRequirements,
  savingJob,
  editJobError,
  handleCreateJob,
  handleDeleteJob,
  startEditJob,
  handleSaveEditJob,
  closeSidebarOnMobile,
  userRole,
  currentUserId,
  onManageUsersClick,
}: Props) {
  const [consentGiven, setConsentGiven] = useState(false);

  return (
    <>
      <section className="sidebar-section">
        <h2 className="sidebar-title">Upload Resumes</h2>
        <div id="upload-zone"
          className={`upload-zone ${isDragOver ? "upload-zone--drag" : ""} ${uploading ? "upload-zone--uploading" : ""} ${!jobOpening ? "upload-zone--disabled" : ""}`}
          onClick={() => {
            if (jobOpening && !consentGiven) {
              alert("You must confirm candidate consent before uploading resumes.");
              return;
            }
            if (!uploading && jobOpening) fileInputRef.current?.click();
          }}
          onDragOver={(e) => { e.preventDefault(); if (jobOpening) setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            if (jobOpening && !consentGiven) {
              e.preventDefault();
              alert("You must confirm candidate consent before uploading resumes.");
              return;
            }
            if (jobOpening) handleDrop(e);
          }}
          tabIndex={jobOpening ? 0 : -1}
          role="button"
          aria-label="Upload PDF resumes"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (jobOpening && !consentGiven) {
                alert("You must confirm candidate consent before uploading resumes.");
                return;
              }
              if (!uploading && jobOpening) fileInputRef.current?.click();
            }
          }}
        >
          <input ref={fileInputRef as React.RefObject<HTMLInputElement>} type="file" accept=".pdf,application/pdf" multiple
            style={{ display: "none" }} onChange={handleFileInput} id="file-input" disabled={!jobOpening} />
          {uploading && uploadProgress ? (
            <div className="upload-progress">
              <div className="upload-spinner" />
              <p className="upload-filename">{uploadProgress.name}</p>
              <p className="upload-phase">{uploadProgress.phase}</p>
              {uploadProgress.total > 1 && (
                <p className="upload-count">{uploadProgress.index} / {uploadProgress.total}</p>
              )}
            </div>
          ) : !jobOpening ? (
            <div className="upload-idle">
              <span className="upload-icon" style={{ animation: "none" }}>🔒</span>
              <p className="upload-text-desktop">Select a job opening</p>
              <p className="upload-text-touch">Select a job opening</p>
              <p className="upload-sub">to upload resumes</p>
            </div>
          ) : (
            <div className="upload-idle">
              <span className="upload-icon">⬆</span>
              <p className="upload-text-desktop">Drop PDFs here</p>
              <p className="upload-text-touch">Tap to upload PDFs</p>
              <p className="upload-sub">or click to select</p>
            </div>
          )}
        </div>
        {uploadError && <p className="upload-error">{uploadError}</p>}

        {jobOpening && (
          <>
            <div className="consent-checkbox-wrapper" style={{ marginTop: "12px", marginBottom: "8px" }}>
              <label style={{ display: "flex", gap: "8px", fontSize: "0.8rem", cursor: "pointer", color: "var(--text-muted)", alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  style={{ marginTop: "2px" }}
                  id="consent-checkbox"
                />
                <span>I confirm that candidate consent was obtained to process their personal data and files.</span>
              </label>
            </div>

            <p className="retention-notice" style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "8px", marginBottom: "16px", lineHeight: "1.4", padding: "8px", background: "rgba(255,255,255,0.02)", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.05)" }}>
              ℹ️ <strong>Data Retention Policy:</strong> Candidates' data (profiles, CVs, and AI scores) is automatically purged 6 months after upload, in compliance with GDPR guidelines.
            </p>
          </>
        )}

        <UploadIssuesPanel
          failedUploads={failedUploads}
          skippedDuplicates={skippedDuplicates}
          retryUpload={retryUpload}
          retryAll={retryAll}
          dismissFailed={dismissFailed}
          clearFailed={clearFailed}
          clearSkipped={clearSkipped}
        />
      </section>

      <section className="sidebar-section">
        <div className="sidebar-section-header">
          <h2 className="sidebar-title">Job Openings</h2>
          <button id="new-opening-btn" className="btn btn-ghost btn-sm"
            onClick={() => setShowNewJobOpeningForm(!showNewJobOpeningForm)}>
            {showNewJobOpeningForm ? "✕" : "+ New"}
          </button>
        </div>

        {showNewJobOpeningForm && (
          <form className="new-job-form" onSubmit={handleCreateJob} id="new-job-form">
            <input id="job-title-input" type="text" placeholder="Job title"
              value={newJobTitle} onChange={(e) => setNewJobTitle(e.target.value)} required />
            <textarea id="job-requirements-input" placeholder="Requirements: minimum experience, skills, education…"
              value={newJobRequirements} onChange={(e) => setNewJobRequirements(e.target.value)} rows={4}
              required />
            {jobError && <p className="form-error">{jobError}</p>}
            <button id="create-job-submit" type="submit" className="btn btn-primary btn-full"
              disabled={creatingJob}>
              {creatingJob ? "Creating…" : "Create opening"}
            </button>
          </form>
        )}

        {jobListError && <p className="upload-error">{jobListError}</p>}

        {jobOpenings.length === 0 ? (
          <p className="sidebar-empty">No job openings created yet.</p>
        ) : (
          <ul className="job-openings-list" id="job-openings-list">
            {jobOpenings.map((v) => (
              <li key={v.id}
                className={`job-item ${jobOpening?.id === v.id ? "job-item--active" : ""}`}>
                {editingJobId === v.id ? (
                  <form className="job-edit-form" onSubmit={handleSaveEditJob}>
                    <input type="text" value={editJobTitle}
                      onChange={(e) => setEditJobTitle(e.target.value)}
                      placeholder="Job title" required />
                    <textarea value={editJobRequirements}
                      onChange={(e) => setEditJobRequirements(e.target.value)}
                      placeholder="Requirements" rows={3} required />
                    {editJobError && <p className="form-error">{editJobError}</p>}
                    <div className="job-edit-actions">
                      <button type="submit" className="btn btn-primary btn-sm" disabled={savingJob}>
                        {savingJob ? "Saving…" : "Save"}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm"
                        onClick={() => setEditingJobId(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button className="job-title"
                      onClick={() => { setJobOpening(jobOpening?.id === v.id ? null : v); closeSidebarOnMobile(); }}
                      id={`job-${v.id}`}>
                      <span className="job-title-text" style={{ display: "block", fontWeight: 600 }}>{v.titulo}</span>
                      {v.profiles && (
                        <span className="job-creator" style={{ display: "block", fontSize: "0.75rem", opacity: 0.6, marginTop: "2px", textAlign: "left" }}>
                          by {v.profiles.name}
                        </span>
                      )}
                    </button>
                    {(userRole === "admin" || v.user_id === currentUserId) && (
                      <div className="job-item-actions">
                        <button className="job-edit" onClick={() => startEditJob(v)}
                          title="Edit job opening">
                          ✎
                        </button>
                        <button className="job-delete" onClick={() => handleDeleteJob(v)}
                          title="Delete job opening" disabled={deletingJobId === v.id}>
                          {deletingJobId === v.id ? "…" : "✕"}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {userRole === "admin" && (
        <section className="sidebar-section admin-section" style={{ marginTop: "auto", paddingTop: "1.5rem", borderTop: "1px solid var(--border)" }}>
          <h2 className="sidebar-title">Administration</h2>
          <button id="manage-users-btn" className="btn btn-outline btn-full" onClick={onManageUsersClick} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
            👥 Manage Users
          </button>
        </section>
      )}
    </>
  );
}
