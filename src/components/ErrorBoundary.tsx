import { Component, ErrorInfo, ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  declare state: State;

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary] Uncaught error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorBoundaryFallback message={this.state.message} />
      );
    }
    return this.props.children;
  }
}

function ErrorBoundaryFallback({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <div className="auth-screen">
      <div className="auth-card" style={{ textAlign: "center", gap: "16px" }}>
        <div className="auth-logo">
          <span className="auth-logo-icon">⚠️</span>
          <h1>{t('errorBoundary.title')}</h1>
          <p>{t('errorBoundary.subtitle')}</p>
        </div>
        <p className="auth-error" style={{ marginTop: 8 }}>
          {message}
        </p>
        <button
          className="btn btn-primary btn-full"
          style={{ marginTop: 8 }}
          onClick={() => window.location.reload()}
        >
          {t('errorBoundary.reload')}
        </button>
      </div>
    </div>
  );
}
