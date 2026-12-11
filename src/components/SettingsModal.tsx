import React, { useEffect, useState } from "react";
import { type Session } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";
import {
  AI_PROVIDER_META,
  AMAZON_NOVA_MODELS,
  AiProvider,
  DEFAULT_AMAZON_MODEL,
  DEFAULT_MISTRAL_MODEL,
  DEFAULT_NVIDIA_MODEL,
  FREE_NVIDIA_MODELS,
  MISTRAL_MODELS,
} from "../lib/ai-models";

export enum SettingsViewMode {
  MODAL = "modal",
  EMBEDDED = "embedded",
}

interface Props {
  session: Session | null;
  onClose: () => void;
  mode?: SettingsViewMode;
}

interface UserAiSettingsRpc {
  ai_provider?: string;
  nvidia_model?: string;
  has_nvidia_key?: boolean;
  amazon_enabled?: boolean;
  amazon_model?: string;
  has_amazon_key?: boolean;
  mistral_enabled?: boolean;
  mistral_model?: string;
  has_mistral_key?: boolean;
  eu_ai_only?: boolean;
}

const INPUT_STYLE: React.CSSProperties = {
  background: "rgba(13,19,38,0.8)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "var(--radius-sm)",
  color: "var(--text)",
  padding: "11px 14px",
  fontSize: "14px",
  width: "100%",
};

