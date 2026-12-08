"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { screenCopy } from "@/lib/screenCopy";
import { systemStudioCopy } from "@/lib/systemStudioCopy";

// Scoped CSS keeps the scenes independent of the application theme and map styles.
const styles = `
.rs-studio{--rs-paper:var(--rooma-system-paper,#faf7f2);--rs-ink:var(--rooma-system-ink,#202820);--rs-card:var(--rooma-system-card,#fff);--rs-muted:var(--rooma-system-muted,#666e61);--rs-line:var(--rooma-system-line,#d5d8cb);color:var(--rs-ink);background:var(--rs-paper)}
.rs-stage{--rs-sky:#e4edf0;--rs-ground:#d1d7bc;--rs-skyline:#c4d3d6;--rs-window:#f7f4dc;--rs-stage-ink:#202820;background:var(--rs-sky);color:var(--rs-stage-ink);transition:background .45s,color .45s;isolation:isolate}
.rs-stage[data-night=true]{--rs-sky:#25252B;--rs-ground:#44434A;--rs-skyline:#383840;--rs-window:#ffe39b;--rs-stage-ink:#f7f3e8}
.rs-skyline{color:var(--rs-skyline)}.rs-ground{background:var(--rs-ground)}.rs-window{fill:var(--rs-window);transition:fill .4s}.rs-stage[data-night=true] .rs-star{opacity:1}.rs-star{opacity:0;transition:opacity .4s}
.rs-house{transition:transform .28s cubic-bezier(.2,.8,.2,1);transform-origin:bottom center}.rs-door{transform-box:fill-box;transform-origin:left center;transition:transform .42s cubic-bezier(.2,.8,.2,1)}.rs-door-glow{opacity:0;transition:opacity .3s}.rs-doorlink:hover .rs-house,.rs-doorlink:focus-visible .rs-house{transform:translateY(-3px)}.rs-doorlink:hover .rs-door,.rs-doorlink:focus-visible .rs-door{transform:scaleX(.25) skewY(-7deg)}.rs-doorlink:hover .rs-door-glow,.rs-doorlink:focus-visible .rs-door-glow{opacity:1}.rs-doorlink:hover .rs-route,.rs-doorlink:focus-visible .rs-route{background:#c8e66b;color:#202820}.rs-route{transition:background .2s,color .2s;overflow-wrap:anywhere}
.rs-cloud{animation:rs-drift 4s ease-in-out 1 alternate both}.rs-bob{animation:rs-bob 2.8s ease-in-out 1 both}.rs-spark{transform-box:fill-box;transform-origin:center;animation:rs-spark 2.5s ease-in-out 1 both}.rs-box{transform-box:fill-box;transform-origin:center;animation:rs-box 2s cubic-bezier(.2,.8,.2,1) infinite}.rs-box:nth-of-type(2){animation-delay:.2s}.rs-box:nth-of-type(3){animation-delay:.4s}.rs-track{stroke-dasharray:12 14;animation:rs-track 1.8s linear infinite}.rs-loading-line{animation:rs-indeterminate 2s ease-in-out infinite}.rs-shimmer{position:relative;overflow:hidden}.rs-shimmer::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent,rgba(255,255,255,.46),transparent);transform:translateX(-100%);animation:rs-shimmer 2s ease-in-out infinite}
@keyframes rs-drift{to{transform:translateX(22px)}}@keyframes rs-bob{50%{transform:translateY(-9px)}}@keyframes rs-spark{50%{transform:rotate(25deg) scale(.8);opacity:.45}}@keyframes rs-box{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}@keyframes rs-track{to{stroke-dashoffset:-52}}@keyframes rs-indeterminate{0%{transform:translateX(-110%)}100%{transform:translateX(310%)}}@keyframes rs-shimmer{to{transform:translateX(100%)}}
.rs-focus:focus-visible{outline:3px solid currentColor;outline-offset:4px}.rs-studio button,.rs-studio a{-webkit-tap-highlight-color:transparent}.rs-stage .rs-scene-toggle:focus-visible{outline:3px solid var(--rs-stage-ink);outline-offset:4px}
@media(prefers-reduced-motion:reduce){.rs-studio *,.rs-studio *::before,.rs-studio *::after{animation:none!important;transition:none!important}.rs-loading-line{transform:translateX(60%)}.rs-doorlink:hover .rs-house,.rs-doorlink:focus-visible .rs-house{transform:none}}
`;

