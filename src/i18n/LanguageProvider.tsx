import i18n from "./index";

export type SupportedLanguage = "en" | "it";

export const changeLanguage = async (lng: string) => {
  await i18n.changeLanguage(lng)
  if (typeof window !== 'undefined') {
    localStorage.setItem('i18nextLng', lng)
  }
}
export const currentLanguage = (): SupportedLanguage => (i18n.language ?? "en") as SupportedLanguage;
export const supportedLanguages: SupportedLanguage[] = ["en", "it"];
