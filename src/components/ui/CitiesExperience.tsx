"use client";
import { useLanguage } from "@/lib/useLanguage";
import RegionSelector from "@/components/ui/RegionSelector";
export default function CitiesExperience() {
  const { locale,t } = useLanguage();
  return <main lang={locale} id="main-content" className="bg-[#FAF7F2] text-[#202820]"><div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8 lg:py-20"><header className="grid items-center gap-6 rounded-[32px] bg-[#202820] p-7 text-white sm:p-12 lg:grid-cols-[1fr_280px]"><div><p className="text-xs font-bold tracking-[.18em] text-[#D4F65A]">✳ {t("citiesEyebrow")}</p><h1 className="mt-5 text-5xl font-bold leading-tight tracking-tighter sm:text-7xl">{t("settingsTitle")}<br/><em className="font-serif font-normal text-[#D4F65A]">{t("settingsSubtitle")}</em></h1><p className="mt-4 max-w-lg text-[#D9E0D5]">{t("citiesIntro")}</p></div><svg aria-hidden="true" viewBox="0 0 300 300" className="mx-auto w-full max-w-[220px]" fill="none" stroke="#A8B5A2"><circle cx="150" cy="150" r="105"/>{[32,64,85].map(rx=><ellipse key={rx} cx="150" cy="150" rx={rx} ry="105"/>)}{[-60,-30,0,30,60].map(y=><ellipse key={y} cx="150" cy={150+y} rx={Math.sqrt(11025-y*y)} ry="10"/>)}<ellipse cx="150" cy="150" rx="138" ry="45" transform="rotate(-32 150 150)" stroke="#DCD6FA" strokeWidth="2"/></svg></header><RegionSelector/></div></main>;
}
