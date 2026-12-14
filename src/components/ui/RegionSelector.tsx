"use client";
import { useLanguage } from "@/lib/useLanguage";
import { useState, type ReactNode, type SubmitEvent } from "react";
import Link from "next/link";
import { markets, SAMPLE_MARKET_ID } from "@/lib/markets";
import { useRegion, selectCity, selectMarket, resetRegionToAutomatic } from "@/lib/useRegion";
const pill = "inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-semibold text-[#202820] transition-colors hover:bg-[#EAF3CF]";
export function RegionGate({children, compact = false}: {children:ReactNode; compact?:boolean}) {
  const { t, arrow } = useLanguage();
  const region = useRegion();
  if (!region.ready) return <div className="mx-auto max-w-[1280px] p-5 text-sm text-[#666E61]" role="status">{t("checkingRegion")}</div>;
  if (region.market?.id !== SAMPLE_MARKET_ID) return <section className={`mx-auto max-w-[1280px] rounded-[16px] border border-[#D5D8CB] bg-[#FAF7F2] text-[#202820] ${compact ? "p-4" : "my-6 p-7 sm:p-10"}`} aria-label={t("regionAvailability")}><p className="text-xs font-bold uppercase tracking-widest text-[#666E61]">{t("yourRegion")}{region.automatic ? ` · ${t("timeZoneSuggestion")}` : ""}</p><h2 className="mt-2 text-2xl font-bold">{region.city || t("chooseCity")}</h2><p className="mt-2 text-sm text-[#666E61]">{t("noRegionSample")}</p><Link href="/cities" className={`${pill} mt-4`}>{t("region")} {arrow}</Link></section>;
  return <><div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm text-[#666E61]"><span>{region.city} · {region.automatic ? t("timeZoneSuggestion") : t("selectedCity")}</span><Link href="/cities" className="font-semibold text-[#202820] underline underline-offset-4">{t("region")} {arrow}</Link></div>{children}</>;
}
// Tarayıcının yerleşik otomatik tamamlaması için şehir önerileri.
// Yazım büyük/küçük harf ve aksandan bağımsız eşleştirilir (marketForCity).
export function CitySuggestions({id}:{id:string}) {
  return <datalist id={id}>{markets.map(m=><option key={m.id} value={m.city}>{m.country}</option>)}</datalist>;
}
export default function RegionSelector() {
  const { t, arrow } = useLanguage();
  const region = useRegion();
  const [draft,setDraft] = useState("");
  function submit(e: SubmitEvent<HTMLFormElement>) { e.preventDefault(); if(draft.trim()) {selectCity(draft);setDraft("");} }
  return <section className="mt-6 grid gap-5 lg:grid-cols-2" aria-label={t("chooseRegion")}>
    <div className="rounded-[16px] border border-[#D5D8CB] bg-white p-6  sm:p-8"><p className="text-xs font-bold tracking-widest text-[#666E61]">{t("yourRegion")}</p><h2 className="mt-3 text-3xl font-bold tracking-tight" aria-live="polite">{region.ready ? region.city || t("chooseCity") : t("checkingRegion")}</h2><p className="mt-3 text-sm leading-relaxed text-[#666E61]">{region.automatic ? t("regionAuto") : t("regionManual")}</p><form onSubmit={submit} className="mt-6 grid gap-3"><label htmlFor="region-city" className="text-sm font-semibold">{t("cityInput")}</label><input id="region-city" dir="auto" value={draft} onChange={e=>setDraft(e.target.value)} placeholder={t("cityPlaceholder")} maxLength={120} required list="region-city-options" autoComplete="off" className="min-h-12 w-full rounded-[12px] border border-[#D5D8CB] bg-[#FAF7F2] px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2"/><CitySuggestions id="region-city-options"/><button disabled={!draft.trim()} className="min-h-12 rounded-[10px] bg-[#D4F65A] px-5 py-3 font-bold disabled:opacity-50" type="submit">{t("applyCity")} {arrow}</button></form><button type="button" className={`${pill} mt-3`} onClick={resetRegionToAutomatic}>{t("autoRegion")}</button></div>
    <div className="rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-6 sm:p-8"><p className="text-xs font-bold tracking-widest">{t("availableSample")}</p><h2 className="mt-3 text-3xl font-bold tracking-tight">{t("exploreCity")}</h2><p className="mt-2 text-sm text-[color:var(--rooma-muted)]">{t("cityDataNote")}</p><div className="mt-5 grid max-h-[560px] gap-3 overflow-y-auto overscroll-contain pe-1">{markets.map(m=><div key={m.id} className="rounded-[12px] bg-white p-4"><p className="font-bold">{m.city}</p><p className="mt-1 text-sm text-[#666E61]">{m.country} · {m.currency} · {m.status === "demo" ? t("sampleListings") : t("listings")}</p><button type="button" aria-pressed={region.market?.id===m.id} onClick={()=>selectMarket(m.id)} className={`${pill} mt-3`}>{region.market?.id===m.id ? `${t("selected")} ✓` : t("chooseCity")}</button></div>)}</div>{region.ready && (region.market?.id===SAMPLE_MARKET_ID ? <Link href="/rooms" className="mt-5 inline-flex rounded-full bg-[#202820] px-5 py-3 font-bold text-white">{t("backToExplore")} {arrow}</Link> : <p role="status" className="mt-5 text-sm text-[color:var(--rooma-muted)]">{t("noCityListings", {city: region.city || t("yourRegion")})}</p>)}</div>
  </section>;
}
