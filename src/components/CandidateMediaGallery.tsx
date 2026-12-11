import React, { useEffect, useState, useRef } from "react";
import { CandidateMediaRow } from "../lib/supabase";
import { useCandidateMedia } from "../hooks/useCandidateMedia";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidateId: string;
  userId: string;
  blindScreening?: boolean;
  onProfilePhotoUpdated?: () => void;
}

export default function CandidateMediaGallery({
  candidateId,
  userId,
  blindScreening = false,
  onProfilePhotoUpdated,
}: Props) {
  const { t } = useLanguage();
  const {
    mediaItems,
    mediaUrls,
    loading,
    uploading,
    uploadError,
    uploadMedia,
    deleteMedia,
    setAsProfilePhoto,
  } = useCandidateMedia(candidateId, userId);

  const [activeTab, setActiveTab] = useState<"all" | "photos" | "videos">("all");
  const [dragOver, setDragOver] = useState(false);
  const [activeItem, setActiveItem] = useState<CandidateMediaRow | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await uploadMedia(e.dataTransfer.files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await uploadMedia(e.target.files);
      e.target.value = "";
    }
  };

  const handleDelete = async (item: CandidateMediaRow, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(t("confirmDeleteMedia") || "Are you sure you want to delete this file?")) {
      setDeletingId(item.id);
      const success = await deleteMedia(item);
      setDeletingId(null);
      if (success && activeItem?.id === item.id) {
        setActiveItem(null);
      }
    }
  };

  const handleSetProfilePhoto = async (item: CandidateMediaRow, e: React.MouseEvent) => {
    e.stopPropagation();
    const success = await setAsProfilePhoto(item);
    if (success && onProfilePhotoUpdated) {
      onProfilePhotoUpdated();
    }
  };

  const photosCount = mediaItems.filter((m) => m.media_type === "photo").length;
  const videosCount = mediaItems.filter((m) => m.media_type === "video").length;

  const filteredItems = mediaItems.filter((m) => {
    if (activeTab === "photos") return m.media_type === "photo";
    if (activeTab === "videos") return m.media_type === "video";
    return true;
  });

  useEffect(() => {
    if (!activeItem) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveItem(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeItem]);

  return (
    <div className="media-gallery-container">
      <div className="media-gallery-header">
        <div className="media-gallery-title-row">
          <label className="detail-label">
            📸 {t("mediaGalleryTitle") || "Photos & Videos"} ({mediaItems.length})
          </label>

          {/* Filter Tabs */}
          <div className="media-tabs">
            <button
              type="button"
              className={`media-tab ${activeTab === "all" ? "media-tab--active" : ""}`}
              onClick={() => setActiveTab("all")}
            >
              {t("tabAll") || "All"} ({mediaItems.length})
            </button>
            <button
              type="button"
              className={`media-tab ${activeTab === "photos" ? "media-tab--active" : ""}`}
              onClick={() => setActiveTab("photos")}
            >
              📷 {t("tabPhotos") || "Photos"} ({photosCount})
            </button>
            <button
              type="button"
              className={`media-tab ${activeTab === "videos" ? "media-tab--active" : ""}`}
              onClick={() => setActiveTab("videos")}
            >
              🎥 {t("tabVideos") || "Videos"} ({videosCount})
            </button>
          </div>
        </div>
      </div>

      {/* Upload Zone */}
      <div
        className={`media-upload-zone ${dragOver ? "media-upload-zone--drag" : ""} ${
          uploading ? "media-upload-zone--uploading" : ""
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !uploading && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={handleFileChange}
          style={{ display: "none" }}
        />

        {uploading ? (
          <div className="media-upload-spinner-box">
            <div className="upload-spinner" />
            <span>{t("uploadingMedia") || "Uploading media files..."}</span>
          </div>
        ) : (
          <div className="media-upload-idle-box">
            <span className="media-upload-icon">📤</span>
            <p className="media-upload-text">
              {t("dropMediaHere") || "Drag & drop photos or videos here, or click to browse"}
            </p>
            <p className="media-upload-sub">
              {t("mediaFormatsHint") || "Supports JPG, PNG, WEBP (Max 10MB) & MP4, WEBM (Max 50MB)"}
            </p>
          </div>
        )}
      </div>

      {uploadError && <div className="auth-error media-error">{uploadError}</div>}

      {/* Media Grid */}
      {loading ? (
        <div className="media-loading">{t("loadingMedia") || "Loading media..."}</div>
      ) : filteredItems.length === 0 ? (
        <div className="media-empty-state">
          <span>🖼️</span>
          <p>{t("noMediaUploaded") || "No photos or videos uploaded for this profile yet."}</p>
        </div>
      ) : (
        <div className="media-grid">
          {filteredItems.map((item) => {
            const url = mediaUrls[item.id];
            const isDeleting = deletingId === item.id;

            return (
              <div
                key={item.id}
                className={`media-card ${blindScreening ? "media-card--blind" : ""}`}
                onClick={() => setActiveItem(item)}
              >
                {item.media_type === "photo" ? (
                  <div className="media-thumbnail-box">
                    {url ? (
                      <img src={url} alt={item.file_name} className="media-thumb-img" />
                    ) : (
                      <div className="media-thumb-placeholder">📷</div>
                    )}
                    <span className="media-badge media-badge-photo">📷</span>
                  </div>
                ) : (
                  <div className="media-thumbnail-box">
                    {url ? (
                      <video src={url} className="media-thumb-video" preload="metadata" />
                    ) : (
                      <div className="media-thumb-placeholder">🎥</div>
                    )}
                    <span className="media-badge media-badge-video">🎥</span>
                    <div className="media-play-icon">▶</div>
                  </div>
                )}

                <div className="media-card-info">
                  <span className="media-filename" title={item.file_name}>
                    {item.file_name}
                  </span>
                </div>

                {/* Actions Overlay */}
                <div className="media-card-actions" onClick={(e) => e.stopPropagation()}>
                  {item.media_type === "photo" && (
                    <button
                      type="button"
                      className="media-action-btn"
                      title={t("setAsProfilePhoto") || "Set as main profile photo"}
                      aria-label={t("setAsProfilePhoto") || "Set as main profile photo"}
                      onClick={(e) => handleSetProfilePhoto(item, e)}
                    >
                      👤
                    </button>
                  )}
                  <button
                    type="button"
                    className="media-action-btn media-action-btn--delete"
                    title={t("deleteAction") || "Delete"}
                    aria-label={t("deleteAction") || "Delete"}
                    disabled={isDeleting}
                    onClick={(e) => handleDelete(item, e)}
                  >
                    {isDeleting ? "..." : "🗑️"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox / Video Modal */}
      {activeItem && (
        <div
          className="media-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.file_name}
          onClick={() => setActiveItem(null)}
        >
          <div className="media-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="media-modal-close"
              aria-label="Close"
              onClick={() => setActiveItem(null)}
            >
              ✕
            </button>
            <div className="media-modal-header">
              <h3>{activeItem.file_name}</h3>
              <span className="media-modal-date">
                {new Date(activeItem.created_at).toLocaleDateString()}
              </span>
            </div>

            <div className="media-modal-body">
              {activeItem.media_type === "photo" ? (
                <img
                  src={mediaUrls[activeItem.id]}
                  alt={activeItem.file_name}
                  className="media-modal-img"
                />
              ) : (
                <video
                  src={mediaUrls[activeItem.id]}
                  controls
                  autoPlay
                  className="media-modal-video"
                />
              )}
            </div>

            <div className="media-modal-footer">
              {activeItem.media_type === "photo" && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={(e) => {
                    handleSetProfilePhoto(activeItem, e);
                  }}
                >
                  👤 {t("setAsProfilePhoto") || "Set as Main Profile Photo"}
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm btn-danger-outline"
                onClick={(e) => handleDelete(activeItem, e)}
              >
                🗑️ {t("deleteAction") || "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
