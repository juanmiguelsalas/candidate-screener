import { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  onOpenPrivacy?: () => void;
}

export default function CookieBanner({ onOpenPrivacy }: Props) {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const accepted = localStorage.getItem("storage_consent_accepted");
    if (!accepted) {
      setVisible(true);
    }
  }, []);

  const handleDismiss = () => {
    localStorage.setItem("storage_consent_accepted", "true");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="storage-consent-banner"
      role="status"
      aria-live="polite"
      id="storage-consent-banner"
      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}
    >
      <div className="banner-text" style={{ flex: "1 1 300px" }}>
        🍪 <strong>{t("cookieBannerTitle")}:</strong> {t("cookieBannerText")}{" "}
        {onOpenPrivacy && (
          <button
            type="button"
            onClick={onOpenPrivacy}
            style={{ background: "none", border: "none", color: "var(--primary)", textDecoration: "underline", cursor: "pointer", padding: 0, font: "inherit" }}
          >
            {t("cookieBannerPrivacyLink")}
          </button>
        )}
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <button
          onClick={handleDismiss}
          className="btn btn-ghost btn-sm banner-btn"
          id="essential-cookies-btn"
        >
          {t("cookieBannerReject")}
        </button>
        <button
          onClick={handleDismiss}
          className="btn btn-primary btn-sm banner-btn"
          id="accept-cookies-btn"
        >
          {t("cookieBannerClose")}
        </button>
      </div>
    </div>
  );
}

