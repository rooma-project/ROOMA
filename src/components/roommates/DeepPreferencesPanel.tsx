"use client";
import { useRef, useState, type SubmitEvent } from "react";
import Link from "next/link";
import QuestionArt from "@/components/roommates/QuestionArt";
import AccountIcon, { IconTile, type AccountIconName } from "@/components/ui/AccountIcon";
import { useLanguage } from "@/lib/useLanguage";
import { accountCopy } from "@/lib/accountCopy";
import { deepPreferencesCopy } from "@/lib/deepPreferencesCopy";
import { countDeepPreferences, deepSections, deepKeys, deepStorageKey, priorityValues, type DeepDraft, type DeepKey, type Priority } from "@/lib/deepPreferences";
import { toast } from "@/lib/toast";
import { supabase } from "@/lib/supabase/client";
const icons: AccountIconName[] = ["sparkle", "shield", "people"];
const colors = ["#DCD6FA", "#F5B39B", "#CFE5F5"];
export default function DeepPreferencesPanel({ answers, onChange, onBack, step, onStepChange }: { answers: DeepDraft; onChange: (value: DeepDraft) => void; onBack: () => void; step: number; onStepChange: (value: number) => void }) {
  const { locale, t } = useLanguage();
  const c = deepPreferencesCopy[locale];
  const common = accountCopy[locale];
  const [notice, setNotice] = useState<"saved" | "error" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = deepSections[step];
  const count = countDeepPreferences(answers);
  const last = step === deepSections.length - 1;
  function go(index: number) { onStepChange(index); setNotice(null); requestAnimationFrame(() => heading.current?.focus()); }
  function update(key: DeepKey, rating?: Priority) {
    const next = { ...answers };
    if (rating === undefined) delete next[key]; else next[key] = rating;
    onChange(next); setNotice(null);
  }
  
async function submit(e: SubmitEvent<HTMLFormElement>) {
  e.preventDefault();

  if (!last) {
    go(step + 1);
    return;
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!user) {
      setNotice("error");

      toast.error(
        locale === "tr"
          ? "Tercihlerini kaydetmek için giriş yapmalısın."
          : "Sign in to save your preferences."
      );

      return;
    }

    const { error } = await supabase
      .from("deep_preferences")
      .upsert(
        {
          user_id: user.id,

          cleaning_schedule:
            answers.cleaningSchedule ?? null,

          dishes: answers.dishes ?? null,

          bathroom: answers.bathroom ?? null,

          clutter: answers.clutter ?? null,

          recycling: answers.recycling ?? null,

          quiet_hours:
            answers.quietHours ?? null,

          study: answers.study ?? null,

          guest_notice:
            answers.guestNotice ?? null,

          overnight_notice:
            answers.overnightNotice ?? null,

          private_items:
            answers.privateItems ?? null,

          bills: answers.bills ?? null,

          shared_purchases:
            answers.sharedPurchases ?? null,

          temperature:
            answers.temperature ?? null,

          communication:
            answers.communication ?? null,

          agreements:
            answers.agreements ?? null,

          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "user_id",
        }
      );

    if (error) throw error;

    sessionStorage.setItem(
      deepStorageKey,
      JSON.stringify(answers)
    );

    setNotice("saved");

    toast.success(c.savedDeep);

    window.dispatchEvent(
      new Event("rooma:deep-preferences-updated")
    );

  } catch (error) {
    console.error(
      "Deep preferences save error:",
      error
    );

    setNotice("error");

    toast.error(common.storageError);
  }
}

  return <form onSubmit={submit} method="post" className="grid items-start gap-5 lg:grid-cols-[minmax(220px,.65fr)_minmax(0,1.35fr)]">
    <aside className="rf-panel rooma-survey-progress grid min-w-0 gap-3 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">{c.deep}</span><bdi aria-live="polite" className="rounded-[10px] bg-[var(--rooma-soft)] px-3 py-1 text-sm font-bold">{count}/{deepKeys.length}</bdi></div>
      <progress className="rf-progress" value={count} max={deepKeys.length} aria-label={c.deep}/>
      <ol className="rooma-survey-steps grid gap-2">{deepSections.map((section,i)=><li key={section.id}><button type="button" onClick={()=>go(i)} aria-current={step===i?"step":undefined} className={`flex w-full min-w-0 items-center gap-3 rounded-[10px] border p-3 text-start focus-visible:outline-2 ${step===i?"border-[var(--rooma-focus)] bg-[var(--rooma-soft)]":"border-[var(--rooma-line)]"}`}><IconTile name={icons[i]} color={colors[i]}/><span className="min-w-0 flex-1 break-words text-sm font-semibold">{c[section.id]}</span><bdi className="text-xs font-bold">{section.keys.filter(k=>answers[k]!==undefined).length}/5</bdi></button></li>)}</ol>
      <button type="button" onClick={onBack} className="rooma-motion-press flex min-h-12 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-4 text-start text-sm font-semibold focus-visible:outline-2"><AccountIcon name="back"/>{c.backCore}</button>
      <p className="text-xs leading-relaxed text-[color:var(--rooma-muted)]">{c.note}</p>
    </aside>
    <section className="rf-panel min-w-0 p-5 sm:p-8">
      <div className="mb-3 flex items-center gap-3"><IconTile name={icons[step]} color={colors[step]}/><h2 ref={heading} tabIndex={-1} className="min-w-0 break-words text-xl font-semibold tracking-tight sm:text-2xl">{c[active.id]}</h2></div>
      <p className="mb-6 text-sm leading-relaxed text-[color:var(--rooma-muted)]">{c.prompt}</p>
      <div className="grid gap-6">{active.keys.map((key,i)=><fieldset key={key} className="rooma-question min-w-0"><legend className="sr-only">{c[key]}</legend><div className="mb-3 flex items-center gap-3"><QuestionArt question={key}/><p className="min-w-0 break-words text-base font-semibold"><bdi className="me-2 text-[color:var(--rooma-muted)]">{String(step*5+i+1).padStart(2,"0")}</bdi>{c[key]}</p></div><div className="grid gap-2 sm:grid-cols-2">{priorityValues.map(rating=><label key={rating} className="rf-choice"><input type="radio" name={`deep-${key}`} value={rating} checked={answers[key]===rating} onChange={()=>update(key,rating)}/><span className="min-w-0 break-words"><bdi className="me-1">{rating}.</bdi>{c[`p${rating}`]}</span></label>)}</div><button type="button" onClick={()=>update(key)} className="mt-2 min-h-11 rounded-[10px] px-3 text-start text-sm font-medium text-[color:var(--rooma-muted)] underline underline-offset-4 focus-visible:outline-2">{c.skip}</button></fieldset>)}</div>
      {notice&&<p role={notice==="saved"?"status":"alert"} className={`mt-5 rounded-[10px] p-4 text-sm ${notice==="saved"?"bg-[var(--rooma-soft)]":"bg-red-50 text-red-800"}`}>{notice==="saved"?c.savedDeep:common.storageError}</p>}
      <div className="mt-7 flex flex-wrap gap-3">{step>0&&<button type="button" onClick={()=>go(step-1)} className="rooma-motion-press flex min-h-12 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-5 font-semibold focus-visible:outline-2"><AccountIcon name="back"/>{common.back}</button>}<button type="submit" className="rf-submit flex-1 gap-2">{last?c.saveDeep:common.next}<AccountIcon name={last?"check":"arrow"}/></button></div>
      <Link href="/dna" className="rooma-motion-press mt-4 flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--rooma-raised)] px-4 py-3 text-center text-sm font-semibold focus-visible:outline-2"><AccountIcon name="dna"/>{t("discoverDna")}<AccountIcon name="arrow" size={16}/></Link>
    </section>
  </form>;
}
