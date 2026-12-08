"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy, vibeDescriptions } from "@/lib/exploreCopy";
import { RegionGate } from "@/components/ui/RegionSelector";
import { getPublishedRooms } from "@/lib/supabase/rooms";
import { sampleMarket } from "@/lib/markets";
import RoomCard, { type CardRoom } from "@/components/rooms/RoomCard";
import { localizedPrice, localizedNumber } from "@/lib/sampleContentCopy";
import { discoverVibes, foldLocation, vibes, type VibeId } from "@/lib/vibeDiscovery";

const iconPaths: Record<string,string> = {
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  coffee: "M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h2a3 3 0 0 1 0 6h-2M3 22h18M8 2v3m5-3v3",
  book: "M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2Zm0 0v15",
  people: "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2m20 0v-2a5 5 0 0 0-4-5M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
  leaf: "M20 3C5 2 2 10 6 17c7 5 15 0 14-14ZM3 22 16 9",
  wallet: "M3 7a3 3 0 0 1 3-3h12v4M3 7v11a2 2 0 0 0 2 2h15V8H6a3 3 0 0 1-3-1Zm17 5h-5a2 2 0 0 0 0 4h5",
  train: "M5 5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5Zm0 6h14M8 23l2-3m6 0 2 3M9 16h.01M15 16h.01",
};
function VibeIcon({ icon }: {icon: string}) { return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[icon]}/></svg>; }

const styles = `
.elv{max-width:1280px;margin-inline:auto;padding:24px 16px 48px;color:var(--rooma-ink);}
.elv *{min-width:0;}
.elv-header{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;padding-block-end:24px;border-bottom:1px solid var(--rooma-line);margin-block-end:24px;}
.elv h1{font-size:clamp(1.8rem,3vw,2.35rem);font-weight:650;line-height:1.15;letter-spacing:-.035em;overflow-wrap:anywhere;}
.elv h2{font-size:1.125rem;font-weight:650;line-height:1.4;overflow-wrap:anywhere;}
.elv p{overflow-wrap:anywhere;}
.elv-muted{color:var(--rooma-muted);font-size:.875rem;line-height:1.55;}
.elv-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;align-items:start;}
.elv-panel{border:1px solid var(--rooma-line);border-radius:16px;background:var(--rooma-surface);padding:16px;}
.elv-heading{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;}
.elv-choices{display:grid;gap:8px;margin-block:16px 20px;}
.elv-choice{display:grid;grid-template-columns:40px minmax(0,1fr) 22px;align-items:center;gap:10px;min-height:76px;padding:10px;text-align:start;background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:10px;color:var(--rooma-ink);cursor:pointer;}
.elv-choice[aria-pressed=true]{background:var(--rooma-soft);border-color:var(--rooma-focus);}
.elv-icon{display:grid;place-items:center;width:40px;height:40px;border-radius:10px;background:var(--rooma-raised);color:var(--rooma-ink);}
.elv-choice strong{display:block;font-weight:600;font-size:.875rem;overflow-wrap:anywhere;}
.elv-choice small{display:block;margin-block-start:3px;color:var(--rooma-muted);font-size:.75rem;line-height:1.4;overflow-wrap:anywhere;}
.elv-check{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;border:1px solid var(--rooma-control);}
.elv-choice[aria-pressed=true] .elv-check{background:var(--rooma-lime);color:var(--rooma-on-accent);border-color:var(--rooma-focus);}
.elv-budget{border-top:1px solid var(--rooma-line);padding-block-start:20px;}
.elv-budgetLabel{display:block;font-size:.9rem;font-weight:600;margin-block-end:5px;}
.elv-inputWrap{display:flex;align-items:center;gap:8px;margin-block:12px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);padding-inline:12px;}
.elv-inputWrap:focus-within{outline:2px solid var(--rooma-focus);outline-offset:2px;}
.elv-inputWrap input{width:100%;min-height:48px;background:transparent;border:0;font:inherit;color:var(--rooma-ink);outline:none;appearance:textfield;}
.elv-inputWrap input::-webkit-inner-spin-button,.elv-inputWrap input::-webkit-outer-spin-button{appearance:none;margin:0;}
.elv-inputWrap input::placeholder{color:var(--rooma-muted);opacity:1;}
.elv-presets{display:flex;flex-wrap:wrap;gap:6px;}
.elv-action,.elv-preset{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:9px 13px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-surface);color:var(--rooma-ink);font-size:.875rem;font-weight:600;cursor:pointer;text-align:center;overflow-wrap:anywhere;}
.elv-preset{font-size:.78rem;padding:8px 10px;}
.elv-preset[aria-pressed=true]{background:var(--rooma-soft);border-color:var(--rooma-focus);}
.elv-primary{background:var(--rooma-lime);color:var(--rooma-on-accent);border-color:transparent;}
.elv-reset{width:100%;margin-block-start:16px;}
.elv-results{display:grid;gap:16px;}
.elv-resultsHeader{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;}
.elv-note{display:flex;align-items:flex-start;gap:9px;padding:12px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-raised);}
.elv-note svg{flex:none;margin-block-start:2px;}
.elv-resultGrid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;}
.elv-area{display:grid;gap:14px;border:1px solid var(--rooma-line);border-radius:14px;padding:14px;background:var(--rooma-surface);}
.elv-area h3{font-size:1.15rem;font-weight:650;line-height:1.3;overflow-wrap:anywhere;}
.elv-areaHead{display:grid;gap:8px;padding-block-end:12px;border-bottom:1px solid var(--rooma-line);}
.elv-tags{display:flex;flex-wrap:wrap;gap:6px;}
.elv-tag{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--rooma-line);border-radius:8px;padding:5px 8px;color:var(--rooma-ink);background:var(--rooma-soft);font-size:.75rem;overflow-wrap:anywhere;}
.elv-tag svg{flex:none;width:13px;height:13px;}
.elv-rooms{display:grid;gap:16px;}
.elv-empty{display:grid;justify-items:start;gap:12px;padding:24px;min-height:180px;align-content:center;}
.elv :is(button,a):focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px;}
@media(hover:hover){.elv-choice:hover,.elv-action:hover,.elv-preset:hover{border-color:var(--rooma-focus);}.elv-primary:hover{background:var(--rooma-accent-hover);}}
@media(min-width:600px){.elv{padding-inline:24px;}.elv-choices{grid-template-columns:repeat(2,minmax(0,1fr));}.elv-resultGrid{grid-template-columns:repeat(2,minmax(0,1fr));}}
@media(min-width:1000px){.elv{padding-inline:32px;}.elv-layout{grid-template-columns:minmax(300px,350px) minmax(0,1fr);gap:28px;}.elv-choices{grid-template-columns:minmax(0,1fr);}.elv-panel{padding:20px;}}
@media(prefers-reduced-motion:reduce){.elv *{scroll-behavior:auto;}}
`;


