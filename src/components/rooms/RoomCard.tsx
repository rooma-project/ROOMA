"use client";
import { localizeRoomTitle, localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";

import { useLanguage } from "@/lib/useLanguage";
import Image from "next/image";
import Link from "next/link";
import type { Room } from "@/data/rooms";
import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";
export default function RoomCard({ room }: { room: Room }) {
  const { locale, t, arrow } = useLanguage();
  return (
    <article lang={locale} className="group flex h-full min-w-0 flex-col overflow-hidden rounded-[26px] border border-[#d5d8cb] bg-white text-[#202820] shadow-[0_5px_20px_#2028200a] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_#20282015] motion-reduce:transform-none motion-reduce:transition-none">
      <Link href={`/rooms/${room.id}`} className="relative block aspect-[4/3] overflow-hidden bg-[#FAF7F2]" aria-label={t("viewRoom", {title:localizeRoomTitle(locale, room)})}>
        <Image src={room.image} alt={localizeRoomTitle(locale, room)} width={640} height={480} sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" />
        <span className="absolute start-3 top-3 rounded-full bg-white px-3 py-2 text-xs font-semibold shadow-sm">{t("sampleListing")}</span>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#666E61]">{room.location}</p>
        <h3 className="text-xl font-bold leading-tight tracking-tight"><Link href={`/rooms/${room.id}`} className="hover:underline">{localizeRoomTitle(locale, room)}</Link></h3>
        <div className="flex flex-wrap gap-2 text-xs text-[#424c3f]"><span className="rounded-full bg-[#FAF7F2] px-3 py-2">{localizedNumber(locale, room.size)} m²</span><span className="rounded-full bg-[#FAF7F2] px-3 py-2">{t(room.furnished ? "furnished" : "unfurnished")}</span></div>
        <div className="mt-auto border-t border-[#d5d8cb] pt-4">
          <p className="flex flex-wrap items-baseline gap-2"><strong dir="ltr" className="text-3xl tracking-tight">{localizedPrice(locale, room.price)}</strong><span className="text-xs text-[#666E61]">{t("monthRent")}</span></p>
          <p className="mt-2 flex flex-wrap justify-between gap-1 text-sm text-[#666E61]">{t("estimatedTotal")} <strong dir="ltr" className="text-[#202820]">{localizedPrice(locale, room.price + room.utilities)}</strong></p>
          <Link href={`/rooms/${room.id}`} className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-[#D4F65A] px-4 py-3 text-center text-sm font-bold transition-colors hover:bg-[#202820] hover:text-white">{t("exploreSpace")} {arrow}</Link>
          <FavoriteButton roomId={room.id} className="mt-2 [&_button]:rounded-full [&_button]:min-h-12" />
          <CompareButton roomId={room.id} className="mt-2"/>
        </div>
      </div>
    </article>
  );
}
