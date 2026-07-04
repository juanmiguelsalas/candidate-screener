import i18n from "./index";

export type SupportedLanguage = "en" | "it";

export async function switchLanguage(lng: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(lng)
  if (typeof window !== 'undefined') {
    localStorage.setItem('i18nextLng', lng)
  }
}
export const currentLanguage: () => SupportedLanguage = () => (i18n.language ?? "en") as SupportedLanguage;
export { currentLanguage as getCurrentLanguage }
export const supportedLanguages: SupportedLanguage[] = ["en", "it"];