const action = "rs-focus rooma-motion-press inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] px-6 py-3 text-sm font-bold";
function Glyph({ name, className = "size-5" }: { name: "home" | "room" | "people" | "sun" | "moon" | "retry" | "wifi"; className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {name === "home" && <path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>}
    {name === "room" && <><path d="M3 18v3m18-3v3M3 13h18v5H3zM5 13V6h14v7M8 13v-3h8v3"/></>}
    {name === "people" && <><circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/></>}
    {name === "sun" && <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/></>}
    {name === "moon" && <path d="M20.5 15.5A9 9 0 0 1 8.5 3.5 9 9 0 1 0 20.5 15.5Z"/>}
    {name === "retry" && <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 8a7 7 0 0 1 12-3L20 8M4 16l2.5 3a7 7 0 0 0 12-3"/></>}
    {name === "wifi" && <><path d="M3 8a15 15 0 0 1 18 0M6 12a10 10 0 0 1 12 0M9 16a5 5 0 0 1 6 0M12 20h.01M3 3l18 18"/></>}
  </svg>;
}

function Arrow({rtl}:{rtl:boolean}) {
  return <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={rtl?"M18 18 6 6m0 9V6h9":"M6 18 18 6m-9 0h9v9"}/></svg>;
}

function House({ digit, color, variant }: { digit: string; color: string; variant: 0 | 1 | 2 }) {
  return <svg aria-hidden="true" viewBox="0 0 180 214" fill="none" className="rs-house block w-full max-w-[210px] overflow-visible">
    <ellipse cx="90" cy="203" rx="78" ry="8" fill="#202820" opacity=".14"/>
    <g stroke="#202820" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {variant === 0 ? <><path d="M25 82 90 19 155 82v110H25Z" fill={color}/><path d="m15 85 75-72 75 72" strokeWidth="5"/><path d="M117 39V17h17v39" fill="#f5b39b"/></> : variant === 1 ? <><rect x="27" y="27" width="126" height="165" rx="32" fill={color}/><path d="M21 78h138M36 27h108" strokeWidth="3"/></> : <><path d="M25 62h130v130H25Z" fill={color}/><path d="M19 63V45h142v18Z" fill="#202820"/><path d="M39 45V27h102v18" fill="#f5b39b"/><path d="M36 103h108"/></>}
      <text x="90" y={variant===0?"84":variant===1?"66":"97"} fontSize="45" fontWeight="900" textAnchor="middle" stroke="none" fill="#202820" fontFamily="system-ui">{digit}</text>
      <rect x="37" y="108" width="27" height="33" rx="4" className="rs-window"/><path d="M50.5 108v33m-13.5-16.5h27"/>
      <rect x="116" y="108" width="27" height="33" rx="4" className="rs-window"/><path d="M129.5 108v33m-13.5-16.5h27"/>
      <path d="M70 192v-57a20 20 0 0 1 40 0v57Z" fill="#202820"/>
      <path className="rs-door-glow" d="M72 191v-56a18 18 0 0 1 36 0v56Z" fill="#fff0bc" stroke="none"/>
      <g className="rs-door"><path d="M70 192v-57a20 20 0 0 1 40 0v57Z" fill="#465349"/><path d="M79 144v-8a11 11 0 0 1 22 0v8Z" fill="#f7f4dc"/><circle cx="101" cy="166" r="2" fill="#d4f65a" stroke="none"/></g>
      <path d="M65 192h50v5H65Z" fill="#f7f4dc"/>
      <path d="M8 191h18l-3 10H11Z" fill="#f5b39b"/><path d="M17 191v-24m0 13-7-9m7 4 7-11" stroke="#527118" strokeWidth="3"/>
    </g>
  </svg>;
}
function Street() {
  const { locale, t, dir } = useLanguage();
  const [, invitation, day, nightLabel] = systemStudioCopy[locale];
  const [night, setNight] = useState(false);
  const doors = [
    { digit: "4", color: "#dcd6fa", href: "/", label: screenCopy[locale].home, icon: "home", variant: 0 },
    { digit: "0", color: "#d4f65a", href: "/rooms", label: t("backToExplore"), icon: "room", variant: 1 },
    { digit: "4", color: "#f5b39b", href: "/roommates", label: t("roommates"), icon: "people", variant: 2 },
  ] as const;
  return <section aria-label={invitation} className="rs-stage relative overflow-hidden rounded-[16px] border border-black/10 px-3 pb-4 pt-5 sm:px-8 sm:pb-7 sm:pt-7" data-night={night}>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg viewBox="0 0 1000 450" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <g className="rs-cloud" fill={night?"#304846":"#fff"} opacity=".68"><path d="M40 100h150a23 23 0 0 0-18-25 35 35 0 0 0-65-8 28 28 0 0 0-43 12 22 22 0 0 0-24 21Z"/><path d="M680 79h165a24 24 0 0 0-25-21 36 36 0 0 0-67-3 31 31 0 0 0-44 5 26 26 0 0 0-29 19Z"/></g>
        <g className="rs-star" fill="#ffe39b">{[[80,40],[230,70],[410,42],[560,95],[780,25],[900,106]].map(([x,y])=><path key={x} d={`M${x} ${y-5}v10m-5-5h10`} stroke="#ffe39b" strokeWidth="2"/>)}</g>
        <path className="rs-skyline" fill="currentColor" d="M0 380V235h75v-65h59v112h66v-42h68v-92h75v93h70v-52h45v96h90V135h78v103h67v-76h54v123h55v-79h75v49h53V172h70v208Z"/>
      </svg><div className="rs-ground absolute inset-x-0 bottom-0 h-[27%]"/>
    </div>
    <div className="relative flex min-h-14 items-start justify-between gap-3">
      <span className="rounded-full border border-current px-3 py-2 text-xs font-bold tracking-[.18em]" dir="ltr">ROOMA / 404</span>
      <button type="button" aria-label={night?day:nightLabel} title={night?day:nightLabel} onClick={()=>setNight(v=>!v)} className="rs-scene-toggle rooma-motion-press flex size-12 shrink-0 items-center justify-center rounded-full border border-current bg-white/10"><Glyph name={night?"sun":"moon"}/></button>
    </div>
    <div aria-hidden="true" className="absolute start-[12%] top-[18%] -z-10 size-16 rounded-full bg-[#f5b39b] opacity-80 sm:size-24" style={{background:night?"#fff0bc":"#f5b39b"}}/>
    <div className="mx-auto mt-6 grid max-w-[850px] grid-cols-3 items-end gap-2 sm:mt-9 sm:gap-5" dir="ltr">
      {doors.map(door=><Link key={door.href} href={door.href} className="rs-doorlink rs-focus group flex min-w-0 flex-col items-center justify-end rounded-[20px] no-underline" aria-label={door.label}>
        <House digit={door.digit} color={door.color} variant={door.variant}/>
        <span className="rs-route mt-1 flex min-h-[64px] w-full min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] bg-[#faf7f2] px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-[#202820] sm:min-h-14 sm:flex-row sm:gap-2 sm:px-3 sm:text-sm">
          <Glyph name={door.icon} className="size-5 shrink-0"/><span className="min-w-0" dir="auto">{door.label}</span><span className="hidden shrink-0 sm:inline-flex"><Arrow rtl={dir==="rtl"}/></span>
        </span>
      </Link>)}
    </div>
  </section>;
}

function RepairArt() {
  return <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-[16px] bg-[#242424] p-5 sm:p-8">
    <svg aria-hidden="true" viewBox="0 0 480 330" className="w-full max-w-[480px]" fill="none">
      <defs><pattern id="rs-repair-grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" stroke="#82917c" strokeOpacity=".18"/></pattern></defs>
      <rect width="480" height="330" rx="24" fill="url(#rs-repair-grid)"/>
      <circle cx="240" cy="165" r="130" stroke="#82917c" strokeDasharray="4 8"/>
      <g stroke="#f5b39b" strokeWidth="2" strokeLinecap="round"><path d="M58 68v20m-10-10h20M413 209v18m-9-9h18"/></g>
      <g className="rs-bob"><path d="M105 161 240 48l135 113v115H105Z" fill="#dcd6fa" stroke="#202820" strokeWidth="3" strokeLinejoin="round"/><path d="M88 170 240 42l152 128" stroke="#d4f65a" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/><path d="M136 188h53v55h-53zm155 0h53v55h-53z" fill="#f7f4dc" stroke="#202820" strokeWidth="3"/><path d="M162 188v55m-26-28h53m129-27v55m-27-28h53" stroke="#202820" strokeWidth="2"/><path d="M214 276v-65a26 26 0 0 1 52 0v65Z" fill="#202820"/><circle cx="254" cy="245" r="3" fill="#d4f65a"/></g>
      <g transform="translate(341 64) rotate(14)"><rect width="79" height="79" rx="23" fill="#f5b39b" stroke="#202820" strokeWidth="3"/><path d="M28 20a16 16 0 0 0 18 22l17 17-8 8-17-17a16 16 0 0 1-18-22l12 12 8-8Z" fill="none" stroke="#202820" strokeWidth="3" strokeLinejoin="round"/></g>
      <g transform="translate(57 252)"><path d="M0 28h100M12 0v28m76-28v28" stroke="#f7f4dc" strokeWidth="4" strokeLinecap="round"/><rect y="0" width="100" height="17" rx="5" fill="#f5b39b"/><path d="m10 2 13 13m10-13 13 13m10-13 13 13m10-13 13 13" stroke="#202820" strokeWidth="4"/></g>
      <g className="rs-spark" stroke="#d4f65a" strokeWidth="3" strokeLinecap="round"><path d="M395 22v21m-10-10h20"/></g>
      <path d="M85 294h310" stroke="#82917c" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  </div>;
}

function subscribeConnection(notify: () => void) {
  window.addEventListener("online",notify);window.addEventListener("offline",notify);
  return ()=>{window.removeEventListener("online",notify);window.removeEventListener("offline",notify);};
}
function onlineSnapshot(){return navigator.onLine;}
function onlineServerSnapshot(){return true;}
function Recovery({reset}: {reset?:()=>void}) {
  const {locale,dir}=useLanguage();
  const c=screenCopy[locale];
  const [, , , , repair, offline]=systemStudioCopy[locale];
  const online=useSyncExternalStore(subscribeConnection,onlineSnapshot,onlineServerSnapshot);
  return <section className="grid gap-5 rounded-[16px] border border-[var(--rs-line)] bg-[var(--rs-card)] p-3 sm:p-5 lg:grid-cols-2 lg:items-center">
    <RepairArt/>
    <div className="px-4 pb-6 pt-3 sm:px-8 lg:py-9">
      <p className="text-xs font-bold tracking-[.16em] text-[var(--rs-muted)]" dir="ltr">ROOMA / SERVICE</p>
      <p className="mt-4 text-sm font-bold text-[var(--rs-muted)]">{repair}</p>
      <h1 className="mt-3 break-words text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl">{c.error}</h1>
      <p className="mt-4 leading-relaxed text-[var(--rs-muted)]">{c.errorNote}</p>
      {!online&&<p role="status" className="mt-5 flex items-start gap-2 rounded-[18px] bg-[#f5dfd5] p-4 text-sm text-[#202820]"><Glyph name="wifi" className="size-5 shrink-0"/>{offline}</p>}
      <div className="mt-7 flex flex-wrap gap-3">
        {reset&&<button type="button" onClick={reset} className={`${action} bg-[#c8e66b] text-[#202820]`}><Glyph name="retry"/>{c.retry}</button>}
        <Link href="/" className={`${action} border border-[var(--rs-line)] bg-[var(--rs-card)] text-[var(--rs-ink)]`}><Glyph name="home"/>{c.home}<Arrow rtl={dir==="rtl"}/></Link>
      </div>
    </div>
  </section>;
}

export default function SystemScreen({kind,reset}:{kind:"error"|"not-found";reset?:()=>void}) {
  const {locale,dir}=useLanguage();
  const c=screenCopy[locale];
  const [lost,invitation]=systemStudioCopy[locale];
  return <main dir={dir} className="rs-studio mx-auto w-full max-w-[1440px] px-4 py-9 sm:px-8 lg:px-12 lg:py-10">
    <style>{styles}</style>
    {kind==="not-found"?<>
      <div className="mx-auto mb-7 max-w-3xl text-center sm:mb-10">
        <p className="text-xs font-bold tracking-[.2em] text-[var(--rs-muted)]" dir="ltr">404 / ROOMA</p>
        <h1 className="mt-4 break-words text-4xl font-black leading-[1.1] tracking-tight sm:text-4xl">{c.notFound}</h1>
        <p className="mt-3 text-xl leading-relaxed sm:text-2xl" style={{fontFamily:"Georgia,serif",fontStyle:dir==="rtl"?"normal":"italic"}}>{lost}</p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--rs-muted)] sm:text-base">{c.notFoundNote} {invitation}</p>
      </div>
      <Street/>
    </>:<Recovery reset={reset}/>}
  </main>;
}

// Lightweight route fallback. No artificial delay or simulated percentage.
export function LoadingScene(){
  const {locale,dir}=useLanguage();
  const c=screenCopy[locale];
  return <main dir={dir} lang={locale} className="rooma-route-loading">
    <style>{`
      .rooma-route-loading{min-height:clamp(340px,64svh,620px);display:grid;place-items:center;padding:40px 20px;background:var(--rooma-canvas);color:var(--rooma-ink);}
      .rooma-loading-inner{display:grid;justify-items:center;gap:18px;width:min(100%,360px);text-align:center;}
      .rooma-loading-plan{width:min(100%,168px);height:auto;display:block;}
      .rooma-loading-plan .rl-wall{stroke:var(--rooma-ink);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;fill:none;}
      .rooma-loading-plan .rl-room{fill:var(--rooma-raised);stroke:var(--rooma-line);stroke-width:1;}
      .rooma-loading-plan .rl-draw{stroke:var(--rooma-focus);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:54 330;animation:rooma-plan-trace 2.4s linear infinite;fill:none;}
      .rooma-loading-plan .rl-door{transform-origin:80px 119px;animation:rooma-plan-door 2.4s ease-in-out infinite;}
      .rooma-loading-title{font-size:1.05rem;font-weight:650;margin:0;overflow-wrap:anywhere;}
      .rooma-loading-wordmark{font-size:1.8rem;font-weight:750;letter-spacing:-.07em;line-height:1;margin:0;}
      .rooma-loading-wordmark span{color:var(--rooma-link);}
      .rooma-loading-track{width:112px;height:3px;background:var(--rooma-line);border-radius:5px;overflow:hidden;direction:ltr;}
      .rooma-loading-track i{display:block;width:36%;height:100%;background:var(--rooma-focus);border-radius:5px;animation:rooma-plan-track 1.8s ease-in-out infinite;}
      @keyframes rooma-plan-trace{from{stroke-dashoffset:0}to{stroke-dashoffset:-384}}
      @keyframes rooma-plan-door{0%,100%{transform:rotate(0)}50%{transform:rotate(-55deg)}}
      @keyframes rooma-plan-track{0%,100%{transform:translateX(-110%)}50%{transform:translateX(290%)}}
      @media(prefers-reduced-motion:reduce){.rooma-loading-plan .rl-draw,.rooma-loading-plan .rl-door,.rooma-loading-track i{animation:none}.rooma-loading-track i{transform:translateX(90%)}}
    `}</style>
    <div className="rooma-loading-inner" role="status" aria-live="polite">
      <svg className="rooma-loading-plan" viewBox="0 0 160 148" aria-hidden="true">
        <rect className="rl-room" x="24" y="19" width="112" height="100" rx="3"/>
        <path className="rl-wall" d="M80 119H24V19h112v100h-36M80 19v45h56M24 79h36v40M80 64v14"/>
        <path className="rl-draw" d="M80 119H24V19h112v100h-36" pathLength="384"/>
        <rect x="34" y="30" width="34" height="34" rx="3" fill="var(--rooma-sand)" stroke="var(--rooma-control)"/>
        <rect x="38" y="34" width="26" height="9" rx="2" fill="var(--rooma-surface)"/>
        <rect x="91" y="29" width="34" height="23" rx="3" fill="var(--rooma-surface)" stroke="var(--rooma-control)"/>
        <circle cx="108" cy="87" r="10" fill="var(--rooma-lime)"/>
        <path d="M80 119V99a20 20 0 0 1 20 20" stroke="var(--rooma-control)" strokeDasharray="3 3" fill="none"/>
        <path className="rl-door" d="M80 119h20" stroke="var(--rooma-ink)" strokeWidth="3" strokeLinecap="round"/>
      </svg>
      <p className="rooma-loading-wordmark" dir="ltr" aria-hidden="true">rooma<span>.</span></p>
      <p className="rooma-loading-title">{c.loading}</p>
      <div className="rooma-loading-track" aria-hidden="true"><i/></div>
    </div>
  </main>;
}
