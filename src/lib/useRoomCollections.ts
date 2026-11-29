
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import {
  favoriteRoomDatabaseId,
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";
import {
  COLLECTION_KEY,
  COLLECTION_LIMIT,
  COLLECTION_ROOM_LIMIT,
  parseCollections,
  toggleCollectionRoom,
  type CollectionRoomId,
  type RoomCollection,
} from "@/lib/roomCollections";

const CHANGE = "rooma:collections-updated";
const migrations = new Map<string, Promise<void>>();

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Koleksiyon işlemi başarısız.";

async function migrateOldCollections(userId: string) {
  const raw = localStorage.getItem(COLLECTION_KEY);
  if (!raw) return;

  const oldCollections = parseCollections(raw);
  if (!oldCollections.length) return;

  const mapKey = `${COLLECTION_KEY}:migration:${userId}`;
  let idMap: Record<string, string> = {};

  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(mapKey) ?? "{}"
    );
    if (
      stored &&
      typeof stored === "object" &&
      !Array.isArray(stored)
    ) {
      idMap = stored as Record<string, string>;
    }
  } catch {
    idMap = {};
  }

  const { data: existing, error } = await supabase
    .from("room_collections")
    .select("id")
    .eq("user_id", userId);

  if (error) throw error;

  const existingIds = new Set(
    (existing ?? []).map((item) => item.id)
  );

  for (const old of oldCollections) {
    const id = idMap[old.id] || crypto.randomUUID();

    idMap[old.id] = id;
    localStorage.setItem(mapKey, JSON.stringify(idMap));

    if (!existingIds.has(id)) {
      if (existingIds.size >= COLLECTION_LIMIT) {
        throw new Error(
          "Koleksiyon sınırına ulaşıldığı için eski veriler taşınamadı."
        );
      }

      const { error: insertError } = await supabase
        .from("room_collections")
        .insert({
          id,
          user_id: userId,
          name: old.name,
        });

      if (insertError) throw insertError;
      existingIds.add(id);
    }

    const converted = old.roomIds.map(
      favoriteRoomDatabaseId
    );

    if (converted.some((roomId) => roomId === null)) {
      throw new Error(
        "Eski koleksiyonda eşleştirilemeyen ilan var. Yerel kayıt silinmedi."
      );
    }

    const ids = [
      ...new Set(
        converted.filter(
          (roomId): roomId is string => roomId !== null
        )
      ),
    ];

    const { data: saved, error: selectError } =
      await supabase
        .from("room_collection_items")
        .select("room_id")
        .eq("collection_id", id);

    if (selectError) throw selectError;

    const savedIds = new Set(
      (saved ?? []).map((row) => row.room_id)
    );

    const missing = ids.filter(
      (roomId) => !savedIds.has(roomId)
    );

    if (missing.length) {
      const { error: itemError } = await supabase
        .from("room_collection_items")
        .insert(
          missing.map((room_id) => ({
            collection_id: id,
            room_id,
          }))
        );

      if (itemError) throw itemError;
    }
  }

  // Aktarımın tamamı başarılı olmadan eski veriyi silme.
  localStorage.removeItem(COLLECTION_KEY);
  localStorage.removeItem(mapKey);
}

async function migrateOnce(userId: string) {
  const running = migrations.get(userId);
  if (running) return running;

  const next = migrateOldCollections(userId);
  migrations.set(userId, next);

  try {
    await next;
  } finally {
    if (migrations.get(userId) === next) {
      migrations.delete(userId);
    }
  }
}

