/** The languages Autogarden ships; regional codes resolve to their base language. */

export const languageNames = {
  de: "German",
  en: "English",
  fr: "French",
  es: "Spanish",
  pt: "Portuguese",
  it: "Italian",
  nl: "Dutch",
  pl: "Polish",
  cs: "Czech",
  sk: "Slovak",
  sl: "Slovenian",
  hr: "Croatian",
  hu: "Hungarian",
  ro: "Romanian",
  bg: "Bulgarian",
  el: "Greek",
  da: "Danish",
  sv: "Swedish",
  fi: "Finnish",
  nb: "Norwegian",
  uk: "Ukrainian",
  ru: "Russian",
  "zh-Hans": "Chinese (Simplified)",
  "zh-Hant": "Chinese (Traditional)",
  ja: "Japanese",
  ko: "Korean",
  hi: "Hindi",
  bn: "Bengali",
  vi: "Vietnamese",
  th: "Thai",
  id: "Indonesian",
  ms: "Malay",
  ar: "Arabic",
  tr: "Turkish",
} as const;

export type Language = keyof typeof languageNames;

export const languages = Object.keys(languageNames) as Language[];

/** Normalise any Home Assistant language code to a shipped catalog. */
export function resolveLanguage(value: string | undefined): Language {
  if (!value) return "en";
  const lowered = value.trim().toLowerCase().replaceAll("_", "-");
  if (lowered.startsWith("zh-hant") || ["zh-tw", "zh-hk", "zh-mo"].includes(lowered)) {
    return "zh-Hant";
  }
  if (lowered.startsWith("zh-hans") || lowered === "zh") return "zh-Hans";
  const base = lowered.split("-")[0] ?? "en";
  if (base === "nn") return "nb";
  return Object.hasOwn(languageNames, base) ? (base as Language) : "en";
}
