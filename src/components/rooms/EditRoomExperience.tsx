
"use client";

import Link from "next/link";
import Image from "next/image";
import type { Room } from "@/data/rooms";
import { useLanguage } from "@/lib/useLanguage";
import { collectionCopy } from "@/lib/collectionCopy";
import { listingCopy } from "@/lib/listingCopy";
import {
  localizeRoomTitle,
  localizedNumber,
  localizedPrice,
} from "@/lib/sampleContentCopy";
import ListingIcon from "@/components/ui/ListingIcon";
import CreateRoomForm from "@/components/rooms/CreateRoomForm";

export default function EditRoomExperience({ room }: { room: Room }) {
  const { locale, dir, t } = useLanguage();
  const c = collectionCopy(locale);
  const l = listingCopy[locale];

  return (
    <section dir={dir} lang={locale} className="space-y-5 text-[#202820]">
      <div className="flex flex-wrap gap-3">
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-semibold"
        >
          <ListingIcon name="back" />
          {t("dashboard")}
        </Link>

        <Link
          href={`/rooms/${room.id}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-semibold"
        >
          <ListingIcon name="view" />
          {l.view}
        </Link>
      </div>

      <header className="rounded-[28px] bg-[#DCD6FA] p-5 sm:p-8">
        <div className="grid items-center gap-5 sm:grid-cols-[180px_1fr]">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
            <Image
              src={room.image}
              alt={localizeRoomTitle(locale, room)}
              fill
              sizes="(max-width: 640px) 100vw, 180px"
              className="object-cover"
            />
          </div>

          <div className="min-w-0">
            <p className="text-xs font-bold">
              {c.original} · {t("sampleListing")}
            </p>

            <h1
              className="mt-2 break-words text-3xl font-bold sm:text-4xl"
              dir="auto"
            >
              {localizeRoomTitle(locale, room)}
            </h1>

            <p dir="auto" className="mt-2 text-sm">
              {room.location}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-white px-3 py-2 text-sm font-bold">
                <bdi>{localizedPrice(locale, room.price)}</bdi>{" "}
                {t("monthRent")}
              </span>

              <span className="rounded-full bg-white px-3 py-2 text-sm">
                <bdi>{localizedNumber(locale, room.size)} m²</bdi>
              </span>

              <span className="rounded-full bg-white px-3 py-2 text-sm">
                {t(room.furnished ? "furnished" : "unfurnished")}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-4 text-sm">{c.editIntro}</p>
      </header>

      <div className="flex items-start gap-3 rounded-2xl border border-[#D5D8CB] bg-white p-4 text-sm">
        <ListingIcon name="info" />
        <p>{c.editNotice}</p>
      </div>

      <CreateRoomForm key={room.id} initialRoom={room} />
    </section>
  );
}
