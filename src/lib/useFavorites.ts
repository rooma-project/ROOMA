
"use client";

import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase/client";

export type FavoriteRoomId = number | string;

const demoIds: Record<number, string> = {
  1: "b8f0dc11-0000-4000-8000-000000000001",
  2: "b8f0dc11-0000-4000-8000-000000000002",
  3: "b8f0dc11-0000-4000-8000-000000000003",
};

const legacyStorageKey = "rooma:favorite-rooms:v1";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function favoriteRoomDatabaseId(
  id: FavoriteRoomId
): string | null {
  if (typeof id === "number") {
    return demoIds[id] ?? null;
  }

  return uuidPattern.test(id) ? id.toLowerCase() : null;
}

export function favoriteRoomDisplayId(
  uuid: string
): FavoriteRoomId {
  const demo = Object.entries(demoIds).find(
    ([, id]) => id === uuid.toLowerCase()
  );

  return demo ? Number(demo[0]) : uuid;
}

type FavoritesSnapshot = {
  favoriteIds: FavoriteRoomId[];
  loading: boolean;
  error: string | null;
  userId: string | null;
};

const serverSnapshot: FavoritesSnapshot = {
  favoriteIds: [],
  loading: true,
  error: null,
  userId: null,
};

let snapshot = serverSnapshot;

const listeners = new Set<() => void>();

let stopAuth: (() => void) | null = null;
let requestVersion = 0;

const pendingRooms = new Set<string>();

function publish(next: FavoritesSnapshot) {
  snapshot = next;

  listeners.forEach((listener) => {
    listener();
  });
}

async function migrateLegacyFavorites(userId: string) {
  // Daha önce tarayıcıya kaydedilen örnek ilanları
  // Supabase'e aktarmayı dene.
  try {
    const raw = window.localStorage.getItem(
      legacyStorageKey
    );

    if (!raw) return;

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return;

    const oldIds = parsed.filter(
      (value): value is number =>
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value > 0
    );

    if (!oldIds.every((id) => demoIds[id])) return;

    const roomIds = [
      ...new Set(oldIds.map((id) => demoIds[id])),
    ];

    if (roomIds.length > 0) {
      const { error } = await supabase
        .from("favorites")
        .upsert(
          roomIds.map((room_id) => ({
            user_id: userId,
            room_id,
          })),
          {
            onConflict: "user_id,room_id",
            ignoreDuplicates: true,
          }
        );

      if (error) return;
    }

    // Aktarım başarılıysa eski kayıtları kaldır.
    window.localStorage.removeItem(legacyStorageKey);
  } catch {
    // Bağlantı veya localStorage hatasında
    // eski kayıtları silme.
  }
}

async function refreshFavorites() {
  const version = ++requestVersion;

  try {
    const {
      data: auth,
      error: authError,
    } = await supabase.auth.getUser();

    if (version !== requestVersion) return;

    if (authError) throw authError;

    if (!auth.user) {
      publish({
        favoriteIds: [],
        loading: false,
        error: null,
        userId: null,
      });
      return;
    }

    await migrateLegacyFavorites(auth.user.id);

    if (version !== requestVersion) return;

    const { data, error } = await supabase
      .from("favorites")
      .select("room_id")
      .eq("user_id", auth.user.id)
      .order("created_at", {
        ascending: true,
      });

    if (version !== requestVersion) return;

    if (error) throw error;

    const ids: FavoriteRoomId[] = Array.from(
      new Set(
        (data ?? []).map((row) =>
          favoriteRoomDisplayId(row.room_id)
        )
      )
    );

    publish({
      favoriteIds: ids,
      loading: false,
      error: null,
      userId: auth.user.id,
    });
  } catch (error) {
    if (version !== requestVersion) return;

    publish({
      ...snapshot,
      loading: false,
      error:
        error instanceof Error
          ? error.message
          : "Favoriler yüklenemedi.",
    });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  if (listeners.size === 1) {
    publish({
      ...snapshot,
      loading: true,
    });

    void refreshFavorites();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        ++requestVersion;

        publish({
          favoriteIds: [],
          loading: false,
          error: null,
          userId: null,
        });
      } else if (
        event === "SIGNED_IN" ||
        event === "USER_UPDATED"
      ) {
        // Auth callback içinde await kullanma.
        window.setTimeout(() => {
          if (listeners.size > 0) {
            void refreshFavorites();
          }
        }, 0);
      }
    });

    stopAuth = () => subscription.unsubscribe();
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      stopAuth?.();
      stopAuth = null;
      ++requestVersion;
    }
  };
}

function getSnapshot() {
  return snapshot;
}

async function toggleFavorite(
  roomId: FavoriteRoomId
): Promise<boolean> {
  const databaseId = favoriteRoomDatabaseId(roomId);

  if (
    !databaseId ||
    pendingRooms.has(databaseId)
  ) {
    return false;
  }

  pendingRooms.add(databaseId);

  try {
    const {
      data: auth,
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!auth.user) {
      throw new Error(
        "Favorilere eklemek için giriş yapmalısın."
      );
    }

    const isSaved =
      snapshot.userId === auth.user.id &&
      snapshot.favoriteIds.includes(roomId);

    if (isSaved) {
      const { data, error } = await supabase
        .from("favorites")
        .delete()
        .eq("user_id", auth.user.id)
        .eq("room_id", databaseId)
        .select("room_id");

      if (error) throw error;

      if (!data?.length) {
        throw new Error(
          "Favori silinemedi. Erişim izinlerini kontrol et."
        );
      }
    } else {
      const { error } = await supabase
        .from("favorites")
        .insert({
          user_id: auth.user.id,
          room_id: databaseId,
        });

      if (error) throw error;
    }

    const ids = isSaved
      ? snapshot.favoriteIds.filter(
          (id) => id !== roomId
        )
      : [...snapshot.favoriteIds, roomId];

    publish({
      favoriteIds: ids,
      loading: false,
      error: null,
      userId: auth.user.id,
    });

    return true;
  } catch (error) {
    publish({
      ...snapshot,
      error:
        error instanceof Error
          ? error.message
          : "Favori değiştirilemedi.",
    });

    return false;
  } finally {
    pendingRooms.delete(databaseId);
  }
}

export function useFavorites() {
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => serverSnapshot
  );

  return {
    favoriteIds: state.favoriteIds,
    loading: state.loading,
    error: state.error,
    toggleFavorite,
  };
}
