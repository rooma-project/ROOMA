"use client";
import { localizeRoomTitle, localizedNumber } from "@/lib/sampleContentCopy";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";

import { getPulsePoints, pulseCategories, straightLineKm, pulseIconPaths, type PulseIconName, type PulseCategory } from "@/lib/cityPulse";
import { useRegion } from "@/lib/useRegion";
import { sampleMarket } from "@/lib/markets";
import CompareButton from "@/components/rooms/CompareButton";
import { RegionGate } from "@/components/ui/RegionSelector";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";

import type { RoomFilters } from "@/components/home/SearchBar";
import MobileRoomFilters from "@/components/ui/MobileRoomFilters";
import type { MapRoom } from "@/data/mapRooms";
import { getPublishedRooms } from "@/lib/supabase/rooms";
import { getRoomMapPositions } from "@/lib/supabase/demoData";
import { favoriteRoomDisplayId } from "@/lib/useFavorites";
import FavoriteButton from "@/components/rooms/FavoriteButton";
const RoomMap = dynamic(() => import("./RoomMap"), {
  ssr: false,
  loading: MapLoading,
});
function MapLoading() { const { locale } = useLanguage(); return (
    <div className="flex h-full items-center justify-center bg-background">
      <p className="animate-pulse text-sm font-semibold text-muted">
        {exploreCopy[locale].loadingMap}
      </p>
    </div>
  );
}

