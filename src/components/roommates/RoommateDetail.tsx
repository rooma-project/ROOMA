"use client";
import { localizeDepartment, localizeBio, localizedPrice } from "@/lib/sampleContentCopy";

import Link from "next/link";
import MatchChemistry from "./MatchChemistry";
import { createLivingDna } from "@/lib/livingDna";
import type { Roommate } from "@/data/roommates";
import { preferenceSections, type PreferenceQuestion } from "@/data/roommatePreferences";
import { calculateMatch } from "@/lib/roommateMatching";
import { useSavedPreferences } from "@/lib/useSavedPreferences";
import { useLanguage } from "@/lib/useLanguage";
import { accountCopy, type AccountCopy } from "@/lib/accountCopy";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { screenCopy } from "@/lib/screenCopy";
import { sampleMarket } from "@/lib/markets";
import AccountIcon from "@/components/ui/AccountIcon";

function answerLabel(question: PreferenceQuestion, value: string | undefined, a: AccountCopy, unanswered: string) {
  if (!value) return unanswered;
  const options: Record<string, keyof AccountCopy> = { relaxed:"relaxed", very_tidy:"veryTidy", early:"early", flexible:"flexible", late:"late", never:"never", occasionally:"occasionally", regularly:"regularly", quiet:"quiet", social:"socialHome", rarely:"rarely", sometimes:"sometimes", often:"often", yes:"yes", no:"no", accept:"yes", reject:"reject" };
  const key = value === "balanced" ? (question.key === "cleanliness" ? "tidy" : "balanced") : options[value];
  return key ? a[key] : question.options.find(option => option.value === value)?.label ?? unanswered;
}

export default function RoommateDetail({ roommate }: { roommate: Roommate }) {
  const { locale, dir, t, arrow } = useLanguage();
  const a = accountCopy[locale], c = discoveryCopy(locale), s = screenCopy[locale];
  const preferences = useSavedPreferences();
  const match = preferences ? calculateMatch(preferences, roommate.preferences) : null;
  const dna = createLivingDna(roommate.preferences, locale);
  const initials = roommate.name.split(" ").map((part) => part[0]).join("");

  return (
    <section dir={dir} className="mx-auto max-w-[1440px] bg-[#faf7f2] text-[#202820] px-6 py-16 md:px-12 md:py-24">
      <Link href="/roommates" className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] bg-white px-4 py-2 text-sm font-bold"><AccountIcon name="back"/> {t("roommates")}</Link>
      <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-muted">ROOMA / {c.sampleProfile}</p>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="min-w-0 space-y-6">
          <article className="rounded-[28px] border border-[#deded4] bg-white shadow-[0_12px_30px_#20282008] p-6 sm:p-8">
            <div aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-[24px] bg-[#dcd6fa] text-4xl font-black">{initials}</div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-muted">{c.sampleProfile}</p>
            <h1 dir="auto" className="mt-2 break-words text-4xl font-black leading-[1.12] tracking-tighter sm:text-5xl">{roommate.name}</h1>
            <p dir="auto" className="mt-4 text-muted">{roommate.university} · {localizeDepartment(locale, roommate)}</p>
            <div className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="min-w-0 rounded-[20px] bg-[#CFE5F5] p-4"><AccountIcon name="campus"/><p className="mt-3 text-xs font-semibold">{t("location")}</p><p className="mt-1 font-semibold"><bdi>{roommate.location}, {sampleMarket.city}</bdi></p></div>
              <div className="min-w-0 rounded-[20px] bg-[#EAF3CF] p-4"><AccountIcon name="wallet"/><p className="mt-3 text-xs font-semibold">{a.budget}</p><p className="mt-1 break-words text-2xl font-black"><bdi>{localizedPrice(locale, roommate.budget)}</bdi></p></div>
            </div>
            <div className="mb-6 rounded-2xl p-4" style={{backgroundColor:dna.color,color:"#202820"}}><p className="text-xs font-bold uppercase tracking-widest">✳ ROOMA DNA</p><p className="mt-2 text-lg font-bold">{dna.title}</p><p className="mt-1 text-sm">{dna.description}</p></div><h2 className="text-2xl font-black tracking-tight">{a.bio}</h2>
            <p dir="auto" className="mt-3 leading-relaxed text-muted">{localizeBio(locale, roommate)}</p>
            <Link href={`/messages/roommate-${roommate.id}`} className="rooma-motion-press mt-6 block w-full rounded-full bg-[#d4f65a] px-5 py-4 text-center font-bold transition-colors hover:bg-foreground hover:text-white"><span className="inline-flex items-center gap-2"><AccountIcon name="message"/> {t("startConversation")} {arrow}</span></Link>
          </article>
          <MatchChemistry match={match} roommate={roommate} />
          <Link href="/preferences" className="rooma-motion-press flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#D5D8CB] bg-white px-4 py-3 font-bold"><AccountIcon name="sliders"/> {t("preferences")} {arrow}</Link>
        </div>
        <div className="min-w-0 space-y-6">
          <div className="rounded-[28px] border border-[#deded4] bg-white shadow-[0_12px_30px_#20282008] p-5 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">{c.compatibility}</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{s.compareAnswers}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">{c.matchNote}</p>
          </div>
          {preferenceSections.map((section) => (
            <section key={section === preferenceSections[0] ? "01" : "02"} className="rounded-[28px] border border-[#deded4] bg-white shadow-[0_12px_30px_#20282008] p-5 sm:p-8">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">{section === preferenceSections[0] ? "01" : "02"}</p>
              <h3 className="mb-5 text-2xl font-black tracking-tight">{section === preferenceSections[0] ? a.habits : a.boundaries}</h3>
              <div className="space-y-5">
                {section.questions.map((question) => {
                  const own = preferences?.[question.key];
                  const other = roommate.preferences[question.key];
                  const points = match?.breakdown.find((item) => item.key === question.key);
                  return (
                    <div key={question.key} className="border-t border-border pt-5">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold">{a[question.key]}</h4>
                        {points && <span className="rounded-full bg-[#eaf3cf] px-2 py-1 text-xs font-semibold"><bdi>{points.points} / {points.weight}</bdi></span>}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0 rounded-2xl border border-[#deded4] bg-[#faf7f2] p-3"><p className="text-xs font-semibold uppercase tracking-wider text-muted">{s.you}</p><p className="mt-2 break-words text-sm font-medium">{answerLabel(question, own, a, s.unanswered)}</p></div>
                        <div className="min-w-0 rounded-2xl border border-[#deded4] bg-[#faf7f2] p-3"><p className="text-xs font-semibold uppercase tracking-wider text-muted">{roommate.name}</p><p className="mt-2 break-words text-sm font-medium">{answerLabel(question, other, a, s.unanswered)}</p></div>
                      </div>
                      {points && <progress aria-label={a[question.key]} value={points.points} max={points.weight} className="mt-3 block h-2 w-full accent-[#799941]" />}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="text-xs leading-relaxed text-muted">{c.matchNote} {c.deepNote}</p>
        </div>
      </div>
    </section>
  );
}
