import { useState, useEffect } from "react";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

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
        🍪 <strong>Storage Notice:</strong> This application uses local storage to persist your settings (such as blind recruitment preference) and authentication sessions. By continuing to use this platform, you agree to this storage usage.
      </div>
      <button
        onClick={handleAccept}
        className="btn btn-primary banner-btn"
        id="accept-cookies-btn"
      >
        Accept
      </button>
    </div>
  );
}