function PulseIcon({ name, className = "h-5 w-5" }: { name: PulseIconName; className?: string }) {
  return <svg aria-hidden="true" focusable="false" className={`shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={pulseIconPaths[name]} /></svg>;
}

const gestureCopy = {
  "en": [
    "Move the map",
    "Scroll the page"
  ],
  "tr": [
    "Haritayı hareket ettir",
    "Sayfayı kaydır"
  ],
  "de": [
    "Karte verschieben",
    "Seite scrollen"
  ],
  "es": [
    "Mover el mapa",
    "Desplazar la página"
  ],
  "fr": [
    "Déplacer la carte",
    "Faire défiler la page"
  ],
  "it": [
    "Sposta la mappa",
    "Scorri la pagina"
  ],
  "ru": [
    "Перемещать карту",
    "Прокручивать страницу"
  ],
  "nb": [
    "Flytt kartet",
    "Rull siden"
  ],
  "ar": [
    "حرّك الخريطة",
    "مرّر الصفحة"
  ],
  "pt": [
    "Mover o mapa",
    "Deslocar a página"
  ],
  "pl": [
    "Przesuwaj mapę",
    "Przewijaj stronę"
  ],
  "nl": [
    "Kaart bewegen",
    "Pagina scrollen"
  ],
  "uk": [
    "Переміщати карту",
    "Прокручувати сторінку"
  ],
  "ko": [
    "지도 이동",
    "페이지 스크롤"
  ],
  "hr": [
    "Pomiči kartu",
    "Pomiči stranicu"
  ],
  "ja": [
    "地図を動かす",
    "ページをスクロール"
  ],
  "zh": [
    "移动地图",
    "滚动页面"
  ],
  "el": [
    "Μετακίνηση χάρτη",
    "Κύλιση σελίδας"
  ],
  "bg": [
    "Местене на картата",
    "Превъртане на страницата"
  ]
} as const;

const initialFilters: RoomFilters = {
  location: "",
  minPrice: "",
  maxPrice: "",
  minSize: "",
  furnished: "all",
  sort: "default",
};

function normalizeLocation(value: string) {
  return value.trim().toLocaleLowerCase("tr-TR")
    .normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i");
}

export default function MapExplorer() {
  return <RegionGate><MapExplorerContent /></RegionGate>;
}

function MapExplorerContent() {
  const { locale, t, arrow } = useLanguage();
  const c = exploreCopy[locale];
  const pointName = (p: {category:PulseCategory; id:string}) => `${c.example} · ${p.category === "social" ? c.socialSpace : c[p.category]} ${p.id.endsWith("1") ? "A" : "B"}`;
  const { market } = useRegion();
  const activeMarket = market ?? sampleMarket; // RegionGate prevents unknown markets from rendering.
  const [layers,setLayers] = useState<PulseCategory[]>([]);
  const [showRooms,setShowRooms] = useState(true);
  const [mobileInteractive,setMobileInteractive] = useState(false);
  const [selectedPointId,setSelectedPointId] = useState<string | null>(null);
  const [campusId,setCampusId] = useState("");
  const points = getPulsePoints(activeMarket.id);
  const visiblePoints = points.filter(point => layers.includes(point.category));
  const campus = points.find(point => point.id === campusId && point.category === "campus");
  function selectRoom(id:number|string) { setSelectedPointId(null); setSelectedRoomId(id); }
  function selectPoint(id:string) { setSelectedRoomId(null); setSelectedPointId(id); }
  const [filters, setFilters] = useState<RoomFilters>(initialFilters);
  const [selectedRoomId, setSelectedRoomId] = useState<number | string | null>(null);
  const [mapRooms, setMapRooms] = useState<MapRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([getPublishedRooms(), getRoomMapPositions()])
      .then(([published, positions]) => {
        if (!active) return;
        const locations = new Map(positions.map((p) => [p.roomId, p]));
        const mapped: MapRoom[] = published.flatMap((room) => {
          const point = locations.get(room.id);
          if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return [];
          return [{
            id: room.isDemo ? favoriteRoomDisplayId(room.id) : room.id,
            title: room.title.replace(/^ÖRNEK\s*-\s*/i, ""),
            location: room.location,
            price: room.rent,
            size: room.size,
            furnished: room.furnished,
            image: room.imageUrl ?? "/images/main3.webp",
            description: room.description,
            deposit: room.deposit,
            utilities: room.utilities,
            amenities: room.amenities,
            currency: room.currency,
            isDemo: room.isDemo,
            latitude: point.latitude,
            longitude: point.longitude,
          }];
        });
        setMapRooms(mapped);
      })
      .catch((reason:unknown) => {
        if (active) setRoomsError(reason instanceof Error ? reason.message : "Harita ilanları yüklenemedi.");
      })
      .finally(() => { if (active) setRoomsLoading(false); });
    return () => { active = false; };
  }, []);
  const roomTitle = (room: MapRoom) => localizeRoomTitle(locale, {
    id: typeof room.id === "number" ? room.id : -1, title: room.title,
  });
  const money = (amount: number, currency = "TRY") => {
    try { return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount); }
    catch { return `${currency} ${amount}`; }
  };

  const invalidFilters =
    [filters.minPrice, filters.maxPrice, filters.minSize].some(
      (value) => value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0)
    ) ||
    (filters.minPrice !== "" && filters.maxPrice !== "" &&
      Number(filters.minPrice) > Number(filters.maxPrice));

  const filteredRooms = useMemo(() => {
    if (invalidFilters) return [];

    return mapRooms.filter((room) => {
      return (
        normalizeLocation(room.location).includes(normalizeLocation(filters.location)) &&
        (filters.minPrice === "" || room.price >= Number(filters.minPrice)) &&
        (filters.maxPrice === "" || room.price <= Number(filters.maxPrice)) &&
        (filters.minSize === "" || room.size >= Number(filters.minSize)) &&
        (filters.furnished === "all" ||
          (filters.furnished === "yes" && room.furnished) ||
          (filters.furnished === "no" && !room.furnished))
      );
    }).sort((a, b) => {
      switch (filters.sort) {
        case "price-asc": return a.price - b.price;
        case "price-desc": return b.price - a.price;
        case "size-asc": return a.size - b.size;
        case "size-desc": return b.size - a.size;
        default: return 0;
      }
    });
  }, [filters, invalidFilters, mapRooms]);

  function changeFilters(next: RoomFilters) {
    setFilters(next);
    setSelectedRoomId(null);
    setSelectedPointId(null);
  }

  function resetFilters() {
    changeFilters({ ...initialFilters });
  }

  return (
    <section className="mx-auto max-w-[1600px] bg-[#FAF7F2] px-4 py-12 text-[#202820] sm:px-6 md:px-12 md:py-20">
      <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-muted">
        ✳ ROOMA / CITY PULSE
      </p>
      <h1 className="max-w-5xl text-4xl font-black leading-[1.12] tracking-tighter sm:text-6xl lg:text-8xl">
        {t("map")} <span className="block break-words font-serif font-normal italic">{t("makeCityYours")}</span>
      </h1>
      <p className="mb-10 mt-6 max-w-xl text-lg leading-relaxed text-muted">
        {t("yourRegion")}: {activeMarket.city}. {c.fictional}
      </p>

      <MobileRoomFilters filters={filters} onChange={changeFilters} onReset={resetFilters} />
      <p className="mt-3 text-xs text-muted">{c.rentNote}</p>
      {roomsLoading&&<p role="status" className="mt-3 text-sm text-[#666E61]">{locale==="tr"?"Haritadaki ilanlar yükleniyor...":"Loading map listings..."}</p>}
      {roomsError&&<p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{roomsError}</p>}

      <section className="my-6 rounded-[28px] border border-[#D5D8CB] bg-white p-4 shadow-sm sm:p-6" aria-label={c.layers}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-[#666E61]">{t("discover")}</p><h2 className="mt-1 flex items-center gap-2 text-xl font-bold"><PulseIcon name="layers" />{c.layers}</h2></div><span className="rounded-full bg-[#FAF7F2] px-3 py-2 text-xs font-semibold">{t("demo")}</span></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" aria-pressed={showRooms} onClick={()=>{setShowRooms(v=>!v);setSelectedRoomId(null);}} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] px-4 py-2 text-sm font-bold transition-colors motion-reduce:transition-none ${showRooms ? "bg-[#D4F65A]" : "bg-[#FAF7F2]"}`}><PulseIcon name="room" /> {t("rooms")} <PulseIcon name={showRooms ? "check" : "plus"} className="h-4 w-4" /></button>
          {pulseCategories.map(category=><button key={category.id} type="button" aria-pressed={layers.includes(category.id)} onClick={()=>{setLayers(old=>old.includes(category.id)?old.filter(id=>id!==category.id):[...old,category.id]);setSelectedPointId(null);}} data-pulse-layer="true" style={{backgroundColor:layers.includes(category.id)?category.color:"var(--rooma-canvas)",color:layers.includes(category.id)?"#202820":"var(--rooma-ink)"}} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] px-4 py-2 text-sm font-bold transition-colors motion-reduce:transition-none"><PulseIcon name={category.id} /> {category.id === "social" ? c.socialSpace : c[category.id]} <PulseIcon name={layers.includes(category.id)?"check":"plus"} className="h-4 w-4" /></button>)}
        </div>
        <p className="mt-3 text-xs text-[#666E61]">{c.fictional}</p>
        {visiblePoints.length>0 && <div className="mt-4 flex flex-wrap gap-2" aria-label={c.layers}>{visiblePoints.map(point=><button key={point.id} type="button" aria-pressed={selectedPointId===point.id} onClick={()=>selectPoint(point.id)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-start text-xs font-semibold ${selectedPointId===point.id?"border-[#202820] bg-[#EAF3CF]":"border-[#D5D8CB] bg-white"}`}><PulseIcon name={point.category} className="h-4 w-4" />{pointName(point)} · {point.area}</button>)}</div>}
        <div className="mt-5 rounded-2xl bg-[#DCD6FA] p-4"><h3 className="flex items-center gap-2 font-bold"><PulseIcon name="campus" /> {c.radar}</h3><p className="mt-1 text-xs text-[#51476C]">{c.distance}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" aria-pressed={!campus} onClick={()=>setCampusId("")} className={`min-h-11 rounded-full border px-3 py-2 text-sm ${!campus?"border-[#202820] bg-[#202820] text-white":"border-[#B8AED9] bg-white"}`}>{c.off}</button>{points.filter(point=>point.category==="campus").map(point=><button key={point.id} type="button" aria-pressed={campusId===point.id} onClick={()=>{setCampusId(point.id);setLayers(old=>old.includes("campus")?old:[...old,"campus"]);selectPoint(point.id);}} className={`min-h-11 rounded-full border px-3 py-2 text-sm ${campusId===point.id?"border-[#202820] bg-[#202820] text-white":"border-[#B8AED9] bg-white"}`}>{pointName(point)}</button>)}</div></div>
      </section>
      <div className="my-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted" aria-live="polite">
          {invalidFilters ? t("checkFilters") : t(filteredRooms.length===1?"foundRoom":"foundRooms",{count:filteredRooms.length})}
        </p>
        <Link href="/rooms" className="inline-flex items-center gap-2 rounded-full border border-[#D5D8CB] bg-white px-5 py-3 text-sm font-semibold transition-colors hover:bg-[#D4F65A] motion-reduce:transition-none">
          <PulseIcon name="list" className="h-4 w-4" /> {c.listView} <PulseIcon name="arrow" className="h-4 w-4" />
        </Link>
      </div>

      {invalidFilters && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {t("invalidRent")}
        </p>
      )}

      <div className="mb-3 flex lg:hidden">
        <button type="button" aria-pressed={mobileInteractive} onClick={()=>setMobileInteractive(v=>!v)} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] px-4 py-2 text-sm font-semibold ${mobileInteractive?"bg-[#D4F65A]":"bg-white"}`}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v18M3 12h18m-12-6 3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/></svg>
          {gestureCopy[locale][mobileInteractive?1:0]}
        </button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="relative isolate h-[420px] min-w-0 overflow-hidden rounded-[28px] border border-[#D5D8CB] bg-white shadow-sm lg:h-[620px]">
          <RoomMap rooms={filteredRooms} selectedRoomId={selectedRoomId} onSelectRoom={selectRoom} market={activeMarket} points={visiblePoints} selectedPointId={selectedPointId} onSelectPoint={selectPoint} showRooms={showRooms} mobileInteractive={mobileInteractive} />
        </div>

        <div className="min-w-0 space-y-4 lg:max-h-[620px] lg:overflow-y-auto">
          {filteredRooms.map((room) => {
            const isSelected = selectedRoomId === room.id;
            return (
              <article key={room.id} className={`rounded-[26px] border bg-white p-4 transition-colors motion-reduce:transition-none ${isSelected ? "border-foreground ring-1 ring-inset ring-foreground" : "border-border"}`}>
                <div className="relative aspect-[16/9] overflow-hidden rounded-2xl">
                  <Image src={room.image} alt={roomTitle(room)} fill sizes="(max-width: 1024px) 100vw, 40vw" unoptimized={room.image.startsWith("https://")} className="object-cover" />
                  <span className="absolute left-3 top-3 rounded-full bg-[#D4F65A] px-3 py-2 text-xs font-bold">
                    {money(room.price, room.currency)} {t("monthRent")}
                  </span>
                </div>
                <div className="pt-5">
                  <h2 className="text-2xl font-black tracking-tight">{roomTitle(room)}</h2>
                  <p className="mt-2 text-sm text-muted">{room.location} · {localizedNumber(locale, room.size)} m²</p>
                  <p className="mt-2 text-sm text-muted">{room.furnished ? t("furnished") : t("unfurnished")}</p>
                  <p className="mt-2 text-sm font-bold">{t("estimatedTotal")}:  {money(room.price + room.utilities, room.currency)}</p>
                  {campus && <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#DCD6FA] p-3 text-xs font-semibold"><PulseIcon name="campus" className="h-4 w-4" />{pointName(campus)}: {straightLineKm(room,campus).toLocaleString(locale,{maximumFractionDigits:1})} km · {c.distance}</p>}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button type="button" aria-pressed={isSelected} onClick={() => {setShowRooms(true); selectRoom(room.id);}} className={`inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold transition-colors motion-reduce:transition-none ${isSelected ? "bg-[#202820] text-white" : "bg-[#D4F65A] hover:bg-[#202820] hover:text-white"}`}>
                      <PulseIcon name={isSelected ? "check" : "pin"} className="h-4 w-4" /> {isSelected ? c.selectedMap : c.showMap}
                    </button>
                    <Link href={`/rooms/${room.id}`} className="rounded-full border border-[#D5D8CB] px-4 py-3 text-sm font-semibold hover:bg-[#FAF7F2]">
                      {t("exploreSpace")} {arrow}
                    </Link>
                  </div>
                  <FavoriteButton roomId={room.id} className="mt-3" />
                  <CompareButton roomId={room.id} className="mt-2" />
                </div>
              </article>
            );
          })}

          {filteredRooms.length === 0 && (
            <div className="rounded-[28px] border border-[#D5D8CB] bg-white px-6 py-12 text-center">
              <h2 className="text-2xl font-black tracking-tight">{invalidFilters ? t("checkFilterTitle") : t("noRoomMatch")}</h2>
              <p className="mt-3 text-sm text-muted">{t("tryOtherFilters")}</p>
              <button type="button" onClick={resetFilters} className="mt-5 rounded-full bg-[#D4F65A] px-5 py-3 text-sm font-bold hover:bg-[#202820] hover:text-white">
                {t("resetFilters")} {arrow}
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="mt-6 text-xs text-muted">
        {t("roomIntro")}
      </p>
    </section>
  );
}
