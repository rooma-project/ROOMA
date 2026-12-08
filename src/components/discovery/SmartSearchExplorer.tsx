"use client";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";
import { listingCopy } from "@/lib/listingCopy";

import { RegionGate } from "@/components/ui/RegionSelector";

import { useEffect, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { getPublishedRooms } from "@/lib/supabase/rooms";
import RoomaIcon from "@/components/ui/RoomaIcon";
import RoomCard, { type CardRoom } from "@/components/rooms/RoomCard";
import { formatPrice } from "@/lib/formatPrice";
import { parseSmartSearch, searchSampleRooms, foldSearch, istanbulSearchMarket, type SearchIntent } from "@/lib/smartSearch";

const examples = [
  "Find me a furnished room in Kadıköy under ₺18.000",
  "A room in Beşiktaş with monthly total under 15000 TL",
  "Find a room at least 20 m² under ₺20.000",
  "Şişli'de en fazla 20000 TL eşyalı oda",
];
const pill = "rounded-[10px] border border-[#D5D8CB] bg-white px-4 py-2.5 text-sm text-[#202820] transition-colors hover:bg-[#EAF3CF] focus-visible:outline-2 focus-visible:outline-offset-4";
export default function SmartSearchExplorer() {
  return <RegionGate><SmartSearchExplorerContent /></RegionGate>;
}

function SmartSearchExplorerContent() {
  const { locale, t, arrow } = useLanguage();
  const c = exploreCopy[locale];
  const l = listingCopy[locale];
  const [query, setQuery] = useState("");
  const [intent, setIntent] = useState<SearchIntent | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [rooms, setRooms] = useState<CardRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    getPublishedRooms()
      .then(listings => {
        if (!active) return;
        setRooms(listings
          .filter(room => !room.isDemo &&
            foldSearch(room.city.trim()) === foldSearch(istanbulSearchMarket.city) &&
            room.currency.trim().toUpperCase() === istanbulSearchMarket.currency)
          .map(room => ({
            ...room,
            price: room.rent,
            image: room.imageUrl ?? "/images/main3.webp",
          })));
      })
      .catch(() => { if (active) { setRooms([]); setLoadError(true); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  function change(value: string) { setQuery(value); setIntent(null); setConfirmed(false); }
  function submit(e: SubmitEvent<HTMLFormElement>) { e.preventDefault(); const next = parseSmartSearch(query); setIntent(next); setConfirmed(next.hasFilters && !next.remaining && !next.issues.length); }
  const f = intent?.filters;
  const chips = f ? [f.area, f.maxBudget === null ? null : `${f.budgetMode === "total" ? t("estimatedTotal") : l.rent} ≤ ${formatPrice(f.maxBudget)}`, f.furnished === null ? null : f.furnished ? t("furnished") : t("unfurnished"), f.minSize === null ? null : t("minSizeTag", {size:f.minSize})].filter((s): s is string => s !== null) : [];
  const results = intent && confirmed ? searchSampleRooms(rooms, intent.filters) : [];
  return <section className="mx-auto max-w-[1440px] px-4 py-12 text-[#202820] sm:px-6 md:px-12 md:py-20">
    <header className="border-b border-[var(--rooma-line)] pb-5"><h1 className="text-3xl font-semibold sm:text-4xl">{t("smartSearch")}</h1><p className="mt-2 text-sm text-[color:var(--rooma-muted)]">{c.queryNote}</p><p className="mt-1 text-xs text-[color:var(--rooma-muted)]">{istanbulSearchMarket.city} · TRY</p></header>
    <form onSubmit={submit} className="mt-5 rounded-[16px] border border-[#D5D8CB] bg-white p-5  sm:p-8">
      <label htmlFor="smart-query" className="block text-sm font-bold">{c.describe}</label>
      <textarea id="smart-query" required maxLength={400} value={query} onChange={e=>change(e.target.value)} rows={3} placeholder={locale === "tr" ? examples[3] : examples[0]} className="mt-3 w-full resize-y rounded-[12px] border border-[#D5D8CB] bg-[#FAF7F2] p-4 text-lg outline-none transition-shadow focus:border-[#527118] focus:ring-4 focus:ring-[#D4F65A]/40"/>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#666E61]">{c.queryHelp}</p><button type="submit" disabled={!query.trim()} className="min-h-12 rounded-[10px] bg-[#D4F65A] px-6 py-3 font-bold transition-colors hover:bg-[#E2FF86] disabled:cursor-not-allowed disabled:opacity-50">{t("search")}</button></div>
      <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-[#666E61]">{c.examples}</p><div className="flex flex-wrap gap-2">{examples.map(example=><button className={pill} key={example} type="button" onClick={()=>change(example)}>{example}</button>)}</div>
    </form>
    {intent && <div className="mt-8 rounded-[16px] border border-[#D5D8CB] bg-white p-5 sm:p-8" aria-live="polite">
      <p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">{c.recognized}</p><div className="mt-4 flex flex-wrap gap-2">{chips.length ? chips.map(chip=><span key={chip} className="rounded-full bg-[#EAF3CF] px-4 py-2 text-sm font-semibold">{chip}</span>) : <p>{c.none}</p>}</div>
      {(intent.remaining || intent.issues.length > 0) && <div className="mt-5 rounded-[12px] bg-[#FFF0E9] p-4 text-sm text-[#753E2C]"><p className="font-bold">{c.review}</p>{intent.issues.length > 0 && <p className="mt-2">{c.queryHelp}</p>}{intent.remaining && <p className="mt-2 break-words">{c.unknown}: “{intent.remaining}”</p>}<p className="mt-2">{t("checkFilters")}</p>{intent.hasFilters && !intent.issues.length && !confirmed && <button className="mt-3 rounded-full bg-[#202820] px-4 py-3 font-bold text-white" onClick={()=>setConfirmed(true)} type="button">{c.recognizedOnly} {arrow}</button>}</div>}
    </div>}
    {confirmed && loading && <p role="status" className="mt-9 text-sm text-[color:var(--rooma-muted)]">{locale === "tr" ? "İlanlar yükleniyor..." : "Loading listings..."}</p>}
    {confirmed && !loading && loadError && <div role="alert" className="mt-9 rounded-[16px] border border-[#D5D8CB] bg-white p-8 text-center"><p>{locale === "tr" ? "İlanlar yüklenemedi." : "Unable to load listings."}</p><button type="button" className={`${pill} mt-5`} onClick={() => { setLoading(true); setLoadError(false); setReload(value => value + 1); }}>{locale === "tr" ? "Tekrar dene" : "Try again"}</button></div>}
    {confirmed && !loading && !loadError && <section className="mt-9" aria-labelledby="smart-results"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">{locale === "tr" ? "Yayımlanmış ilanlar" : "Published listings"}</p><h2 id="smart-results" className="mt-2 text-3xl font-bold tracking-tight">{t(results.length === 1 ? "matchingRoom" : "matchingRooms", {count:results.length})}</h2></div><Link href="/rooms" className={pill}>{t("backToExplore")} {arrow}</Link></div>{results.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{results.map(room=><RoomCard key={room.id} room={room}/>)}</div> : <div className="rounded-[16px] border border-[#D5D8CB] bg-white p-8 text-center"><span className="inline-flex"><RoomaIcon name="search" size={28}/></span><h3 className="mt-3 text-2xl font-bold">{t("nothingYet")}</h3><p className="mt-2 text-[#666E61]">{t("tryOtherFilters")}</p><button type="button" onClick={()=>change("")} className={`${pill} mt-5`}>{c.reset}</button></div>}</section>}
    <div className="mt-10 flex flex-wrap gap-3"><Link href="/rooms" className={pill}>{t("backToExplore")} {arrow}</Link><Link href="/vibe" className={pill}>{t("findVibe")} {arrow}</Link></div>
  </section>;
}
