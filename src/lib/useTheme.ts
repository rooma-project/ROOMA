"use client";
import { useSyncExternalStore } from "react";
import { parseTheme, resolveTheme, themeKey, type ThemeMode } from "./theme";
const eventName = "rooma:theme-change";
let memory: ThemeMode | undefined;
function snapshot(): ThemeMode {
  if (memory !== undefined) return memory;
  try { return parseTheme(localStorage.getItem(themeKey)); } catch { return "system"; }
}
function serverSnapshot(): ThemeMode { return "system"; }
function subscribe(notify: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === themeKey || e.key === null) { memory = undefined; notify(); } };
  window.addEventListener("storage", onStorage);
  window.addEventListener(eventName, notify);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(eventName, notify); };
}
export function applyTheme() {
  document.documentElement.dataset.theme = resolveTheme(snapshot(), window.matchMedia("(prefers-color-scheme: dark)").matches);
}
export function setTheme(mode: ThemeMode) {
  memory = parseTheme(mode);
  try { localStorage.setItem(themeKey, memory); } catch { /* session-only fallback */ }
  applyTheme();
  window.dispatchEvent(new Event(eventName));
}
export function useTheme() { return { mode: useSyncExternalStore(subscribe, snapshot, serverSnapshot), setTheme }; }
