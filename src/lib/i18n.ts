export type Language = "en" | "it" | "es" | "fr" | "de";

export interface LanguageOption {
  code: Language;
  shortLabel: string;
  label: string;
  flag: string;
  bcp47: string;
  aiName: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  {
    code: "en",
    shortLabel: "EN",
    label: "English",
    flag: "🇬🇧",
    bcp47: "en-US",
    aiName: "English",
  },
  {
    code: "it",
    shortLabel: "IT",
    label: "Italiano",
    flag: "🇮🇹",
    bcp47: "it-IT",
    aiName: "Italian",
  },
  {
    code: "es",
    shortLabel: "ES",
    label: "Español",
    flag: "🇪🇸",
    bcp47: "es-ES",
    aiName: "Spanish",
  },
  {
    code: "fr",
    shortLabel: "FR",
    label: "Français",
    flag: "🇫🇷",
    bcp47: "fr-FR",
    aiName: "French",
  },
  {
    code: "de",
    shortLabel: "DE",
    label: "Deutsch",
    flag: "🇩🇪",
    bcp47: "de-DE",
    aiName: "German",
  },
] as const;

const OPTION_BY_CODE: Record<Language, LanguageOption> = {
  en: LANGUAGE_OPTIONS[0],
  it: LANGUAGE_OPTIONS[1],
  es: LANGUAGE_OPTIONS[2],
  fr: LANGUAGE_OPTIONS[3],
  de: LANGUAGE_OPTIONS[4],
};

/** Type guard for supported application language codes. */
export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === "string" && value in OPTION_BY_CODE;
}

/** Returns the metadata entry for a supported language, defaulting to English. */
export function getLanguageOption(lang: unknown): LanguageOption {
  if (isSupportedLanguage(lang)) {
    return OPTION_BY_CODE[lang];
  }
  return OPTION_BY_CODE.en;
}

/** Returns the BCP 47 locale tag (e.g. "es-ES") for date/number formatting. */
export function getLocaleTag(lang: unknown): string {
  return getLanguageOption(lang).bcp47;
}

/** Returns the English language name used in AI prompts (e.g. "Spanish"). */
export function getLanguageAiName(lang: unknown): string {
  return getLanguageOption(lang).aiName;
}
