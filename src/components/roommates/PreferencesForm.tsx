"use client";
import { useState, useRef, type SubmitEvent } from "react";
import Link from "next/link";
import QuestionArt from "@/components/roommates/QuestionArt";
import { toast } from "@/lib/toast";
import FormStyles from "@/components/ui/FormStyles";
import AccountIcon, { IconTile, type AccountIconName } from "@/components/ui/AccountIcon";
import { useLanguage } from "@/lib/useLanguage";
import { accountCopy, type AccountCopy } from "@/lib/accountCopy";
import { emptyPreferences, isCompletePreferences, preferenceQuestions, preferenceStorageKey, type PreferenceKey } from "@/data/roommatePreferences";

import DeepPreferencesPanel from "@/components/roommates/DeepPreferencesPanel";
import { deepPreferencesCopy } from "@/lib/deepPreferencesCopy";
import { deepStorageKey, parseDeepPreferences } from "@/lib/deepPreferences";

import { preferenceDraftNote, usePreferencesDraft } from "@/lib/preferencesDraft";

const steps = [
  { title: "habits", icon: "moon", color: "#DCD6FA", keys: ["cleanliness", "sleep", "smoking"] },
  { title: "routine", icon: "people", color: "#F5B39B", keys: ["social", "guests", "cooking"] },
  { title: "boundaries", icon: "shield", color: "#D4F65A", keys: ["hasPet", "smokerPolicy", "petPolicy"] },
] as const satisfies readonly {title: keyof AccountCopy; icon: AccountIconName; color: string; keys: readonly PreferenceKey[]}[];
const optionLabels = {
  cleanliness: { relaxed: "relaxed", balanced: "tidy", very_tidy: "veryTidy" },
  sleep: { early: "early", flexible: "flexible", late: "late" },
  smoking: { never: "never", occasionally: "occasionally", regularly: "regularly" },
  social: { quiet: "quiet", balanced: "balanced", social: "socialHome" },
  guests: { rarely: "rarely", sometimes: "sometimes", often: "often" },
  cooking: { rarely: "rarely", sometimes: "sometimes", often: "often" },
  hasPet: { yes: "yes", no: "no" }, smokerPolicy: { accept: "yes", reject: "reject" }, petPolicy: { accept: "yes", reject: "reject" },
} as const satisfies Record<PreferenceKey, Record<string, keyof AccountCopy>>;
type Notice = "saved" | "loaded" | "incomplete" | "none" | "storageError" | "cleared" | "clearError";
export default function PreferencesForm() {
  const { locale, dir, t } = useLanguage();
  const c = accountCopy[locale];
  const dc = deepPreferencesCopy[locale];
  const [draft, updateDraft] = usePreferencesDraft();
  const {mode, showDeep, deepAnswers, deepLoaded, answers, step, deepStep} = draft;
  const setStep = (value: number) => updateDraft({step:value});
  const setMode = (value: "quick" | "deep") => updateDraft({mode:value});
  const setShowDeep = (value: boolean) => updateDraft({showDeep:value});
  const [notice, setNotice] = useState<Notice | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = steps[step];
  const valid = (key: PreferenceKey) => preferenceQuestions.find(q=>q.key===key)?.options.some(o=>o.value===answers[key]) === true;
  const answered = preferenceQuestions.filter(q=>valid(q.key)).length;
  const total = preferenceQuestions.length;
  const last = step === steps.length-1;
  function go(next: number) { setStep(next); setNotice(null); requestAnimationFrame(()=>heading.current?.focus()); }
  function enterDeep() {
    if (!isCompletePreferences(answers)) { setNotice("incomplete"); return; }
    try {
      if (!deepLoaded) {
        const raw = sessionStorage.getItem(deepStorageKey);
        updateDraft({deepAnswers:parseDeepPreferences(raw ? JSON.parse(raw) : null),deepLoaded:true});
      }
      setMode("deep"); setShowDeep(true); setNotice(null);
    } catch { setNotice("storageError"); }
  }
  function selectMode(next: "quick" | "deep") {
    setMode(next);
    if (next === "quick") { setShowDeep(false); }
    else if (isCompletePreferences(answers)) {
      // Resume deep mode only when the current core answers were already saved.
      try {
        const saved: unknown = JSON.parse(sessionStorage.getItem(preferenceStorageKey) ?? "null");
        if (isCompletePreferences(saved) && preferenceQuestions.every(q=>saved[q.key]===answers[q.key])) enterDeep();
      } catch { setNotice("storageError"); }
    }
  }
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!active.keys.every(valid)) { setNotice("incomplete"); return; }
    if (!last) { go(step+1); return; }
    if (!isCompletePreferences(answers)) { const first = steps.findIndex(s=>!s.keys.every(valid)); if(first>=0) go(first); setNotice("incomplete"); return; }
    try { sessionStorage.setItem(preferenceStorageKey, JSON.stringify(answers)); setNotice("saved"); toast.success(c.saved); if (mode === "deep") enterDeep(); }
    catch { setNotice("storageError"); toast.error(c.storageError); }
  }
  function loadSaved() {
    try { const raw = sessionStorage.getItem(preferenceStorageKey); const value: unknown = raw ? JSON.parse(raw) : null;
      if (!isCompletePreferences(value)) { setNotice("none"); return; }
      updateDraft({answers:value}); go(0); setNotice("loaded");
    } catch { setNotice("storageError"); }
  }
  function clearAnswers() { updateDraft({answers:{...emptyPreferences},deepAnswers:{},deepLoaded:false,showDeep:false,mode:"quick",step:0,deepStep:0}); go(0); try { sessionStorage.removeItem(preferenceStorageKey); sessionStorage.removeItem(deepStorageKey); setNotice("cleared"); } catch { setNotice("clearError"); } }
  return <section lang={locale} dir={dir} className="rf-form mx-auto max-w-[1080px] px-4 py-8 sm:px-8 sm:py-8">
    <FormStyles/>
    <header className="mb-5 border-b border-[var(--rooma-line)] pb-5"><h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">{t("preferences")}</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-[color:var(--rooma-muted)]">{c.prefsIntro}</p></header>
    <p className="mb-4 text-sm leading-relaxed text-[color:var(--rooma-muted)]">{preferenceDraftNote[locale]}</p>
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      {(["quick", "deep"] as const).map(item=><button type="button" key={item} aria-pressed={mode===item} onClick={()=>selectMode(item)} className={`rooma-motion-press flex min-w-0 items-center gap-3 rounded-[14px] border p-4 text-start transition-colors focus-visible:outline-2 sm:p-5 ${mode===item?"border-[var(--rooma-focus)] bg-[var(--rooma-soft)]":"border-[var(--rooma-line)] bg-[var(--rooma-surface)]"}`}><IconTile name={item==="quick"?"sparkle":"dna"} color={item==="quick"?"#D4F65A":"#DCD6FA"}/><span className="min-w-0 flex-1"><span className="block break-words text-lg font-bold">{dc[item]}</span><span className="block break-words text-sm text-[color:var(--rooma-muted)]">{dc[item==="quick"?"quickDesc":"deepDesc"]}</span></span>{mode===item&&<AccountIcon name="check"/>}</button>)}
    </div>
    {showDeep ? <DeepPreferencesPanel answers={deepAnswers} onChange={value=>updateDraft({deepAnswers:value})} step={deepStep} onStepChange={value=>updateDraft({deepStep:value})} onBack={()=>{updateDraft({showDeep:false,step:2});setNotice(null);}}/> : <form onSubmit={submit} method="post" noValidate className="grid items-start gap-5 lg:grid-cols-[minmax(220px,.65fr)_minmax(0,1.35fr)]">
      <aside className="rf-panel rooma-survey-progress grid min-w-0 gap-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">{t("preferences")}</span><span aria-live="polite" className="rounded-[10px] bg-[var(--rooma-soft)] px-3 py-1 text-sm font-bold"><bdi>{answered}/{total}</bdi></span></div>
        <progress aria-label={t("preferences")} className="rf-progress" value={answered} max={total}/>
        <ol className="rooma-survey-steps grid gap-2">{steps.map((s,i)=>{const complete=s.keys.every(valid); return <li key={s.title} aria-current={i===step?"step":undefined} className={`flex min-w-0 items-center gap-3 rounded-[10px] border p-3 ${i===step?"border-[var(--rooma-focus)] bg-[var(--rooma-soft)]":"border-[var(--rooma-line)]"}`}><IconTile name={complete?"check":s.icon} color={s.color}/><span className="min-w-0 flex-1 break-words text-sm font-semibold">{c[s.title]}</span><bdi className="text-xs font-bold">{i+1}/3</bdi></li>})}</ol>
        <div className="grid gap-2 border-t border-[var(--rooma-line)] pt-3"><button type="button" onClick={loadSaved} className="rooma-motion-press flex min-h-11 items-center gap-2 rounded-xl px-2 text-start text-sm font-medium hover:bg-[var(--rooma-canvas)] focus-visible:outline-2"><AccountIcon name="reset" size={17}/>{c.load}</button><button type="button" onClick={clearAnswers} className="rooma-motion-press min-h-11 rounded-xl px-2 text-start text-sm font-medium text-[color:var(--rooma-muted)] hover:bg-[var(--rooma-canvas)] focus-visible:outline-2">{c.clear}</button></div>
      </aside>
      <section className="rf-panel min-w-0 p-5 sm:p-8">
        <div className="mb-5 flex items-center gap-3"><IconTile name={active.icon} color={active.color}/><h2 ref={heading} tabIndex={-1} className="break-words text-xl font-semibold tracking-tight sm:text-2xl">{c[active.title]}</h2></div>
        <div className="grid gap-5">{active.keys.map(key=>{const question=preferenceQuestions.find(q=>q.key===key)!; return <fieldset key={key} className="rooma-question min-w-0"><legend className="sr-only">{c[key]}</legend><div className="mb-3 flex items-center gap-3"><QuestionArt question={key}/><p className="min-w-0 break-words text-base font-semibold">{c[key]}</p></div><div className="grid gap-2 sm:grid-cols-2">{question.options.map(o=>{const labelKey=(optionLabels[key] as Record<string,keyof AccountCopy>)[o.value]; return <label key={o.value} className="rf-choice"><input type="radio" name={key} value={o.value} checked={answers[key]===o.value} required onChange={()=>{updateDraft(prev=>({answers:{...prev.answers,[key]:o.value}}));setNotice(null);}}/><span className="min-w-0 break-words">{labelKey?c[labelKey]:o.label}</span></label>})}</div></fieldset>})}</div>
        {notice&&<p role={notice==="saved"||notice==="cleared"||notice==="loaded"?"status":"alert"} className={`mt-6 rounded-[10px] p-4 text-sm ${notice==="saved"||notice==="cleared"||notice==="loaded"?"bg-[var(--rooma-soft)]":"bg-red-50 text-red-800"}`}>{c[notice]}</p>}
        <div className="mt-6 flex flex-wrap gap-3">{step>0&&<button type="button" onClick={()=>go(step-1)} className="rooma-motion-press flex min-h-12 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-5 font-semibold focus-visible:outline-2"><AccountIcon name="back" size={18}/>{c.back}</button>}<button type="submit" className="rf-submit flex-1 gap-2">{last?c.savePrefs:c.next}<AccountIcon name={last?"check":"arrow"} size={18}/></button></div>
        {notice==="saved"&&<button type="button" onClick={enterDeep} className="rooma-motion-press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-focus)] bg-[var(--rooma-soft)] px-4 py-3 text-center text-sm font-semibold focus-visible:outline-2"><AccountIcon name="dna"/>{dc.continueDeep}<AccountIcon name="arrow" size={16}/></button>}
        <Link href="/dna" className="rooma-motion-press mt-4 flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--rooma-raised)] px-4 py-3 text-center text-sm font-semibold focus-visible:outline-2"><AccountIcon name="dna"/>{t("discoverDna")}<AccountIcon name="arrow" size={16}/></Link>
        <p className="mt-4 text-xs leading-relaxed text-[color:var(--rooma-muted)]">{t("demo")} · {c.storageNote}</p>
      </section>
    </form>}
  </section>;
}
