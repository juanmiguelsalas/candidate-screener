import { useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, JobProfileRow } from "../lib/supabase";
import { extractPdfText, generateThumbnail, ObjectError } from "../lib/pdfText";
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

    for (let i = 0; i < pdfs.length; i++) {
      const file = pdfs[i];

      // Duplicate detection by filename
      if (finalExisting.includes(file.name)) {
        newSkipped.push(t("duplicateFileSkip", { name: file.name }));
        continue;
      }

      const progress = (phase: string) => setUploadProgress({
        name: file.name,
        phase,
        index: i + 1,
        total: pdfs.length,
      });

      try {
        const fileBuffer = await file.arrayBuffer();
        const uuid = crypto.randomUUID();
        const storagePath = `${userId}/${uuid}.pdf`;
        const thumbPath = `${userId}/${uuid}_thumb.jpg`;

        progress(t("extractingText"));
        const text = await extractPdfText(fileBuffer.slice(0));

        progress(t("generatingThumbnail"));
        const thumb = await generateThumbnail(fileBuffer.slice(0));
        if (import.meta.env.DEV) console.log('[upload] Thumbnail result:', thumb ? `Blob ${thumb.size} bytes` : 'null');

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
            if (import.meta.env.DEV) console.log('[upload] Thumbnail uploaded to:', thumbPath);
          }
        } else {
          if (import.meta.env.DEV) console.warn('[upload] No thumbnail generated — skipping upload');
        }

        progress(t("creatingRecord"));
        const { data: doc, error: insErr } = await supabase.from("documents").insert({
          user_id: userId,
          file_name: file.name,
          storage_path: storagePath,
          thumbnail_path: thumbnailPath,
          status: "processing",
          job_profile_id: jobOpening.id,
        }).select().single();
        if (insErr) throw new Error(`DB insert: ${insErr.message}`);

        progress(t("analyzingResume"));
        const { error: fnErr } = await supabase.functions.invoke("classify-document", {
          body: { document_id: doc.id, text, lang: language },
        });
        if (fnErr) {
          await supabase.from("documents").update({
            status: "error",
            error_message: fnErr.message,
            thumbnail_path: null
          }).eq("id", doc.id);
          // H-3 fix: only remove thumbnailPath if it was actually uploaded successfully
          const pathsToClean: string[] = [storagePath];
          if (thumbnailPath) pathsToClean.push(thumbnailPath);
          await supabase.storage.from("pdfs").remove(pathsToClean);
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

  return {
    uploading,
    uploadProgress,
    uploadError,
    isDragOver,
    setIsDragOver,
    fileInputRef,
    failedUploads,
    skippedDuplicates,
    handleUpload,
    handleFileInput,
    handleDrop,
    retryUpload,
    retryAll,
    dismissFailed,
    clearFailed,
    clearSkipped,
  };
}
