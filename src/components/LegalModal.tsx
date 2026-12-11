import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { LEGAL_CONTENT } from "../context/locales/legalLocales";

export type LegalTab = "privacy" | "terms" | "impressum" | "ai";

interface Props {
  initialTab?: LegalTab;
  onClose: () => void;
}

export type LegalLayoutMode = "drawer" | "center";

export default function LegalModal({ initialTab = "privacy", onClose }: Props) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const [layoutMode, setLayoutMode] = useState<LegalLayoutMode>("drawer");
  const { t, language } = useLanguage();
  const content = LEGAL_CONTENT[language] ?? LEGAL_CONTENT.en;

  useEffect(() => {
    const saved = localStorage.getItem("legal_modal_layout");
    if (saved === "center" || saved === "drawer") {
      setLayoutMode(saved);
    }
  }, []);

  const toggleLayoutMode = () => {
    const next: LegalLayoutMode = layoutMode === "drawer" ? "center" : "drawer";
    setLayoutMode(next);
    localStorage.setItem("legal_modal_layout", next);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      className={`legal-overlay legal-overlay--${layoutMode}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className={`legal-panel legal-panel--${layoutMode}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="legal-header">
          <div>
            <h2 id="legal-modal-title">
              ⚖️ {t("legalCenterTitle")}
            </h2>
            <span className="legal-subtitle">{content.subtitle}</span>
          </div>

          <div className="legal-header-actions">
            <button
              type="button"
              className="legal-mode-toggle"
              onClick={toggleLayoutMode}
              title={layoutMode === "drawer" ? t("legalViewCenter") : t("legalViewSide")}
              aria-label={layoutMode === "drawer" ? t("legalViewCenter") : t("legalViewSide")}
            >
              {layoutMode === "drawer" ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <line x1="3" y1="9" x2="21" y2="9" />
                    <line x1="9" y1="21" x2="9" y2="9" />
                  </svg>
                  <span>{t("legalCenterBadge")}</span>
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <line x1="15" y1="3" x2="15" y2="21" />
                  </svg>
                  <span>{t("legalSideBadge")}</span>
                </>
              )}
            </button>
            <button className="legal-close-btn" onClick={onClose} aria-label={t("closeBtn")} title={t("closeBtn")}>
              ✕
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div role="tablist" className="legal-tablist">
          <button
            role="tab"
            aria-selected={activeTab === "privacy"}
            className={`btn btn-sm ${activeTab === "privacy" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("privacy")}
          >
            🛡️ {t("tabPrivacy")}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "terms"}
            className={`btn btn-sm ${activeTab === "terms" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("terms")}
          >
            📄 {t("tabTerms")}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "impressum"}
            className={`btn btn-sm ${activeTab === "impressum" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("impressum")}
          >
            🏛️ {t("tabImpressum")}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "ai"}
            className={`btn btn-sm ${activeTab === "ai" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("ai")}
          >
            🤖 {t("tabAiAct")}
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="legal-content">
          {activeTab === "privacy" && (
            <section tabIndex={0} aria-label="Privacy Policy">
              <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                {content.privacy.title}
              </h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                {content.privacy.updated}
              </p>

              <h4>{content.privacy.rolesTitle}</h4>
              <p>
                • {content.privacy.rolesController}
                <br />
                • {content.privacy.rolesProcessor}
              </p>

              <h4>{content.privacy.categoriesTitle}</h4>
              <p>
                • {content.privacy.catProfessional}
                <br />
                • {content.privacy.catTravel}
                <br />
                • {content.privacy.catUsers}
              </p>

              <h4>{content.privacy.basesTitle}</h4>
              <p>
                • {content.privacy.basisContract}
                <br />
                • {content.privacy.basisInterest}
              </p>

              <h4>{content.privacy.retentionTitle}</h4>
              <p>{content.privacy.retentionBody}</p>

              <h4>{content.privacy.subprocessorsTitle}</h4>
              <p>
                • {content.privacy.subHosting}
                <br />
                • {content.privacy.subAi}
              </p>

              <h4>{content.privacy.rightsTitle}</h4>
              <p>{content.privacy.rightsBody}</p>
            </section>
          )}

          {activeTab === "terms" && (
            <section tabIndex={0} aria-label="Terms of Service">
              <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>{content.terms.title}</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                {content.terms.scope}
              </p>

              <h4>{content.terms.natureTitle}</h4>
              <p>{content.terms.natureBody}</p>

              <h4>{content.terms.deployerTitle}</h4>
              <p>
                {content.terms.deployerIntro}
                <br />
                • {content.terms.deployerAntiDiscrim}
                <br />
                • {content.terms.deployerHumanReview}
                <br />
                • {content.terms.deployerLawfulBasis}
              </p>

              <h4>{content.terms.liabilityTitle}</h4>
              <p>{content.terms.liabilityBody}</p>
            </section>
          )}

          {activeTab === "impressum" && (
            <section tabIndex={0} aria-label="Legal Notice">
              <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                {content.impressum.title}
              </h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                {content.impressum.subtitle}
              </p>

              <div style={{ background: "rgba(255,255,255,0.03)", padding: "1rem", borderRadius: "8px", border: "1px solid var(--border)" }}>
                <p style={{ margin: "0.3rem 0" }}><strong>{content.impressum.entityLabel}</strong> {content.impressum.entityValue}</p>
                <p style={{ margin: "0.3rem 0" }}><strong>{content.impressum.officeLabel}</strong> {content.impressum.officeValue}</p>
                <p style={{ margin: "0.3rem 0" }}><strong>{content.impressum.registerLabel}</strong> {content.impressum.registerValue}</p>
                <p style={{ margin: "0.3rem 0" }}><strong>{content.impressum.vatLabel}</strong> {content.impressum.vatValue}</p>
                <p style={{ margin: "0.3rem 0" }}><strong>{content.impressum.contactLabel}</strong> compliance@candidatescreener.eu</p>
                <p style={{ margin: "0.3rem 0" }}><strong>{content.impressum.dsaLabel}</strong> dsa-pointofcontact@candidatescreener.eu</p>
              </div>
            </section>
          )}

          {activeTab === "ai" && (
            <section tabIndex={0} aria-label="AI Act Transparency & Instructions">
              <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                {content.ai.title}
              </h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                {content.ai.classification}
              </p>

              <div style={{ background: "rgba(99, 102, 241, 0.08)", borderLeft: "4px solid var(--primary)", padding: "12px", borderRadius: "4px", marginBottom: "1rem" }}>
                <strong>{content.ai.purposeLabel}</strong> {content.ai.purposeBody}
              </div>

              <h4>{content.ai.instructionsTitle}</h4>
              <p>
                • {content.ai.instHuman}
                <br />
                • {content.ai.instNoAuto}
                <br />
                • {content.ai.instBlind}
              </p>

              <h4>{content.ai.guardrailsTitle}</h4>
              <p>
                {content.ai.guardrailsIntro}
                <br />
                • {content.ai.guardrailExp}
                <br />
                • {content.ai.guardrailSkills}
                <br />
                • {content.ai.guardrailEdu}
                <br />
                {content.ai.guardrailsForbid}
              </p>

              <h4>{content.ai.loggingTitle}</h4>
              <p>{content.ai.loggingBody}</p>
            </section>
          )}
        </div>

        {/* Modal Footer */}
        <div className="legal-footer">
          <div className="legal-footer-info">
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span>🇪🇺</span>
              <span>{content.footerBadge}</span>
            </span>
          </div>
          <div className="legal-footer-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={toggleLayoutMode}
              title={layoutMode === "drawer" ? t("legalViewCenter") : t("legalViewSide")}
            >
              {layoutMode === "drawer" ? `⊞ ${t("legalViewCenter")}` : `◨ ${t("legalViewSide")}`}
            </button>
            <button className="btn btn-primary" onClick={onClose}>
              {t("closeBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
