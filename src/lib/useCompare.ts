
"use client";

import { useSyncExternalStore } from "react";
import { rooms } from "@/data/rooms";
import { supabase } from "@/lib/supabase/client";
import { MAX_COMPARE_ROOMS } from "@/lib/roomComparison";

export type CompareRoomId = number | string;

type CompareResult = "added" | "removed" | "limit" | "error";

type CompareState = {
  compareIds: CompareRoomId[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  userId: string | null;
};

const storageKey = "rooma:compare:istanbul:v1";

const demoIds: Record<number, string> = {
  1: "b8f0dc11-0000-4000-8000-000000000001",
  2: "b8f0dc11-0000-4000-8000-000000000002",
  3: "b8f0dc11-0000-4000-8000-000000000003",
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const initialState: CompareState = {
  compareIds: [],
  loading: true,
  busy: false,
  error: null,
  userId: null,
};

let state: CompareState = initialState;
let requestVersion = 0;
let operationBusy = false;
let stopAuth: (() => void) | null = null;

const listeners = new Set<() => void>();

function publish(next: CompareState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function getSnapshot() {
  return state;
}

function getServerSnapshot() {
  return initialState;
}

function errorMessage(error: unknown): string {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Karşılaştırma işlemi başarısız.";
}

function normalizeId(
  value: unknown
): CompareRoomId | null {
  if (typeof value === "number") {
    return rooms.some((room) => room.id === value)
      ? value
      : null;
  }

  if (
    typeof value === "string" &&
    uuidPattern.test(value)
  ) {
    return value.toLowerCase();
  }

  return null;
}

function toDatabaseId(id: CompareRoomId): string | null {
  if (typeof id === "number") {
    return demoIds[id] ?? null;
  }

  return uuidPattern.test(id)
    ? id.toLowerCase()
    : null;
}

function toDisplayId(uuid: string): CompareRoomId {
  const lower = uuid.toLowerCase();

  const demo = Object.entries(demoIds).find(
    ([, value]) => value === lower
  );

  return demo ? Number(demo[0]) : lower;
}

function parseIds(raw: string): CompareRoomId[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const values: unknown[] = parsed;

    const ids: CompareRoomId[] = values
      .map(normalizeId)
      .filter(
        (id): id is CompareRoomId => id !== null
      );

    return [
      ...new Set<CompareRoomId>(ids),
    ].slice(0, MAX_COMPARE_ROOMS);
  } catch {
    return [];
  }
}

function readLocal(): CompareRoomId[] {
  try {
    return parseIds(
      window.localStorage.getItem(storageKey) ?? "[]"
    );
  } catch {
    return [];
  }
}

function writeLocal(ids: CompareRoomId[]): boolean {
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(ids)
    );
    return true;
  } catch {
    return false;
  }
}

async function migrateLocalSelections(userId: string) {
  const localIds = readLocal();

  if (!localIds.length) return;

  const { data, error } = await supabase
    .from("room_comparisons")
    .select("room_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  const existing = new Set(
    (data ?? []).map((row) => row.room_id)
  );

  for (const id of localIds) {
    const uuid = toDatabaseId(id);

    if (!uuid || existing.has(uuid)) continue;

    if (existing.size >= MAX_COMPARE_ROOMS) {
      break;
    }

    const { error: insertError } = await supabase
      .from("room_comparisons")
      .upsert(
        {
          user_id: userId,
          room_id: uuid,
        },
        {
          onConflict: "user_id,room_id",
          ignoreDuplicates: true,
        }
      );

    if (insertError) throw insertError;

    existing.add(uuid);
  }

  // Eski kayıtları yalnızca aktarım başarılıysa kaldır.
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Tarayıcı depolaması kullanılamıyorsa
    // veritabanındaki kayıtları koru.
  }
}

