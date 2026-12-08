"use client";

import { useLanguage } from "@/lib/useLanguage";
import Link from "next/link";
import RoomaIcon from "@/components/ui/RoomaIcon";

const groups = [
  { title: "discover", links: [
    ["rooms", "/rooms"], ["roommates", "/roommates"],
    ["smartSearch", "/smart-search"], ["map", "/map"],
    ["vibe", "/vibe"], ["how", "/#how-it-works"],
  ] },
  { title: "yourSpace", links: [
    ["profile", "/profile"], ["preferences", "/preferences"],
    ["dna", "/dna"], ["saved", "/favorites"],
    ["compare", "/compare"], ["messages", "/messages"],
  ] },
  { title: "getStarted", links: [
    ["createAccount", "/register"], ["signin", "/login"],
    ["listRoom", "/rooms/create"], ["dashboard", "/dashboard"],
  ] },
] as const;

export default function Footer() {
  const { locale, t } = useLanguage();
  return <footer className="rfx-footer" lang={locale}>
    <style>{styles}</style>
    <div className="rfx-shell">
      <div className="rfx-main">
        <div className="rfx-brand">
          <Link href="/" dir="ltr" className="rfx-logo" aria-label={t("home")}>rooma<span>.</span></Link>
          <p className="rfx-description">{t("heroLead")}</p>
          <Link href="/settings" className="rfx-region"><RoomaIcon name="globe" size={19}/><span>{t("globalSettings")}</span></Link>
        </div>
        <nav className="rfx-nav" aria-label={t("footerNav")}>
          {groups.map(group => <div className="rfx-group" key={group.title}>
            <h2>{t(group.title)}</h2>
            <ul>{group.links.map(([label,href])=><li key={href}><Link href={href}>{t(label)}</Link></li>)}</ul>
          </div>)}
        </nav>
      </div>
      <div className="rfx-bottom">
        <p>© ROOMA · {t("demo")}</p>
        <Link href="/cities">{t("region")}</Link>
      </div>
    </div>
  </footer>;
}

const styles = `
.rfx-footer{background:var(--rooma-raised,#f0efea);color:var(--rooma-ink,#242424);border-block-start:1px solid var(--rooma-line,#d5d2ca);font-family:inherit;margin-top:auto;}
.rfx-footer *{box-sizing:border-box;}
.rfx-footer a{color:inherit;text-decoration:none;}
.rfx-footer a:focus-visible{outline:2px solid var(--rooma-focus,#435d20);outline-offset:3px;}
.rfx-shell{max-width:1440px;margin-inline:auto;padding:32px clamp(16px,3.1vw,48px) 16px;}
.rfx-main{display:grid;grid-template-columns:minmax(180px,.85fr) minmax(0,2.2fr);gap:clamp(24px,4vw,60px);padding-block-end:24px;}
.rfx-brand{min-width:0;}
.rfx-logo{display:inline-flex;align-items:center;min-height:44px;font-size:2rem;font-weight:850;letter-spacing:-.085em;line-height:1;}
.rfx-logo span{color:var(--rooma-link,#435d20);}
.rfx-description{margin:10px 0 16px;max-width:32ch;color:var(--rooma-muted,#595959);font-size:.875rem;line-height:1.6;overflow-wrap:anywhere;}
.rfx-region{display:inline-flex;align-items:center;gap:8px;max-width:100%;min-height:44px;padding:8px 11px;border:1px solid var(--rooma-control,#84817a);border-radius:10px;font-size:.8rem;font-weight:600;}
.rfx-region span{min-width:0;overflow-wrap:anywhere;}
.rfx-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;}
.rfx-group{min-width:0;}
.rfx-group h2{margin:0 0 8px;font-size:.875rem;font-weight:650;line-height:1.5;overflow-wrap:anywhere;}
.rfx-group ul{list-style:none;margin:0;padding:0;}
.rfx-group a{display:inline-flex;align-items:center;min-height:36px;padding-block:4px;color:var(--rooma-muted,#595959);font-size:.84rem;line-height:1.45;overflow-wrap:anywhere;max-width:100%;}
.rfx-bottom{border-block-start:1px solid var(--rooma-line,#d5d2ca);padding-block-start:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px 20px;color:var(--rooma-muted,#595959);font-size:.78rem;}
.rfx-bottom p{margin:0;}
.rfx-bottom a{display:inline-flex;align-items:center;min-height:44px;}
@media(hover:hover){.rfx-footer a:not(.rfx-logo):hover{text-decoration:underline;text-underline-offset:3px;color:var(--rooma-link,#435d20);}.rfx-region:hover{background:var(--rooma-surface,#fff);}}
@media(max-width:900px){.rfx-main{grid-template-columns:1fr;gap:24px;}.rfx-group a{min-height:44px;}}
@media(max-width:560px){.rfx-shell{padding-block-start:24px;}.rfx-nav{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;}}
@media(max-width:340px){.rfx-nav{grid-template-columns:1fr;}}
`;
