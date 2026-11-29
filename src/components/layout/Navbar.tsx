"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import ThemePicker from "@/components/ui/ThemePicker";
import { useLanguage } from "@/lib/useLanguage";
import type { MessageKey } from "@/messages/en";
import { navbarStyles } from "./rooma-navigation-styles";

type Icon = "search" | "people" | "map" | "spark" | "heart" | "chat" | "compare" | "arrow" | "globe" | "user" | "menu" | "chevron" | "home" | "settings" | "plus" | "dashboard";
const paths: Record<Icon, string> = {
  search: "M21 21l-5-5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM22 21v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8",
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  spark: "M12 2v20M2 12h20M5 5l14 14M19 5 5 19",
  heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  chat: "M21 11.5a9 9 0 0 1-9 9 9.5 9.5 0 0 1-4-.9L3 21l1.4-5a9 9 0 1 1 16.6-4.5Z",
  compare: "M3 5h8v14H3zM13 5h8v14h-8z",
  arrow: "M7 17 17 7M7 7h10v10",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c5 5 5 15 0 20-5-5-5-15 0-20Z",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  menu: "M4 8h16M4 16h16",
  chevron: "m6 9 6 6 6-6",
  home: "M3 10 12 3l9 7v10h-6v-6H9v6H3z",
  settings: "M4 7h16M4 17h16M8 4v6M16 14v6",
  plus: "M12 5v14M5 12h14",
  dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};
