
"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { toast } from "@/lib/toast";

import {
  useFavorites,
  type FavoriteRoomId,
} from "@/lib/useFavorites";

interface FavoriteButtonProps {
  roomId: FavoriteRoomId;
  className?: string;
  compact?: boolean;
}

export default function FavoriteButton({
  roomId,
  className = "",
  compact = false,
}: FavoriteButtonProps) {
  const { t } = useLanguage();

  const {
    favoriteIds,
    toggleFavorite,
    loading,
    error: favoritesError,
  } = useFavorites();

  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const isSaved = favoriteIds.includes(roomId);

  async function handleFavoriteClick() {
    if (busy || loading) return;

    setBusy(true);
    setError(false);

    const wasSaved = isSaved;

    try {
      const success = await toggleFavorite(roomId);

      if (!success) {
        setError(true);

        toast.error(
          t("favoriteError"),
          t("favoriteErrorDetail")
        );
      } else if (wasSaved) {
        toast.info(
          t("favoriteRemoved"),
          t("favoriteRemovedDesc")
        );
      } else {
        toast.success(
          t("savedFavorite"),
          t("favoriteAddedDesc")
        );
      }
    } catch {
      setError(true);

      toast.error(
        t("favoriteError"),
        t("favoriteErrorDetail")
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        aria-pressed={isSaved}
        aria-busy={busy || loading}
        aria-label={
          isSaved
            ? t("savedFavorite")
            : t("saveFavorite")
        }
        disabled={busy || loading}
        onClick={handleFavoriteClick}
        className={`rooma-motion-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-center text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-60 ${
          isSaved
            ? "border-[#202820] bg-[#D4F65A] text-[#202820]"
            : "border-[#D5D8CB] bg-white text-[#202820] hover:border-[#202820] hover:bg-[#FAF7F2]"
        }`}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill={isSaved ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
        </svg>

        <span
          className={compact ? "sr-only" : undefined}
        >
          {busy
            ? "..."
            : isSaved
              ? t("savedFavorite")
              : t("saveFavorite")}
        </span>
      </button>

      {error && (
        <p
          role="alert"
          className="mt-2 text-xs text-red-700"
        >
          {favoritesError ??
            t("favoriteErrorDetail")}
        </p>
      )}
    </div>
  );
}
