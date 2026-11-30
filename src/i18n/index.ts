import { useEffect, useSyncExternalStore } from "react";
import en from "./locales/en.json";
import zhTW from "./locales/zh-TW.json";
import vi from "./locales/vi.json";
import km from "./locales/km.json";
import ms from "./locales/ms.json";

export const LANGUAGES = [
  { code: "th", name: "ภาษาไทย" },
  { code: "en", name: "English" },
  { code: "zh-TW", name: "繁體中文" },
  { code: "vi", name: "Tiếng Việt" },
  { code: "km", name: "ភាសាខ្មែរ" },
  { code: "ms", name: "Bahasa Melayu" },
] as const;
export type Language = typeof LANGUAGES[number]["code"];
export const LANGUAGE_STORAGE_KEY = "life-tracker-language";
const catalogs: Record<Language, Record<string, string>> = { th: {}, en, "zh-TW": zhTW, vi, km, ms };
let language: Language = "th";
const listeners = new Set<() => void>();
const subscribe = (callback: () => void) => { listeners.add(callback); return () => { listeners.delete(callback); }; };
export function validLanguage(value: unknown): value is Language {
  return LANGUAGES.some((item) => item.code === value);
}
export function getLanguage(): Language { return language; }
export function translateFor(locale: Language, source: string, values: readonly unknown[] = []): string {
  const text = catalogs[locale][source] ?? source;
  return text.replace(/\{(\d+)\}/g, (match, index: string) => Number(index) < values.length ? String(values[Number(index)] ?? "") : match);
}
export function translate(source: string | undefined, values: readonly unknown[] = []): string {
  return translateFor(language, source ?? "", values);
}
export function setLanguage(next: Language) {
  language = next;
  try { localStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* storage may be unavailable */ }
  document.documentElement.lang = next;
  for (const callback of listeners) callback();
}
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, () => "th" as Language);
}
export function useInitializeLanguage() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (validLanguage(saved)) setLanguage(saved);
    } catch { /* retain Thai default */ }
    const sync = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORAGE_KEY && validLanguage(event.newValue)) setLanguage(event.newValue);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
}