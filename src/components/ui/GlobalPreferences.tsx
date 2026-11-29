"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import ThemePicker from "@/components/ui/ThemePicker";
import LanguagePicker from "@/components/ui/LanguagePicker";
import { useLanguage } from "@/lib/useLanguage";
import { useRegion, selectCity, resetRegionToAutomatic } from "@/lib/useRegion";

type IconName = "globe" | "pin" | "wallet" | "ruler" | "sun" | "arrow" | "check";
const paths: Record<IconName, string> = {
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c5 5 5 15 0 20-5-5-5-15 0-20Z",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  wallet: "M20 8V5H4a2 2 0 0 0-2 2v12h18v-5M2 8h18v6h-6a3 3 0 0 1 0-6h6ZM16 11h.01",
  ruler: "m3 16 13-13 5 5L8 21zM7 12l3 3M10 9l3 3M13 6l3 3",
  sun: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  arrow: "M7 17 17 7M7 7h10v10",
  check: "m5 12 4 4L19 6",
};
function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg data-directional={name === "arrow" ? "true" : undefined} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
function SettingCard({ icon, color, title, children }: { icon: IconName; color: string; title: string; children: ReactNode }) {
  return <section className="rounded-[28px] border border-[#D5D8CB] bg-white p-5 shadow-sm sm:p-7"><div className="mb-4 flex items-center gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{backgroundColor:color,color:"#202820"}}><Icon name={icon}/></span><h2 className="text-xl font-bold tracking-tight">{title}</h2></div>{children}</section>;
}
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#D5D8CB] bg-[#FAF7F2] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[#EAF3CF] focus-visible:outline-2 focus-visible:outline-offset-2";
export default function GlobalPreferences() {
  const { locale, t } = useLanguage();
  const region = useRegion();
  const [draft, setDraft] = useState("");
  function applyRegion(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim()) return;
    selectCity(draft);
    setDraft("");
  }
  return <main id="main-content" lang={locale} className="bg-[#FAF7F2] text-[#202820]">
    <div className="mx-auto max-w-[1160px] px-4 py-10 sm:px-8 lg:py-16">
      <header className="relative mb-7 overflow-hidden rounded-[32px] bg-[#202820] p-6 text-[#FAF7F2] sm:p-10">
        <p className="text-xs font-bold tracking-widest text-[#D4F65A]">✳ {t("settingsEyebrow")}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-5"><h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">{t("settingsTitle")}<br/><em className="font-serif font-normal text-[#D4F65A]">{t("settingsSubtitle")}</em></h1><div className="hidden rounded-full border border-[#62705F] p-8 sm:block"><Icon name="globe" size={78}/></div></div>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#D9E0D5] sm:text-base">{t("settingsIntro")}</p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SettingCard icon="pin" color="#F5B39B" title={t("regionTitle")}>
          <div aria-live="polite" className="rounded-2xl bg-[#FAF7F2] p-4"><p className="break-words text-xl font-bold">{region.ready ? region.city || t("chooseCity") : t("checkingRegion")}</p><p className="mt-2 text-sm leading-relaxed text-[#666E61]">{region.automatic ? t("regionAuto") : t("regionManual")}</p>{region.ready && <p className="mt-2 text-sm font-semibold">{region.market ? t("regionData") : t("noRegionData")}</p>}</div>
          <form onSubmit={applyRegion} className="mt-5 grid gap-3"><label htmlFor="settings-city" className="text-sm font-semibold">{t("cityInput")}</label><input id="settings-city" dir="auto" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={120} placeholder={t("cityPlaceholder")} required className="min-h-12 w-full rounded-2xl border border-[#D5D8CB] bg-[#FAF7F2] px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2"/><button disabled={!draft.trim()} type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#D4F65A] px-5 py-3 font-bold transition-colors hover:bg-[#E2FF86] disabled:opacity-50">{t("applyCity")}<Icon name="arrow" size={17}/></button></form>
          <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={()=>{resetRegionToAutomatic();setDraft("");}} className={secondary}>{t("autoRegion")}</button><Link href="/cities" className={secondary}>{t("browseCities")}<Icon name="arrow" size={15}/></Link></div>
        </SettingCard>
        <div className="grid gap-5">
          <SettingCard icon="globe" color="#DCD6FA" title={t("language")}><LanguagePicker/></SettingCard>
          <SettingCard icon="wallet" color="#D4F65A" title={t("currencyTitle")}><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{t("localCurrency")}</p>{region.ready && region.market && <span className="rounded-full bg-[#EAF3CF] px-3 py-1 text-sm font-bold">{region.market.currency}</span>}</div><p className="mt-2 text-sm leading-relaxed text-[#666E61]">{t("currencyNote")}</p></SettingCard>
        </div>
        <SettingCard icon="ruler" color="#CFE5F5" title={t("measurementTitle")}><p className="font-semibold">{t("metric")}</p><p className="mt-2 text-sm leading-relaxed text-[#666E61]">{t("measurementNote")}</p></SettingCard>
        <SettingCard icon="sun" color="#F7E2AF" title={t("appearance")}><ThemePicker/></SettingCard>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#D5D8CB] bg-white p-4 sm:p-5"><p className="flex max-w-xl items-center gap-2 text-sm text-[#666E61]"><span className="shrink-0 text-[#527118]"><Icon name="check" size={18}/></span>{t("savedAutomatically")}</p><Link href="/rooms" className={secondary}>{t("backToExplore")}<Icon name="arrow" size={16}/></Link></div>
    </div>
  </main>;
}
