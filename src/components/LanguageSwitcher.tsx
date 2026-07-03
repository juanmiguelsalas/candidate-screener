import { useTranslation } from "react-i18next";
import { supportedLanguages, changeLanguage } from "../i18n/LanguageProvider";
import type { SupportedLanguage } from "../i18n/LanguageProvider";

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const handleSwitch = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lang = e.target.value as SupportedLanguage;
    changeLanguage(lang);
  };

  return (
    <select
      className="lang-select"
      value={i18n.language ?? "en"}
      onChange={handleSwitch}
      aria-label="Language"
    >
      {supportedLanguages.map((lang) => (
        <option key={lang} value={lang}>
          {lang === "en" ? "EN" : "IT"}
        </option>
      ))}
    </select>
  );
}
