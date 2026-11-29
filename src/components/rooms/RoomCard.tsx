"use client";
import Image from "next/image";
import Link from "next/link";
import type { Room } from "@/data/rooms";
import { useLanguage } from "@/lib/useLanguage";
import { localizeRoomTitle, localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";
import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";

export default function RoomCard({room}: {room: Room}) {
  const {locale, dir, t} = useLanguage();
  const title = localizeRoomTitle(locale,room);
  const href = `/rooms/${room.id}`;
  return <article lang={locale} dir={dir} className="flex min-w-0 flex-col gap-3 text-[var(--rooma-ink)]">
    <div className="relative isolate aspect-[4/3] rounded-[14px] bg-[var(--rooma-raised)]">
      <Link href={href} aria-label={t("viewRoom",{title})} className="absolute inset-0 overflow-hidden rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2">
        <Image src={room.image} alt={title} fill sizes="(max-width: 599px) 92vw, (max-width: 1023px) 45vw, (max-width: 1440px) 30vw, 430px" className="object-cover"/>
      </Link>
      <FavoriteButton roomId={room.id} compact className="absolute end-2 top-2 z-10 max-w-[calc(100%-16px)] [&_button]:ms-auto [&_button]:h-11 [&_button]:w-11 [&_button]:rounded-full [&_button]:p-0 [&_[role=alert]]:rounded-lg [&_[role=alert]]:bg-[var(--rooma-surface)] [&_[role=alert]]:p-2"/>
    </div>
    <div className="grid min-w-0 gap-1 px-0.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1"><p className="text-sm font-medium break-words"><bdi>{room.location}</bdi></p><span className="text-xs text-[var(--rooma-muted)]">{t("sampleListing")}</span></div>
      <h3 className="text-base font-semibold leading-snug break-words"><Link href={href} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">{title}</Link></h3>
      <p className="text-sm text-[var(--rooma-muted)]">{t(room.furnished ? "furnished" : "unfurnished")} · <bdi>{localizedNumber(locale,room.size)} m²</bdi></p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><strong className="text-lg font-semibold"><bdi>{localizedPrice(locale,room.price)}</bdi></strong><span className="text-xs text-[var(--rooma-muted)]">{t("monthRent")}</span></p>
      <p className="text-sm text-[var(--rooma-muted)]">{t("estimatedTotal")} <bdi>{localizedPrice(locale,room.price+room.utilities)}</bdi></p>
      <CompareButton roomId={room.id} className="mt-1 justify-items-start [&_button]:w-auto [&_button]:rounded-[10px] [&_button]:px-3 [&_button]:text-xs [&_a]:min-h-11 [&_a]:inline-flex [&_a]:items-center"/>
    </div>
  </article>;
}
