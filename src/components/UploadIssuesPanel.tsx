import { useState } from "react";
import { FailedUpload, PendingDuplicate, DuplicateResolution } from "../hooks/useUpload";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  failedUploads: FailedUpload[];
  skippedDuplicates: string[];
  pendingDuplicates?: PendingDuplicate[];
  retryUpload: (index: number) => void;
  retryAll: () => void;
  dismissFailed: (index: number) => void;
  clearFailed: () => void;
  clearSkipped: () => void;
  resolveDuplicate?: (index: number, action: DuplicateResolution) => void;
}

export default function UploadIssuesPanel({
  failedUploads,
  skippedDuplicates,
  pendingDuplicates = [],
  retryUpload,
  retryAll,
  dismissFailed,
  clearFailed,
  clearSkipped,
  resolveDuplicate,
}: Props) {
  const { t } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);

  const hasIssues =
    failedUploads.length > 0 ||
    skippedDuplicates.length > 0 ||
    pendingDuplicates.length > 0;
  if (!hasIssues) return null;

  return (
    <div className="upload-issues">
      <button
        className="upload-issues-header"
        onClick={() => setCollapsed((v) => !v)}
      >
        <span className="upload-issues-title">
          {t("uploadIssuesTitle", {
            count:
              failedUploads.length +
              skippedDuplicates.length +
              pendingDuplicates.length,
          })}
        </span>
        <span className="upload-issues-chevron">{collapsed ? "▶" : "▼"}</span>
      </button>

      {!collapsed && (
        <div className="upload-issues-body">
          {/* Failed uploads */}
          {failedUploads.length > 0 && (
            <div className="upload-issues-section">
              <div className="upload-issues-section-header">
                <span className="upload-issues-section-title">
                  {t("uploadFailedSection", { count: failedUploads.length })}
                </span>
                <div className="upload-issues-section-actions">
                  <button className="btn btn-ghost btn-sm" onClick={retryAll}>
                    {t("uploadRetryAll")}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={clearFailed}>
                    {t("uploadDismissAll")}
                  </button>
                </div>
              </div>
              <ul className="upload-issues-list">
                {failedUploads.map((f, i) => (
                  <li key={`${f.fileName}-${i}`} className="upload-issue-item upload-issue-item--failed">
                    <div className="upload-issue-info">
                      <span className="upload-issue-name">{f.fileName}</span>
                      <span className="upload-issue-error">{f.error}</span>
                    </div>
                    <div className="upload-issue-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => retryUpload(i)}
                        title={t("uploadRetryOneTitle")}
                        aria-label={t("uploadRetryOneTitle")}
                      >
                        ↻
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => dismissFailed(i)}
                        title={t("uploadDismissTitle")}
                        aria-label={t("uploadDismissTitle")}
                      >
                        ✕
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Pending duplicates with version update option */}
          {pendingDuplicates.length > 0 && resolveDuplicate && (
            <div className="upload-issues-section">
              <div className="upload-issues-section-header">
                <span className="upload-issues-section-title">
                  {t("duplicateDetectedSection", { count: pendingDuplicates.length })}
                </span>
              </div>
              <ul className="upload-issues-list">
                {pendingDuplicates.map((dup, i) => (
                  <li key={`${dup.existingId}-${i}`} className="upload-issue-item upload-issue-item--skipped">
                    <div className="upload-issue-info">
                      <span className="upload-issue-name">{dup.fileName}</span>
                      <span className="upload-issue-error">
                        {t("duplicateMatchInfo", {
                          name: dup.existingName,
                          reason: dup.reason,
                          version: dup.existingVersion + 1,
                        })}
                      </span>
                    </div>
                    <div className="upload-issue-actions">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => resolveDuplicate(i, "replace")}
                      >
                        {t("updateCvVersion", { version: dup.existingVersion + 1 })}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => resolveDuplicate(i, "skip")}
                      >
                        {t("skipBtn")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Skipped duplicates */}
          {skippedDuplicates.length > 0 && (
            <div className="upload-issues-section">
              <div className="upload-issues-section-header">
                <span className="upload-issues-section-title">
                  {t("uploadDuplicatesSkipped", { count: skippedDuplicates.length })}
                </span>
                <button className="btn btn-ghost btn-sm" onClick={clearSkipped}>
                  {t("uploadDismissAll")}
                </button>
              </div>
              <ul className="upload-issues-list">
                {skippedDuplicates.map((name, i) => (
                  <li key={`dup-${name}-${i}`} className="upload-issue-item upload-issue-item--skipped">
                    <div className="upload-issue-info">
                      <span className="upload-issue-name">{name}</span>
                      <span className="upload-issue-error">{t("uploadAlreadyUploaded")}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
