import { useRef, useState } from "react";
import { supabase, JobProfileRow, type Session } from "../lib/supabase";
import { extractPdfWithAudit, generateThumbnail, ObjectError } from "../lib/pdfText";
import { computeSha256Hex, extractEmailsFromText, type DuplicateReason } from "../lib/duplicates";
import { useLanguage } from "../context/LanguageContext";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const MAX_BATCH_SIZE = 50;

export interface UploadProgress {
  name: string;
  phase: string;
  index: number;
  total: number;
}

export interface FailedUpload {
  file: File;
  fileName: string;
  error: string;
  phase: string;
}

export interface PendingDuplicate {
  file: File;
  fileName: string;
  fileHash: string;
  text: string;
  thumb: Blob | null;
  existingId: string;
  existingName: string;
  existingVersion: number;
  reason: DuplicateReason;
}

export type DuplicateResolution = "replace" | "skip";

export function useUpload(
  session: Session | null,
  jobOpening: JobProfileRow | null,
  existingFileNames: string[],
  onUploaded?: () => void
) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [failedUploads, setFailedUploads] = useState<FailedUpload[]>([]);
  const [skippedDuplicates, setSkippedDuplicates] = useState<string[]>([]);
  const [pendingDuplicates, setPendingDuplicates] = useState<PendingDuplicate[]>([]);
  const [includeTravelData, setIncludeTravelData] = useState(false);
  
  const { t, language } = useLanguage();

  async function handleUpload(files: File[], customExistingFileNames?: string[]) {
    if (!session || !jobOpening) return;
    const finalExisting = customExistingFileNames ?? existingFileNames;
    // H-1 fix: removed duplicate unreachable `if (!session) return` that was here
    const pdfs = Array.from(files).filter((f) => f.type === "application/pdf");
    if (pdfs.length === 0) {
      setUploadError(t("uploadFileLimitError"));
      return;
    }

    // Reject batches that are too large
    if (pdfs.length > MAX_BATCH_SIZE) {
      setUploadError(t("tooManyFilesLimitError", { max: MAX_BATCH_SIZE }));
      return;
    }

    // Reject oversized files before any processing
    const oversized = pdfs.filter((f) => f.size > MAX_FILE_SIZE);
    if (oversized.length > 0) {
      setUploadError(
        t("fileSizeLimitError", { name: oversized.map((f) => f.name).join(", ") })
      );
      return;
    }
    setUploading(true);
    setUploadError(null);
    setSkippedDuplicates([]);
    const userId = session.user.id;
    const newFailed: FailedUpload[] = [];
    const newSkipped: string[] = [];
    const newPending: PendingDuplicate[] = [];

    for (let i = 0; i < pdfs.length; i++) {
      const file = pdfs[i];

      const progress = (phase: string) => setUploadProgress({
        name: file.name,
        phase,
        index: i + 1,
        total: pdfs.length,
      });

      try {
        const fileBuffer = await file.arrayBuffer();
        const fileHash = await computeSha256Hex(fileBuffer.slice(0));

        progress(t("extractingText"));
        const { text, securityFlags, ocrUsed } = await extractPdfWithAudit(
          fileBuffer.slice(0),
          {
            onOcrProgress: (page, total) =>
              progress(`OCR (${page}/${total})...`),
          }
        );
        const extractedEmails = extractEmailsFromText(text);

        // Check content/email/filename duplicates against DB
        const dupRes = await fetch("/api/documents/check-duplicate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            job_profile_id: jobOpening.id,
            file_hash: fileHash,
            file_name: file.name,
            emails: extractedEmails,
          }),
        });

        if (dupRes.ok) {
          const dupJson = (await dupRes.json()) as {
            duplicate?: {
              id: string;
              file_name: string;
              cv_version?: number | null;
              campos?: { fullName?: string | null } | null;
            } | null;
            reason?: DuplicateReason | null;
          };

          if (dupJson.duplicate && dupJson.reason) {
            progress(t("generatingThumbnail"));
            const thumb = await generateThumbnail(fileBuffer.slice(0));
            newPending.push({
              file,
              fileName: file.name,
              fileHash,
              text,
              thumb,
              existingId: dupJson.duplicate.id,
              existingName:
                dupJson.duplicate.campos?.fullName || dupJson.duplicate.file_name,
              existingVersion: dupJson.duplicate.cv_version ?? 1,
              reason: dupJson.reason,
            });
            continue;
          }
        } else if (finalExisting.includes(file.name)) {
          newSkipped.push(t("duplicateFileSkip", { name: file.name }));
          continue;
        }

        const uuid = crypto.randomUUID();
        const storagePath = `${userId}/${uuid}.pdf`;
        const thumbPath = `${userId}/${uuid}_thumb.jpg`;

        progress(t("generatingThumbnail"));
        const thumb = await generateThumbnail(fileBuffer.slice(0));
        if (process.env.NODE_ENV !== 'production') console.log('[upload] Thumbnail result:', thumb ? `Blob ${thumb.size} bytes` : 'null');

        progress(t("uploadingPdf"));
        const { error: upErr } = await supabase.storage.from("pdfs").upload(storagePath, file, {
          contentType: "application/pdf",
        });
        if (upErr) throw new Error(`Storage: ${upErr.message}`);

        let thumbnailPath: string | null = null;
        if (thumb) {
          const { error: thumbUpErr } = await supabase.storage.from("pdfs").upload(thumbPath, thumb, { contentType: "image/jpeg" });
          if (thumbUpErr) {
            console.error('[upload] Thumbnail upload failed:', thumbUpErr.message);
          } else {
            thumbnailPath = thumbPath;
            if (process.env.NODE_ENV !== 'production') console.log('[upload] Thumbnail uploaded to:', thumbPath);
          }
        } else {
          if (process.env.NODE_ENV !== 'production') console.warn('[upload] No thumbnail generated — skipping upload');
        }

        progress(t("creatingRecord"));
        const { data: doc, error: insErr } = await supabase.from("documents").insert({
          user_id: userId,
          file_name: file.name,
          storage_path: storagePath,
          thumbnail_path: thumbnailPath,
          status: "processing",
          job_profile_id: jobOpening.id,
          file_hash: fileHash,
          cv_version: 1,
          security_flags: securityFlags,
          ocr_used: ocrUsed,
        }).select().single();
        if (insErr) {
          const orphanKeys = [storagePath, thumbnailPath].filter((p): p is string => Boolean(p));
          if (orphanKeys.length > 0) {
            await supabase.storage.from("pdfs").remove(orphanKeys).catch(() => {});
          }
          throw new Error(`DB insert: ${insErr.message}`);
        }

        progress(t("analyzingResume"));
        const { error: fnErr } = await supabase.functions.invoke("classify-document", {
          body: { document_id: doc.id, text, lang: language, include_travel_data: includeTravelData },
        });
        if (fnErr) {
          const { error: updErr } = await supabase.from("documents").update({
            status: "error",
            error_message: fnErr.message,
          }).eq("id", doc.id);
          if (updErr) {
            console.error("[useUpload] Failed to mark document error:", updErr.message);
          }
          newFailed.push({ file, fileName: file.name, error: fnErr.message, phase: t("errorProcessing") });
          onUploaded?.();
          continue;
        }
        // Refresh after each file so the card shows campos immediately
        onUploaded?.();
      } catch (err: unknown) {
        let msg: string;
        let phase = "Unknown";
        if (err instanceof ObjectError) {
          msg = err.message;
          phase = t("errorTextExtraction");
        } else if (err instanceof Error) {
          msg = err.message;
          if (msg.startsWith("Storage:")) phase = t("errorUpload");
          else if (msg.startsWith("DB insert:")) phase = t("errorDatabase");
          else phase = t("errorProcessing");
        } else {
          msg = "Unknown error";
        }
        newFailed.push({ file, fileName: file.name, error: msg, phase });
        // Note: per-file error detail is tracked in newFailed / UploadIssuesPanel.
        // A summary string is set at the end of the batch (below) to avoid
        // overwriting each failure with only the last file's error message.
      }
    }


    setFailedUploads((prev) => [...prev, ...newFailed]);
    setSkippedDuplicates(newSkipped);
    if (newPending.length > 0) {
      setPendingDuplicates((prev) => [...prev, ...newPending]);
    }

    // Set a single summary error (or clear it) after all files are processed
    if (newFailed.length > 0) {
      setUploadError(
        newFailed.length === 1
          ? `"${newFailed[0].fileName}" failed — see details below.`
          : `${newFailed.length} file(s) failed to upload — see details below.`
      );
    } else {
      setUploadError(null);
    }

    setUploading(false);
    setUploadProgress(null);
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    // L-8 fix: no need to pass existingFileNames explicitly; handleUpload reads it via closure
    if (e.target.files) handleUpload(Array.from(e.target.files));
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    // L-8 fix: same as above
    if (e.dataTransfer.files) handleUpload(Array.from(e.dataTransfer.files));
  }

  async function retryUpload(index: number) {
    const failed = failedUploads[index];
    if (!failed) return;
    setFailedUploads((prev) => prev.filter((_, i) => i !== index));
    await handleUpload([failed.file], existingFileNames);
  }

  async function retryAll() {
    const files = failedUploads.map((f) => f.file);
    setFailedUploads([]);
    await handleUpload(files, existingFileNames);
  }

  function dismissFailed(index: number) {
    setFailedUploads((prev) => prev.filter((_, i) => i !== index));
  }

  function clearFailed() {
    setFailedUploads([]);
  }

  function clearSkipped() {
    setSkippedDuplicates([]);
  }

  /** Replace an existing candidate's CV with a new version or skip it. */
  async function resolveDuplicate(index: number, action: DuplicateResolution) {
    const item = pendingDuplicates[index];
    if (!item || !session) {
      return;
    }

    setPendingDuplicates((prev) => prev.filter((p) => p !== item));

    if (action === "skip") {
      setSkippedDuplicates((prev) => [
        ...prev,
        t("duplicateFileSkip", { name: item.fileName }),
      ]);
      return;
    }

    setUploading(true);
    try {
      const userId = session.user.id;
      const uuid = crypto.randomUUID();
      const storagePath = `${userId}/${uuid}.pdf`;
      const thumbPath = `${userId}/${uuid}_thumb.jpg`;

      const { error: upErr } = await supabase.storage.from("pdfs").upload(storagePath, item.file, {
        contentType: "application/pdf",
      });
      if (upErr) {
        throw new Error(`Storage: ${upErr.message}`);
      }

      let thumbnailPath: string | null = null;
      if (item.thumb) {
        const { error: thumbUpErr } = await supabase.storage.from("pdfs").upload(thumbPath, item.thumb, {
          contentType: "image/jpeg",
        });
        if (!thumbUpErr) {
          thumbnailPath = thumbPath;
        }
      }

      const replaceRes = await fetch("/api/documents/replace-version", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_id: item.existingId,
          file_name: item.fileName,
          storage_path: storagePath,
          thumbnail_path: thumbnailPath,
          file_hash: item.fileHash,
        }),
      });

      if (!replaceRes.ok) {
        const orphanKeys = [storagePath, thumbnailPath].filter((p): p is string => Boolean(p));
        if (orphanKeys.length > 0) {
          await supabase.storage.from("pdfs").remove(orphanKeys).catch(() => {});
        }
        const errJson = (await replaceRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || "Failed to replace CV version");
      }

      const { error: fnErr } = await supabase.functions.invoke("classify-document", {
        body: { document_id: item.existingId, text: item.text, lang: language, include_travel_data: includeTravelData },
      });

      if (fnErr) {
        const { error: updErr } = await supabase.from("documents").update({
          status: "error",
          error_message: fnErr.message,
        }).eq("id", item.existingId);
        if (updErr) {
          console.error("[useUpload] Failed to mark replacement error:", updErr.message);
        }
        setFailedUploads((prev) => [
          ...prev,
          { file: item.file, fileName: item.fileName, error: fnErr.message, phase: t("errorProcessing") },
        ]);
        setUploadError(`"${item.fileName}" failed — see details below.`);
      }
      onUploaded?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update CV version";
      setFailedUploads((prev) => [
        ...prev,
        { file: item.file, fileName: item.fileName, error: msg, phase: t("errorUpload") },
      ]);
    } finally {
      setUploading(false);
    }
  }

  return {
    uploading,
    uploadProgress,
    uploadError,
    isDragOver,
    setIsDragOver,
    fileInputRef,
    failedUploads,
    skippedDuplicates,
    pendingDuplicates,
    includeTravelData,
    setIncludeTravelData,
    handleUpload,
    handleFileInput,
    handleDrop,
    retryUpload,
    retryAll,
    dismissFailed,
    clearFailed,
    clearSkipped,
    resolveDuplicate,
  };
}
