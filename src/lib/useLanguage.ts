"use client";

import { useSyncExternalStore } from "react";
import { defaultLanguage, getLanguageInfo, resolveLanguage, translate, type Language } from "./i18n";
import type { MessageKey } from "@/messages/en";

const KEY = "rooma:language:v1";
const EVENT = "rooma:language-change";
let memory: Language | undefined;
function snapshot(): Language {
  if (memory !== undefined) return memory;
  try { return resolveLanguage(window.localStorage.getItem(KEY)); }
  catch { return defaultLanguage; }
}
function serverSnapshot(): Language { return defaultLanguage; }
function subscribe(notify: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) { memory = undefined; notify(); }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, notify);
  };
}
export function setLanguage(language: Language) {
  memory = resolveLanguage(language);
  try { window.localStorage.setItem(KEY, memory); } catch { /* session-only fallback */ }
  window.dispatchEvent(new Event(EVENT));
}
export function useLanguage() {
  const locale = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const { dir } = getLanguageInfo(locale);
  return { locale, dir, arrow: dir === "rtl" ? "↖" : "↗", t: (key: MessageKey, params?: Record<string, string | number>) => translate(locale, key, params), setLanguage };
}