export function useRoomCollections() {
  const [collections, setCollections] = useState<RoomCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let version = 0;

    async function load(showLoading = false) {
      const request = ++version;
      if (showLoading) setLoading(true);

      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!auth.user) {
          if (active && request === version) {
            setCollections([]);
            setUserId(null);
            setError(null);
            setLoading(false);
          }
          return;
        }

        let migrationError: string | null = null;

        try {
          await migrateOnce(auth.user.id);
        } catch (e) {
          migrationError =
            `Eski koleksiyonlar aktarılamadı: ${errorText(e)}`;
        }

        const { data: groups, error: groupError } =
          await supabase
            .from("room_collections")
            .select("id,name")
            .eq("user_id", auth.user.id)
            .order("created_at", { ascending: true });

        if (groupError) throw groupError;

        const ids = (groups ?? []).map(
          (group) => group.id
        );

        let items: {
          collection_id: string;
          room_id: string;
        }[] = [];

        if (ids.length) {
          const { data, error: itemError } =
            await supabase
              .from("room_collection_items")
              .select("collection_id,room_id")
              .in("collection_id", ids)
              .order("created_at", { ascending: true });

          if (itemError) throw itemError;
          items = data ?? [];
        }

        if (!active || request !== version) return;

        const all = (groups ?? []).map((group) => ({
          id: group.id,
          name: group.name,
          roomIds: [
            ...new Set(
              items
                .filter(
                  (item) => item.collection_id === group.id
                )
                .map((item) =>
                  favoriteRoomDisplayId(item.room_id)
                )
            ),
          ],
        }));

        setCollections(all);
        setUserId(auth.user.id);
        setError(migrationError);
        setLoading(false);
      } catch (e) {
        if (active && request === version) {
          setCollections([]);
          setUserId(null);
          setError(errorText(e));
          setLoading(false);
        }
      }
    }

    const changed = () => {
      void load();
    };

    window.addEventListener(CHANGE, changed);
    void load(true);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setCollections([]);
        setUserId(null);
      }

      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED"
      ) {
        window.setTimeout(() => {
          if (active) void load(true);
        }, 0);
      }
    });

    return () => {
      active = false;
      ++version;
      subscription.unsubscribe();
      window.removeEventListener(CHANGE, changed);
    };
  }, []);

  async function checkUser() {
    const { data, error: authError } =
      await supabase.auth.getUser();

    if (authError) throw authError;

    if (!data.user) {
      throw new Error(
        "Koleksiyon oluşturmak için giriş yapmalısın."
      );
    }

    if (data.user.id !== userId) {
      throw new Error(
        "Koleksiyonların yüklenmesini bekle."
      );
    }

    return data.user.id;
  }

  async function create(name: string): Promise<string | null> {
    const clean = name.trim().slice(0, 60);

    if (
      loading ||
      !clean ||
      collections.length >= COLLECTION_LIMIT
    ) {
      return null;
    }

    try {
      const owner = await checkUser();
      const id = crypto.randomUUID();

      const { error: insertError } = await supabase
        .from("room_collections")
        .insert({
          id,
          user_id: owner,
          name: clean,
        });

      if (insertError) throw insertError;

      setCollections((old) => [
        ...old,
        { id, name: clean, roomIds: [] },
      ]);

      setError(null);
      window.dispatchEvent(new Event(CHANGE));

      return id;
    } catch (e) {
      setError(errorText(e));
      return null;
    }
  }

  async function remove(id: string): Promise<boolean> {
    if (
      loading ||
      !collections.some((group) => group.id === id)
    ) {
      return false;
    }

    try {
      const owner = await checkUser();

      const { error: itemError } = await supabase
        .from("room_collection_items")
        .delete()
        .eq("collection_id", id);

      if (itemError) throw itemError;

      const { data, error: deleteError } = await supabase
        .from("room_collections")
        .delete()
        .eq("id", id)
        .eq("user_id", owner)
        .select("id");

      if (deleteError) throw deleteError;

      if (!data?.length) {
        throw new Error("Koleksiyon silinemedi.");
      }

      setCollections((old) =>
        old.filter((group) => group.id !== id)
      );

      setError(null);
      window.dispatchEvent(new Event(CHANGE));

      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  }

  async function toggle(
    id: string,
    roomId: CollectionRoomId
  ): Promise<boolean> {
    const uuid = favoriteRoomDatabaseId(roomId);

    const displayId = uuid
      ? favoriteRoomDisplayId(uuid)
      : null;

    const group = collections.find(
      (item) => item.id === id
    );

    if (
      loading ||
      !uuid ||
      displayId === null ||
      !group
    ) {
      return false;
    }

    const saved = group.roomIds.includes(displayId);

    if (
      !saved &&
      group.roomIds.length >= COLLECTION_ROOM_LIMIT
    ) {
      return false;
    }

    try {
      await checkUser();

      if (saved) {
        const { data, error: deleteError } =
          await supabase
            .from("room_collection_items")
            .delete()
            .eq("collection_id", id)
            .eq("room_id", uuid)
            .select("room_id");

        if (deleteError) throw deleteError;

        if (!data?.length) {
          throw new Error(
            "İlan koleksiyondan çıkarılamadı."
          );
        }
      } else {
        const { error: insertError } =
          await supabase
            .from("room_collection_items")
            .insert({
              collection_id: id,
              room_id: uuid,
            });

        if (insertError) throw insertError;
      }

      setCollections((old) =>
        toggleCollectionRoom(old, id, displayId)
      );

      setError(null);
      window.dispatchEvent(new Event(CHANGE));

      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  }

  return {
    collections,
    loading,
    error,
    create,
    remove,
    toggle,
  };
}
