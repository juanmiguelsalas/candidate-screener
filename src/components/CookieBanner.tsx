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
      style={{
        position: "fixed",
        bottom: "20px",
        left: "50%",
        transform: "translateX(-50%)",
        background: "rgba(13, 19, 38, 0.95)",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
        borderRadius: "12px",
        padding: "16px 24px",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "24px",
        width: "90%",
        maxWidth: "600px",
        backdropFilter: "blur(10px)",
      }}
      role="status"
      aria-live="polite"
      id="storage-consent-banner"
    >
      <div style={{ fontSize: "0.85rem", color: "var(--text)", lineHeight: "1.5" }}>
        🍪 <strong>Storage Notice:</strong> This application uses local storage to persist your settings (such as blind recruitment preference) and authentication sessions. By continuing to use this platform, you agree to this storage usage.
      </div>
      <button
        onClick={handleAccept}
        className="btn btn-primary"
        style={{
          whiteSpace: "nowrap",
          padding: "8px 16px",
          fontSize: "0.85rem",
        }}
        id="accept-cookies-btn"
      >
        Accept
      </button>
    </div>
  );
}
