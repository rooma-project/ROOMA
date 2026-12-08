"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { openCloudRoommateConversation } from "@/lib/supabase/messages";
import Link from "next/link";

import { RegionGate } from "@/components/ui/RegionSelector";

import {
  getCloudRoommates,
  type CloudRoommate,
} from "@/lib/supabase/roommates";

import { useSavedPreferences } from "@/lib/useSavedPreferences";
import { calculateMatch } from "@/lib/roommateMatching";
import { createLivingDna } from "@/lib/livingDna";

import RoomaIcon from "@/components/ui/RoomaIcon";

import { chatCopy } from "@/lib/chatCopy";
import { localizeConflict } from "@/lib/exploreCopy";
import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { accountCopy } from "@/lib/accountCopy";

import {
  sampleMarket,
  foldCity,
} from "@/lib/markets";

import { useMotionList } from "@/lib/useMotionList";

const field =
  "min-h-12 w-full rounded-[10px] border border-[var(--rooma-control)] bg-[var(--rooma-surface)] px-4 py-3 text-base text-[color:var(--rooma-ink)] focus-visible:outline-2 focus-visible:outline-[var(--rooma-focus)]";

const pill =
  "rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-sm font-medium";

function formatBudget(
  locale: string,
  budget: number,
  currency: string
) {
  if (!currency) {
    return new Intl.NumberFormat(locale).format(budget);
  }

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(budget);
  } catch {
    return `${new Intl.NumberFormat(locale).format(budget)} ${currency}`;
  }
}

export default function RoommateExplorer() {
  return (
    <RegionGate>
      <Explorer />
    </RegionGate>
  );
}