export default function SettingsModal({ session, onClose, mode = SettingsViewMode.MODAL }: Props) {
  const { t } = useLanguage();
  const [aiProvider, setAiProvider] = useState<AiProvider>(AiProvider.NVIDIA);
  const [nvidiaModel, setNvidiaModel] = useState(DEFAULT_NVIDIA_MODEL);
  const [apiKey, setApiKey] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const [amazonEnabled, setAmazonEnabled] = useState(false);
  const [amazonModel, setAmazonModel] = useState(DEFAULT_AMAZON_MODEL);
  const [amazonApiKey, setAmazonApiKey] = useState("");
  const [hasAmazonKey, setHasAmazonKey] = useState(false);
  const [showAmazonKey, setShowAmazonKey] = useState(false);

  const [mistralEnabled, setMistralEnabled] = useState(false);
  const [mistralModel, setMistralModel] = useState(DEFAULT_MISTRAL_MODEL);
  const [mistralApiKey, setMistralApiKey] = useState("");
  const [hasMistralKey, setHasMistralKey] = useState(false);
  const [showMistralKey, setShowMistralKey] = useState(false);

  const [euAiOnly, setEuAiOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      if (!session?.user?.id) {
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/settings");
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Failed to load API key settings (HTTP ${res.status}).`);
        }
        const parsed = (await res.json()) as UserAiSettingsRpc & { error?: string };
        const amzEnabled = Boolean(parsed.amazon_enabled);
        const misEnabled = Boolean(parsed.mistral_enabled);
        const euOnly = Boolean(parsed.eu_ai_only);
        setAmazonEnabled(amzEnabled);
        setMistralEnabled(misEnabled);
        setEuAiOnly(euOnly);

        let initialProvider = AiProvider.NVIDIA;
        if (parsed.ai_provider === AiProvider.AMAZON && amzEnabled && !euOnly) {
          initialProvider = AiProvider.AMAZON;
        } else if (parsed.ai_provider === AiProvider.MISTRAL && misEnabled) {
          initialProvider = AiProvider.MISTRAL;
        } else if (euOnly && misEnabled) {
          initialProvider = AiProvider.MISTRAL;
        }
        setAiProvider(initialProvider);
        setNvidiaModel(parsed.nvidia_model || DEFAULT_NVIDIA_MODEL);
        setHasSavedKey(Boolean(parsed.has_nvidia_key));
        setAmazonModel(parsed.amazon_model || DEFAULT_AMAZON_MODEL);
        setHasAmazonKey(Boolean(parsed.has_amazon_key));
        setMistralModel(parsed.mistral_model || DEFAULT_MISTRAL_MODEL);
        setHasMistralKey(Boolean(parsed.has_mistral_key));
        setApiKey("");
        setAmazonApiKey("");
        setMistralApiKey("");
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
    if (!session?.user?.id) {
      return;
    }

    const trimmedNvidia = apiKey.trim();
    if (trimmedNvidia && trimmedNvidia.includes("•")) {
      setError(t("apiKeyPrefixError"));
      return;
    }
    if (trimmedNvidia && !trimmedNvidia.startsWith("nvapi-")) {
      setError(t("apiKeyPrefixError"));
      return;
    }

    const trimmedAmazon = amazonApiKey.trim();
    if (trimmedAmazon && trimmedAmazon.includes("•")) {
      setError("Invalid Amazon Nova API key format.");
      return;
    }

    const trimmedMistral = mistralApiKey.trim();
    if (trimmedMistral && trimmedMistral.includes("•")) {
      setError("Invalid Mistral API key format.");
      return;
    }

    let effectiveProvider = AiProvider.NVIDIA;
    if (aiProvider === AiProvider.AMAZON && amazonEnabled && !euAiOnly) {
      effectiveProvider = AiProvider.AMAZON;
    } else if (aiProvider === AiProvider.MISTRAL && mistralEnabled) {
      effectiveProvider = AiProvider.MISTRAL;
    } else if (euAiOnly && mistralEnabled) {
      effectiveProvider = AiProvider.MISTRAL;
    }

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_provider: effectiveProvider,
          nvidia_model: nvidiaModel,
          nvidia_api_key: trimmedNvidia || null,
          amazon_enabled: amazonEnabled,
          amazon_model: amazonModel,
          amazon_api_key: trimmedAmazon || null,
          mistral_enabled: mistralEnabled,
          mistral_model: mistralModel,
          mistral_api_key: trimmedMistral || null,
          eu_ai_only: euAiOnly,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Failed to save settings.");
      }

      if (trimmedNvidia) {
        setHasSavedKey(true);
        setApiKey("");
      }
      if (trimmedAmazon) {
        setHasAmazonKey(true);
        setAmazonApiKey("");
      }
      if (trimmedMistral) {
        setHasMistralKey(true);
        setMistralApiKey("");
      }
      setAiProvider(effectiveProvider);
      setSuccess(t("apiKeySaveSuccess"));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!session?.user?.id) {
      return;
    }

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const res = await fetch("/api/settings", { method: "DELETE" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Failed to remove API key.");
      }

      setApiKey("");
      setHasSavedKey(false);
      setAmazonApiKey("");
      setHasAmazonKey(false);
      setAmazonEnabled(false);
      setMistralApiKey("");
      setHasMistralKey(false);
      setMistralEnabled(false);
      setEuAiOnly(false);
      setAiProvider(AiProvider.NVIDIA);
      setNvidiaModel(DEFAULT_NVIDIA_MODEL);
      setAmazonModel(DEFAULT_AMAZON_MODEL);
      setMistralModel(DEFAULT_MISTRAL_MODEL);
      setSuccess(t("apiKeyRemoveSuccess"));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove API key.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (mode === SettingsViewMode.EMBEDDED) {
      return;
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, mode]);

  const body = (
    <div className="compare-body" style={{ padding: "24px", overflowY: "auto" }}>
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "40px 0" }}>
              <div className="splash-spinner" style={{ width: "30px", height: "30px" }} />
            </div>
          ) : (
            <form onSubmit={handleSave} className="auth-form" style={{ padding: 0, background: "none", border: "none", boxShadow: "none" }}>
              <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginBottom: "16px", lineHeight: "1.5" }}>
                {t("apiSettingsDesc")}
              </p>

              {/* Opt-in EU AI Restriction Mode (off by default) */}
              <div style={{ marginBottom: "16px", padding: "12px 14px", borderRadius: "var(--radius-sm)", border: "1px solid rgba(99,102,241,0.25)", background: "rgba(99,102,241,0.06)" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontWeight: 600 }}>
                  <input
                    id="eu-ai-only-toggle"
                    type="checkbox"
                    checked={euAiOnly}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setEuAiOnly(next);
                      if (next && !AI_PROVIDER_META[aiProvider].isEuHosted && mistralEnabled) {
                        setAiProvider(AiProvider.MISTRAL);
                      }
                    }}
                  />
                  <span>🇪🇺 EU AI Restriction Mode (EU-hosted servers only)</span>
                </label>
                <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "6px", marginBottom: 0 }}>
                  Off by default. When enabled, non-EU servers (NVIDIA, Amazon Nova) are blocked and only EU-hosted providers (Mistral AI) are used.
                </p>
              </div>

              {/* Active AI Provider */}
              <div className="form-group" style={{ marginBottom: "16px" }}>
                <label htmlFor="ai-provider-select" style={{ fontWeight: 600 }}>{t("aiProviderLabel")}</label>
                <select
                  id="ai-provider-select"
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value as AiProvider)}
                  style={INPUT_STYLE}
                >
                  <option value={AiProvider.NVIDIA} disabled={euAiOnly}>
                    {t("nvidiaProviderOption")} — {AI_PROVIDER_META[AiProvider.NVIDIA].regionLabel}
                  </option>
                  <option value={AiProvider.AMAZON} disabled={!amazonEnabled || euAiOnly}>
                    {t("amazonProviderOption")} — {AI_PROVIDER_META[AiProvider.AMAZON].regionLabel}
                  </option>
                  <option value={AiProvider.MISTRAL} disabled={!mistralEnabled}>
                    Mistral AI — {AI_PROVIDER_META[AiProvider.MISTRAL].regionLabel}
                  </option>
                </select>
              </div>

              {/* NVIDIA Section */}
              <div style={{ marginBottom: "20px", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid rgba(255,255,255,0.08)", opacity: euAiOnly ? 0.5 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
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
                    }}
                  >
                    {hasSavedKey ? t("personalApiKeyActive") : t("usingSystemDefaultKey")}
                  </span>
                  <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", background: "rgba(245,158,11,0.12)", color: "#fbbf24" }}>
                    🌐 {AI_PROVIDER_META[AiProvider.NVIDIA].regionLabel}
                  </span>
                </div>

                <div className="form-group" style={{ marginBottom: "12px" }}>
                  <label htmlFor="nvidia-model-select" style={{ fontWeight: 600 }}>{t("nvidiaModelLabel")}</label>
                  <select
                    id="nvidia-model-select"
                    value={nvidiaModel}
                    onChange={(e) => setNvidiaModel(e.target.value)}
                    style={INPUT_STYLE}
                  >
                    {FREE_NVIDIA_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="nvidia-api-key" style={{ fontWeight: 600 }}>{t("nvidiaApiKeyLabel")}</label>
                  <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                    <input
                      id="nvidia-api-key"
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={hasSavedKey ? "nvapi-•••••••• (Active — enter new key to replace)" : "nvapi-xxxxxxxxxxxxxxxxxxxxxxxx"}
                      style={{ ...INPUT_STYLE, paddingRight: "40px" }}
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
                      title={showKey ? t("hideKey") : t("showKey")}
                      aria-label={showKey ? t("hideKey") : t("showKey")}
                    >
                      {showKey ? "👁️" : "🙈"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Amazon Nova Second Option / Fallback */}
              <div style={{ marginBottom: "20px", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid rgba(255,255,255,0.08)", opacity: euAiOnly ? 0.5 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: amazonEnabled ? "12px" : 0 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={amazonEnabled}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setAmazonEnabled(next);
                        if (!next && aiProvider === AiProvider.AMAZON) {
                          setAiProvider(AiProvider.NVIDIA);
                        }
                      }}
                    />
                    <span>{t("enableAmazonLabel")}</span>
                  </label>
                  <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", background: "rgba(245,158,11,0.12)", color: "#fbbf24" }}>
                    🌐 {AI_PROVIDER_META[AiProvider.AMAZON].regionLabel}
                  </span>
                </div>

                {amazonEnabled && (
                  <>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 8px",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        background: hasAmazonKey ? "var(--success-bg)" : "rgba(255,255,255,0.05)",
                        color: hasAmazonKey ? "var(--success)" : "var(--text-muted)",
                        border: `1px solid ${hasAmazonKey ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.1)"}`,
                        marginBottom: "12px",
                      }}
                    >
                      {hasAmazonKey ? t("amazonKeySavedBadge") : t("amazonKeyNotSavedBadge")}
                    </span>

                    <div className="form-group" style={{ marginBottom: "12px" }}>
                      <label htmlFor="amazon-model-select" style={{ fontWeight: 600 }}>{t("amazonModelLabel")}</label>
                      <select
                        id="amazon-model-select"
                        value={amazonModel}
                        onChange={(e) => setAmazonModel(e.target.value)}
                        style={INPUT_STYLE}
                      >
                        {AMAZON_NOVA_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="amazon-api-key" style={{ fontWeight: 600 }}>{t("amazonApiKeyLabel")}</label>
                      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <input
                          id="amazon-api-key"
                          type={showAmazonKey ? "text" : "password"}
                          value={amazonApiKey}
                          onChange={(e) => setAmazonApiKey(e.target.value)}
                          placeholder={hasAmazonKey ? "•••••••• (Active — enter new key to replace)" : "nova-xxxxxxxxxxxxxxxxxxxxxxxx"}
                          style={{ ...INPUT_STYLE, paddingRight: "40px" }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowAmazonKey(!showAmazonKey)}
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
                          title={showAmazonKey ? t("hideKey") : t("showKey")}
                          aria-label={showAmazonKey ? t("hideKey") : t("showKey")}
                        >
                          {showAmazonKey ? "👁️" : "🙈"}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Mistral AI (EU - France) */}
              <div style={{ marginBottom: "20px", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid rgba(16,185,129,0.25)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: mistralEnabled ? "12px" : 0 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontWeight: 600 }}>
                    <input
                      id="enable-mistral-checkbox"
                      type="checkbox"
                      checked={mistralEnabled}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setMistralEnabled(next);
                        if (!next && aiProvider === AiProvider.MISTRAL) {
                          setAiProvider(AiProvider.NVIDIA);
                        }
                      }}
                    />
                    <span>Enable Mistral AI</span>
                  </label>
                  <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", background: "var(--success-bg)", color: "var(--success)" }}>
                    🇪🇺 {AI_PROVIDER_META[AiProvider.MISTRAL].regionLabel}
                  </span>
                </div>

                {mistralEnabled && (
                  <>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 8px",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        background: hasMistralKey ? "var(--success-bg)" : "rgba(255,255,255,0.05)",
                        color: hasMistralKey ? "var(--success)" : "var(--text-muted)",
                        border: `1px solid ${hasMistralKey ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.1)"}`,
                        marginBottom: "12px",
                      }}
                    >
                      {hasMistralKey ? "Mistral API Key Saved" : "No Mistral Key Saved"}
                    </span>

                    <div className="form-group" style={{ marginBottom: "12px" }}>
                      <label htmlFor="mistral-model-select" style={{ fontWeight: 600 }}>Mistral Model</label>
                      <select
                        id="mistral-model-select"
                        value={mistralModel}
                        onChange={(e) => setMistralModel(e.target.value)}
                        style={INPUT_STYLE}
                      >
                        {MISTRAL_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="mistral-api-key" style={{ fontWeight: 600 }}>Mistral API Key</label>
                      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <input
                          id="mistral-api-key"
                          type={showMistralKey ? "text" : "password"}
                          value={mistralApiKey}
                          onChange={(e) => setMistralApiKey(e.target.value)}
                          placeholder={hasMistralKey ? "•••••••• (Active — enter new key to replace)" : "mistral-xxxxxxxxxxxxxxxxxxxxxxxx"}
                          style={{ ...INPUT_STYLE, paddingRight: "40px" }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowMistralKey(!showMistralKey)}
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
                          title={showMistralKey ? t("hideKey") : t("showKey")}
                          aria-label={showMistralKey ? t("hideKey") : t("showKey")}
                        >
                          {showMistralKey ? "👁️" : "🙈"}
                        </button>
                      </div>
                    </div>
                  </>
                )}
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

              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "8px" }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={saving}
                >
                  {saving ? t("saving") : t("saveKeyBtn")}
                </button>
                {(hasSavedKey || hasAmazonKey || hasMistralKey) && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
                    onClick={handleRemove}
                    disabled={saving}
                  >
                    {t("removeKeyBtn")}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={onClose}
                  disabled={saving}
                >
                  {t("cancel")}
                </button>
              </div>
            </form>
      )}
    </div>
  );

  if (mode === SettingsViewMode.EMBEDDED) {
    return body;
  }

  return (
    <div className="compare-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="compare-modal"
        style={{ maxWidth: "540px", height: "auto", maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="compare-header">
          <h2 style={{ fontSize: "1.25rem", fontWeight: 800 }}>{t("apiSettingsTitle")}</h2>
          <button type="button" className="compare-close" onClick={onClose} aria-label={t("closeBtn")}>✕</button>
        </div>

        {body}
      </div>
    </div>
  );
}
