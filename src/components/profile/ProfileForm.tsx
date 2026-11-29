"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import FormStyles from "@/components/ui/FormStyles";
import AccountIcon, { IconTile, type AccountIconName } from "@/components/ui/AccountIcon";
import { accountCopy } from "@/lib/accountCopy";
import { registerCopy } from "@/lib/registerCopy";
import { useLanguage } from "@/lib/useLanguage";
import { toast } from "@/lib/toast";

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
    { href: "/preferences", title: t("preferences"), icon: "sliders", color: "#D4F65A" },
    { href: "/dna", title: t("dna"), icon: "dna", color: "#DCD6FA" },
    { href: "/favorites", title: t("saved"), icon: "heart", color: "#F5B39B" },
    { href: "/messages", title: t("messages"), icon: "message", color: "#CFE5F5" },
  ];
  function submit(e: FormEvent<HTMLFormElement>) {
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
  return <section lang={locale} dir={dir} className="rf-form mx-auto max-w-[1160px] px-4 py-8 sm:px-8 sm:py-14">
    <FormStyles/>
    <div className="mb-7 grid gap-4 rounded-[30px] bg-[#202820] p-6 text-[#FAF7F2] sm:grid-cols-[1fr_auto] sm:p-10">
      <div className="min-w-0"><p className="mb-4 text-xs font-semibold text-[#D4F65A]">ROOMA / {t("yourAccount")}</p><h1 className="break-words text-4xl font-bold tracking-tight sm:text-6xl">{t("profile")}</h1><p className="mt-4 text-sm leading-relaxed text-[#D9E0D5]">{c.profileDemo}</p></div>
      <svg aria-hidden="true" viewBox="0 0 130 100" className="h-24 w-32 self-center justify-self-start sm:h-32 sm:w-44"><circle cx="58" cy="49" r="42" fill="#DCD6FA"/><circle cx="89" cy="60" r="31" fill="#D4F65A"/><circle cx="58" cy="40" r="12" fill="none" stroke="#202820" strokeWidth="2"/><path d="M35 72c0-24 46-24 46 0M78 59l7 7 16-16" fill="none" stroke="#202820" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><circle cx="106" cy="15" r="9" fill="#F5B39B"/></svg>
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-[.78fr_1.22fr]">
      <aside className="grid min-w-0 gap-4">
        <div className={panel}>
          <div className="flex items-center gap-4"><span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] bg-[#D4F65A] text-3xl font-black" aria-hidden="true">{initials || "?"}</span><div className="min-w-0"><h2 dir="auto" className="break-words text-2xl font-bold">{fullName || registerCopy[locale][2]}</h2><p className="mt-1 text-sm text-[#666E61]">{t("demo")}</p></div></div>
          <p dir="auto" className="mt-5 break-words text-sm text-[#666E61]">{university}{university && studyField ? " · " : ""}{studyField}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">{shortcuts.map(item => <Link key={item.href} href={item.href} className="rooma-motion-press flex min-h-[76px] min-w-0 items-center gap-3 rounded-[22px] border border-[#D5D8CB] bg-white p-3 hover:border-[#527118] focus-visible:outline-2 focus-visible:outline-offset-3"><IconTile name={item.icon} color={item.color}/><span className="min-w-0 flex-1 break-words text-sm font-semibold">{item.title}</span><AccountIcon name="arrow" size={18}/></Link>)}</div>
      </aside>
      <div className={panel}>
        <div className="mb-6 flex items-center gap-3"><IconTile name="user"/><h2 className="break-words text-2xl font-bold tracking-tight">{c.personal}</h2></div>
        <form onSubmit={submit} onChange={()=>setNotice(null)} autoComplete="off" method="post" className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">{fields.map(f => <div key={f.id} className="min-w-0"><label htmlFor={f.id} className="mb-2 flex items-center gap-2 text-sm font-semibold"><AccountIcon name={f.icon} size={18}/>{f.label}</label><input id={f.id} className="rf-field" dir="auto" value={f.value} maxLength={f.max} required={f.required} onChange={e=>f.set(e.target.value)}/></div>)}
          <div className="min-w-0"><label htmlFor="budget" className="mb-2 flex items-center gap-2 text-sm font-semibold"><AccountIcon name="wallet" size={18}/>{c.budget}</label><div className="flex min-w-0 gap-2"><input id="budget" type="number" min="0" step="any" required value={budget} onChange={e=>setBudget(e.target.value)} className="rf-field flex-1"/><select aria-label={t("currencyTitle")} value={currency} dir="ltr" onChange={e=>{setCurrency(e.target.value);setBudget("");}} className="rf-field !w-[94px] shrink-0 !px-2">{currencies.map(code=><option key={code} value={code}>{code}</option>)}</select></div></div></div>
          <div><label htmlFor="bio" className="mb-2 flex items-center gap-2 text-sm font-semibold"><AccountIcon name="note" size={18}/>{c.bio}</label><textarea id="bio" dir="auto" rows={5} maxLength={500} value={bio} onChange={e=>setBio(e.target.value)} className="rf-field"/><p className="mt-2 text-end text-xs text-[#666E61]"><bdi>{bio.length}/500</bdi></p></div>
          <button type="submit" className="rf-submit gap-2 sm:justify-self-start"><span>{c.save}</span><AccountIcon name="check" size={18}/></button>
          {notice && <p role={notice === "profileInvalid" ? "alert" : "status"} className={`rounded-2xl p-4 text-sm ${notice === "profileInvalid" ? "bg-red-50 text-red-800" : "bg-[#EAF3CF]"}`}>{c[notice]}</p>}
        </form>
      </div>
    </div>
  </section>;
}
