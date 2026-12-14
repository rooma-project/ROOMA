"use client";
import { useSyncExternalStore } from "react";
import { marketForCity, marketForTimeZone, timeZoneLabel, getMarket, displayCity } from "./markets";
const KEY = "rooma:region:v1";
const EVENT = "rooma:region-change";
let fallback: string | null = null;
function browserZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } }
function snapshot() {
  try { return fallback ?? localStorage.getItem(KEY) ?? `auto:${browserZone()}`; }
  catch { return fallback ?? `auto:${browserZone()}`; }
}
function subscribe(notify: () => void) {
  const storage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { fallback = null; notify(); } };
  window.addEventListener("storage", storage); window.addEventListener(EVENT, notify);
  return () => { window.removeEventListener("storage", storage); window.removeEventListener(EVENT, notify); };
}
function save(value: string | null) {
  fallback = value;
  try { if (value === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, value); }
  catch { if (value === null) fallback = `auto:${browserZone()}`; }
  window.dispatchEvent(new Event(EVENT));
}
export function selectCity(city: string) { const text = city.trim().slice(0, 120); if (!text) return; const market = marketForCity(text); save(market ? `market:${market.id}` : `city:${displayCity(text)}`); }
export function selectMarket(id: string) { if (getMarket(id)) save(`market:${id}`); }
export function resetRegionToAutomatic() { save(null); }
export function useRegion() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "pending");
  if (raw === "pending") return { ready: false, city: "", market: undefined, automatic: true };
  if (raw.startsWith("market:")) { const market = getMarket(raw.slice(7)); return {ready:true, city:market?.city ?? "", market, automatic:false}; }
  if (raw.startsWith("city:")) { const city = raw.slice(5); return {ready:true, city, market:marketForCity(city), automatic:false}; }
  const zone = raw.startsWith("auto:") ? raw.slice(5) : "";
  const market = marketForTimeZone(zone);
  return {ready:true, city:market?.city ?? timeZoneLabel(zone), market, automatic:true};
}