function NavIcon({ name }: { name: Icon }) {
  return <svg data-directional={name === "arrow" ? "true" : undefined} aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
type NavItem = { href: string; label: MessageKey; icon: Icon; description?: MessageKey };
const main: NavItem[] = [
  { href: "/rooms", label: "rooms", icon: "search" },
  { href: "/roommates", label: "roommates", icon: "people" },
];
const discover: NavItem[] = [
  { href: "/smart-search", label: "smartSearch", icon: "spark", description: "searchWords" },
  { href: "/map", label: "map", icon: "map", description: "mapDesc" },
  { href: "/vibe", label: "vibe", icon: "spark", description: "vibeDesc" },
  { href: "/dna", label: "dna", icon: "spark", description: "dnaDesc" },
  { href: "/#how-it-works", label: "how", icon: "arrow" },
];
const saved: NavItem[] = [
  { href: "/favorites", label: "saved", icon: "heart" },
  { href: "/compare", label: "compare", icon: "compare" },
];
const account: NavItem[] = [
  { href: "/profile", label: "profile", icon: "user" },
  { href: "/preferences", label: "preferences", icon: "settings" },
  { href: "/rooms/create", label: "listRoom", icon: "plus" },
  { href: "/dashboard", label: "dashboard", icon: "dashboard" },
];
const region: NavItem = { href: "/settings", label: "globalSettings", icon: "globe" };
const messages: NavItem = { href: "/messages", label: "messages", icon: "chat" };
type Panel = "discover" | "saved" | "account" | "mobile";

export default function Navbar() {
  const { locale, t } = useLanguage();
  const pathname = usePathname() ?? "";
  const router = useRouter();
const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

useEffect(() => {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    (_event, session) => {
      setIsLoggedIn(!!session);
    }
  );

  return () => subscription.unsubscribe();
}, []);

async function handleLogout() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    alert("Çıkış yapılamadı: " + error.message);
    return;
  }

  close();
  router.replace("/");
  router.refresh();
}
  const id = useId();
  const header = useRef<HTMLElement>(null);
  const triggers = useRef<Partial<Record<Panel, HTMLButtonElement | null>>>({});
  const [opened, setOpened] = useState<{ panel: Panel; path: string } | null>(null);
  const panel = opened?.path === pathname ? opened.panel : null;
  const close = () => setOpened(null);
  const toggle = (next: Panel) => setOpened(current => current?.panel === next && current.path === pathname ? null : { panel: next, path: pathname });
  function active(href: string) {
    if (href.includes("#")) return false;
    // Listing creation belongs to the account group rather than room discovery.
    if (href === "/rooms" && pathname === "/rooms/create") return false;
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }
  const current = (href: string) => active(href) ? (pathname === href ? "page" as const : "location" as const) : undefined;
  useEffect(() => {
    if (!panel) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpened(null);
    }
    const desktop = window.matchMedia("(min-width: 1100px)");
    const resized = () => setOpened(null);
    document.addEventListener("pointerdown", outside);
    desktop.addEventListener("change", resized);
    return () => { document.removeEventListener("pointerdown", outside); desktop.removeEventListener("change", resized); };
  }, [panel]);
  function itemLink(item: NavItem, mobile = false) {
    return <Link key={item.href} href={item.href} className={mobile ? "rn-mobileLink" : "rmn-menuLink"} aria-current={current(item.href)} onClick={close}>
      <span className="rn-iconBubble"><NavIcon name={item.icon}/></span>
      <span className="rmn-itemText"><span>{t(item.label)}</span>{item.description && <small>{t(item.description)}</small>}</span><NavIcon name="arrow"/>
    </Link>;
  }
  function authLinks() {
  if (isLoggedIn === null) return null;

  return (
    <div className="rn-mobileAccount">
      {isLoggedIn ? (
        <>
          <Link href="/profile" className="rn-signin" onClick={close}>
            {t("profile")}
          </Link>

          <button
            type="button"
            className="rn-join"
            onClick={handleLogout}
          >
            {locale === "tr" ? "Çıkış Yap" : "Sign Out"}
          </button>
        </>
      ) : (
        <>
          <Link href="/login" className="rn-signin" onClick={close}>
            {t("signin")}
          </Link>

          <Link href="/register" className="rn-join" onClick={close}>
            {t("join")} <NavIcon name="arrow" />
          </Link>
        </>
      )}
    </div>
  );
}
  // A null relatedTarget can occur when a label or other non-focusable
  // element is pressed inside the menu. Outside pointerdown handles dismissal.
  function dropdown(name: Exclude<Panel, "mobile">, label: MessageKey, items: NavItem[], icon?: Icon) {
    const shown = panel === name;
    const isAccount = name === "account";
    const selected = items.some(item => active(item.href)) || (isAccount && ["/login", "/register"].some(active));
    return <div className={`rmn-group rmn-${name}`} onBlur={e => { if (shown && e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <button ref={el => { triggers.current[name] = el; }} type="button" className={name === "discover" ? "rn-link rmn-discoverButton" : `rmn-iconButton ${isAccount ? "rmn-accountButton" : ""}`} aria-label={t(label)} title={t(label)} aria-expanded={shown} aria-controls={`${id}-${name}`} data-active={selected || undefined} onClick={() => toggle(name)}>
        {icon && <NavIcon name={icon}/>}{name === "discover" ? <><span>{t("discover")}</span><NavIcon name="chevron"/></> : isAccount ? <NavIcon name="menu"/> : null}
      </button>
      <div id={`${id}-${name}`} className="rmn-popover" hidden={!shown}>
        <p className="rn-eyebrow">{t(label)}</p>
        {items.map(item => itemLink(item))}
        {isAccount && <>{itemLink(region)}<ThemePicker compact />{authLinks()}</>}
      </div>
    </div>;
  }
  return <header lang={locale} ref={header} className="rn-header rmn-header" onKeyDown={event => {
    if (event.key === "Escape" && panel) { event.preventDefault(); close(); triggers.current[panel]?.focus(); }
  }} onBlur={e => { if (panel && e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) close(); }}>
    <style>{navbarStyles + minimalStyles}</style>
    <div className="rn-shell">
      <Link href="/" dir="ltr" className="rn-logo" aria-label={t("home")} onClick={close}>rooma<span>.</span></Link>
      <nav className="rn-desktop" aria-label={t("mainNav")}>
        {main.map(item => <Link key={item.href} href={item.href} className="rn-link" aria-current={current(item.href)} onClick={close}>{t(item.label)}</Link>)}
        {dropdown("discover", "discover", discover)}
      </nav>
      <nav className="rn-account" aria-label={t("yourSpace")}>
        <Link href={region.href} aria-label={t(region.label)} title={t(region.label)} className="rmn-iconButton" aria-current={current(region.href)} onClick={close}><NavIcon name={region.icon}/></Link>
        {dropdown("saved", "savedCompare", saved, "heart")}
        <Link href={messages.href} aria-label={t(messages.label)} title={t(messages.label)} className="rmn-iconButton" aria-current={current(messages.href)} onClick={close}><NavIcon name={messages.icon}/></Link>
        {dropdown("account", "yourAccount", account, "user")}
      </nav>
      <button ref={el => { triggers.current.mobile = el; }} type="button" className="rn-toggle" aria-expanded={panel === "mobile"} aria-controls={`${id}-mobile`} aria-label={panel === "mobile" ? t("closeNav") : t("openNav")} onClick={() => toggle("mobile")}>
        <span>{panel === "mobile" ? t("close") : t("menu")}</span><span className="rn-menuIcon" aria-hidden="true"><i/><i/></span>
      </button>
    </div>
    <nav id={`${id}-mobile`} className="rn-mobile" aria-label={t("mobileNav")} hidden={panel !== "mobile"}>
      <div className="rn-mobileInner">
        {[
          { label: "findSpace", items: main },
          { label: "discover", items: discover },
          { label: "yourSpace", items: [...saved, messages, region] },
          { label: "account", items: account },
        ].map(group => <div className="rmn-mobileGroup" key={group.label}><p className="rn-eyebrow">{t(group.label as MessageKey)}</p>{group.items.map(item => itemLink(item, true))}</div>)}
        <ThemePicker compact />
        {authLinks()}
      </div>
    </nav>
  </header>;
}

const minimalStyles = `
.rmn-header .rn-shell { min-height:76px; }
.rmn-header .rn-desktop { gap:3px; }
.rmn-header .rn-link { font-size:.91rem; padding-inline:19px; }
.rmn-header .rn-account { gap:6px; }
.rmn-group { position:relative; flex:none; }
.rmn-header button { font-family:inherit; color:inherit; cursor:pointer; }
.rmn-discoverButton { border:0; background:transparent; }
.rmn-discoverButton svg { width:15px; height:15px; transition:transform .22s; }
.rmn-discoverButton[aria-expanded=true] svg { transform:rotate(180deg); }
.rmn-iconButton { display:inline-flex; align-items:center; justify-content:center; gap:8px; width:44px; height:44px; border:1px solid transparent; border-radius:999px; background:transparent; transition:background .2s,transform .2s; }
.rmn-iconButton svg { flex:none; }
.rmn-accountButton { width:76px; margin-inline-start:4px; background:#d4f65a; border-color:#c5e54b; }
.rmn-accountButton svg:last-child { width:17px; }
.rmn-header :is(.rmn-iconButton,.rmn-discoverButton):is([aria-expanded=true],[aria-current],[data-active=true]) { background:#e9efdc; }
.rmn-header .rmn-accountButton:is([aria-expanded=true],[data-active=true]) { background:#d4f65a; border-color:#789b2a; }
.rmn-popover { position:absolute; inset-block-start:calc(100% + 14px); inset-inline-end:0; z-index:2; width:310px; max-height:min(70dvh,620px); overflow:auto; overscroll-behavior:contain; padding:10px; border:1px solid #deded4; border-radius:22px; background:#fff; box-shadow:0 18px 48px #20282022,0 4px 12px #2028200b; animation:rn-enter .22s cubic-bezier(.2,.8,.2,1) both; }
.rmn-popover[hidden] { display:none; }
.rmn-discover .rmn-popover { inset-inline-start:50%; inset-inline-end:auto; translate:-50% 0; }
.rmn-menuLink { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:10px; min-height:54px; padding:7px; border-radius:14px; font-size:.87rem; font-weight:650; transition:background .18s; }
.rmn-menuLink > svg { width:15px; height:15px; color:#666e61; }
.rmn-menuLink[aria-current] { background:#e9efdc; }
.rmn-itemText { display:grid; gap:3px; min-width:0; }
.rmn-itemText small { font-size:.72rem; color:#666e61; font-weight:400; line-height:1.4; }
.rmn-mobileGroup+.rmn-mobileGroup { border-top:1px solid #e2e0d7; margin-top:5px; padding-top:9px; }
.rmn-mobileGroup .rn-eyebrow,.rmn-popover .rn-eyebrow { text-transform:uppercase; }
@media(min-width:1100px) { .rmn-header .rn-desktop,.rmn-header .rn-account { display:flex; } .rmn-header .rn-toggle,.rmn-header .rn-mobile { display:none; } }
@media(max-width:400px) { .rmn-header .rn-shell { min-height:70px; } }
@media(hover:hover) and (pointer:fine) { .rmn-iconButton:hover,.rmn-discoverButton:hover,.rmn-menuLink:hover { background:#f0f2e8; } .rmn-accountButton:hover { background:#e2ff86; } }
.rmn-iconButton:active { transform:scale(.96); }
@media(prefers-reduced-motion:reduce) { .rmn-header .rmn-iconButton:active { transform:none; } .rmn-header .rmn-popover { animation:none; } }
`;
