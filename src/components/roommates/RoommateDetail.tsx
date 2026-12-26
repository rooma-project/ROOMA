"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { openCloudRoommateConversation } from "@/lib/supabase/messages";
import Link from "next/link";

import {
  getCloudRoommates,
  type CloudRoommate,
} from "@/lib/supabase/roommates";

import {
  getDemoRoommates,
  type DemoRoommate,
} from "@/lib/supabase/demoData";

import {
  localizeBio,
  localizeDepartment,
  localizedPrice,
} from "@/lib/sampleContentCopy";

import CloudReviewPanel from "@/components/ui/CloudReviewPanel";

import {
  CloudReportPanel,
  CloudBlockUserButton,
} from "@/components/ui/CloudTrustPanels";

import MatchChemistry from "./MatchChemistry";
import { createLivingDna } from "@/lib/livingDna";

import {
  preferenceSections,
  type PreferenceQuestion,
} from "@/data/roommatePreferences";

import { calculateMatch } from "@/lib/roommateMatching";
import { useSavedPreferences } from "@/lib/useSavedPreferences";
import { useLanguage } from "@/lib/useLanguage";

import {
  accountCopy,
  type AccountCopy,
} from "@/lib/accountCopy";

import { discoveryCopy } from "@/lib/discoveryCopy";
import { screenCopy } from "@/lib/screenCopy";

import AccountIcon from "@/components/ui/AccountIcon";

type ProfileRoommate = CloudRoommate | DemoRoommate;

// Real users have UUIDs, sample profiles have numeric ids.
async function findRoommate(
  id: string
): Promise<ProfileRoommate | null> {
  if (/^\d+$/.test(id)) {
    const samples = await getDemoRoommates();
    return samples.find(sample => sample.id === Number(id)) ?? null;
  }

  const profiles = await getCloudRoommates();
  return profiles.find(profile => profile.id === id) ?? null;
}

function answerLabel(
  question: PreferenceQuestion,
  value: string | undefined,
  a: AccountCopy,
  unanswered: string
) {
  if (!value) return unanswered;

  const options: Record<string, keyof AccountCopy> = {
    relaxed: "relaxed",
    very_tidy: "veryTidy",
    early: "early",
    flexible: "flexible",
    late: "late",
    never: "never",
    occasionally: "occasionally",
    regularly: "regularly",
    quiet: "quiet",
    social: "socialHome",
    rarely: "rarely",
    sometimes: "sometimes",
    often: "often",
    yes: "yes",
    no: "no",
    accept: "yes",
    reject: "reject",
  };

  const key =
    value === "balanced"
      ? question.key === "cleanliness"
        ? "tidy"
        : "balanced"
      : options[value];

  return key
    ? a[key]
    : question.options.find(
        option => option.value === value
      )?.label ?? unanswered;
}

function formatBudget(
  locale: string,
  budget: number,
  currency: string
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(budget);
  } catch {
    return `${new Intl.NumberFormat(locale).format(
      budget
    )} ${currency}`;
  }
}

