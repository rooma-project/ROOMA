"use client";

import { useLanguage } from "@/lib/useLanguage";
import Link from "next/link";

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
  return (
    <footer lang={locale} className="rmf-footer">
      <style>{styles}</style>
      <div className="rmf-shell">
        <div className="rmf-main">
          <div className="rmf-brand">
            <Link href="/" className="rmf-logo" aria-label={t("home")}>rooma<span>.</span></Link>
            <p className="rmf-tagline">{t("tagline1")}<br/><em>{t("tagline2")}</em></p>
            <p className="rmf-description">{t("footerDescription")}</p>
          </div>
          <nav className="rmf-nav" aria-label={t("footerNav")}>
            {groups.map(group => (
              <div className="rmf-group" key={group.title}>
                <h2>{t(group.title)}</h2>
                <ul>{group.links.map(([label, href]) => (
                  <li key={href}><Link href={href}>{t(label)}</Link></li>
                ))}</ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="rmf-bottom">
          <p>© ROOMA <span aria-hidden="true">·</span> {t("studentLiving")} <span aria-hidden="true">·</span> {t("demo")}</p>
          <Link className="rmf-region" href="/settings">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
            {t("globalSettings")} <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>
          </Link>
        </div>
      </div>
    </footer>
  );
}

const styles = `
.rmf-footer{background:#202820;color:#faf7f2;font-family:var(--font-geist-sans,Arial),Arial,sans-serif;}
.rmf-footer *{box-sizing:border-box;}
.rmf-shell{max-width:1440px;margin-inline:auto;padding:clamp(30px,4vw,56px) clamp(18px,4vw,56px) 20px;}
.rmf-main{display:grid;grid-template-columns:minmax(210px,1fr) minmax(0,2fr);gap:clamp(26px,5vw,80px);padding-bottom:28px;}
.rmf-footer a{color:inherit;text-decoration:none;}
.rmf-logo{display:inline-flex;font-size:2.6rem;font-weight:850;line-height:1;letter-spacing:-.09em;}
.rmf-logo span,.rmf-tagline em{color:#d4f65a;}
.rmf-tagline{margin:15px 0 9px;font-size:clamp(1.6rem,2.4vw,2.15rem);line-height:1.08;font-weight:750;letter-spacing:-.045em;}
.rmf-tagline em{font-family:Georgia,serif;font-weight:400;}
.rmf-description{max-width:30ch;color:#c7cec2;font-size:.88rem;line-height:1.65;margin:0;}
.rmf-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;}
.rmf-group h2{font-size:.78rem;font-weight:750;letter-spacing:.04em;color:#faf7f2;margin:0 0 10px;}
.rmf-group ul{list-style:none;padding:0;margin:0;display:grid;gap:1px;}
.rmf-group a{display:inline-flex;align-items:center;min-height:32px;color:#c7cec2;font-size:.88rem;line-height:1.4;overflow-wrap:anywhere;transition:color .18s;}
.rmf-bottom{border-top:1px solid #4b574a;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-top:15px;}
.rmf-bottom p{font-size:.75rem;color:#c7cec2;margin:0;line-height:1.6;}
.rmf-region{display:inline-flex;align-items:center;gap:9px;border:1px solid #66715f;border-radius:999px;min-height:44px;padding:9px 14px;font-size:.8rem;font-weight:600;transition:background .2s,border-color .2s;}
.rmf-region svg:last-child{transition:transform .2s;}
.rmf-footer a:focus-visible{outline:2px solid #d4f65a;outline-offset:4px;border-radius:5px;box-shadow:none;}
@media(hover:hover){.rmf-group a:hover{color:#d4f65a;text-decoration:underline;text-underline-offset:4px;}.rmf-region:hover{background:#354235;border-color:#d4f65a;}.rmf-region:hover svg:last-child{transform:translate(2px,-2px);}}
@media(max-width:900px){.rmf-main{grid-template-columns:1fr;gap:28px;}}
@media(max-width:520px){.rmf-nav{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 12px;}.rmf-group a{min-height:44px;}.rmf-bottom{align-items:flex-start;flex-direction:column;}.rmf-main{padding-bottom:20px;}}
@media(prefers-reduced-motion:reduce){.rmf-footer *{transition:none!important;animation:none!important;}.rmf-region:hover svg:last-child{transform:none;}}
`;
