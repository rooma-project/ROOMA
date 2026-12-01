"use client";
import { useLanguage } from "@/lib/useLanguage";
import { useState } from "react";
import Link from "next/link";
import FormStyles from "@/components/ui/FormStyles";
import DesignChoices, { DesignCheckbox } from "@/components/ui/DesignChoices";
import DesignCalendar from "@/components/ui/DesignCalendar";
import DesignDateRange from "@/components/ui/DesignDateRange";
import {localToday,monthStart,shiftMonth} from "@/lib/calendarDate";
import DesignRange from "@/components/ui/DesignRange";

export default function FormsLabPage() {
  const {locale,t}=useLanguage();
  const tr=locale==="tr";
  const [date,setDate] = useState("");
  const [range,setRange]=useState({start:"",end:""});
  const [demoMonth,setDemoMonth]=useState("");
  const [budget,setBudget] = useState(16500);
  const [submitted,setSubmitted] = useState(false);
  return <main className="rf-form min-h-screen bg-[#FAF7F2] px-4 py-10 sm:px-8">
    <FormStyles/>
    <div className="mx-auto max-w-2xl">
      <Link href="/design-lab" className="text-sm font-semibold underline underline-offset-4">{tr?"Tasarım laboratuvarına dön":"Back to Design Lab"}</Link>
      <p className="mt-10 text-xs font-bold tracking-widest text-[#666E61]">ROOMA / FORM LAB</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-4xl">{tr?"Form bileşenleri":"Form controls"}</h1>
      <p className="mt-4 text-sm leading-relaxed text-[#666E61]">{tr?"Form kontrollerini dene. Hiçbir veri kaydedilmez.":"Try accessible form controls. Nothing is saved."}</p>
      <form className="rf-panel mt-8 space-y-7 p-5 sm:p-8" method="post" onChange={()=>setSubmitted(false)} onSubmit={e=>{e.preventDefault();setSubmitted(true);}}>
        <div><label htmlFor="lab-name" className="mb-2 block text-sm font-semibold">{tr?"Adın":"Your name"}</label><input id="lab-name" className="rf-field" required placeholder="Alex Morgan" autoComplete="name"/></div>
        <DesignChoices label={tr?"Oda tipi":"Room type"} name="space" defaultValue="private" required options={[{value:"private",label:tr?"Özel oda":"Private room"},{value:"shared",label:tr?"Paylaşımlı oda":"Shared room"},{value:"studio",label:"Studio"}]}/>
        <DesignCheckbox name="furnished" defaultChecked>{t("furnished")}</DesignCheckbox>
        <DesignCalendar label={tr?"Taşınma tarihi":"Move-in date"} name="moveInDate" value={date} onChange={value=>{setDate(value);setSubmitted(false);}}/>
        <div className="space-y-3"><p className="text-sm text-[color:var(--rooma-muted)]">{tr?"Tarih aralığı denemesi. Çizgili günler yalnızca örnek dolu tarihlerdir.":"Date-range demo. Striped days are example unavailable dates only."}</p>{!demoMonth?<button type="button" className="rf-submit" onClick={()=>setDemoMonth(shiftMonth(monthStart(localToday()),1))}>{tr?"Örnek dolu tarihleri göster":"Show example unavailable dates"}</button>:<DesignDateRange startLabel={tr?"Giriş":"Check-in"} endLabel={tr?"Çıkış":"Check-out"} min={demoMonth} value={range} allowSameDay={false} blocked={[{start:demoMonth.slice(0,7)+"-10",end:demoMonth.slice(0,7)+"-14"}]} onChange={v=>{setRange(v);setSubmitted(false);}}/>}</div>
        <DesignRange label={tr?"Aylık bütçe":"Monthly budget"} name="budget" min={5000} max={30000} value={budget} onChange={setBudget}/>
        <div><label htmlFor="lab-note" className="mb-2 block text-sm font-semibold">{tr?"Kendini tanıt":"About you"}</label><textarea id="lab-note" className="rf-field" rows={3} placeholder={tr?"Kısaca kendini tanıt":"Introduce yourself"}/></div>
        <button type="submit" className="rf-submit w-full">{tr?"Formu dene":"Try the form"}</button>
        {submitted && <p role="status" className="rf-notice bg-[#EAF3CF] p-4 text-sm">{tr?"Form doğrulandı. Bu yalnızca önizleme.":"Form validated. Preview only."}</p>}
      </form>
    </div>
  </main>;
}
