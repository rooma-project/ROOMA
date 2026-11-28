import en, { type MessageKey } from "@/messages/en";
import tr from "@/messages/tr";
import de from "@/messages/de";
import es from "@/messages/es";
import fr from "@/messages/fr";
import it from "@/messages/it";
import ru from "@/messages/ru";
import nb from "@/messages/nb";
import ar from "@/messages/ar";
import pt from "@/messages/pt";
import pl from "@/messages/pl";
import nl from "@/messages/nl";
import uk from "@/messages/uk";
import ko from "@/messages/ko";
import hr from "@/messages/hr";
import ja from "@/messages/ja";
import zh from "@/messages/zh";
import el from "@/messages/el";
import bg from "@/messages/bg";

// Only locales with a complete dictionary for the current translation scope are selectable.
export const supportedLanguages = [
  { code: "en", name: "English", locale: "en", dir: "ltr" },
  { code: "tr", name: "Türkçe", locale: "tr-TR", dir: "ltr" },
  { code: "de", name: "Deutsch", locale: "de-DE", dir: "ltr" },
  { code: "es", name: "Español", locale: "es-ES", dir: "ltr" },
  { code: "fr", name: "Français", locale: "fr-FR", dir: "ltr" },
  { code: "it", name: "Italiano", locale: "it-IT", dir: "ltr" },
  { code: "ru", name: "Русский", locale: "ru-RU", dir: "ltr" },
  { code: "nb", name: "Norsk bokmål", locale: "nb-NO", dir: "ltr" },
  { code: "ar", name: "العربية", locale: "ar", dir: "rtl" },
  { code: "pt", name: "Português", locale: "pt-PT", dir: "ltr" },
  { code: "pl", name: "Polski", locale: "pl-PL", dir: "ltr" },
  { code: "nl", name: "Nederlands", locale: "nl-NL", dir: "ltr" },
  { code: "uk", name: "Українська", locale: "uk-UA", dir: "ltr" },
  { code: "ko", name: "한국어", locale: "ko-KR", dir: "ltr" },
  { code: "hr", name: "Hrvatski", locale: "hr-HR", dir: "ltr" },
  { code: "ja", name: "日本語", locale: "ja-JP", dir: "ltr" },
  { code: "zh", name: "简体中文", locale: "zh-Hans", dir: "ltr" },
  { code: "el", name: "Ελληνικά", locale: "el-GR", dir: "ltr" },
  { code: "bg", name: "Български", locale: "bg-BG", dir: "ltr" },
] as const;
export type Language = (typeof supportedLanguages)[number]["code"];
export const defaultLanguage: Language = "en";
export const plannedLanguages = [] as const;
const dictionaries: Record<Language, Record<MessageKey, string>> = { en, tr, de, es, fr, it, ru, nb, ar, pt, pl, nl, uk, ko, hr, ja, zh, el, bg };
export function resolveLanguage(value: unknown): Language {
  if (typeof value !== "string") return defaultLanguage;
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "no") return "nb";
  return supportedLanguages.some(item => item.code === base) ? base as Language : defaultLanguage;
}
export function translate(language: Language, key: MessageKey, params: Record<string, string | number> = {}): string {
  const message = dictionaries[language]?.[key] ?? en[key];
  return message.replace(/\{(\w+)\}/g, (token, name: string) => Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : token);
}

export function getLanguageInfo(language: Language) {
  return supportedLanguages.find(item => item.code === language) ?? supportedLanguages[0];
}
