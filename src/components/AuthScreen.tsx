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
}: Props) {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">
          <span className="auth-logo-icon"><LogoIcon size={56} /></span>
          <h1>Candidate Screener</h1>
          <p>Upload resumes. Let AI do the screening.</p>
        </div>
        <form className="auth-form" onSubmit={handleAuth} id="auth-form">
          <div className="form-group">
            <label htmlFor="auth-email">Email Address</label>
            <input id="auth-email" type="email" required autoComplete="email" value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="form-group">
            <label htmlFor="auth-password">Password</label>
            <input id="auth-password" type="password" required
              autoComplete={authMode === "login" ? "current-password" : "new-password"}
              value={authPassword} onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="••••••••" minLength={6} />
          </div>
          {authError && (
            <p className="auth-error">{authError}</p>
          )}
          <button id="auth-submit" type="submit" className="btn btn-primary btn-full" disabled={authSubmitting}>
            {authSubmitting ? "Processing…" : authMode === 'login' ? "Sign In" : "Sign Up"}
          </button>
        </form>
        <p className="auth-toggle">
          {authMode === 'login' ? "Don't have an account?" : "Already have an account?"}{' '}
          <button id="auth-toggle-mode" className="link-btn"
            onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(null); }}>
            {authMode === 'login' ? "Sign Up" : "Sign In"}
          </button>
        </p>
      </div>
    </div>
  );
}
