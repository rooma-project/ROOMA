"use client";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy, vibeDescriptions } from "@/lib/exploreCopy";

import { RegionGate } from "@/components/ui/RegionSelector";
import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { rooms } from "@/data/rooms";
import RoomCard from "@/components/rooms/RoomCard";
import { formatPrice } from "@/lib/formatPrice";
import { discoverVibes, vibes, type VibeId } from "@/lib/vibeDiscovery";

const iconPaths: Record<string,string> = {
  coffee: "M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h2a3 3 0 0 1 0 6h-2M3 22h18M8 2v3m5-3v3",
  book: "M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2Zm0 0v15",
  people: "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2m20 0v-2a5 5 0 0 0-4-5M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
  leaf: "M20 3C5 2 2 10 6 17c7 5 15 0 14-14ZM3 22 16 9",
  wallet: "M3 7a3 3 0 0 1 3-3h12v4M3 7v11a2 2 0 0 0 2 2h15V8H6a3 3 0 0 1-3-1Zm17 5h-5a2 2 0 0 0 0 4h5",
  train: "M5 5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5Zm0 6h14M8 23l2-3m6 0 2 3M9 16h.01M15 16h.01",
};
function VibeIcon({ icon }: {icon: string}) { return <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[icon]}/></svg>; }
const styles = `
@keyframes rvb-reveal{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.rvb-enter{animation:rvb-reveal .42s cubic-bezier(.2,.8,.2,1) both}
.rvb-choice{transition:background .22s,border-color .22s,transform .22s,box-shadow .22s}
.rvb-choice:active{transform:scale(.97)}
.rvb-choice:focus-visible,.rvb-root a:focus-visible,.rvb-root button:focus-visible,.rvb-root input:focus-visible{outline:2px solid #202820;outline-offset:4px}
.rvb-range{appearance:none;width:100%;height:12px;border-radius:999px;background:linear-gradient(to right,#799941 0%,#799941 var(--rvb-fill),#E3E6DB var(--rvb-fill),#E3E6DB 100%);cursor:pointer}
.rvb-range::-webkit-slider-thumb{appearance:none;width:28px;height:28px;border-radius:50%;background:#D4F65A;border:2px solid #202820;box-shadow:0 2px 8px #20282025}
.rvb-range::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:#D4F65A;border:2px solid #202820}
@media(hover:hover) and (pointer:fine){.rvb-choice:hover{transform:translateY(-3px);box-shadow:0 12px 22px #20282012}}
@media(prefers-reduced-motion:reduce){.rvb-enter{animation:none}.rvb-choice{transition:none}.rvb-choice:hover,.rvb-choice:active{transform:none}}
`;
export default function VibeExplorer() {
  return <RegionGate><VibeExplorerContent /></RegionGate>;
}

