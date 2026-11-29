"use client";

import Link from "next/link";
import RoomaIcon from "@/components/ui/RoomaIcon";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/useLanguage";
import { mobileActive, mobileCopy, mobileTabs } from "@/lib/mobileNav";

export default function MobileNavigation() {
  const pathname = usePathname() ?? "";
  const { locale, t } = useLanguage();
  const labels = mobileCopy[locale];
  return <nav className="rooma-mobile-dock" aria-label={t("mobileNav")} lang={locale}>
    {mobileTabs.map((tab, index) => {
      const active = mobileActive(pathname, tab.href);
      return <Link key={tab.href} href={tab.href} aria-current={active ? (pathname === tab.href ? "page" : "location") : undefined} aria-label={labels[index]} className="rooma-dock-link">
        <span className="rooma-dock-icon"><RoomaIcon name={tab.icon} size={21}/></span>
        <span className="rooma-dock-label">{labels[index]}</span>
      </Link>;
    })}
  </nav>;
}