export default function RoommateDetail({
  roommateId,
}: {
  roommateId: string;
}) {
  const { locale, dir, t } = useLanguage();

  const [roommate, setRoommate] =
    useState<ProfileRoommate | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(false);
    setRoommate(null);

    findRoommate(roommateId)
      .then(profile => {
        if (active) setRoommate(profile);
      })
      .catch(error => {
        console.error(
          "Roommate profile error:",
          error
        );

        if (active) {
          setError(true);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [roommateId]);

  if (loading || error || !roommate) {
    return (
      <section
        dir={dir}
        className="mx-auto max-w-[1320px] bg-[var(--rooma-canvas)] text-[color:var(--rooma-ink)] px-4 py-6 md:px-12 md:py-10"
      >
        <Link
          href="/roommates"
          className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-2 text-sm font-bold"
        >
          <AccountIcon name="back" />
          {t("roommates")}
        </Link>

        <article className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 sm:p-6">
          <p role={error ? "alert" : "status"}>
            {loading
              ? locale === "tr"
                ? "Profil yükleniyor..."
                : "Loading profile..."
              : error
                ? locale === "tr"
                  ? "Profil yüklenemedi."
                  : "Unable to load profile."
                : locale === "tr"
                  ? "Profil bulunamadı veya görüntüleme iznin yok."
                  : "Profile not found or unavailable."}
          </p>
        </article>
      </section>
    );
  }

  return (
    <RoommateProfile
      key={roommate.id}
      roommate={roommate}
    />
  );
}

function RoommateProfile({
  roommate,
}: {
  roommate: ProfileRoommate;
}) {
  const {
    locale,
    dir,
    t,
    arrow,
  } = useLanguage();

  const router = useRouter();
  const openingConversation = useRef(false);
  const [opening, setOpening] = useState(false);

  async function startConversation() {
    if (openingConversation.current) return;

    if (roommate.isDemo) {
      window.alert(locale === "tr"
        ? "Örnek profillerle gerçek sohbet başlatılamaz."
        : "Demo profiles do not support real conversations.");
      return;
    }

    openingConversation.current = true;
    setOpening(true);

    try {
      const conversationId = await openCloudRoommateConversation(roommate.id);
      router.push(`/messages/${conversationId}`);
    } catch (error) {
      console.error("Unable to open roommate conversation:", error);
      window.alert(locale === "tr"
        ? "Sohbet başlatılamadı. Lütfen tekrar dene."
        : "Unable to start conversation. Please try again.");
    } finally {
      openingConversation.current = false;
      setOpening(false);
    }
  }

  const a = accountCopy[locale];
  const c = discoveryCopy(locale);
  const s = screenCopy[locale];

  const preferences = useSavedPreferences();

  const match = preferences
    ? calculateMatch(
        preferences,
        roommate.preferences
      )
    : null;

  const dna = createLivingDna(
    roommate.preferences,
    locale
  );

  const initials = roommate.name
    .trim()
    .split(/\s+/)
    .map(part => part[0])
    .join("");

  const profileLabel = roommate.isDemo
    ? c.sampleProfile
    : locale === "tr"
      ? "Öğrenci profili"
      : "Student profile";

  return (
    <section
      dir={dir}
      className="mx-auto max-w-[1320px] bg-[var(--rooma-canvas)] text-[color:var(--rooma-ink)] px-4 py-6 md:px-12 md:py-10"
    >
      <Link
        href="/roommates"
        className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-2 text-sm font-bold"
      >
        <AccountIcon name="back" />
        {t("roommates")}
      </Link>

      <p className="mb-3 text-xs font-medium text-muted">
        ROOMA / {profileLabel}
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">

        <div className="min-w-0 space-y-6">

          {/* Öğrenci profil kartı */}

          <article className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 sm:p-6">

            <div
              aria-hidden="true"
              className="flex h-24 w-24 items-center justify-center rounded-full bg-[var(--rooma-raised)] text-3xl font-semibold"
            >
              {initials}
            </div>

            <p className="mt-4 text-xs font-medium text-muted">
              {profileLabel}
            </p>

            <h1
              dir="auto"
              className="mt-2 break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              {roommate.name}
            </h1>

            <p
              dir="auto"
              className="mt-4 text-muted"
            >
              {roommate.university}
              {" · "}
              {roommate.isDemo
                ? localizeDepartment(locale, roommate)
                : roommate.department}
            </p>

            {/* Konum ve bütçe */}

            <div className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">

              <div className="min-w-0 rounded-[10px] bg-[var(--rooma-raised)] p-4">
                <AccountIcon name="campus" />

                <p className="mt-3 text-xs font-semibold">
                  {t("location")}
                </p>

                <p className="mt-1 font-semibold">
                  <bdi>
                    {roommate.location}
                  </bdi>
                </p>
              </div>

              <div className="min-w-0 rounded-[10px] bg-[var(--rooma-soft)] p-4">
                <AccountIcon name="wallet" />

                <p className="mt-3 text-xs font-semibold">
                  {a.budget}
                </p>

                <p className="mt-1 break-words text-2xl font-semibold">
                  <bdi>
                    {roommate.isDemo
                      ? localizedPrice(locale, roommate.budget)
                      : formatBudget(
                          locale,
                          roommate.budget,
                          roommate.currency
                        )}
                  </bdi>
                </p>
              </div>

            </div>

            {/* ROOMA DNA */}

            <div className="mb-4 rounded-[10px] border border-[var(--rooma-line)] p-4">

              <p className="text-xs font-bold uppercase tracking-widest">
                ROOMA DNA
              </p>

              <p className="mt-2 text-lg font-bold">
                {dna.title}
              </p>

              <p className="mt-1 text-sm">
                {dna.description}
              </p>

            </div>

            {/* Biyografi */}

            <h2 className="text-2xl font-semibold tracking-tight">
              {a.bio}
            </h2>

            <p
              dir="auto"
              className="mt-3 leading-relaxed text-muted"
            >
              {roommate.isDemo
                ? localizeBio(locale, roommate)
                : roommate.bio}
            </p>

            {/* Mesajlaşma butonu */}

            <button
              type="button"
              disabled={opening}
              aria-busy={opening}
              onClick={() => void startConversation()}
              className="rooma-motion-press mt-6 block w-full rounded-[10px] bg-[var(--rooma-lime)] px-4 py-3 text-center font-semibold text-[#242424] transition-colors hover:bg-[var(--rooma-accent-hover)]"
            >
              <span className="inline-flex items-center gap-2">
                <AccountIcon name="message" />

                {t("startConversation")}

                {arrow}
              </span>
            </button>

          </article>

          {/* Match Chemistry */}

          <MatchChemistry
            match={match}
            roommate={roommate}
          />

          {/* Yorum, şikâyet ve engelleme yalnızca gerçek kullanıcılar içindir */}

          {!roommate.isDemo && (
            <>
          {/* Gerçek değerlendirme paneli */}

          <CloudReviewPanel
            key={`review:${roommate.id}`}
            kind="roommate"
            targetId={roommate.id}
          />

          {/* Gerçek kullanıcı şikâyet sistemi */}

          <CloudReportPanel
            key={`report:${roommate.id}`}
            target={{
              kind: "user",
              userId: roommate.id,
            }}
            label={roommate.name}
          />

          {/* Gerçek kullanıcı engelleme sistemi */}

          <CloudBlockUserButton
            key={`block:${roommate.id}`}
            targetUserId={roommate.id}
            displayName={roommate.name}
          />
            </>
          )}

          {/* Tercihleri düzenleme */}

          <Link
            href="/preferences"
            className="rooma-motion-press flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-3 font-bold"
          >
            <AccountIcon name="sliders" />

            {t("preferences")}

            {arrow}
          </Link>

        </div>

        {/* Karşılaştırmalı yaşam tercihleri */}

        <div className="min-w-0 space-y-6">

          <div className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 sm:p-6">

            <p className="text-xs font-semibold uppercase tracking-widest text-muted">
              {c.compatibility}
            </p>

            <h2 className="mt-3 text-2xl font-semibold tracking-tight">
              {s.compareAnswers}
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-muted">
              {c.matchNote}
            </p>

          </div>

          {preferenceSections.map(section => (

            <section
              key={
                section === preferenceSections[0]
                  ? "01"
                  : "02"
              }
              className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 sm:p-6"
            >

              <p className="mb-2 text-xs font-medium text-muted">
                {section === preferenceSections[0]
                  ? "01"
                  : "02"}
              </p>

              <h3 className="mb-5 text-2xl font-semibold tracking-tight">
                {section === preferenceSections[0]
                  ? a.habits
                  : a.boundaries}
              </h3>

              <div className="space-y-3">

                {section.questions.map(question => {

                  const own =
                    preferences?.[question.key];

                  const other =
                    roommate.preferences[question.key];

                  const points =
                    match?.breakdown.find(
                      item =>
                        item.key === question.key
                    );

                  return (

                    <div
                      key={question.key}
                      className="border-t border-[var(--rooma-line)] pt-3"
                    >

                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">

                        <h4 className="font-bold">
                          {a[question.key]}
                        </h4>

                        {points && (
                          <span className="rounded-[6px] bg-[var(--rooma-soft)] px-2 py-1 text-xs font-semibold">
                            <bdi>
                              {points.points}
                              {" / "}
                              {points.weight}
                            </bdi>
                          </span>
                        )}

                      </div>

                      <div className="grid grid-cols-2 gap-2">

                        <div className="min-w-0 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-canvas)] p-3">

                          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                            {s.you}
                          </p>

                          <p className="mt-2 break-words text-sm font-medium">
                            {answerLabel(
                              question,
                              own,
                              a,
                              s.unanswered
                            )}
                          </p>

                        </div>

                        <div className="min-w-0 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-canvas)] p-3">

                          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                            {roommate.name}
                          </p>

                          <p className="mt-2 break-words text-sm font-medium">
                            {answerLabel(
                              question,
                              other,
                              a,
                              s.unanswered
                            )}
                          </p>

                        </div>

                      </div>

                      {points && (
                        <progress
                          aria-label={a[question.key]}
                          value={points.points}
                          max={points.weight}
                          className="mt-3 block h-2 w-full accent-[var(--rooma-link)]"
                        />
                      )}

                    </div>
                  );
                })}

              </div>

            </section>

          ))}

          <p className="text-xs leading-relaxed text-muted">
            {c.matchNote} {c.deepNote}
          </p>

        </div>

      </div>

    </section>
  );
}
