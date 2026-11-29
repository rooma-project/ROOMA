"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import AuthScene from "@/components/ui/AuthScene";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { loginCopy } from "@/lib/authCopy";

type IconName = "mail" | "lock" | "eye" | "eyeOff" | "arrow" | "info" | "check";
const paths: Record<IconName, string> = {
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  eyeOff: "m3 3 18 18M10.6 5.1C17 4 22 12 22 12a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8.2 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4-.8M10 10a2.8 2.8 0 0 0 4 4",
  arrow: "M7 17 17 7M7 7h10v10",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5M12 7h.01",
  check: "m5 12 4 4L19 6",
};
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" data-directional={name === "arrow" ? "true" : undefined} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name]}/></svg>;
}
const inputClass = "min-h-12 w-full min-w-0 bg-transparent py-3 text-base text-[#202820] placeholder:text-[#666E61] focus:outline-none";
const fieldClass = "flex items-center gap-3 rounded-[10px] border border-[#D5D8CB] bg-[#FAF7F2] px-4 text-[#666E61] focus-within:border-[#527118] focus-within:ring-2 focus-within:ring-[#527118]/30";
export default function LoginExperience() {
  const { locale, dir, t } = useLanguage();
  const router = useRouter();
  const [welcome, intro, emailLabel, passwordLabel, showLabel, hideLabel, demo, tryDemo, notice, noAccount, previewProfile, resetNote] = loginCopy[locale];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

  if (busy) return;

  setAuthError("");
  setSubmitted(false);
  setBusy(true);

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw error;
    }

    if (!data.session) {
      throw new Error("Giriş başarılı ancak oturum oluşturulamadı.");
    }

    console.log("ROOMA: Supabase girişi başarılı.");

    setPassword("");
    setSubmitted(true);

    router.replace("/");
    router.refresh();
  } catch (err) {
    setAuthError(
      err instanceof Error
        ? err.message
        : "Giriş sırasında bir hata oluştu."
    );
  } finally {
    setBusy(false);
  }
}

  return <main id="main-content" lang={locale} dir={dir} className="bg-[#FAF7F2] text-[#202820]">
    <div data-submitted={submitted} className="rooma-auth-layout mx-auto grid max-w-[1160px] items-stretch gap-5 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[.95fr_1fr] lg:gap-7 lg:py-10">
      <section className="rooma-auth-art relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-[16px] bg-[#242424] p-6 text-[#FAF7F2] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/" aria-label={t("home")} dir="ltr" className="text-3xl font-black tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4">rooma<span className="text-[#C8E66B]">.</span></Link><span className="rounded-[10px] border border-[#796E78] px-3 py-2 text-xs font-medium text-[#E0D5CB]">{t("studentLiving")}</span></div>
        <AuthScene kind="login" />
        <div><p className="break-words text-3xl font-bold leading-tight tracking-tight sm:text-3xl">{t("tagline1")}<br/><span className="font-medium text-[#C8E66B]">{t("tagline2")}</span></p><p className="mt-4 max-w-md text-sm leading-relaxed text-[#E0D5CB] sm:text-base">{t("footerDescription")}</p></div>
      </section>
      <section className="rooma-auth-form flex min-w-0 flex-col justify-center rounded-[16px] border border-[#D5D8CB] bg-white p-6  sm:p-7">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-[10px] bg-[#E7EBD8]"><Icon name="lock" size={24}/></div>
        <h1 className="break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{welcome}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#666E61] sm:text-base">{intro}</p>
        <div id="login-demo-note" className="mt-5 flex items-start gap-3 rounded-[10px] border border-[#D5D8CB] bg-[#FAF7F2] p-4 text-sm leading-relaxed"><Icon name="info"/><p>Supabase hesabınla giriş yapabilirsin.</p></div>
        <form onSubmit={submit} aria-describedby="login-demo-note" autoComplete="off" className="mt-6 grid gap-4">
          <div className="grid gap-2"><label htmlFor="rooma-login-email" className="text-sm font-semibold">{emailLabel}</label><div className={fieldClass}><Icon name="mail"/><input id="rooma-login-email" type="email" dir="ltr" autoCapitalize="none" autoComplete="off" spellCheck={false} required maxLength={254} placeholder="demo@example.com" value={email} onChange={e=>{setEmail(e.target.value);setSubmitted(false);}} className={inputClass}/></div></div>
          <div className="grid gap-2"><label htmlFor="rooma-login-password" className="text-sm font-semibold">{passwordLabel}</label><div className={fieldClass}><Icon name="lock"/><input id="rooma-login-password" type={visible?"text":"password"} dir="ltr" autoComplete="off" spellCheck={false} required maxLength={128} value={password} onChange={e=>{setPassword(e.target.value);setSubmitted(false);}} className={inputClass}/><button type="button" onClick={()=>setVisible(v=>!v)} aria-label={visible?hideLabel:showLabel} aria-controls="rooma-login-password" className="rooma-motion-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[#EAF3CF] focus-visible:outline-2 focus-visible:outline-offset-2"><Icon name={visible?"eyeOff":"eye"}/></button></div><p className="text-xs leading-relaxed text-[#666E61]">{resetNote}</p></div>
          <button type="submit" disabled={busy} className="rooma-motion-press flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[#D4F65A] px-5 py-3 text-center font-bold hover:bg-[#E2FF86] focus-visible:outline-2 focus-visible:outline-offset-4">{busy ? "Giriş yapılıyor..." : "Giriş yap"}<Icon name="arrow" size={18}/></button>
        </form>
        <div role="status" aria-live="polite" aria-atomic="true">{authError && <p role="alert" className="mt-4 text-sm text-red-700">{authError}</p>}{submitted && <div className="mt-4 flex items-start gap-2 rounded-[10px] bg-[#EAF3CF] p-4 text-sm leading-relaxed"><Icon name="check"/><p>Giriş başarılı. Profil sayfasına yönlendiriliyorsun.</p></div>}</div>
        <div className="mt-5 grid gap-3 border-t border-[#D5D8CB] pt-5 text-center"><p className="text-sm text-[#666E61]">{noAccount} <Link href="/register" className="font-bold text-[#405B18] underline decoration-transparent underline-offset-4 hover:decoration-current focus-visible:outline-2">{t("createAccount")}</Link></p><Link href="/profile" className="rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[#D5D8CB] px-4 py-2 text-sm font-semibold hover:bg-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2">{previewProfile}<Icon name="arrow" size={16}/></Link></div>
      </section>
    </div>
  </main>;
}
