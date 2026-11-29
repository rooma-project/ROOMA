"use client";
import { useState } from "react";
import Link from "next/link";
import FormStyles from "@/components/ui/FormStyles";
import DesignChoices, { DesignCheckbox } from "@/components/ui/DesignChoices";
import DesignRange from "@/components/ui/DesignRange";

export default function FormsLabPage() {
  const [budget,setBudget] = useState(16500);
  const [submitted,setSubmitted] = useState(false);
  return <main className="rf-form min-h-screen bg-[#FAF7F2] px-4 py-10 sm:px-8">
    <FormStyles/>
    <div className="mx-auto max-w-2xl">
      <Link href="/design-lab" className="text-sm font-semibold underline underline-offset-4">← Back to Design Lab</Link>
      <p className="mt-10 text-xs font-bold tracking-widest text-[#666E61]">ROOMA 2027 / FORM LAB</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-6xl">Little details.<br/><em className="font-serif font-normal">Better together.</em></h1>
      <p className="mt-4 text-sm leading-relaxed text-[#666E61]">A sandbox for accessible form controls. Nothing here is saved.</p>
      <form className="rf-panel mt-8 space-y-7 p-5 sm:p-8" method="post" onChange={()=>setSubmitted(false)} onSubmit={e=>{e.preventDefault();setSubmitted(true);}}>
        <div><label htmlFor="lab-name" className="mb-2 block text-sm font-semibold">Your name</label><input id="lab-name" className="rf-field" required placeholder="Alex Morgan" autoComplete="name"/></div>
        <DesignChoices label="Your ideal space" name="space" defaultValue="private" required options={[{value:"private",label:"Private room"},{value:"shared",label:"Shared room"},{value:"studio",label:"Studio"}]}/>
        <DesignCheckbox name="furnished" defaultChecked>Furnished rooms only</DesignCheckbox>
        <DesignRange label="Monthly budget" name="budget" min={5000} max={30000} value={budget} onChange={setBudget}/>
        <div><label htmlFor="lab-note" className="mb-2 block text-sm font-semibold">A little about you</label><textarea id="lab-note" className="rf-field" rows={3} placeholder="What feels like home?"/></div>
        <button type="submit" className="rf-submit w-full">Try the form ↗</button>
        {submitted && <p role="status" className="rf-notice bg-[#EAF3CF] p-4 text-sm">Form validated. This is a preview only.</p>}
      </form>
    </div>
  </main>;
}
