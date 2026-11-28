"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/useLanguage";
import { mobileActive, mobileCopy, mobileTabs } from "@/lib/mobileNav";

const paths = {
  home: "M3 10 12 3l9 7v10h-6v-6H9v6H3z",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM22 21v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8",
  heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  chat: "M21 11.5a9 9 0 0 1-9 9 9.5 9.5 0 0 1-4-.9L3 21l1.4-5a9 9 0 1 1 16.6-4.5Z",
};

export default function MobileNavigation() {
  const pathname = usePathname() ?? "";
  const { locale, t } = useLanguage();
  const labels = mobileCopy[locale];
  return <nav className="rooma-mobile-dock" aria-label={t("mobileNav")} lang={locale}>
    {mobileTabs.map((tab, index) => {
      const active = mobileActive(pathname, tab.href);
      return <Link key={tab.href} href={tab.href} aria-current={active ? (pathname === tab.href ? "page" : "location") : undefined} aria-label={labels[index]} className="rooma-dock-link">
        <span className="rooma-dock-icon"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[tab.icon]}/></svg></span>
        <span className="rooma-dock-label">{labels[index]}</span>
      </Link>;
    })}
  </nav>;
}