function CheckIcon() {
  return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>;
}
function InfoIcon() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>;
}
export default function VibeExplorer() {
  return <RegionGate><VibeExplorerContent/></RegionGate>;
}

function VibeExplorerContent() {
  const {locale,dir,t,arrow} = useLanguage();
  const c = exploreCopy[locale];
  const labels: Record<VibeId,string> = {cafe:t("cafeCulture"),quiet:t("quietFocused"),social:c.social,nature:c.nature,budget:c.affordable,commute:t("easyCommute")};
  const [selected,setSelected] = useState<VibeId[]>([]);
  const [budgetText,setBudgetText] = useState("");
  const [badBudgetInput,setBadBudgetInput] = useState(false);
  const [rooms,setRooms] = useState<CardRoom[]>([]);
  const [loading,setLoading] = useState(true);
  const [loadError,setLoadError] = useState(false);
  const [reload,setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    getPublishedRooms().then(listings => {
      if (!active) return;
      setRooms(listings.filter(room => !room.isDemo &&
        foldLocation(room.city.trim()) === foldLocation(sampleMarket.city) &&
        room.currency.trim().toUpperCase() === sampleMarket.currency &&
        Number.isFinite(room.rent) && room.rent >= 0 &&
        Number.isFinite(room.utilities) && room.utilities >= 0
      ).map(room => ({ ...room, price: room.rent, image: room.imageUrl ?? "/images/main3.webp" })));
    }).catch(() => { if (active) { setRooms([]); setLoadError(true); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);
  const presetBudgets = [...new Set(rooms.map(room => room.price + room.utilities))].sort((a,b)=>a-b).slice(0,6);
  const budget = budgetText.trim()==="" ? null : Number(budgetText);
  const invalid = badBudgetInput || (budget!==null && (!Number.isFinite(budget) || budget<0 || budget>Number.MAX_SAFE_INTEGER));
  const results = invalid || loading || loadError ? [] : discoverVibes(rooms,selected,budget);
  const count = results.reduce((sum,result)=>sum+result.rooms.length,0);
  function toggle(id:VibeId) {setSelected(old=>old.includes(id)?old.filter(value=>value!==id):[...old,id]);}
  function chooseBudget(value:string) {setBudgetText(value);setBadBudgetInput(false);}
  function reset() {setSelected([]);chooseBudget("");}
  return <div className="elv" lang={locale} dir={dir}>
    <style>{styles}</style>
    <header className="elv-header">
      <div><h1>{t("vibe")}</h1><p className="elv-muted mt-2 max-w-[62ch]">{t("vibeIntro")}</p></div>
      <Link href="/map" className="elv-action"><VibeIcon icon="map"/>{t("map")} <span aria-hidden="true">{arrow}</span></Link>
    </header>
    <div className="elv-layout">
      <section className="elv-panel" aria-labelledby="elv-preferences">
        <div className="elv-heading"><h2 id="elv-preferences">{c.matters}</h2><span className="elv-muted" role="status">{c.selected}: <bdi>{localizedNumber(locale,selected.length)}/{localizedNumber(locale,vibes.length)}</bdi></span></div>
        <div className="elv-choices">{vibes.map(vibe=>{
          const active=selected.includes(vibe.id);
          return <button key={vibe.id} type="button" className="elv-choice" aria-pressed={active} onClick={()=>toggle(vibe.id)}>
            <span className="elv-icon"><VibeIcon icon={vibe.icon}/></span><span><strong>{labels[vibe.id]}</strong><small>{vibeDescriptions[locale][vibe.id]}</small></span><span className="elv-check" aria-hidden="true">{active&&<CheckIcon/>}</span>
          </button>;
        })}</div>
        <div className="elv-budget">
          <label className="elv-budgetLabel" htmlFor="elv-budget">{t("maximum")} · {t("monthlyTotal")}</label>
          <p className="elv-muted" id="elv-budget-help">{t("rentUtilities")}</p>
          <div className="elv-inputWrap"><VibeIcon icon="wallet"/><input id="elv-budget" type="number" min={0} step="any" inputMode="decimal" dir="ltr" placeholder={t("anyBudget")} aria-invalid={invalid} aria-describedby={invalid?"elv-budget-help elv-budget-error":"elv-budget-help"} value={budgetText} onChange={e=>{setBudgetText(e.currentTarget.value);setBadBudgetInput(e.currentTarget.validity.badInput);}}/><span className="elv-muted">TRY</span></div>
          {invalid&&<p className="elv-muted mb-2" id="elv-budget-error" role="alert">{t("invalidRent")}</p>}
          <div className="elv-presets"><button type="button" className="elv-preset" aria-pressed={!invalid&&budget===null} onClick={()=>chooseBudget("")}>{t("noRentLimit")}</button>{presetBudgets.map(value=><button type="button" key={value} className="elv-preset" aria-pressed={!invalid&&budget===value} onClick={()=>chooseBudget(String(value))}><bdi>{localizedPrice(locale,value)}</bdi></button>)}</div>
        </div>
        <button type="button" className="elv-action elv-reset" onClick={reset}>{c.reset}</button>
      </section>
      <section className="elv-results" aria-labelledby="elv-result-title">
        <div className="elv-resultsHeader"><div><h2 id="elv-result-title">{c.areaExamples}</h2><p className="elv-muted mt-1" role="status">{loading ? (locale === "tr" ? "İlanlar yükleniyor..." : "Loading listings...") : loadError ? (locale === "tr" ? "İlanlar yüklenemedi." : "Unable to load listings.") : invalid?t("invalidRent"):t(count===1?"foundRoom":"foundRooms",{count})}</p></div><Link href="/rooms" className="elv-action">{t("allRooms")} <span aria-hidden="true">{arrow}</span></Link></div>
        <div className="elv-note"><InfoIcon/><p className="elv-muted">{c.scenarioNote}</p></div>
        {loadError && <div className="elv-panel elv-empty" role="alert"><p>{locale === "tr" ? "İlanlar yüklenemedi." : "Unable to load listings."}</p><button type="button" className="elv-action" onClick={()=>{setLoading(true);setLoadError(false);setReload(n=>n+1);}}>{locale === "tr" ? "Tekrar dene" : "Try again"}</button></div>}
        {!loading && !loadError && !invalid && (results.length===0?<div className="elv-panel elv-empty"><h2>{t("nothingYet")}</h2><p className="elv-muted">{t("tryOtherFilters")}</p><button type="button" className="elv-action elv-primary" onClick={reset}>{c.reset}</button></div>:<div className="elv-resultGrid">{results.map(result=><section key={result.id} className="elv-area" aria-label={result.name}>
          <div className="elv-areaHead"><p className="elv-muted">{c.example}</p><h3><bdi>{result.name}</bdi></h3>{selected.length>0&&<><p className="elv-muted">{c.matching}: <bdi>{localizedNumber(locale,result.matching.length)}/{localizedNumber(locale,selected.length)}</bdi></p><div className="elv-tags">{result.matching.map(vibe=><span className="elv-tag" key={vibe.id}><CheckIcon/>{labels[vibe.id]}</span>)}</div></>}</div>
          <div className="elv-rooms">{result.rooms.map(room=><RoomCard room={room} key={room.id}/>)}</div>
        </section>)}</div>)}
        <p className="elv-muted">{c.privacy}</p>
      </section>
    </div>
  </div>;
}
