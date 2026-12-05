"use client";
import { localizeDepartment, localizeBio, localizedPrice } from "@/lib/sampleContentCopy";
import { useEffect, useState } from "react";
import Link from "next/link";
import { RegionGate } from "@/components/ui/RegionSelector";
import type { Roommate } from "@/data/roommates";
import { getDemoRoommates } from "@/lib/supabase/demoData";
import { useSavedPreferences } from "@/lib/useSavedPreferences";
import { calculateMatch } from "@/lib/roommateMatching";
import { createLivingDna } from "@/lib/livingDna";
import { localizeConflict } from "@/lib/exploreCopy";
import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { accountCopy } from "@/lib/accountCopy";
import { sampleMarket, foldCity } from "@/lib/markets";
import { useMotionList } from "@/lib/useMotionList";

const field="min-h-12 w-full rounded-2xl border border-[#D5D8CB] bg-white px-4 py-3 text-sm text-[#202820] focus-visible:outline-2 focus-visible:outline-[#527118]";
const pill="rooma-motion-press inline-flex min-h-11 items-center justify-center rounded-full px-5 py-3 text-sm font-bold";
export default function RoommateExplorer(){return <RegionGate><Explorer/></RegionGate>;}
function Explorer(){
 const {locale,t,arrow,dir}=useLanguage();const c=discoveryCopy(locale);const a=accountCopy[locale];
 const [roommates,setRoommates]=useState<Roommate[]>([]);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState("");
 useEffect(()=>{
  let active=true;
  getDemoRoommates().then((data)=>{if(active)setRoommates(data);})
   .catch((error:unknown)=>{if(active)setLoadError(error instanceof Error?error.message:"Profiller yüklenemedi.");})
   .finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false;};
 },[]);
 const preferences=useSavedPreferences();const [query,setQuery]=useState("");const [budget,setBudget]=useState("");const [sort,setSort]=useState("match");const [showConflicts,setShowConflicts]=useState(false);
 const validBudget=budget.trim()===""||(Number.isFinite(Number(budget))&&Number(budget)>=0);
 const profiles=roommates.map(roommate=>({roommate,match:preferences?calculateMatch(preferences,roommate.preferences):null}));
 const visible=profiles.filter(({roommate:r,match})=>validBudget&&(showConflicts||!match||match.score!==null)&&(!budget.trim()||r.budget<=Number(budget))&&foldCity(`${r.name} ${r.university} ${localizeDepartment(locale, r)} ${r.location}`).includes(foldCity(query))).sort((x,y)=>sort==="cheap"?x.roommate.budget-y.roommate.budget:sort==="expensive"?y.roommate.budget-x.roommate.budget:(y.match?.score??-1)-(x.match?.score??-1));
 const grid=useMotionList(visible.map(p=>p.roommate.id).join(","),locale);
 return <section dir={dir} className="mx-auto max-w-[1440px] bg-[#FAF7F2] px-4 py-8 text-[#202820] sm:px-8 lg:px-12 lg:py-14"><header className="rounded-[30px] bg-[#202820] p-6 text-[#FAF7F2] sm:p-10"><p className="text-xs font-bold tracking-widest text-[#D4F65A]">ROOMA / {t("roommates")}</p><h1 className="mt-4 max-w-3xl text-4xl font-black tracking-tight sm:text-6xl">{t("kindPeople")}</h1><p className="mt-3 max-w-2xl text-sm text-[#D9E0D5]">{a.prefsIntro}</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/preferences" className={`${pill} bg-[#D4F65A] text-[#202820]`}>{t("preferences")} {arrow}</Link><Link href="/dna" className={`${pill} border border-[#798675]`}>{t("dna")} {arrow}</Link></div></header>
 <div className="my-5 rounded-[24px] bg-[#DCD6FA] p-5"><h2 className="font-bold">{c.compatibility}</h2><p className="mt-2 text-sm">{preferences?c.deepNote:a.none}</p><p className="mt-2 text-xs">{c.matchNote}</p></div>
 <section className="rounded-[26px] border border-[#D5D8CB] bg-white p-5"><div className="grid gap-4 md:grid-cols-3"><label className="grid gap-2 text-sm font-semibold">{c.searchPeople}<input className={field} type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="grid gap-2 text-sm font-semibold">{a.budget} · {t("maximum")} ({sampleMarket.currency})<input className={field} type="number" min="0" step="any" value={budget} aria-invalid={!validBudget} onChange={e=>setBudget(e.target.value)}/></label><fieldset className="min-w-0"><legend className="mb-2 text-sm font-semibold">{t("sortBy")}</legend><div className="flex flex-wrap gap-2">{[{value:"match",label:c.compatibility},{value:"cheap",label:`${a.budget} ↑`},{value:"expensive",label:`${a.budget} ↓`}].map(option=><button key={option.value} type="button" aria-pressed={sort===option.value} className={`min-h-11 rounded-full border px-3 py-2 text-xs font-semibold ${sort===option.value?"border-[#527118] bg-[#D4F65A]":"border-[#D5D8CB] bg-[#FAF7F2]"}`} onClick={()=>setSort(option.value)}>{option.label}</button>)}</div></fieldset></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3">{preferences&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[#527118]" checked={showConflicts} onChange={e=>setShowConflicts(e.target.checked)}/>{c.showConflicts}</label>}<button type="button" className={`${pill} border border-[#D5D8CB]`} onClick={()=>{setQuery("");setBudget("");setSort("match");setShowConflicts(false)}}>{t("resetFilters")}</button></div>{!validBudget&&<p role="alert" className="text-sm text-red-700">{t("invalid")}</p>}</section>
 {loading&&<p role="status" className="my-4 text-sm text-[#666E61]">{locale==="tr"?"Profiller yükleniyor...":"Loading profiles..."}</p>}
 {loadError&&<p role="alert" className="my-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}
 <p className="my-5 text-sm text-[#666E61]" aria-live="polite">{c.sampleProfile}: {visible.length} / {profiles.length}</p>
 <div ref={grid} className="grid gap-5 md:grid-cols-2">{visible.map(({roommate:r,match})=>{const dna=createLivingDna(r.preferences, locale);return <article key={r.id} data-motion-key={String(r.id)} className="min-w-0 rounded-[28px] border border-[#D5D8CB] bg-white p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div className="grid size-16 shrink-0 place-items-center rounded-[20px] bg-[#DCD6FA] text-2xl font-black" aria-hidden="true">{r.name.split(" ").map(v=>v[0]).join("")}</div><div className={`rounded-2xl px-4 py-3 text-sm font-bold ${match?.score!=null?"bg-[#D4F65A]":match?"bg-[#F5DFD5]":"bg-[#FAF7F2]"}`}>{match?.score!=null?<><bdi className="text-2xl">{match.score}%</bdi><span className="block">{c.compatibility}</span></>:match?c.conflict:c.unscored}</div></div><p className="mt-4 text-xs font-bold text-[#666E61]">{c.sampleProfile}</p><h2 dir="auto" className="mt-2 text-3xl font-black">{r.name}</h2><p dir="auto" className="mt-2 text-sm text-[#666E61]">{r.university} · {localizeDepartment(locale, r)}</p><div className="my-4 flex flex-wrap gap-2 text-sm"><span className="rounded-full bg-[#CFE5F5] px-3 py-2"><bdi>{r.location}, {sampleMarket.city}</bdi></span><span className="rounded-full bg-[#FAF7F2] px-3 py-2"><bdi>{localizedPrice(locale, r.budget)}</bdi> · {a.budget}</span></div><p dir="auto" className="text-sm leading-relaxed text-[#666E61]">{localizeBio(locale, r)}</p><div className="mt-5 rounded-2xl p-4" style={{backgroundColor:dna.color,color:"#202820"}}><p className="text-xs font-bold">✳ ROOMA DNA</p><p className="mt-1 font-bold">{dna.title}</p></div>
 {match&&<details className="mt-5 rounded-2xl border border-[#D5D8CB] p-4"><summary className="cursor-pointer font-semibold">{match.score===null?c.conflict:c.compatibility}</summary>{match.score===null?<ul className="mt-3 list-inside list-disc space-y-2 text-sm text-red-800">{match.conflicts.map(v=><li key={v} dir="auto">{localizeConflict(locale,v)}</li>)}</ul>:<div className="mt-4 space-y-3">{match.breakdown.map(item=><div key={item.key}><div className="mb-1 flex flex-wrap justify-between gap-2 text-xs"><span>{a[item.key]}</span><bdi>{item.points} / {item.weight}</bdi></div><progress className="block h-2 w-full accent-[#527118]" aria-label={a[item.key]} value={item.points} max={item.weight}/></div>)}</div>}</details>}
 <Link href={`/roommates/${r.id}`} className={`${pill} mt-5 w-full border border-[#202820] hover:bg-[#D4F65A]`}>Match Chemistry {arrow}</Link></article>})}</div>{!loading&&!loadError&&!visible.length&&<div className="rounded-[26px] border border-[#D5D8CB] bg-white p-8 text-center"><h2 className="text-xl font-bold">{c.noProfiles}</h2><button className={`${pill} mt-4 bg-[#D4F65A]`} type="button" onClick={()=>{setQuery("");setBudget("");setSort("match");setShowConflicts(false)}}>{t("resetFilters")}</button></div>}
 </section>;
}
