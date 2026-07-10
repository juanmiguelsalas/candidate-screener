import { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const accepted = localStorage.getItem("storage_consent_accepted");
    if (!accepted) {
      setVisible(true);
    }
  }, []);

  const handleAccept = () => {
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
    >
      <div className="banner-text">
        🍪 <strong>{t("cookieBannerTitle")}:</strong> {t("cookieBannerText")}
      </div>
      <button
        onClick={handleAccept}
        className="btn btn-primary banner-btn"
        id="accept-cookies-btn"
      >
        {t("cookieBannerClose")}
      </button>
    </div>
  );
}

