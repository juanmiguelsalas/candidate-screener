import { useState } from "react";
import Link from "next/link";
import { JobProfileRow } from "../lib/supabase";
import { UploadProgress, FailedUpload, PendingDuplicate, DuplicateResolution } from "../hooks/useUpload";
import UploadIssuesPanel from "./UploadIssuesPanel";
import { useLanguage } from "../context/LanguageContext";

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
  pendingDuplicates?: PendingDuplicate[];
  retryUpload: (index: number) => void;
  retryAll: () => void;
  dismissFailed: (index: number) => void;
  clearFailed: () => void;
  clearSkipped: () => void;
  resolveDuplicate?: (index: number, action: DuplicateResolution) => void;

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
  newJobPublicApply: boolean;
  setNewJobPublicApply: (v: boolean) => void;
  newJobQuestions: string;
  setNewJobQuestions: (v: string) => void;
  newJobMustHave: string;
  setNewJobMustHave: (v: string) => void;
  newJobNiceToHave: string;
  setNewJobNiceToHave: (v: string) => void;
  newJobScorecardCriteria: string;
  setNewJobScorecardCriteria: (v: string) => void;
  newJobContextualScreening: boolean;
  setNewJobContextualScreening: (v: boolean) => void;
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
  editJobPublicApply: boolean;
  setEditJobPublicApply: (v: boolean) => void;
  editJobQuestions: string;
  setEditJobQuestions: (v: string) => void;
  editJobMustHave: string;
  setEditJobMustHave: (v: string) => void;
  editJobNiceToHave: string;
  setEditJobNiceToHave: (v: string) => void;
  editJobScorecardCriteria: string;
  setEditJobScorecardCriteria: (v: string) => void;
  editJobContextualScreening: boolean;
  setEditJobContextualScreening: (v: boolean) => void;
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

  includeTravelData?: boolean;
  setIncludeTravelData?: (v: boolean) => void;
  onOpenLegalModal?: (tab?: "privacy" | "terms" | "impressum" | "ai") => void;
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
  pendingDuplicates,
  retryUpload,
  retryAll,
  dismissFailed,
  clearFailed,
  clearSkipped,
  resolveDuplicate,
  jobOpenings,
  jobOpening,
  setJobOpening,
  showNewJobOpeningForm,
  setShowNewJobOpeningForm,
  newJobTitle,
  setNewJobTitle,
  newJobRequirements,
  setNewJobRequirements,
  newJobPublicApply,
  setNewJobPublicApply,
  newJobQuestions,
  setNewJobQuestions,
  newJobMustHave,
  setNewJobMustHave,
  newJobNiceToHave,
  setNewJobNiceToHave,
  newJobScorecardCriteria,
  setNewJobScorecardCriteria,
  newJobContextualScreening,
  setNewJobContextualScreening,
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
  editJobPublicApply,
  setEditJobPublicApply,
  editJobQuestions,
  setEditJobQuestions,
  editJobMustHave,
  setEditJobMustHave,
  editJobNiceToHave,
  setEditJobNiceToHave,
  editJobScorecardCriteria,
  setEditJobScorecardCriteria,
  editJobContextualScreening,
  setEditJobContextualScreening,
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
  includeTravelData,
  setIncludeTravelData,
  onOpenLegalModal,
}: Props) {
  const [consentGiven, setConsentGiven] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const { t } = useLanguage();

  async function handleCopyPublicLink(slug: string) {
    const url = `${window.location.origin}/apply/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <>
      <section className="sidebar-section">
        <h2 className="sidebar-title">{t("uploadResumes")}</h2>
        <div id="upload-zone"
          className={`upload-zone ${isDragOver ? "upload-zone--drag" : ""} ${uploading ? "upload-zone--uploading" : ""} ${!jobOpening ? "upload-zone--disabled" : ""}`}
          onClick={() => {
            if (jobOpening && !consentGiven) {
              setConsentError(true);
              return;
            }
            setConsentError(false);
            if (!uploading && jobOpening) fileInputRef.current?.click();
          }}
          onDragOver={(e) => { e.preventDefault(); if (jobOpening) setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            if (jobOpening && !consentGiven) {
              e.preventDefault();
              setConsentError(true);
              return;
            }
            setConsentError(false);
            if (jobOpening) handleDrop(e);
          }}
          tabIndex={jobOpening ? 0 : -1}
          role="button"
          aria-label={t("uploadDropZoneLabel")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (jobOpening && !consentGiven) {
                setConsentError(true);
                return;
              }
              setConsentError(false);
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
              <p className="upload-text-desktop">{t("selectJobOpeningToUpload")}</p>
              <p className="upload-text-touch">{t("selectJobOpeningToUpload")}</p>
              <p className="upload-sub">{t("toUploadResumes")}</p>
            </div>
          ) : (
            <div className="upload-idle">
              <span className="upload-icon">⬆</span>
              <p className="upload-text-desktop">{t("dropPdfsHere")}</p>
              <p className="upload-text-touch">{t("tapToUploadPdfs")}</p>
              <p className="upload-sub">{t("orClickToSelect")}</p>
            </div>
          )}
        </div>
        {uploadError && <p className="upload-error">{uploadError}</p>}
        {consentError && !consentGiven && (
          <p className="upload-error upload-error--spaced">
            {t("consentAlert")}
          </p>
        )}

        {jobOpening && (
          <>
            <div className="consent-checkbox-wrapper">
              <label className="sidebar-checkbox-label">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  id="consent-checkbox"
                />
                <span>{t("consentCheckbox")}</span>
              </label>
            </div>

            <div className="travel-checkbox-wrapper" title={t("travelDataNotice")}>
              <label className="sidebar-checkbox-label">
                <input
                  type="checkbox"
                  checked={includeTravelData ?? false}
                  onChange={(e) => setIncludeTravelData?.(e.target.checked)}
                  id="travel-data-checkbox"
                />
                <span>{t("travelDataCheckbox")}</span>
              </label>
            </div>

            <p className="retention-notice">
              ℹ️ <strong>{t("retentionNoticeTitle")}</strong> {t("retentionNoticeText")}
            </p>
          </>
        )}

        <UploadIssuesPanel
          failedUploads={failedUploads}
          skippedDuplicates={skippedDuplicates}
          pendingDuplicates={pendingDuplicates}
          retryUpload={retryUpload}
          retryAll={retryAll}
          dismissFailed={dismissFailed}
          clearFailed={clearFailed}
          clearSkipped={clearSkipped}
          resolveDuplicate={resolveDuplicate}
        />
      </section>

      <section className="sidebar-section">
        <div className="sidebar-section-header">
          <h2 className="sidebar-title">{t("jobOpenings")}</h2>
          <div className="sidebar-header-actions">
            <Link
              href="/apply"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-sm"
              title={t("openPublicPortalTitle")}
            >
              {t("publicPortalLink")} ↗
            </Link>
            <button id="new-opening-btn" className="btn btn-ghost btn-sm"
              onClick={() => setShowNewJobOpeningForm(!showNewJobOpeningForm)}>
              {showNewJobOpeningForm ? "✕" : t("newJobBtn")}
            </button>
          </div>
        </div>

        {showNewJobOpeningForm && (
          <form className="new-job-form" onSubmit={handleCreateJob} id="new-job-form">
            <input id="job-title-input" type="text" placeholder={t("jobTitlePlaceholder")}
              value={newJobTitle} onChange={(e) => setNewJobTitle(e.target.value)} required />
            <textarea id="job-requirements-input" placeholder={t("jobRequirementsPlaceholder")}
              value={newJobRequirements} onChange={(e) => setNewJobRequirements(e.target.value)} rows={4}
              required />
            <label className="sidebar-checkbox-label" style={{ margin: "0.4rem 0" }}>
              <input
                type="checkbox"
                checked={newJobPublicApply}
                onChange={(e) => setNewJobPublicApply(e.target.checked)}
              />
              <span>{t("publicPortalOptIn")}</span>
            </label>
            {newJobPublicApply && (
              <>
                <textarea
                  placeholder={t("screeningQuestionsPlaceholder")}
                  value={newJobQuestions}
                  onChange={(e) => setNewJobQuestions(e.target.value)}
                  rows={2}
                />
                <label className="sidebar-checkbox-label" style={{ margin: "0.35rem 0" }}>
                  <input
                    type="checkbox"
                    checked={newJobContextualScreening}
                    onChange={(e) => setNewJobContextualScreening(e.target.checked)}
                  />
                  <span>AI contextual follow-up questions (2 questions)</span>
                </label>
              </>
            )}
            <textarea
              placeholder="Must-have requirements (1 per line, optional)"
              value={newJobMustHave}
              onChange={(e) => setNewJobMustHave(e.target.value)}
              rows={2}
            />
            <textarea
              placeholder="Nice-to-have requirements (1 per line, optional)"
              value={newJobNiceToHave}
              onChange={(e) => setNewJobNiceToHave(e.target.value)}
              rows={2}
            />
            <input
              type="text"
              placeholder="Scorecard criteria (comma-separated, e.g. Coding, System Design)"
              value={newJobScorecardCriteria}
              onChange={(e) => setNewJobScorecardCriteria(e.target.value)}
            />
            {jobError && <p className="form-error">{jobError}</p>}
            <button id="create-job-submit" type="submit" className="btn btn-primary btn-full"
              disabled={creatingJob}>
              {creatingJob ? t("creatingJob") : t("createOpening")}
            </button>
          </form>
        )}

        {jobListError && <p className="upload-error">{jobListError}</p>}

        {jobOpenings.length === 0 ? (
          <p className="sidebar-empty">{t("noJobOpenings")}</p>
        ) : (
          <ul className="job-openings-list" id="job-openings-list">
            {jobOpenings.map((v) => (
              <li key={v.id}
                className={`job-item ${jobOpening?.id === v.id ? "job-item--active" : ""}`}>
                {editingJobId === v.id ? (
                  <form className="job-edit-form" onSubmit={handleSaveEditJob}>
                    <input type="text" value={editJobTitle}
                      onChange={(e) => setEditJobTitle(e.target.value)}
                      placeholder={t("jobTitlePlaceholder")} required />
                    <textarea value={editJobRequirements}
                      onChange={(e) => setEditJobRequirements(e.target.value)}
                      placeholder={t("jobRequirementsPlaceholder")} rows={3} required />
                    <label className="sidebar-checkbox-label" style={{ margin: "0.4rem 0" }}>
                      <input
                        type="checkbox"
                        checked={editJobPublicApply}
                        onChange={(e) => setEditJobPublicApply(e.target.checked)}
                      />
                      <span>{t("publicPortalOptIn")}</span>
                    </label>
                    {editJobPublicApply && (
                      <>
                        <textarea
                          placeholder={t("screeningQuestionsPlaceholder")}
                          value={editJobQuestions}
                          onChange={(e) => setEditJobQuestions(e.target.value)}
                          rows={2}
                        />
                        <label className="sidebar-checkbox-label" style={{ margin: "0.35rem 0" }}>
                          <input
                            type="checkbox"
                            checked={editJobContextualScreening}
                            onChange={(e) => setEditJobContextualScreening(e.target.checked)}
                          />
                          <span>AI contextual follow-up questions (2 questions)</span>
                        </label>
                      </>
                    )}
                    <textarea
                      placeholder="Must-have requirements (1 per line, optional)"
                      value={editJobMustHave}
                      onChange={(e) => setEditJobMustHave(e.target.value)}
                      rows={2}
                    />
                    <textarea
                      placeholder="Nice-to-have requirements (1 per line, optional)"
                      value={editJobNiceToHave}
                      onChange={(e) => setEditJobNiceToHave(e.target.value)}
                      rows={2}
                    />
                    <input
                      type="text"
                      placeholder="Scorecard criteria (comma-separated)"
                      value={editJobScorecardCriteria}
                      onChange={(e) => setEditJobScorecardCriteria(e.target.value)}
                    />
                    {editJobError && <p className="form-error">{editJobError}</p>}
                    <div className="job-edit-actions">
                      <button type="submit" className="btn btn-primary btn-sm" disabled={savingJob}>
                        {savingJob ? t("saving") : t("save")}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm"
                        onClick={() => setEditingJobId(null)}>{t("cancel")}</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button className="job-title"
                      onClick={() => { setJobOpening(jobOpening?.id === v.id ? null : v); closeSidebarOnMobile(); }}
                      id={`job-${v.id}`}>
                      <span className="job-title-row">
                        <span className="job-title-text">{v.titulo}</span>
                        {v.is_public_apply && (
                          <span className="job-public-badge">{t("publicBadge")}</span>
                        )}
                      </span>
                      {v.profiles && (
                        <span className="job-creator">
                          {t("byCreator")} {v.profiles.name}
                        </span>
                      )}
                    </button>
                    {(userRole === "admin" || v.user_id === currentUserId) && (
                      <div className="job-item-actions">
                        {v.is_public_apply && v.public_slug && (
                          <button
                            type="button"
                            className="job-edit"
                            onClick={() => handleCopyPublicLink(v.public_slug ?? "")}
                            title={t("copyPublicLinkTitle")}
                            aria-label={t("copyPublicLinkTitle")}
                          >
                            {copiedSlug === v.public_slug ? "✓" : "🔗"}
                          </button>
                        )}
                        <button type="button" className="job-edit" onClick={() => startEditJob(v)}
                          title={t("editJobTitleTooltip")} aria-label={t("editJobTitleTooltip")}>
                          ✎
                        </button>
                        <button type="button" className="job-delete" onClick={() => handleDeleteJob(v)}
                          title={t("deleteJobTitleTooltip")} aria-label={t("deleteJobTitleTooltip")} disabled={deletingJobId === v.id}>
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
        <section className="sidebar-section admin-section">
          <h2 className="sidebar-title">{t("administration")}</h2>
          <button id="manage-users-btn" className="btn btn-outline btn-full admin-manage-btn" onClick={onManageUsersClick}>
            👥 {t("manageUsers")}
          </button>
        </section>
      )}

      <section className={`sidebar-section legal-section ${userRole === "admin" ? "legal-section--with-admin" : ""}`}>
        <button
          className="btn btn-ghost btn-sm btn-full legal-footer-btn"
          onClick={() => onOpenLegalModal?.("privacy")}
          id="open-legal-center-btn"
        >
          ⚖️ {t("legalFooterLink")}
        </button>
      </section>
    </>
  );
}

