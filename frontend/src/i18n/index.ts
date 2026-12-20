import { de } from "./de";
import { fr } from "./fr";
import { es } from "./es";
import { pt } from "./pt";
import { it } from "./it";
import { nl } from "./nl";
import { pl } from "./pl";
import { cs } from "./cs";
import { sk } from "./sk";
import { sl } from "./sl";
import { hr } from "./hr";
import { hu } from "./hu";
import { ro } from "./ro";
import { bg } from "./bg";
import { el } from "./el";
import { da } from "./da";
import { sv } from "./sv";
import { fi } from "./fi";
import { nb } from "./nb";
import { uk } from "./uk";
import { ru } from "./ru";
import { zhHans } from "./zh-Hans";
import { zhHant } from "./zh-Hant";
import { ja } from "./ja";
import { ko } from "./ko";
import { hi } from "./hi";
import { bn } from "./bn";
import { vi } from "./vi";
import { th } from "./th";
import { id } from "./id";
import { ms } from "./ms";
import { ar } from "./ar";
import { tr } from "./tr";
import { en, type TranslationKey, type Translations } from "./en";
import { resolveLanguage } from "./languages";

export type { TranslationKey };
export { resolveLanguage, type Language, languages, languageNames } from "./languages";

const DICTIONARIES: Record<string, Translations> = {
  de,
  en,
  fr,
  es,
  pt,
  it,
  nl,
  pl,
  cs,
  sk,
  sl,
  hr,
  hu,
  ro,
  bg,
  el,
  da,
  sv,
  fi,
  nb,
  uk,
  ru,
  "zh-Hans": zhHans,
  "zh-Hant": zhHant,
  ja,
  ko,
  hi,
  bn,
  vi,
  th,
  id,
  ms,
  ar,
  tr,
};

/** Pick the dictionary for a Home Assistant language code such as "de" or "de-CH". */
export function dictionaryFor(language: string | undefined): Translations {
  return DICTIONARIES[resolveLanguage(language)] ?? en;
}

export type Localize = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Create a localize function for one language. Unknown placeholders stay visible. */
export function createLocalize(language: string | undefined): Localize {
  const dict = dictionaryFor(language);
  return (key, params) => {
    const template = dict[key] ?? en[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  };
}
