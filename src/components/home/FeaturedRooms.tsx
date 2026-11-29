
"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { sampleMarket } from "@/lib/markets";
import { RegionGate } from "@/components/ui/RegionSelector";
import { useMotionList } from "@/lib/useMotionList";
import { getPublishedRooms, type PublishedRoom } from "@/lib/supabase/rooms";
import type { RoomFilters } from "./SearchBar";
import MobileRoomFilters from "@/components/ui/MobileRoomFilters";
import RoomCard, { type CardRoom } from "@/components/rooms/RoomCard";

const initialFilters: RoomFilters = {
  location: "",
  minPrice: "",
  maxPrice: "",
  minSize: "",
  furnished: "all",
  sort: "default",
};

const fold = (text: string) =>
  text.toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const demoIds: Record<string, number> = {
  "b8f0dc11-0000-4000-8000-000000000001": 1,
  "b8f0dc11-0000-4000-8000-000000000002": 2,
  "b8f0dc11-0000-4000-8000-000000000003": 3,
};

function toCardRoom(room: PublishedRoom): CardRoom {
  const demoId = room.isDemo ? demoIds[room.id] : undefined;

  return {
    id: demoId ?? room.id,
    title: room.title.replace(/^ÖRNEK\s*-\s*/i, ""),
    location: room.location,
    price: room.rent,
    size: room.size,
    furnished: room.furnished,
    image: room.imageUrl ??
      (demoId ? `/images/room-${demoId}.jpeg` : "/images/main3.webp"),
    description: room.description,
    deposit: room.deposit,
    utilities: room.utilities,
    amenities: room.amenities,
    isDemo: room.isDemo,
    currency: room.currency,
  };
}

export default function FeaturedRooms() {
  return (
    <RegionGate>
      <FeaturedRoomsContent />
    </RegionGate>
  );
}

function FeaturedRoomsContent() {
  const { locale, t, arrow } = useLanguage();
  const [filters, setFilters] = useState<RoomFilters>(initialFilters);
  const [rooms, setRooms] = useState<CardRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    getPublishedRooms()
      .then((data) => {
        if (active) setRooms(data.map(toCardRoom));
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "İlanlar yüklenemedi."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const invalidFilters =
    [filters.minPrice, filters.maxPrice, filters.minSize].some(
      value =>
        value !== "" &&
        (!Number.isFinite(Number(value)) || Number(value) < 0)
    ) ||
    (
      filters.minPrice !== "" &&
      filters.maxPrice !== "" &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    );

  const filteredRooms = invalidFilters
    ? []
    : rooms.filter(
        room =>
          fold(room.location).includes(fold(filters.location.trim())) &&
          (filters.minPrice === "" || room.price >= Number(filters.minPrice)) &&
          (filters.maxPrice === "" || room.price <= Number(filters.maxPrice)) &&
          (filters.minSize === "" || room.size >= Number(filters.minSize)) &&
          (
            filters.furnished === "all" ||
            (filters.furnished === "yes" && room.furnished) ||
            (filters.furnished === "no" && !room.furnished)
          )
      );

  const sortedRooms = [...filteredRooms].sort((a, b) => {
    switch (filters.sort) {
      case "price-asc":
        return a.price - b.price;
      case "price-desc":
        return b.price - a.price;
      case "size-desc":
        return b.size - a.size;
      case "size-asc":
        return a.size - b.size;
      default:
        return 0;
    }
  });

  const grid = useMotionList(
    sortedRooms.map(room => room.id).join(","),
    locale
  );

  function resetFilters() {
    setFilters({ ...initialFilters });
  }

  return (
    <section
      lang={locale}
      id="rooms"
      className="bg-[#FAF7F2] text-[#202820]"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 md:px-12 md:py-20">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#666E61]">
          ✳ {t("roomEdit")} / {sampleMarket.city}
        </p>

        <h2 className="text-5xl font-bold leading-[1.04] tracking-tighter md:text-7xl">
          {t("findSpace")}.
        </h2>

        <p className="mb-8 mt-3 font-serif text-xl italic text-[#666E61] md:text-2xl">
          {t("somewhereYou")}
        </p>

        <MobileRoomFilters
          filters={filters}
          onChange={setFilters}
          onReset={resetFilters}
        />

        <div className="my-7 flex flex-wrap items-center justify-between gap-3">
          <p
            className="text-sm text-[#666E61]"
            role="status"
            aria-atomic="true"
          >
            {loading
              ? (locale === "tr" ? "İlanlar yükleniyor..." : "Loading rooms...")
              : invalidFilters
                ? t("checkFilters")
                : t(
                    sortedRooms.length === 1 ? "foundRoom" : "foundRooms",
                    { count: sortedRooms.length }
                  )}
          </p>

          <span className="rounded-full border border-[#D5D8CB] bg-white px-3 py-2 text-xs text-[#666E61]">
            {sampleMarket.city} · ROOMA
          </span>
        </div>

        {loading ? (
          <p className="rounded-[26px] bg-white p-6" role="status">
            {locale === "tr" ? "İlanlar yükleniyor..." : "Loading rooms..."}
          </p>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-[26px] border border-red-200 bg-red-50 p-6 text-red-800"
          >
            {loadError}
          </div>
        ) : invalidFilters ? (
          <div
            role="alert"
            className="rounded-[26px] border border-[#E8B9AE] bg-[#FFF2EE] p-6 text-sm text-[#862E25]"
          >
            <h3 className="mb-2 font-bold">{t("checkFilterTitle")}</h3>
            {t("invalidRent")}
          </div>
        ) : sortedRooms.length > 0 ? (
          <div
            ref={grid}
            className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {sortedRooms.map(room => (
              <div
                key={room.id}
                data-motion-key={String(room.id)}
                className="min-w-0"
              >
                <RoomCard room={room} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-[28px] border border-[#D5D8CB] bg-white px-6 py-14 text-center">
            <div
              aria-hidden="true"
              className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-[#DCD6FA] text-3xl"
            >
              ✳
            </div>
            <h3 className="text-3xl font-bold tracking-tight">
              {t("nothingYet")}
            </h3>
            <p className="mt-3 text-[#666E61]">
              {t("tryOtherFilters")}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 rounded-full bg-[#D4F65A] px-6 py-3 font-bold text-[#202820] transition-colors hover:bg-[#202820] hover:text-white"
            >
              {t("resetFilters")} {arrow}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
