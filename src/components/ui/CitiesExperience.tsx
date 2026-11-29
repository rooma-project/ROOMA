"use client";
import { useLanguage } from "@/lib/useLanguage";
import RegionSelector from "@/components/ui/RegionSelector";
export default function CitiesExperience() {
  const { locale,t } = useLanguage();
  return <main lang={locale} id="main-content" className="bg-[#FAF7F2] text-[#202820]"><div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-8 lg:py-12"><header className="border-b border-[var(--rooma-line)] pb-5"><h1 className="text-3xl font-semibold sm:text-4xl">{t("chooseRegion")}</h1><p className="mt-2 max-w-2xl text-sm text-[color:var(--rooma-muted)]">{t("citiesIntro")}</p></header><RegionSelector/></div></main>;
}
