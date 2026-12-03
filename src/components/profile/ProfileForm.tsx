"use client";

import { useState, type SubmitEvent } from "react";
import Link from "next/link";
import DesignSelect from "@/components/ui/DesignSelect";
import FormStyles from "@/components/ui/FormStyles";
import AccountIcon, { IconTile, type AccountIconName } from "@/components/ui/AccountIcon";
import { accountCopy } from "@/lib/accountCopy";
import { registerCopy } from "@/lib/registerCopy";
import { useLanguage } from "@/lib/useLanguage";
import { toast } from "@/lib/toast";
import LogoutButton from "@/components/ui/LogoutButton";

const currencies = ["TRY", "EUR", "USD", "GBP", "CAD", "AUD", "CHF", "NOK", "SEK", "DKK", "PLN", "UAH", "RUB", "JPY", "KRW", "CNY", "AED", "SAR", "BRL", "INR", "NZD", "MXN", "ZAR"];
const panel = "rf-panel min-w-0 p-5 sm:p-8";
export default function ProfileForm() {
  const { locale, dir, t } = useLanguage();
  const c = accountCopy[locale];
  const [fullName, setFullName] = useState("Alex Morgan");
  const [university, setUniversity] = useState("Example University");
  const [studyField, setStudyField] = useState("Computer Science");
  const [budget, setBudget] = useState("15000");
  const [currency, setCurrency] = useState("TRY"); // Currency of the example profile, not the visitor's region.
  const [bio, setBio] = useState("Looking for a comfortable room and friendly roommates.");
  const [notice, setNotice] = useState<"profileSaved" | "profileInvalid" | null>(null);
  const initials = fullName.trim().split(/\s+/u).slice(0, 2).map(word => Array.from(word)[0] ?? "").join("").toLocaleUpperCase(locale);
  const shortcuts: { href: string; title: string; icon: AccountIconName; color: string }[] = [
    { href: "/preferences", title: t("preferences"), icon: "sliders", color: "var(--rooma-lime)" },
    { href: "/dna", title: t("dna"), icon: "dna", color: "var(--rooma-raised)" },
    { href: "/favorites", title: t("saved"), icon: "heart", color: "var(--rooma-raised)" },
    { href: "/messages", title: t("messages"), icon: "message", color: "var(--rooma-raised)" },
  ];
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!fullName.trim() || !budget.trim() || !Number.isFinite(Number(budget)) || Number(budget) < 0) {
      setNotice("profileInvalid"); return;
    }
    // Demo only. No profile information is sent, persisted, or used to create an account.
    setNotice("profileSaved"); toast.info(c.profileSaved);
  }
  const fields = [
    { id: "fullName", label: registerCopy[locale][2], icon: "user", value: fullName, set: setFullName, max: 80, required: true },
    { id: "university", label: c.university, icon: "campus", value: university, set: setUniversity, max: 120, required: false },
    { id: "studyField", label: c.field, icon: "book", value: studyField, set: setStudyField, max: 120, required: false },
  ] as const;
  return <section lang={locale} dir={dir} className="rf-form rooma-profile mx-auto max-w-[1160px] px-4 py-8 sm:px-8 sm:py-14">
    <FormStyles/>
    <style>{`
      .rooma-profile .rooma-profile-label,.rooma-profile .rooma-profile-budget .rh-selectLabel{display:flex;align-items:center;gap:8px;min-height:20px;margin:0 0 8px;color:var(--rooma-ink);font-size:.875rem;font-weight:600;line-height:1.4;overflow-wrap:anywhere;}
      .rooma-profile .rooma-profile-budget{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:end;}
      html .rooma-profile .rooma-profile-budget .rh-select{gap:0;}
      html .rooma-profile .rooma-profile-budget :is(.rf-field,.rh-selectTrigger){box-sizing:border-box;height:52px;min-height:52px;}
      @media(min-width:480px){.rooma-profile .rooma-profile-budget{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;}}
    `}</style>
    <header className="mb-6 border-b border-[var(--rooma-line)] pb-5"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("profile")}</h1><p className="mt-2 max-w-2xl text-sm text-[color:var(--rooma-muted)]">{c.profileDemo}</p></header>
    <div className="grid items-start gap-5 lg:grid-cols-[.78fr_1.22fr]">
      <aside className="grid min-w-0 gap-4">
        <div className={panel}>
          <div className="flex items-center gap-4"><span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[var(--rooma-raised)] text-3xl font-semibold" aria-hidden="true">{initials || "?"}</span><div className="min-w-0"><h2 dir="auto" className="break-words text-2xl font-bold">{fullName || registerCopy[locale][2]}</h2><p className="mt-1 text-sm text-[color:var(--rooma-muted)]">{t("demo")}</p></div></div>
          <p dir="auto" className="mt-5 break-words text-sm text-[color:var(--rooma-muted)]">{university}{university && studyField ? " · " : ""}{studyField}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">{shortcuts.map(item => <Link key={item.href} href={item.href} className="rooma-motion-press flex min-h-[56px] min-w-0 items-center gap-3 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-3 hover:border-[var(--rooma-focus)] focus-visible:outline-2 focus-visible:outline-offset-3"><IconTile name={item.icon} color={item.color}/><span className="min-w-0 flex-1 break-words text-sm font-semibold">{item.title}</span><AccountIcon name="arrow" size={18}/></Link>)}</div>
        <LogoutButton />
      </aside>
      <div className={panel}>
        <div className="mb-6 flex items-center gap-3"><IconTile name="user"/><h2 className="break-words text-2xl font-bold tracking-tight">{c.personal}</h2></div>
        <form onSubmit={submit} onChange={()=>setNotice(null)} autoComplete="off" method="post" className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">{fields.map(f => <div key={f.id} className={`min-w-0 ${f.id === "studyField" ? "sm:col-span-2" : ""}`}><label htmlFor={f.id} className="rooma-profile-label"><AccountIcon name={f.icon} size={18}/>{f.label}</label><input id={f.id} className="rf-field" dir="auto" value={f.value} maxLength={f.max} required={f.required} onChange={e=>f.set(e.target.value)}/></div>)}</div>
          <div className="rooma-profile-budget">
            <div className="min-w-0"><label htmlFor="budget" className="rooma-profile-label"><AccountIcon name="wallet" size={18}/>{c.budget}</label><input id="budget" type="number" min="0" step="any" required value={budget} onChange={e=>setBudget(e.target.value)} className="rf-field"/></div>
            <div className="min-w-0"><DesignSelect label={t("currencyTitle")} value={currency} options={currencies.map(code=>({value:code,label:code}))} icon="wallet" onChange={code=>{setCurrency(code);setBudget("");setNotice(null);}}/></div>
          </div>
          <div><label htmlFor="bio" className="mb-2 flex items-center gap-2 text-sm font-semibold"><AccountIcon name="note" size={18}/>{c.bio}</label><textarea id="bio" dir="auto" rows={5} maxLength={500} value={bio} onChange={e=>setBio(e.target.value)} className="rf-field"/><p className="mt-2 text-end text-xs text-[color:var(--rooma-muted)]"><bdi>{bio.length}/500</bdi></p></div>
          <button type="submit" className="rf-submit gap-2 sm:justify-self-start"><span>{c.save}</span><AccountIcon name="check" size={18}/></button>
          {notice && <p role={notice === "profileInvalid" ? "alert" : "status"} className={`rounded-[12px] p-4 text-sm ${notice === "profileInvalid" ? "bg-red-50 text-red-800" : "bg-[var(--rooma-soft)] text-[color:var(--rooma-ink)]"}`}>{c[notice]}</p>}
        </form>
      </div>
    </div>
  </section>;
}
