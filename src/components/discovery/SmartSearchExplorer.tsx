"use client";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";
import { listingCopy } from "@/lib/listingCopy";

import { RegionGate } from "@/components/ui/RegionSelector";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { rooms } from "@/data/rooms";
import RoomCard from "@/components/rooms/RoomCard";
import { formatPrice } from "@/lib/formatPrice";
import { parseSmartSearch, searchSampleRooms, istanbulSearchMarket, type SearchIntent } from "@/lib/smartSearch";

const examples = [
  "Find me a furnished room in Kadıköy under ₺18.000",
  "A room in Beşiktaş with monthly total under 15000 TL",
  "Find a room at least 20 m² under ₺20.000",
  "Şişli'de en fazla 20000 TL eşyalı oda",
];
const pill = "rounded-full border border-[#D5D8CB] bg-white px-4 py-2.5 text-sm text-[#202820] transition-colors hover:bg-[#EAF3CF] focus-visible:outline-2 focus-visible:outline-offset-4";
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
  function change(value: string) { setQuery(value); setIntent(null); setConfirmed(false); }
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const next = parseSmartSearch(query); setIntent(next); setConfirmed(next.hasFilters && !next.remaining && !next.issues.length); }
  const f = intent?.filters;
  const chips = f ? [f.area, f.maxBudget === null ? null : `${f.budgetMode === "total" ? t("estimatedTotal") : l.rent} ≤ ${formatPrice(f.maxBudget)}`, f.furnished === null ? null : f.furnished ? t("furnished") : t("unfurnished"), f.minSize === null ? null : t("minSizeTag", {size:f.minSize})].filter((s): s is string => s !== null) : [];
  const results = intent && confirmed ? searchSampleRooms(rooms, intent.filters) : [];
  return <section className="mx-auto max-w-[1440px] px-4 py-12 text-[#202820] sm:px-6 md:px-12 md:py-20">
    <style>{`@keyframes smart-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}.smart-in{animation:smart-in .42s cubic-bezier(.2,.8,.2,1) both}@media(prefers-reduced-motion:reduce){.smart-in{animation:none}}`}</style>
    <div className="smart-in grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div><p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#666E61]">✳ ROOMA / {t("smartSearch")}</p><h1 className="text-5xl font-bold leading-[1.03] tracking-tighter sm:text-6xl lg:text-7xl">{t("searchWords")}<br/><em className="font-serif font-normal">{t("findSpace")}</em></h1><p className="mt-5 max-w-xl text-lg text-[#666E61]">{c.describe}</p></div>
      <aside className="rounded-[28px] bg-[#DCD6FA] p-6 sm:p-8"><span aria-hidden="true" className="text-4xl">✳</span><p className="mt-5 text-xl font-bold">{t("smartSearch")}</p><p className="mt-2 text-sm text-[#51476C]">{c.queryNote} · {istanbulSearchMarket.city} · TRY</p></aside>
    </div>
    <form onSubmit={submit} className="mt-9 rounded-[28px] border border-[#D5D8CB] bg-white p-5 shadow-[0_12px_42px_#2028200b] sm:p-8">
      <label htmlFor="smart-query" className="block text-sm font-bold">{c.describe}</label>
      <textarea id="smart-query" required maxLength={400} value={query} onChange={e=>change(e.target.value)} rows={3} placeholder={locale === "tr" ? examples[3] : examples[0]} className="mt-3 w-full resize-y rounded-2xl border border-[#D5D8CB] bg-[#FAF7F2] p-4 text-lg outline-none transition-shadow focus:border-[#527118] focus:ring-4 focus:ring-[#D4F65A]/40"/>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#666E61]">{c.queryHelp}</p><button type="submit" disabled={!query.trim()} className="min-h-12 rounded-full bg-[#D4F65A] px-6 py-3 font-bold transition-colors hover:bg-[#202820] hover:text-white disabled:cursor-not-allowed disabled:opacity-50">{t("search")} ✳</button></div>
      <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-[#666E61]">{c.examples}</p><div className="flex flex-wrap gap-2">{examples.map(example=><button className={pill} key={example} type="button" onClick={()=>change(example)}>{example}</button>)}</div>
    </form>
    {intent && <div className="smart-in mt-8 rounded-[28px] border border-[#D5D8CB] bg-white p-5 sm:p-8" aria-live="polite">
      <p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">{c.recognized}</p><div className="mt-4 flex flex-wrap gap-2">{chips.length ? chips.map(chip=><span key={chip} className="rounded-full bg-[#EAF3CF] px-4 py-2 text-sm font-semibold">{chip}</span>) : <p>{c.none}</p>}</div>
      {(intent.remaining || intent.issues.length > 0) && <div className="mt-5 rounded-2xl bg-[#FFF0E9] p-4 text-sm text-[#753E2C]"><p className="font-bold">{c.review}</p>{intent.issues.length > 0 && <p className="mt-2">{c.queryHelp}</p>}{intent.remaining && <p className="mt-2 break-words">{c.unknown}: “{intent.remaining}”</p>}<p className="mt-2">{t("checkFilters")}</p>{intent.hasFilters && !intent.issues.length && !confirmed && <button className="mt-3 rounded-full bg-[#202820] px-4 py-3 font-bold text-white" onClick={()=>setConfirmed(true)} type="button">{c.recognizedOnly} {arrow}</button>}</div>}
    </div>}
    {confirmed && <section className="smart-in mt-9" aria-labelledby="smart-results"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">{t("sampleListings")}</p><h2 id="smart-results" className="mt-2 text-3xl font-bold tracking-tight">{t(results.length === 1 ? "matchingRoom" : "matchingRooms", {count:results.length})}</h2></div><Link href="/rooms" className={pill}>{t("backToExplore")} {arrow}</Link></div>{results.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{results.map(room=><RoomCard key={room.id} room={room}/>)}</div> : <div className="rounded-[28px] border border-[#D5D8CB] bg-white p-8 text-center"><p className="text-3xl">✳</p><h3 className="mt-3 text-2xl font-bold">{t("nothingYet")}</h3><p className="mt-2 text-[#666E61]">{t("tryOtherFilters")}</p><button type="button" onClick={()=>change("")} className={`${pill} mt-5`}>{c.reset}</button></div>}</section>}
    <div className="mt-10 flex flex-wrap gap-3"><Link href="/rooms" className={pill}>{t("backToExplore")} {arrow}</Link><Link href="/vibe" className={pill}>{t("findVibe")} {arrow}</Link></div>
  </section>;
}
