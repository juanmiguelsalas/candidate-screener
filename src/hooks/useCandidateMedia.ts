import { useState, useEffect, useCallback, useRef } from "react";
import { supabase, CandidateMediaRow, mapCandidateMediaRow } from "../lib/supabase";

export interface UseCandidateMediaReturn {
  mediaItems: CandidateMediaRow[];
  mediaUrls: Record<string, string>;
  loading: boolean;
  uploading: boolean;
  uploadError: string | null;
  uploadMedia: (files: FileList | File[]) => Promise<boolean>;
  deleteMedia: (item: CandidateMediaRow) => Promise<boolean>;
  setAsProfilePhoto: (item: CandidateMediaRow) => Promise<boolean>;
  refetchMedia: () => Promise<void>;
}

const MAX_PHOTO_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50MB

export function useCandidateMedia(candidateId: string | null, userId: string | null): UseCandidateMediaReturn {
  const [mediaItems, setMediaItems] = useState<CandidateMediaRow[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const urlsRef = useRef<Record<string, string>>({});
  const activeCandidateRef = useRef<string | null | undefined>(undefined);
  activeCandidateRef.current = candidateId;

  const fetchMedia = useCallback(async () => {
    const targetCandidateId = candidateId;
    if (!targetCandidateId) {
      setMediaItems([]);
      urlsRef.current = {};
      setMediaUrls({});
      return;
    }
    setLoading(true);
    setUploadError(null);
    try {
      const { data, error } = await supabase
        .from("candidate_media")
        .select("*")
        .eq("candidate_id", targetCandidateId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (activeCandidateRef.current !== targetCandidateId) return;

      const items = (data || []).map((row) => mapCandidateMediaRow(row));
      setMediaItems(items);

      // Generate signed URLs for items
      const newUrls: Record<string, string> = {};
      await Promise.all(
        items.map(async (item) => {
          const existingUrl = urlsRef.current[item.id];
          if (existingUrl) {
            newUrls[item.id] = existingUrl;
            return;
          }
          const { data: urlData } = await supabase.storage
            .from("candidate-media")
            .createSignedUrl(item.storage_path, 3600);

          if (urlData?.signedUrl) {
            newUrls[item.id] = urlData.signedUrl;
          } else {
            const { data: fallbackData } = await supabase.storage
              .from("pdfs")
              .createSignedUrl(item.storage_path, 3600);
            if (fallbackData?.signedUrl) {
              newUrls[item.id] = fallbackData.signedUrl;
            }
          }
        })
      );

      if (activeCandidateRef.current !== targetCandidateId) return;
      urlsRef.current = newUrls;
      setMediaUrls(newUrls);
    } catch (err: unknown) {
      if (activeCandidateRef.current === targetCandidateId) {
        setUploadError(err instanceof Error ? err.message : "Failed to load media");
      }
      console.error("Error fetching candidate media:", err);
    } finally {
      if (activeCandidateRef.current === targetCandidateId) {
        setLoading(false);
      }
    }
  }, [candidateId]);

  useEffect(() => {
    fetchMedia();
  }, [fetchMedia]);

  const uploadMedia = async (files: FileList | File[]): Promise<boolean> => {
    if (!candidateId || !userId) {
      setUploadError("Missing candidate or user identification.");
      return false;
    }

    const fileList = Array.from(files);
    if (fileList.length === 0) return false;

    const targetCandidateId = candidateId;
    setUploading(true);
    setUploadError(null);

    try {
      for (const file of fileList) {
        const isPhoto = file.type.startsWith("image/");
        const isVideo = file.type.startsWith("video/");

        if (!isPhoto && !isVideo) {
          throw new Error(`File "${file.name}" is not a supported image or video format.`);
        }

        if (isPhoto && file.size > MAX_PHOTO_SIZE) {
          throw new Error(`Photo "${file.name}" exceeds maximum allowed size of 10MB.`);
        }

        if (isVideo && file.size > MAX_VIDEO_SIZE) {
          throw new Error(`Video "${file.name}" exceeds maximum allowed size of 50MB.`);
        }

        const sanitizeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${userId}/${candidateId}/${Date.now()}_${sanitizeName}`;
        const mediaType = isPhoto ? "photo" : "video";

        // Try candidate-media bucket first
        let uploadRes = await supabase.storage
          .from("candidate-media")
          .upload(storagePath, file, { contentType: file.type, upsert: true });

        let bucketUsed = "candidate-media";

        if (uploadRes.error) {
          // Fallback to main pdfs bucket if candidate-media bucket is not configured in S3
          uploadRes = await supabase.storage
            .from("pdfs")
            .upload(`media/${storagePath}`, file, { contentType: file.type, upsert: true });
          bucketUsed = "pdfs";
        }

        if (uploadRes.error) {
          throw new Error(`Failed to upload ${file.name}: ${uploadRes.error.message}`);
        }

        const finalStoragePath = bucketUsed === "pdfs" ? `media/${storagePath}` : storagePath;

        // Insert row in DB
        const { error: dbError } = await supabase.from("candidate_media").insert({
          candidate_id: candidateId,
          user_id: userId,
          file_name: file.name,
          storage_path: finalStoragePath,
          media_type: mediaType,
          mime_type: file.type,
          file_size: file.size,
        });

        if (dbError) {
          throw dbError;
        }
      }

      if (activeCandidateRef.current === targetCandidateId) {
        await fetchMedia();
      }
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setUploadError(msg);
      console.error("Media upload error:", err);
      return false;
    } finally {
      setUploading(false);
    }
  };

  const deleteMedia = async (item: CandidateMediaRow): Promise<boolean> => {
    try {
      // Remove from storage
      const bucket = item.storage_path.startsWith("media/") ? "pdfs" : "candidate-media";
      await supabase.storage.from(bucket).remove([item.storage_path]);

      // Remove row from DB
      const { error } = await supabase.from("candidate_media").delete().eq("id", item.id);
      if (error) throw error;

      setMediaItems((prev) => prev.filter((m) => m.id !== item.id));
      if (urlsRef.current[item.id]) {
        const nextUrls = { ...urlsRef.current };
        delete nextUrls[item.id];
        urlsRef.current = nextUrls;
        setMediaUrls(nextUrls);
      }
      return true;
    } catch (err: unknown) {
      console.error("Failed to delete media:", err);
      return false;
    }
  };

  const setAsProfilePhoto = async (item: CandidateMediaRow): Promise<boolean> => {
    if (item.media_type !== "photo" || !candidateId) return false;
    try {
      // Update thumbnail_path on documents table
      const { error } = await supabase
        .from("documents")
        .update({ thumbnail_path: item.storage_path })
        .eq("id", candidateId);

      if (error) throw error;
      return true;
    } catch (err: unknown) {
      console.error("Failed to set main profile photo:", err);
      return false;
    }
  };

  return {
    mediaItems,
    mediaUrls,
    loading,
    uploading,
    uploadError,
    uploadMedia,
    deleteMedia,
    setAsProfilePhoto,
    refetchMedia: fetchMedia,
  };
}