async function refresh() {
  const version = ++requestVersion;

  publish({
    ...state,
    loading: true,
  });

  try {
    const {
      data: auth,
      error: authError,
    } = await supabase.auth.getUser();

    if (version !== requestVersion) return;
    if (authError) throw authError;

    if (!auth.user) {
      publish({
        compareIds: readLocal(),
        loading: false,
        busy: false,
        error: null,
        userId: null,
      });
      return;
    }

    let migrationError: string | null = null;

    try {
      await migrateLocalSelections(auth.user.id);
    } catch (error) {
      migrationError =
        "Eski seçimler aktarılamadı: " +
        errorMessage(error);
    }

    const { data, error } = await supabase
      .from("room_comparisons")
      .select("room_id")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: true });

    if (version !== requestVersion) return;
    if (error) throw error;

    const ids = [
      ...new Set<CompareRoomId>(
        (data ?? []).map((row) =>
          toDisplayId(row.room_id)
        )
      ),
    ].slice(0, MAX_COMPARE_ROOMS);

    publish({
      compareIds: ids,
      loading: false,
      busy: false,
      error: migrationError,
      userId: auth.user.id,
    });
  } catch (error) {
    if (version !== requestVersion) return;

    publish({
      compareIds: [],
      loading: false,
      busy: false,
      error: errorMessage(error),
      userId: null,
    });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  if (listeners.size === 1) {
    void refresh();

    const onStorage = (event: StorageEvent) => {
      if (
        state.userId === null &&
        (event.key === storageKey || event.key === null)
      ) {
        publish({
          ...state,
          compareIds: readLocal(),
        });
      }
    };

    window.addEventListener("storage", onStorage);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        ++requestVersion;

        publish({
          compareIds: readLocal(),
          loading: false,
          busy: false,
          error: null,
          userId: null,
        });
      }

      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED"
      ) {
        window.setTimeout(() => {
          if (listeners.size > 0) {
            void refresh();
          }
        }, 0);
      }
    });

    stopAuth = () => {
      subscription.unsubscribe();
      window.removeEventListener(
        "storage",
        onStorage
      );
    };
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      ++requestVersion;
      stopAuth?.();
      stopAuth = null;
    }
  };
}

async function toggle(
  roomId: CompareRoomId
): Promise<CompareResult> {
  const id = normalizeId(roomId);
  if (id === null) return "error";

  if (
    state.loading ||
    operationBusy
  ) {
    return "error";
  }

  const isSelected = state.compareIds.includes(id);

  if (
    !isSelected &&
    state.compareIds.length >= MAX_COMPARE_ROOMS
  ) {
    return "limit";
  }

  const uuid = toDatabaseId(id);
  if (!uuid) return "error";

  operationBusy = true;

  publish({
    ...state,
    busy: true,
    error: null,
  });

  try {
    const {
      data: auth,
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    const next = isSelected
      ? state.compareIds.filter((item) => item !== id)
      : [...state.compareIds, id];

    if (auth.user) {
      if (auth.user.id !== state.userId) {
        throw new Error(
          "Kullanıcı değişti. Sayfayı yenileyip tekrar dene."
        );
      }

      if (isSelected) {
        const { error } = await supabase
          .from("room_comparisons")
          .delete()
          .eq("user_id", auth.user.id)
          .eq("room_id", uuid);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("room_comparisons")
          .insert({
            user_id: auth.user.id,
            room_id: uuid,
          });

        if (error) throw error;
      }
    } else {
      if (!writeLocal(next)) {
        throw new Error(
          "Tarayıcıya seçim kaydedilemedi."
        );
      }
    }

    publish({
      compareIds: next,
      loading: false,
      busy: false,
      error: null,
      userId: auth.user?.id ?? null,
    });

    return isSelected ? "removed" : "added";
  } catch (error) {
    publish({
      ...state,
      busy: false,
      error: errorMessage(error),
    });

    return "error";
  } finally {
    operationBusy = false;
  }
}

async function clear(): Promise<boolean> {
  if (state.loading || operationBusy) {
    return false;
  }

  operationBusy = true;

  publish({
    ...state,
    busy: true,
    error: null,
  });

  try {
    const {
      data: auth,
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (auth.user) {
      if (auth.user.id !== state.userId) {
        throw new Error(
          "Kullanıcı değişti. Sayfayı yenileyip tekrar dene."
        );
      }

      const { error } = await supabase
        .from("room_comparisons")
        .delete()
        .eq("user_id", auth.user.id);

      if (error) throw error;
    } else {
      if (!writeLocal([])) {
        throw new Error(
          "Karşılaştırma listesi temizlenemedi."
        );
      }
    }

    publish({
      compareIds: [],
      loading: false,
      busy: false,
      error: null,
      userId: auth.user?.id ?? null,
    });

    return true;
  } catch (error) {
    publish({
      ...state,
      busy: false,
      error: errorMessage(error),
    });

    return false;
  } finally {
    operationBusy = false;
  }
}

export function useCompare() {
  const current = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  return {
    compareIds: current.compareIds,
    loading: current.loading,
    busy: current.busy,
    error: current.error,
    toggle,
    clear,
  };
}