function Explorer() {
  const router = useRouter();
  const openingConversation = useRef(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const {
    locale,
    t,
    arrow,
    dir,
  } = useLanguage();

  const c = discoveryCopy(locale);
  const a = accountCopy[locale];
  const chat = chatCopy(locale);

  const tr = locale === "tr";

  const profileLabel = tr
    ? "Öğrenci profili"
    : "Student profile";

  const preferences = useSavedPreferences();

  const [query, setQuery] = useState("");
  const [budget, setBudget] = useState("");
  const [sort, setSort] = useState("match");

  const [
    showConflicts,
    setShowConflicts,
  ] = useState(false);

  const [roommates, setRoommates] =
    useState<CloudRoommate[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);

  const filterCurrency = sampleMarket.currency;

  // Gerçek Supabase profillerini getir.

  useEffect(() => {
    let active = true;

    getCloudRoommates()
      .then((data) => {
        if (active) {
          setRoommates(data);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;

        setRoommates([]);

        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load roommate profiles."
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reload]);

  function retry() {
    setLoadError("");
    setLoading(true);
    setReload((value) => value + 1);
  }

  // Bütçe filtresi.

  const validBudget =
    budget.trim() === "" ||
    (
      Number.isFinite(Number(budget)) &&
      Number(budget) >= 0
    );

  // Mevcut eşleştirme algoritması.

  const profiles = roommates.map(
    (roommate) => ({
      roommate,

      match: preferences
        ? calculateMatch(
            preferences,
            roommate.preferences
          )
        : null,
    })
  );

  // Gerçek öğrenci bilgileriyle filtreleme.

  const visible = profiles
    .filter(
      ({
        roommate: r,
        match,
      }) =>
        validBudget &&

        (
          showConflicts ||
          !match ||
          match.score !== null
        ) &&

        (
          !budget.trim() ||
          (
            r.currency === filterCurrency &&
            r.budget <= Number(budget)
          )
        ) &&

        foldCity(
          `${r.name} ${r.university} ${r.department} ${r.location}`
        ).includes(
          foldCity(query)
        )
    )
    .sort((x, y) => {
      if (
        sort === "cheap" ||
        sort === "expensive"
      ) {
        const xComparable =
          x.roommate.currency === filterCurrency;

        const yComparable =
          y.roommate.currency === filterCurrency;

        if (xComparable !== yComparable) {
          return xComparable ? -1 : 1;
        }

        if (!xComparable && !yComparable) {
          return (
            (y.match?.score ?? -1) -
            (x.match?.score ?? -1)
          );
        }

        return sort === "cheap"
          ? x.roommate.budget -
            y.roommate.budget
          : y.roommate.budget -
            x.roommate.budget;
      }

      return (
        (y.match?.score ?? -1) -
        (x.match?.score ?? -1)
      );
    });

  // Mevcut liste animasyonları.

  const grid = useMotionList(
    visible
      .map((profile) =>
        profile.roommate.id
      )
      .join(","),
    locale
  );

  const number =
    new Intl.NumberFormat(locale);

  async function startConversation(userId: string) {
    if (openingConversation.current) return;
    openingConversation.current = true;
    setOpeningId(userId);

    try {
      const conversationId = await openCloudRoommateConversation(userId);
      router.push(`/messages/${conversationId}`);
    } catch (error) {
      console.error("Unable to open roommate conversation:", error);
      window.alert(tr
        ? "Sohbet başlatılamadı. Lütfen tekrar dene."
        : "Unable to start conversation. Please try again.");
    } finally {
      openingConversation.current = false;
      setOpeningId(null);
    }
  }

  function resetFilters() {
    setQuery("");
    setBudget("");
    setSort("match");
    setShowConflicts(false);
  }

  return (
    <section
      dir={dir}
      lang={locale}
      className="mx-auto max-w-[1320px] px-4 py-6 text-[color:var(--rooma-ink)] sm:px-8 lg:px-12 lg:py-10"
    >

      {/* Başlık tasarımı */}

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rooma-line)] pb-5">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("roommates")}
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-[color:var(--rooma-muted)]">
            {a.prefsIntro}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/preferences"
            className={`${pill} bg-[var(--rooma-lime)] text-[#242424]`}
          >
            <RoomaIcon
              name="settings"
              size={18}
            />

            {t("preferences")}
          </Link>

          <Link
            href="/dna"
            className={`${pill} border border-[var(--rooma-control)]`}
          >
            <RoomaIcon
              name="dna"
              size={18}
            />

            {t("dna")}
          </Link>
        </div>
      </header>

      {/* ROOMA uyumluluk bilgisi */}

      <div className="my-4 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <RoomaIcon
            name="info"
            size={18}
          />

          {c.compatibility}
        </div>

        <p className="mt-2 text-[color:var(--rooma-muted)]">
          {preferences
            ? c.deepNote
            : a.none}
        </p>

        <p className="mt-2 text-xs text-[color:var(--rooma-muted)]">
          {c.matchNote}
        </p>
      </div>

      {/* Filtreleme paneli */}

      <section className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4">
        <div className="grid gap-4 md:grid-cols-3">

          {/* İsim, üniversite ve bölge arama */}

          <label className="grid gap-2 text-sm font-medium">
            {c.searchPeople}

            <input
              className={field}
              type="search"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
            />
          </label>

          {/* Maksimum bütçe */}

          <label className="grid gap-2 text-sm font-medium">
            {a.budget}

            {" · "}

            {t("maximum")}

            {" ("}

            {filterCurrency}

            {")"}

            <input
              className={field}
              type="number"
              min="0"
              step="any"
              value={budget}
              aria-invalid={!validBudget}
              onChange={(event) =>
                setBudget(event.target.value)
              }
            />
          </label>

          {/* Uyumluluk ve bütçe sıralaması */}

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">
              {t("sortBy")}
            </legend>

            <div className="flex flex-wrap gap-2">
              {[
                {
                  value: "match",
                  label: c.compatibility,
                },

                {
                  value: "cheap",
                  label: `${a.budget} ↑`,
                },

                {
                  value: "expensive",
                  label: `${a.budget} ↓`,
                },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={
                    sort === option.value
                  }
                  className={`min-h-11 rounded-[10px] border px-3 py-2 text-xs font-medium ${
                    sort === option.value
                      ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                      : "border-[var(--rooma-line)]"
                  }`}
                  onClick={() =>
                    setSort(option.value)
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">

          {/* Uyumsuz profilleri göster */}

          {preferences && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-[var(--rooma-link)]"
                checked={showConflicts}
                onChange={(event) =>
                  setShowConflicts(
                    event.target.checked
                  )
                }
              />

              {c.showConflicts}
            </label>
          )}

          <button
            type="button"
            className={`${pill} border border-[var(--rooma-line)]`}
            onClick={resetFilters}
          >
            {t("resetFilters")}
          </button>
        </div>

        {!validBudget && (
          <p
            role="alert"
            className="rounded-[8px] bg-red-50 p-2 text-sm text-red-800"
          >
            {t("invalid")}
          </p>
        )}
      </section>

      {/* Supabase yüklenme durumu */}

      {loading && (
        <div
          role="status"
          className="my-4 flex items-center gap-3 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4"
        >
          <span
            aria-hidden="true"
            className="size-5 shrink-0 animate-spin rounded-full border-2 border-[var(--rooma-line)] border-t-[var(--rooma-focus)]"
          />

          <p className="text-sm text-[color:var(--rooma-muted)]">
            {tr
              ? "Ev arkadaşı profilleri yükleniyor..."
              : "Loading roommate profiles..."}
          </p>
        </div>
      )}

      {/* Supabase bağlantı hatası */}

      {loadError && (
        <div
          role="alert"
          className="my-4 rounded-[12px] border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <p className="font-semibold">
            {tr
              ? "Ev arkadaşı profilleri yüklenemedi."
              : "Unable to load roommate profiles."}
          </p>

          <p className="mt-2 break-words">
            {loadError}
          </p>

          <button
            type="button"
            className={`${pill} mt-3 border border-red-300`}
            onClick={retry}
          >
            {tr
              ? "Tekrar dene"
              : "Try again"}
          </button>
        </div>
      )}

      {/* Gösterilen profil sayısı */}

      <p
        className="my-4 text-sm text-[color:var(--rooma-muted)]"
        aria-live="polite"
      >
        {profileLabel}:{" "}

        <bdi>
          {loading
            ? "…"
            : loadError
              ? "—"
              : `${number.format(
                  visible.length
                )} / ${number.format(
                  profiles.length
                )}`}
        </bdi>
      </p>

      {/* Orijinal profil kartları */}

      <div
        ref={grid}
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {!loading &&
          !loadError &&
          visible.map(
            ({
              roommate: r,
              match,
            }) => {
              const dna = createLivingDna(
                r.preferences,
                locale
              );

              return (
                <article
                  key={r.id}
                  data-motion-key={String(r.id)}
                  className="flex min-w-0 flex-col rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5"
                >

                  {/* Kullanıcı profil başlığı */}

                  <div className="flex items-start gap-3">
                    <div
                      aria-hidden="true"
                      className="grid size-14 shrink-0 place-items-center rounded-full bg-[var(--rooma-raised)] text-lg font-medium"
                    >
                      {r.name
                        .split(" ")
                        .map((value) =>
                          value[0]
                        )
                        .join("")}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[color:var(--rooma-muted)]">
                        {profileLabel}
                      </p>

                      <h2 className="mt-1 break-words text-lg font-semibold">
                        <Link
                          dir="auto"
                          href={`/roommates/${r.id}`}
                          className="hover:underline"
                        >
                          {r.name}
                        </Link>
                      </h2>

                      <p
                        dir="auto"
                        className="mt-1 text-sm text-[color:var(--rooma-muted)]"
                      >
                        {r.university}

                        {" · "}

                        {r.department}
                      </p>
                    </div>
                  </div>

                  {/* Gerçek konum ve bütçe */}

                  <div className="mt-4 grid gap-2 text-sm">
                    <p className="flex items-center gap-2">
                      <RoomaIcon
                        name="pin"
                        size={17}
                      />

                      <bdi>
                        {r.location}
                      </bdi>
                    </p>

                    <p className="flex items-center gap-2">
                      <RoomaIcon
                        name="wallet"
                        size={17}
                      />

                      <bdi>
                        {formatBudget(
                          locale,
                          r.budget,
                          r.currency
                        )}
                      </bdi>

                      <span className="text-[color:var(--rooma-muted)]">
                        {a.budget}
                      </span>
                    </p>
                  </div>

                  {/* Profil açıklaması */}

                  <p
                    dir="auto"
                    className="my-4 break-words text-sm leading-relaxed text-[color:var(--rooma-muted)]"
                  >
                    {r.bio}
                  </p>

                  {/* ROOMA DNA ve eşleştirme */}

                  <div className="mt-auto border-t border-[var(--rooma-line)] pt-3">
                    <p className="flex items-center gap-2 text-xs text-[color:var(--rooma-muted)]">
                      <RoomaIcon
                        name="dna"
                        size={16}
                      />

                      ROOMA DNA · {dna.title}
                    </p>

                    <p className="mt-3 text-sm font-medium">
                      {match?.score != null ? (
                        <>
                          <bdi>
                            {match.score}%
                          </bdi>

                          {" · "}

                          {c.compatibility}
                        </>
                      ) : match ? (
                        c.conflict
                      ) : (
                        c.unscored
                      )}
                    </p>

                    {/* Ayrıntılı uyumluluk analizi */}

                    {match && (
                      <details className="mt-2 border-b border-[var(--rooma-line)] pb-3">
                        <summary className="min-h-11 cursor-pointer py-3 text-sm text-[color:var(--rooma-link)]">
                          {c.compatibility}
                        </summary>

                        {match.score === null ? (
                          <ul className="list-inside list-disc space-y-2 text-sm">
                            {match.conflicts.map(
                              (value) => (
                                <li
                                  key={value}
                                  dir="auto"
                                >
                                  {localizeConflict(
                                    locale,
                                    value
                                  )}
                                </li>
                              )
                            )}
                          </ul>
                        ) : (
                          <div className="space-y-3">
                            {match.breakdown.map(
                              (item) => (
                                <div key={item.key}>
                                  <div className="mb-1 flex flex-wrap justify-between gap-2 text-xs">
                                    <span>
                                      {a[item.key]}
                                    </span>

                                    <bdi>
                                      {item.points}

                                      {" / "}

                                      {item.weight}
                                    </bdi>
                                  </div>

                                  <progress
                                    className="block h-2 w-full accent-[var(--rooma-link)]"
                                    aria-label={
                                      a[item.key]
                                    }
                                    value={
                                      item.points
                                    }
                                    max={
                                      item.weight
                                    }
                                  />
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </details>
                    )}

                    {/* Profil ve mesaj bağlantıları */}

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/roommates/${r.id}`}
                        className={`${pill} flex-1 border border-[var(--rooma-control)]`}
                      >
                        {chat.viewProfile}

                        {" "}

                        {arrow}
                      </Link>

                      <button
                        type="button"
                        onClick={() => void startConversation(r.id)}
                        disabled={openingId !== null}
                        aria-busy={openingId === r.id}
                        className={`${pill} bg-[var(--rooma-lime)] text-[#242424]`}
                        aria-label={
                          t("startConversation") +
                          " — " +
                          r.name
                        }
                      >
                        <RoomaIcon
                          name="chat"
                          size={18}
                        />

                        {t("messages")}
                      </button>
                    </div>
                  </div>
                </article>
              );
            }
          )}
      </div>

      {/* Uygun profil bulunamadığında */}

      {!loading &&
        !loadError &&
        !visible.length && (
          <div className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-6 text-center">
            <h2 className="text-lg font-medium">
              {c.noProfiles}
            </h2>

            <button
              className={`${pill} mt-4 bg-[var(--rooma-lime)] text-[#242424]`}
              type="button"
              onClick={resetFilters}
            >
              {t("resetFilters")}
            </button>
          </div>
        )}
    </section>
  );
}
