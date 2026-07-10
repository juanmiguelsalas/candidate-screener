import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Session } from "@supabase/supabase-js";

interface Props {
  session: Session | null;
  onClose: () => void;
}

export default function SettingsModal({ session, onClose }: Props) {
  const [apiKey, setApiKey] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      if (!session?.user?.id) return;
      try {
        setLoading(true);
        setError(null);
        const { data, error } = await supabase
          .from("user_settings")
          .select("nvidia_api_key")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (error) throw error;
        if (data?.nvidia_api_key) {
          setApiKey(data.nvidia_api_key);
          setHasSavedKey(true);
        } else {
          setHasSavedKey(false);
        }
      } catch (err: unknown) {
        console.error("Failed to load settings:", err);
        setError(err instanceof Error ? err.message : "Failed to load API key settings.");
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, [session]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.user?.id) return;

    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setError("API key cannot be empty. If you want to delete it, click 'Remove Key'.");
      return;
    }

    if (!trimmedKey.startsWith("nvapi-")) {
      setError("NVIDIA API keys typically start with 'nvapi-'. Please check your key.");
      return;
    }

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const { error } = await supabase
        .from("user_settings")
        .upsert({
          user_id: session.user.id,
          nvidia_api_key: trimmedKey,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
      setHasSavedKey(true);
      setSuccess("Personal NVIDIA API key saved successfully!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save API key.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!session?.user?.id) return;
    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const { error } = await supabase
        .from("user_settings")
        .delete()
        .eq("user_id", session.user.id);

      if (error) throw error;
      setApiKey("");
      setHasSavedKey(false);
      setSuccess("Personal NVIDIA API key removed. Reverted to system-wide default key.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove API key.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="compare-overlay" onClick={onClose}>
      <div
        className="compare-modal"
        style={{ maxWidth: "520px", height: "auto", maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="compare-header">
          <h2 style={{ fontSize: "1.25rem", fontWeight: 800 }}>API Settings</h2>
          <button className="compare-close" onClick={onClose}>✕</button>
        </div>

        <div className="compare-body" style={{ padding: "24px", overflowY: "auto" }}>
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
              <div className="splash-spinner" style={{ width: "30px", height: "30px" }} />
            </div>
          ) : (
            <form onSubmit={handleSave} className="auth-form" style={{ padding: 0, background: "none", border: "none", boxShadow: "none" }}>
              <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginBottom: "16px", lineHeight: "1.5" }}>
                Configure your personal NVIDIA API key. This key will be saved for all your sessions. 
                Other users will continue using their own keys or the system default.
              </p>

              <div style={{ marginBottom: "20px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    background: hasSavedKey ? "var(--success-bg)" : "var(--accent-muted)",
                    color: hasSavedKey ? "var(--success)" : "var(--accent-hover)",
                    border: `1px solid ${hasSavedKey ? "rgba(16,185,129,0.2)" : "rgba(99,102,241,0.2)"}`,
                    marginBottom: "12px",
                  }}
                >
                  {hasSavedKey ? "🟢 Personal API Key Active" : "🔵 Using System Default Key"}
                </span>

                <div className="form-group">
                  <label htmlFor="nvidia-api-key" style={{ fontWeight: 600 }}>NVIDIA API Key</label>
                  <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                    <input
                      id="nvidia-api-key"
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="nvapi-xxxxxxxxxxxxxxxxxxxxxxxx"
                      style={{
                        background: "rgba(13,19,38,0.8)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: "var(--radius-sm)",
                        color: "var(--text)",
                        padding: "11px 14px",
                        paddingRight: "40px",
                        fontSize: "14px",
                        width: "100%",
                      }}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      style={{
                        position: "absolute",
                        right: "12px",
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        fontSize: "1.1rem",
                        padding: 0,
                      }}
                      title={showKey ? "Hide key" : "Show key"}
                    >
                      {showKey ? "👁️" : "🙈"}
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <div className="auth-error" style={{ marginBottom: "16px" }}>
                  {error}
                </div>
              )}

              {success && (
                <div style={{
                  fontSize: "13px",
                  color: "var(--success)",
                  background: "var(--success-bg)",
                  padding: "10px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid rgba(16,185,129,0.25)",
                  marginBottom: "16px",
                }}>
                  {success}
                </div>
              )}

              <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Key"}
                </button>
                {hasSavedKey && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
                    onClick={handleRemove}
                    disabled={saving}
                  >
                    Remove Key
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={onClose}
                  disabled={saving}
                >
                  Close
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
