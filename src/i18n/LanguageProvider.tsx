import i18n from "./index";

export type SupportedLanguage = "en" | "it";

export const changeLanguage = (lng: string) => i18n.changeLanguage(lng);
export const currentLanguage = (): SupportedLanguage => (i18n.language ?? "en") as SupportedLanguage;
export const supportedLanguages: SupportedLanguage[] = ["en", "it"];
