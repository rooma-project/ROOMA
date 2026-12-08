
"use client";

import Image from "next/image";
import Link from "next/link";

import type { Room } from "@/data/rooms";

import { useLanguage } from "@/lib/useLanguage";

import {
  localizeRoomTitle,
  localizedNumber,
  localizedPrice,
} from "@/lib/sampleContentCopy";

import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";
import CollectionPicker from "@/components/rooms/CollectionPicker";

export type CardRoom = Omit<Room, "id"> & {
  id: number | string;
  isDemo?: boolean;
  currency?: string;
};

export default function RoomCard({
  room,
}: {
  room: CardRoom;
}) {
  const { locale, dir, t } = useLanguage();

  const isDemo =
    room.isDemo ??
    (typeof room.id === "number");

  const title =
    isDemo && typeof room.id === "number"
      ? localizeRoomTitle(locale, {
          id: room.id,
          title: room.title,
        })
      : room.title;

  const href = `/rooms/${room.id}`;

  const image =
    room.image || "/images/main3.webp";

  function formatRoomPrice(amount: number) {
    const currency = room.currency || "TRY";

    if (currency === "TRY") {
      return localizedPrice(locale, amount);
    }

    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(amount);
    } catch {
      return `${currency} ${localizedNumber(
        locale,
        amount
      )}`;
    }
  }

  return (
    <article
      lang={locale}
      dir={dir}
      className="flex min-w-0 flex-col gap-3 text-[var(--rooma-ink)]"
    >
      {/* İlan fotoğrafı */}

      <div className="relative isolate aspect-[4/3] rounded-[14px] bg-[var(--rooma-raised)]">
        <Link
          href={href}
          aria-label={t("viewRoom", { title })}
          className="absolute inset-0 overflow-hidden rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Image
            src={image}
            alt={title}
            fill
            unoptimized={
              image.startsWith("https://") ||
              image.startsWith("http://")
            }
            sizes="(max-width: 599px) 92vw, (max-width: 1023px) 45vw, (max-width: 1440px) 30vw, 430px"
            className="object-cover"
          />
        </Link>

        {/* Supabase favori sistemi */}

        <FavoriteButton
          roomId={room.id}
          compact
          className="absolute end-2 top-2 z-10 max-w-[calc(100%-16px)] [&_button]:ms-auto [&_button]:h-11 [&_button]:w-11 [&_button]:rounded-full [&_button]:p-0 [&_[role=alert]]:rounded-lg [&_[role=alert]]:bg-[var(--rooma-surface)] [&_[role=alert]]:p-2"
        />
      </div>

      {/* İlan bilgileri */}

      <div className="grid min-w-0 gap-1 px-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <p className="break-words text-sm font-medium">
            <bdi>{room.location}</bdi>
          </p>

          {isDemo && (
            <span className="text-xs text-[var(--rooma-muted)]">
              {t("sampleListing")}
            </span>
          )}
        </div>

        {/* İlan başlığı */}

        <h3 className="break-words text-base font-semibold leading-snug">
          <Link
            href={href}
            className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {title}
          </Link>
        </h3>

        {/* Eşya durumu ve metrekare */}

        <p className="text-sm text-[var(--rooma-muted)]">
          {t(
            room.furnished
              ? "furnished"
              : "unfurnished"
          )}

          {" · "}

          <bdi>
            {localizedNumber(locale, room.size)} m²
          </bdi>
        </p>

        {/* Aylık kira */}

        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <strong className="text-lg font-semibold">
            <bdi>
              {formatRoomPrice(room.price)}
            </bdi>
          </strong>

          <span className="text-xs text-[var(--rooma-muted)]">
            {t("monthRent")}
          </span>
        </p>

        {/* Kira ve faturaların toplamı */}

        <p className="text-sm text-[var(--rooma-muted)]">
          {t("estimatedTotal")}{" "}

          <bdi>
            {formatRoomPrice(
              room.price + room.utilities
            )}
          </bdi>
        </p>

        {/* Supabase karşılaştırma sistemi */}

        <CompareButton
          roomId={room.id}
          className="mt-1 justify-items-start [&_button]:w-auto [&_button]:rounded-[10px] [&_button]:px-3 [&_button]:text-xs [&_a]:min-h-11 [&_a]:inline-flex [&_a]:items-center"
        />

        {/* Supabase koleksiyon sistemi */}

        <CollectionPicker
          roomId={room.id}
          className="mt-1 [&>button]:min-h-11 [&>button]:w-auto [&>button]:rounded-[10px] [&>button]:border-[var(--rooma-line)] [&>button]:bg-[var(--rooma-surface)] [&>button]:px-3 [&>button]:text-xs [&>button]:text-[var(--rooma-ink)] [&>button]:hover:bg-[var(--rooma-raised)]"
        />
      </div>
    </article>
  );
}
