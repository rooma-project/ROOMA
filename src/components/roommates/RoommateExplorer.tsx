"use client";
import { localizeDepartment, localizeBio, localizedPrice } from "@/lib/sampleContentCopy";
import { useState } from "react";
import Link from "next/link";
import { RegionGate } from "@/components/ui/RegionSelector";
import { roommates } from "@/data/roommates";
import { useSavedPreferences } from "@/lib/useSavedPreferences";
import { calculateMatch } from "@/lib/roommateMatching";
import { createLivingDna } from "@/lib/livingDna";
import RoomaIcon from "@/components/ui/RoomaIcon";
import { chatCopy } from "@/lib/chatCopy";
import { localizeConflict } from "@/lib/exploreCopy";
import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { accountCopy } from "@/lib/accountCopy";
import { sampleMarket, foldCity } from "@/lib/markets";
import { useMotionList } from "@/lib/useMotionList";

const field="min-h-12 w-full rounded-[10px] border border-[var(--rooma-control)] bg-[var(--rooma-surface)] px-4 py-3 text-base text-[color:var(--rooma-ink)] focus-visible:outline-2 focus-visible:outline-[var(--rooma-focus)]";
const pill="rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-sm font-medium";
export default function RoommateExplorer(){return <RegionGate><Explorer/></RegionGate>;}
function Explorer(){
 const {locale,t,arrow,dir}=useLanguage();const c=discoveryCopy(locale);const a=accountCopy[locale];const chat=chatCopy(locale);
 const preferences=useSavedPreferences();const [query,setQuery]=useState("");const [budget,setBudget]=useState("");const [sort,setSort]=useState("match");const [showConflicts,setShowConflicts]=useState(false);
 const validBudget=budget.trim()===""||(Number.isFinite(Number(budget))&&Number(budget)>=0);
 const profiles=roommates.map(roommate=>({roommate,match:preferences?calculateMatch(preferences,roommate.preferences):null}));
 const visible=profiles.filter(({roommate:r,match})=>validBudget&&(showConflicts||!match||match.score!==null)&&(!budget.trim()||r.budget<=Number(budget))&&foldCity(`${r.name} ${r.university} ${localizeDepartment(locale, r)} ${r.location}`).includes(foldCity(query))).sort((x,y)=>sort==="cheap"?x.roommate.budget-y.roommate.budget:sort==="expensive"?y.roommate.budget-x.roommate.budget:(y.match?.score??-1)-(x.match?.score??-1));
 const grid=useMotionList(visible.map(p=>p.roommate.id).join(","),locale);
 return <section dir={dir} lang={locale} className="mx-auto max-w-[1320px] px-4 py-6 text-[color:var(--rooma-ink)] sm:px-8 lg:px-12 lg:py-10">
  <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rooma-line)] pb-5">
    <div className="min-w-0"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("roommates")}</h1><p className="mt-2 max-w-2xl text-sm text-[color:var(--rooma-muted)]">{a.prefsIntro}</p></div>
    <div className="flex flex-wrap gap-2"><Link href="/preferences" className={`${pill} bg-[var(--rooma-lime)] text-[#242424]`}><RoomaIcon name="settings" size={18}/>{t("preferences")}</Link><Link href="/dna" className={`${pill} border border-[var(--rooma-control)]`}><RoomaIcon name="dna" size={18}/>{t("dna")}</Link></div>
  </header>
  <div className="my-4 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 text-sm"><div className="flex items-center gap-2 font-medium"><RoomaIcon name="info" size={18}/>{c.compatibility}</div><p className="mt-2 text-[color:var(--rooma-muted)]">{preferences?c.deepNote:a.none}</p><p className="mt-2 text-xs text-[color:var(--rooma-muted)]">{c.matchNote}</p></div>
  <section className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4"><div className="grid gap-4 md:grid-cols-3">
    <label className="grid gap-2 text-sm font-medium">{c.searchPeople}<input className={field} type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label className="grid gap-2 text-sm font-medium">{a.budget} · {t("maximum")} ({sampleMarket.currency})<input className={field} type="number" min="0" step="any" value={budget} aria-invalid={!validBudget} onChange={e=>setBudget(e.target.value)}/></label>
    <fieldset className="min-w-0"><legend className="mb-2 text-sm font-medium">{t("sortBy")}</legend><div className="flex flex-wrap gap-2">{[{value:"match",label:c.compatibility},{value:"cheap",label:`${a.budget} ↑`},{value:"expensive",label:`${a.budget} ↓`}].map(option=><button key={option.value} type="button" aria-pressed={sort===option.value} className={`min-h-11 rounded-[10px] border px-3 py-2 text-xs font-medium ${sort===option.value?"border-[var(--rooma-focus)] bg-[var(--rooma-soft)]":"border-[var(--rooma-line)]"}`} onClick={()=>setSort(option.value)}>{option.label}</button>)}</div></fieldset>
  </div><div className="mt-3 flex flex-wrap items-center justify-between gap-3">{preferences&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[var(--rooma-link)]" checked={showConflicts} onChange={e=>setShowConflicts(e.target.checked)}/>{c.showConflicts}</label>}<button type="button" className={`${pill} border border-[var(--rooma-line)]`} onClick={()=>{setQuery("");setBudget("");setSort("match");setShowConflicts(false)}}>{t("resetFilters")}</button></div>{!validBudget&&<p role="alert" className="rounded-[8px] bg-red-50 p-2 text-sm text-red-800">{t("invalid")}</p>}</section>
  <p className="my-4 text-sm text-[color:var(--rooma-muted)]" aria-live="polite">{c.sampleProfile}: <bdi>{new Intl.NumberFormat(locale).format(visible.length)} / {new Intl.NumberFormat(locale).format(profiles.length)}</bdi></p>
  <div ref={grid} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visible.map(({roommate:r,match})=>{const dna=createLivingDna(r.preferences,locale);return <article key={r.id} data-motion-key={String(r.id)} className="flex min-w-0 flex-col rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5">
    <div className="flex items-start gap-3"><div aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-[var(--rooma-raised)] text-lg font-medium">{r.name.split(" ").map(v=>v[0]).join("")}</div><div className="min-w-0 flex-1"><p className="text-xs text-[color:var(--rooma-muted)]">{c.sampleProfile}</p><h2 className="mt-1 break-words text-lg font-semibold"><Link dir="auto" href={`/roommates/${r.id}`} className="hover:underline">{r.name}</Link></h2><p dir="auto" className="mt-1 text-sm text-[color:var(--rooma-muted)]">{r.university} · {localizeDepartment(locale,r)}</p></div></div>
    <div className="mt-4 grid gap-2 text-sm"><p className="flex items-center gap-2"><RoomaIcon name="pin" size={17}/><bdi>{r.location}, {sampleMarket.city}</bdi></p><p className="flex items-center gap-2"><RoomaIcon name="wallet" size={17}/><bdi>{localizedPrice(locale,r.budget)}</bdi><span className="text-[color:var(--rooma-muted)]">{a.budget}</span></p></div>
    <p dir="auto" className="my-4 break-words text-sm leading-relaxed text-[color:var(--rooma-muted)]">{localizeBio(locale,r)}</p>
    <div className="mt-auto border-t border-[var(--rooma-line)] pt-3"><p className="flex items-center gap-2 text-xs text-[color:var(--rooma-muted)]"><RoomaIcon name="dna" size={16}/> ROOMA DNA · {dna.title}</p><p className="mt-3 text-sm font-medium">{match?.score!=null?<><bdi>{match.score}%</bdi> · {c.compatibility}</>:match?c.conflict:c.unscored}</p>
    {match&&<details className="mt-2 border-b border-[var(--rooma-line)] pb-3"><summary className="min-h-11 cursor-pointer py-3 text-sm text-[color:var(--rooma-link)]">{c.compatibility}</summary>{match.score===null?<ul className="list-inside list-disc space-y-2 text-sm">{match.conflicts.map(v=><li key={v} dir="auto">{localizeConflict(locale,v)}</li>)}</ul>:<div className="space-y-3">{match.breakdown.map(item=><div key={item.key}><div className="mb-1 flex flex-wrap justify-between gap-2 text-xs"><span>{a[item.key]}</span><bdi>{item.points} / {item.weight}</bdi></div><progress className="block h-2 w-full accent-[var(--rooma-link)]" aria-label={a[item.key]} value={item.points} max={item.weight}/></div>)}</div>}</details>}
    <div className="mt-4 flex flex-wrap gap-2"><Link href={`/roommates/${r.id}`} className={`${pill} flex-1 border border-[var(--rooma-control)]`}>{chat.viewProfile} {arrow}</Link><Link href={`/messages/roommate-${r.id}`} className={`${pill} bg-[var(--rooma-lime)] text-[#242424]`} aria-label={t("startConversation") + " — " + r.name}><RoomaIcon name="chat" size={18}/>{t("messages")}</Link></div></div></article>})}</div>
  {!visible.length&&<div className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-6 text-center"><h2 className="text-lg font-medium">{c.noProfiles}</h2><button className={`${pill} mt-4 bg-[var(--rooma-lime)] text-[#242424]`} type="button" onClick={()=>{setQuery("");setBudget("");setSort("match");setShowConflicts(false)}}>{t("resetFilters")}</button></div>}
 </section>;
}
