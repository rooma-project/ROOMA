"use client";

import { useMemo, useSyncExternalStore } from "react";
import { rooms } from "@/data/rooms";
import { parseCompareIds, toggleCompareId } from "@/lib/roomComparison";

// Scoped to the current demo market; later use stable market/listing identifiers.
const key = "rooma:compare:istanbul:v1";
const eventName = "rooma:compare:change";
const empty = "[]";
function snapshot() {
  try { return window.localStorage.getItem(key) ?? empty; }
  catch { return empty; }
}
function serverSnapshot() { return empty; }
function subscribe(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) listener();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(eventName, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(eventName, listener);
  };
}
function validIds(raw: string) {
  return parseCompareIds(raw).filter(id => rooms.some(room => room.id === id));
}
function write(ids: number[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
    window.dispatchEvent(new Event(eventName));
    return true;
  } catch { return false; }
}
function toggle(roomId: number): "added" | "removed" | "limit" | "error" {
  if (!rooms.some(room => room.id === roomId)) return "error";
  const ids = validIds(snapshot());
  const next = toggleCompareId(ids, roomId);
  if (next === null) return "limit";
  return write(next) ? (ids.includes(roomId) ? "removed" : "added") : "error";
}
function clear() { return write([]); }
export function useCompare() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const compareIds = useMemo(() => validIds(raw), [raw]);
  return { compareIds, toggle, clear };
}
