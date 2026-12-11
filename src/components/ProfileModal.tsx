import React, { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";

interface ProfileData {
  id: string;
  email: string;
  name: string;
  role: "admin" | "recruiter";
  created_at: string;
}

interface Props {
  onClose: () => void;
}

export default function ProfileModal({ onClose }: Props) {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/profile");
        const json = res.ok ? ((await res.json()) as { profile?: ProfileData }) : null;
        if (!res.ok || !json?.profile) {
          throw new Error(`HTTP ${res.status}`);
        }
        if (active) {
          setProfile(json.profile);
          setName(json.profile.name);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load profile");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t("userFieldsRequired"));
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { profile: ProfileData };
      setProfile(json.profile);
      setName(json.profile.name);
      setSuccess(t("profileSaved"));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="compare-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div className="compare-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "520px" }}>
        <div className="compare-header">
          <h2 id="profile-modal-title" style={{ margin: 0, fontSize: "1.15rem" }}>
            👤 {t("profileTitle")}
          </h2>
          <button
            type="button"
            className="compare-close"
            onClick={onClose}
            aria-label={t("closeBtn")}
          >
            ✕
          </button>
        </div>

        <div className="compare-body" style={{ padding: "1.25rem" }}>
          {loading ? (
            <p className="muted-text">{t("searching")}…</p>
          ) : (
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {error && <div className="error-banner">{error}</div>}
              {success && (
                <div className="error-banner" style={{ background: "#dcfce7", color: "#166534", borderColor: "#86efac" }}>
                  {success}
                </div>
              )}

              <div>
                <label htmlFor="profile-email" style={{ display: "block", fontWeight: 600, marginBottom: "0.35rem" }}>
                  {t("emailAddress")}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  className="input"
                  value={profile?.email ?? ""}
                  disabled
                  readOnly
                />
              </div>

              <div>
                <label htmlFor="profile-name" style={{ display: "block", fontWeight: 600, marginBottom: "0.35rem" }}>
                  {t("displayName")}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.9rem" }}>
                <span>
                  <strong>{t("roleLabel")}:</strong>{" "}
                  <span className="badge">
                    {profile?.role === "admin" ? t("roleAdmin") : t("roleRecruiter")}
                  </span>
                </span>
                {profile?.created_at && (
                  <span className="muted-text">
                    {t("memberSince")}: {new Date(profile.created_at).toLocaleDateString()}
                  </span>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.5rem" }}>
                <button type="button" className="btn btn-ghost" onClick={onClose}>
                  {t("closeBtn")}
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "..." : t("saveProfile")}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
