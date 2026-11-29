"use client";

import { useState } from "react";
import Link from "next/link";
import type { MatchResult } from "@/lib/roommateMatching";
import type { Roommate } from "@/data/roommates";

import { localizeConflict } from "@/lib/exploreCopy";
import { useLanguage } from "@/lib/useLanguage";
import { accountCopy } from "@/lib/accountCopy";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { screenCopy } from "@/lib/screenCopy";
import AccountIcon from "@/components/ui/AccountIcon";

const point = (index: number, scale: number) => [160 + 78 * scale * Math.sin(index * Math.PI / 3), 112 - 78 * scale * Math.cos(index * Math.PI / 3)];
const ring = (values: number[]) => values.map((v, i) => point(i, v).join(",")).join(" ");

export default function MatchChemistry({ match, roommate }: { match: MatchResult | null; roommate: Roommate }) {
  const { locale, t, arrow } = useLanguage();
  const a = accountCopy[locale], c = discoveryCopy(locale), s = screenCopy[locale];
  const [feedback, setFeedback] = useState<"" | "copied" | "copyFailed">("");
  const [selected, setSelected] = useState(0);
  const compatible = match?.score != null;
  const shared = match?.breakdown.filter(item => item.similarity === 1) ?? [];
  const differences = match?.breakdown.filter(item => item.similarity < 1) ?? [];
  const suggested = [...differences, ...shared].sort((a,b) => a.similarity - b.similarity || b.weight - a.weight).slice(0, 3);
  const chosen = suggested[selected] ?? suggested[0];
  const firstName = roommate.name.split(" ")[0];
  const draft = chosen ? s[chosen.key] : "";
  async function copyDraft() {
    try { await navigator.clipboard.writeText(draft); setFeedback("copied"); }
    catch { setFeedback("copyFailed"); }
  }
  return <section aria-labelledby="chemistry-title" className="min-w-0 rounded-[28px] border border-[#d8ded1] bg-white p-5 text-[#202820] shadow-[0_14px_40px_#2028200a] sm:p-8">
    <style>{`@keyframes rooma-chem-reveal {from{opacity:.45;transform:scale(.82)}to{opacity:1;transform:scale(1)}} .rooma-chem-poly{transform-box:view-box;transform-origin:50% 47%;animation:rooma-chem-reveal .65s cubic-bezier(.2,.8,.2,1) both} @media(prefers-reduced-motion:reduce){.rooma-chem-poly{animation:none}}`}</style>
    <p className="text-xs font-bold uppercase tracking-widest text-[#666e61]">✳ ROOMA / Match Chemistry</p>
    <h2 id="chemistry-title" className="mt-3 text-3xl font-black tracking-tight">{c.compatibility}</h2>
    {!match ? <div className="mt-5 rounded-2xl bg-[#dcd6fa] p-5"><h3 className="text-xl font-bold">{c.unscored}</h3><p className="mt-2 text-sm">{a.none}</p><Link href="/preferences" className="mt-4 inline-block rounded-full bg-[#202820] px-5 py-3 text-sm font-bold text-white">{t("preferences")} {arrow}</Link></div>
    : !compatible ? <div className="mt-5 rounded-2xl bg-[#f9e4db] p-5"><h3 className="text-xl font-bold">{c.conflict}</h3><ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{match.conflicts.map(c=><li key={c} dir="auto">{localizeConflict(locale,c)}</li>)}</ul><p className="mt-3 text-sm">{c.matchNote}</p></div>
    : <>
      <div className="mt-6 rounded-[24px] bg-[#202820] p-4 text-[#faf7f2] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-[#d4f65a] px-3 py-2 text-xs font-bold text-[#202820]">{s.you} + {firstName}</span><span className="text-xs text-[#dcd6fa]">{c.compatibility}</span></div>
        <p className="mt-5 text-center text-6xl font-black tracking-tighter text-[#d4f65a]"><bdi>{match.score}%</bdi></p>
        <svg viewBox="0 0 320 238" role="img" aria-label={s.radarNote} className="mx-auto mt-3 block w-full max-w-[390px]">
          {[.25,.5,.75,1].map(s=><polygon key={s} points={ring(Array(6).fill(s))} fill="none" stroke="#64705f"/>)}
          {match.breakdown.map((item,i)=>{const [x,y]=point(i,1);const [lx,ly]=point(i,1.37);return <g key={item.key}><line x1="160" y1="112" x2={x} y2={y} stroke="#64705f"/><text x={lx} y={ly+3} textAnchor="middle" fontSize="10" fill="#faf7f2">{i+1}</text></g>})}
          <polygon className="rooma-chem-poly" points={ring(match.breakdown.map(item=>item.similarity))} fill="#d4f65a" fillOpacity=".32" stroke="#d4f65a" strokeWidth="2"/>
          {match.breakdown.map((item,i)=>{const [cx,cy]=point(i,item.similarity);return <circle key={item.key} cx={cx} cy={cy} r="3" fill="#d4f65a"/>})}
        </svg>
        <p className="text-center text-xs text-[#d9e0d5]">{s.radarNote}</p>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-[#eaf3cf] p-4"><h3 className="font-bold">{s.shared}</h3><p className="mt-2 text-sm">{shared.length ? shared.map(i=>a[i.key]).join(" · ") : s.noShared}</p></div><div className="rounded-2xl bg-[#f5dfd5] p-4"><h3 className="font-bold">{s.discuss}</h3><p className="mt-2 text-sm">{differences.length ? differences.map(i=>a[i.key]).join(" · ") : s.allShared}</p></div></div>
      <div className="mt-6 space-y-3">{match.breakdown.map((item,i)=><div key={item.key}><div className="mb-1 flex flex-wrap justify-between gap-1 text-sm"><span>{i+1}. {a[item.key]}</span><span className="font-semibold tabular-nums"><bdi>{item.points} / {item.weight}</bdi></span></div><div className="h-2 overflow-hidden rounded-full bg-[#e6e9df]" role="progressbar" aria-label={a[item.key]} aria-valuenow={item.points} aria-valuemin={0} aria-valuemax={item.weight}><div className="h-full rounded-full bg-[#799941]" style={{width:`${item.similarity*100}%`}}/></div></div>)}</div>
      <div className="mt-6 rounded-[24px] bg-[#dcd6fa] p-5"><p className="text-xs font-bold uppercase tracking-wider">✦ {t("startConversation")}</p><h3 className="mt-2 text-xl font-black">{s.discuss}</h3><div className="mt-3 flex flex-wrap gap-2">{suggested.map((item,i)=><button type="button" key={item.key} aria-pressed={chosen?.key===item.key} onClick={()=>{setSelected(i);setFeedback("")}} className={`rounded-full px-3 py-2 text-xs font-semibold transition-colors ${chosen?.key===item.key?"bg-[#202820] text-white":"bg-white text-[#202820]"}`}>{a[item.key]}</button>)}</div><p className="mt-4 select-text rounded-xl bg-white p-4 text-sm leading-relaxed">{draft}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={copyDraft} className="rooma-motion-press min-h-11 rounded-full bg-[#202820] px-4 py-3 text-sm font-bold text-white"><span className="inline-flex items-center gap-2"><AccountIcon name="note"/> {s.copy}</span></button><Link href={`/messages/roommate-${roommate.id}`} className="rooma-motion-press min-h-11 rounded-full bg-white px-4 py-3 text-sm font-bold">{t("messages")} {arrow}</Link></div><p aria-live="polite" className="mt-2 text-xs">{feedback ? s[feedback] : ""}</p></div>
    </>}
    <p className="mt-5 text-xs leading-relaxed text-[#666e61]">{c.matchNote} {c.deepNote}</p>
  </section>;
}
