import { useLanguage } from "../context/LanguageContext";
import LanguageSelector from "./LanguageSelector";

interface Props {
  authMode: "login" | "signup";
  setAuthMode: (mode: "login" | "signup") => void;
  authEmail: string;
  setAuthEmail: (email: string) => void;
  authPassword: string;
  setAuthPassword: (password: string) => void;
  authError: string | null;
  setAuthError: (error: string | null) => void;
  authSubmitting: boolean;
  handleAuth: (e: React.FormEvent) => void;
  LogoIcon: React.ComponentType<{ size?: number }>;
  onOpenLegalModal?: (tab?: "privacy" | "terms" | "impressum" | "ai") => void;
}

export default function AuthScreen({
  authMode,
  setAuthMode,
  authEmail,
  setAuthEmail,
  authPassword,
  setAuthPassword,
  authError,
  setAuthError,
  authSubmitting,
  handleAuth,
  LogoIcon,
  onOpenLegalModal,
}: Props) {
  const { t } = useLanguage();

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-lang-bar">
          <LanguageSelector id="auth-lang-selector" />
        </div>
        <div className="auth-logo">
          <span className="auth-logo-icon"><LogoIcon size={56} /></span>
          <h1>{t("appName")}</h1>
          <p>{t("appSubtitle")}</p>
        </div>
        <form className="auth-form" onSubmit={handleAuth} id="auth-form">
          <div className="form-group">
            <label htmlFor="auth-email">{t("emailAddress")}</label>
            <input id="auth-email" type="email" required autoComplete="email" value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)} placeholder={t("emailPlaceholder")} />
          </div>
          <div className="form-group">
            <label htmlFor="auth-password">{t("password")}</label>
            <input id="auth-password" type="password" required
              autoComplete={authMode === "login" ? "current-password" : "new-password"}
              value={authPassword} onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="••••••••" minLength={6} />
          </div>
          {authError && (
            <p className="auth-error">{authError}</p>
          )}
          <button id="auth-submit" type="submit" className="btn btn-primary btn-full" disabled={authSubmitting}>
            {authSubmitting 
              ? (authMode === 'login' ? t("loggingIn") : t("signingUp")) 
              : (authMode === 'login' ? t("signIn") : t("signUp"))}
          </button>
        </form>
        <p className="auth-toggle">
          {authMode === 'login' ? t("noAccount") : t("alreadyAccount")}{' '}
          <button id="auth-toggle-mode" className="link-btn"
            onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(null); }}>
            {authMode === 'login' ? t("signUp") : t("signIn")}
          </button>
        </p>

        <div style={{ marginTop: "1.25rem", paddingTop: "0.8rem", borderTop: "1px solid var(--border)", textAlign: "center", fontSize: "0.75rem", color: "var(--text-muted)" }}>
          <button
            type="button"
            className="link-btn"
            style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}
            onClick={() => onOpenLegalModal?.("privacy")}
          >
            {t("tabPrivacy")}
          </button>
          {" • "}
          <button
            type="button"
            className="link-btn"
            style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}
            onClick={() => onOpenLegalModal?.("terms")}
          >
            {t("tabTerms")}
          </button>
          {" • "}
          <button
            type="button"
            className="link-btn"
            style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}
            onClick={() => onOpenLegalModal?.("impressum")}
          >
            {t("tabImpressum")}
          </button>
        </div>
      </div>
    </div>
  );
}

