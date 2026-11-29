
"use client";

import { useState } from "react";
import Link from "next/link";

import { useLanguage } from "@/lib/useLanguage";
import {
  useFavorites,
  type FavoriteRoomId,
} from "@/lib/useFavorites";
import { useRoomCollections } from "@/lib/useRoomCollections";

type Props = {
  roomId: FavoriteRoomId;
  className?: string;
};

export default function CollectionPicker({
  roomId,
  className = "",
}: Props) {
  const { locale } = useLanguage();
  const [open, setOpen] = useState(false);

  const tr = locale === "tr";

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="rooma-motion-press flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#D5D8CB] bg-[#FAF7F2] px-4 py-3 text-sm font-semibold text-[#202820] transition-colors hover:border-[#202820] hover:bg-[#DCD6FA]"
      >
        <span aria-hidden="true">+</span>
        {tr ? "Koleksiyona Ekle" : "Add to collection"}
      </button>

      {open && (
        <CollectionPickerContent roomId={roomId} tr={tr} />
      )}
    </div>
  );
}

function CollectionPickerContent({
  roomId,
  tr,
}: {
  roomId: FavoriteRoomId;
  tr: boolean;
}) {
  const {
    collections,
    loading: collectionsLoading,
    error: collectionsError,
    toggle,
  } = useRoomCollections();

  const {
    favoriteIds,
    loading: favoritesLoading,
    toggleFavorite,
  } = useFavorites();

  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);

  async function changeCollection(collectionId: string) {
    if (busy !== null) return;

    const collection = collections.find(
      (item) => item.id === collectionId
    );

    if (!collection) return;

    const alreadyAdded = collection.roomIds.includes(roomId);

    setBusy(collectionId);
    setMessage("");
    setHasError(false);

    try {
      // Koleksiyona eklenmeden önce favorilere kaydet.
      if (!alreadyAdded && !favoriteIds.includes(roomId)) {
        const saved = await toggleFavorite(roomId);

        if (!saved) {
          setHasError(true);
          setMessage(
            tr
              ? "İlan favorilere kaydedilemedi. Giriş ve Supabase izinlerini kontrol et."
              : "Could not save to favorites. Check your login and permissions."
          );
          return;
        }
      }

      const success = await toggle(collectionId, roomId);

      if (!success) {
        setHasError(true);
        setMessage(
          tr
            ? "Koleksiyon güncellenemedi. Supabase erişim izinlerini kontrol et."
            : "Could not update collection. Check Supabase permissions."
        );
        return;
      }

      setMessage(
        alreadyAdded
          ? tr
            ? `"${collection.name}" koleksiyonundan çıkarıldı.`
            : `Removed from "${collection.name}".`
          : tr
            ? `"${collection.name}" koleksiyonuna eklendi.`
            : `Added to "${collection.name}".`
      );
    } catch (error) {
      setHasError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : tr
            ? "Bir hata oluştu."
            : "Something went wrong."
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-3 rounded-2xl border border-[#D5D8CB] bg-white p-4 shadow-sm">
      <p className="mb-3 text-sm font-bold text-[#202820]">
        {tr ? "Koleksiyon seç" : "Choose a collection"}
      </p>

      {collectionsLoading || favoritesLoading ? (
        <p className="text-sm text-[#666E61]">
          {tr ? "Yükleniyor..." : "Loading..."}
        </p>
      ) : collections.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-[#666E61]">
            {tr
              ? "Henüz koleksiyonun yok."
              : "You don't have any collections yet."}
          </p>

          <Link
            href="/favorites"
            className="inline-flex min-h-10 items-center rounded-full bg-[#D4F65A] px-4 text-sm font-semibold text-[#202820]"
          >
            {tr ? "Koleksiyon oluştur" : "Create collection"}
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {collections.map((collection) => {
            const selected =
              collection.roomIds.includes(roomId);

            return (
              <button
                type="button"
                key={collection.id}
                aria-pressed={selected}
                disabled={busy !== null}
                onClick={() => {
                  void changeCollection(collection.id);
                }}
                className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors disabled:opacity-60 ${
                  selected
                    ? "border-[#527118] bg-[#D4F65A] text-[#202820]"
                    : "border-[#D5D8CB] bg-[#FAF7F2] text-[#202820] hover:border-[#527118]"
                }`}
              >
                <span className="min-w-0 break-words">
                  {collection.name}
                </span>

                <span className="shrink-0">
                  {busy === collection.id
                    ? "..."
                    : selected
                      ? tr
                        ? "✓ Eklendi"
                        : "✓ Added"
                      : tr
                        ? "+ Ekle"
                        : "+ Add"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {collectionsError && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {collectionsError}
        </p>
      )}

      {message && (
        <p
          role={hasError ? "alert" : "status"}
          className={`mt-3 text-xs ${
            hasError
              ? "text-red-700"
              : "text-[#527118]"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