function VibeExplorerContent() {
  const { locale, t, arrow } = useLanguage();
  const c = exploreCopy[locale];
  const labels: Record<VibeId,string> = { cafe:t("cafeCulture"), quiet:t("quietFocused"), social:c.social, nature:c.nature, budget:c.affordable, commute:t("easyCommute") };
  const [selected,setSelected] = useState<VibeId[]>([]);
  const [budget,setBudget] = useState<number|null>(null);
  const [revealed,setRevealed] = useState(false);
  const results = discoverVibes(rooms, selected, budget);
  const count = results.reduce((total,result)=>total+result.rooms.length,0);
  const sliderMax = Math.max(50000, ...rooms.map(room=>Math.ceil((room.price+room.utilities)/500)*500));
  function toggle(id: VibeId) { setSelected(old=>old.includes(id)?old.filter(v=>v!==id):[...old,id]); }
  function reset() { setSelected([]);setBudget(null);setRevealed(false); }
  return <div className="rvb-root mx-auto max-w-[1280px] px-4 py-12 text-[#202820] sm:px-8 md:py-20">
    <style>{styles}</style>
    <header className="rvb-enter mb-10 grid gap-6 md:grid-cols-[1.35fr_1fr] md:items-end">
      <div><p className="mb-4 text-xs font-bold uppercase tracking-[.15em] text-[#666E61]">✳ ROOMA / {t("vibe")}</p><h1 className="text-5xl font-bold leading-[.99] tracking-[-.065em] sm:text-7xl">{t("findVibe")}<br/><em className="font-serif font-normal tracking-[-.05em]">{t("makeCityYours")}</em></h1><p className="mt-5 max-w-[52ch] text-base leading-relaxed text-[#666E61]">{t("vibeIntro")}</p></div>
      <div className="relative overflow-hidden rounded-[30px] bg-[#202820] p-7 text-white sm:p-9"><span aria-hidden="true" className="absolute -right-5 -top-9 text-[150px] leading-none text-[#D4F65A]/15">✳</span><p className="relative text-xs font-bold tracking-widest text-[#D4F65A]">{t("stripCity")}</p><p className="relative mt-3 text-3xl font-bold tracking-tight">{c.matters}</p><p className="relative mt-4 text-sm leading-relaxed text-[#D9E0D5]">{c.scenarioNote}</p></div>
    </header>
    <section aria-labelledby="vibe-title" className="rounded-[30px] border border-[#D5D8CB] bg-white p-5 shadow-[0_8px_30px_#20282009] sm:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-[#666E61]">01 / {t("vibe")}</p><h2 id="vibe-title" className="mt-2 text-3xl font-bold tracking-tight">{c.matters}</h2><p className="mt-2 text-sm text-[#666E61]">{t("preferences")}</p></div><span className="rounded-full bg-[#EAF3CF] px-4 py-2 text-sm font-semibold" role="status">{c.selected}: {selected.length} / {vibes.length}</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{vibes.map(vibe=>{const active=selected.includes(vibe.id);return <button type="button" key={vibe.id} aria-pressed={active} onClick={()=>toggle(vibe.id)} style={{background:active?vibe.color:"var(--rooma-canvas)",color:active?"#202820":"var(--rooma-ink)",borderColor:active?"#202820":"var(--rooma-line)"}} className="rvb-choice min-h-[145px] rounded-[22px] border p-5 text-left"><div className="mb-4 flex items-center justify-between"><span className="grid size-12 place-items-center rounded-2xl" style={{background:active?"#FFFFFF70":vibe.color}}><VibeIcon icon={vibe.icon}/></span><span aria-hidden="true" className={`grid size-7 place-items-center rounded-full border text-sm ${active?"border-[#202820] bg-[#202820] text-white":"border-[#A7ADA0] bg-white"}`}>{active?"✓":"+"}</span></div><strong className="block text-lg tracking-tight">{labels[vibe.id]}</strong><span className="mt-1 block text-sm leading-relaxed opacity-85">{vibeDescriptions[locale][vibe.id]}</span></button>})}</div>
      <div className="mt-7 rounded-[24px] bg-[#FAF7F2] p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-[#666E61]">02 / {t("monthlyTotal")}</p><label htmlFor="vibe-budget" className="mt-2 block text-lg font-bold">{t("maximum")} · {t("monthlyTotal")}</label><p className="text-xs text-[#666E61]">{t("rentUtilities")}</p></div><output htmlFor="vibe-budget" className="rounded-full bg-[#D4F65A] px-4 py-2 font-bold tabular-nums">{budget===null?t("anyBudget"):formatPrice(budget)}</output></div><input id="vibe-budget" className="rvb-range my-5" type="range" min={0} max={sliderMax} step={250} value={budget??sliderMax} aria-valuetext={budget===null?t("anyBudget"):formatPrice(budget)} style={{"--rvb-fill":`${(budget??sliderMax)/sliderMax*100}%`} as CSSProperties} onChange={event=>setBudget(Number(event.currentTarget.value))}/><div className="flex flex-wrap justify-between gap-2 text-xs text-[#666E61]"><span>{formatPrice(0)}</span><button type="button" onClick={()=>setBudget(null)} className="rounded-full bg-white px-3 py-2 font-semibold text-[#202820] underline">{t("noRentLimit")}</button><span>{formatPrice(sliderMax)}</span></div></div>
      <div className="mt-6 flex flex-wrap items-center gap-3"><button type="button" onClick={()=>setRevealed(true)} className="rvb-choice min-h-12 rounded-full bg-[#D4F65A] px-6 py-3 font-bold">{t("findVibe")} {arrow}</button><button type="button" onClick={reset} className="min-h-12 rounded-full border border-[#D5D8CB] px-5 py-3 text-sm font-semibold">{c.reset}</button></div>
    </section>
    {revealed&&<section aria-labelledby="vibe-results" className="rvb-enter mt-12"><p className="text-xs font-bold tracking-widest text-[#666E61]">03 / {t("discover")}</p><h2 id="vibe-results" className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{t("somewhereYou")}</h2><p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-[#666E61]">{c.scenarioNote} {t("roomIntro")}</p><p role="status" className="my-5 text-sm font-semibold">{c.areaExamples}: {results.length} · {t(count===1?"foundRoom":"foundRooms", {count})}</p>
      {results.length===0?<div className="rounded-[26px] border border-[#D5D8CB] bg-white p-8 text-center"><span aria-hidden="true" className="text-4xl">✳</span><h3 className="mt-3 text-2xl font-bold">{t("nothingYet")}</h3><p className="mt-2 text-[#666E61]">{t("tryOtherFilters")}</p><button type="button" onClick={reset} className="mt-5 rounded-full bg-[#D4F65A] px-5 py-3 font-bold">{c.reset}</button></div>:<div className="grid gap-6">{results.map(result=><article key={result.id} className="rounded-[28px] border border-[#D5D8CB] bg-white p-4 sm:p-6"><div className="mb-5 rounded-[22px] p-5" style={{background:result.color,color:"#202820"}}><p className="text-xs font-bold tracking-widest">{c.example} / {result.name}</p><h3 className="mt-2 text-3xl font-bold tracking-tight">{result.name}</h3><p className="mt-3 text-sm font-semibold">{selected.length?`${c.matching}: ${result.matching.length} / ${selected.length}`:c.areaExamples}</p><div className="mt-3 flex flex-wrap gap-2">{result.matching.map(vibe=><span key={vibe.id} className="rounded-full bg-white/80 px-3 py-2 text-xs font-semibold">✓ {labels[vibe.id]}</span>)}</div></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{result.rooms.map(room=><RoomCard key={room.id} room={room}/>)}</div></article>)}</div>}
    </section>}
    <div className="mt-10 flex flex-wrap gap-3"><Link href="/map" className="rounded-full bg-[#202820] px-6 py-3 text-sm font-bold text-white">{t("map")} {arrow}</Link><Link href="/rooms" className="rounded-full border border-[#D5D8CB] bg-white px-6 py-3 text-sm font-semibold">{t("backToExplore")} {arrow}</Link></div>
    <p className="mt-5 text-xs text-[#666E61]">{c.privacy}</p>
  </div>;
}
