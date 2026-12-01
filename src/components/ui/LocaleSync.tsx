"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getLanguageInfo, translate } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { planningCopy } from "@/lib/planningCopy";
import { trustCopy } from "@/lib/trustCopy";
import { groupCopy } from "@/lib/groupCopy";
import { exchangeCopy } from "@/lib/exchangeCopy";
import type { MessageKey } from "@/messages/en";

const titles: Record<string, MessageKey> = {
  "/": "home", "/rooms": "rooms", "/roommates": "roommates", "/map": "map",
  "/dna": "dna", "/vibe": "vibe", "/smart-search": "smartSearch", "/compare": "compare",
  "/login": "signin", "/register": "createAccount", "/profile": "profile", "/preferences": "preferences",
  "/dashboard": "dashboard", "/rooms/create": "listRoom", "/favorites": "saved", "/messages": "messages",
  "/settings": "globalSettings", "/cities": "chooseCity",
};
function keyForPath(path: string): MessageKey | undefined {
  const normalized = path.replace(/\/$/, "") || "/";
  if (Object.prototype.hasOwnProperty.call(titles, normalized)) return titles[normalized];
  if (/^\/rooms\/[^/]+\/edit$/.test(normalized)) return "dashboard";
  if (/^\/rooms\/[^/]+$/.test(normalized)) return "rooms";
  if (/^\/roommates\/[^/]+$/.test(normalized)) return "roommates";
  if (/^\/messages\/[^/]+$/.test(normalized)) return "messages";
  return undefined;
}
export default function LocaleSync() {
  const { locale } = useLanguage();
  const pathname = usePathname();
  useEffect(() => {
    const info = getLanguageInfo(locale);
    document.documentElement.lang = info.locale;
    document.documentElement.dir = info.dir;
    if (pathname === "/safety") { document.title = `${trustCopy(locale).safety} | ROOMA`; return; }
    if (pathname === "/find-together") { document.title = `${groupCopy[locale][0]} | ROOMA`; return; }
    if (pathname === "/exchange") { document.title = `${exchangeCopy[locale][0]} | ROOMA`; return; }
    if (pathname === "/living-tools") { document.title = `${planningCopy[locale].title} | ROOMA`; return; }
    const key = keyForPath(pathname ?? "");
    if (key) {
      const label = translate(locale,key);
      document.title = label.includes("ROOMA") ? label : `${label} | ROOMA`;
    }
  }, [locale, pathname]);
  return null;
}
