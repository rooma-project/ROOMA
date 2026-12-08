"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { isMessageUuid, openCloudRoommateConversation } from "@/lib/supabase/messages";
import Link from "next/link";
import type { MatchResult } from "@/lib/roommateMatching";

import { localizeConflict } from "@/lib/exploreCopy";
import { useLanguage } from "@/lib/useLanguage";
import { accountCopy } from "@/lib/accountCopy";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { screenCopy } from "@/lib/screenCopy";
import AccountIcon from "@/components/ui/AccountIcon";

type ChemistryRoommate = {
  id: string | number;
  name: string;
};

const point = (index: number, scale: number) => [
  160 + 78 * scale * Math.sin(index * Math.PI / 3),
  112 - 78 * scale * Math.cos(index * Math.PI / 3),
];

const ring = (values: number[]) =>
  values.map((v, i) => point(i, v).join(",")).join(" ");

export default function MatchChemistry({
  match,
  roommate,
}: {
  match: MatchResult | null;
  roommate: ChemistryRoommate;
}) {
  const { locale, t, arrow } = useLanguage();
  const router = useRouter();
  const openingConversation = useRef(false);
  const [opening, setOpening] = useState(false);

  const a = accountCopy[locale];
  const c = discoveryCopy(locale);
  const s = screenCopy[locale];

  const [feedback, setFeedback] = useState<
    "" | "copied" | "copyFailed"
  >("");

  const [selected, setSelected] = useState(0);

  const compatible = match?.score != null;

  const shared =
    match?.breakdown.filter(
      item => item.similarity === 1
    ) ?? [];

  const differences =
    match?.breakdown.filter(
      item => item.similarity < 1
    ) ?? [];

  const suggested = [...differences, ...shared]
    .sort(
      (a, b) =>
        a.similarity - b.similarity ||
        b.weight - a.weight
    )
    .slice(0, 3);

  const chosen =
    suggested[selected] ?? suggested[0];

  const firstName = roommate.name.split(" ")[0];

  const draft = chosen ? s[chosen.key] : "";

  async function startConversation() {
    if (openingConversation.current) return;

    if (!isMessageUuid(roommate.id)) {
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

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback("copied");
    } catch {
      setFeedback("copyFailed");
    }
  }

  return (
    <section
      aria-labelledby="chemistry-title"
      className="min-w-0 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 text-[color:var(--rooma-ink)] sm:p-8"
    >
      <h2
        id="chemistry-title"
        className="text-xl font-semibold"
      >
        {c.compatibility}
      </h2>

      {!match ? (
        <div className="mt-5 rounded-[10px] bg-[var(--rooma-raised)] p-5">
          <h3 className="text-xl font-bold">
            {c.unscored}
          </h3>

          <p className="mt-2 text-sm">
            {a.none}
          </p>

          <Link
            href="/preferences"
            className="mt-4 inline-block rounded-[10px] bg-[var(--rooma-lime)] px-5 py-3 text-sm font-medium text-[#242424]"
          >
            {t("preferences")} {arrow}
          </Link>
        </div>
      ) : !compatible ? (
        <div className="mt-5 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-raised)] p-5">
          <h3 className="text-xl font-bold">
            {c.conflict}
          </h3>

          <ul className="mt-3 list-disc space-y-2 ps-5 text-sm">
            {match.conflicts.map(c => (
              <li key={c} dir="auto">
                {localizeConflict(locale, c)}
              </li>
            ))}
          </ul>

          <p className="mt-3 text-sm">
            {c.matchNote}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rooma-line)] pb-4">
            <div>
              <p className="text-sm text-[color:var(--rooma-muted)]">
                {s.you} + {firstName}
              </p>

              <p className="mt-1 text-3xl font-semibold tabular-nums">
                <bdi>{match.score}%</bdi>
              </p>
            </div>

            <p className="text-sm text-[color:var(--rooma-muted)]">
              {c.compatibility}
            </p>
          </div>

          <details className="mt-3 rounded-[10px] border border-[var(--rooma-line)] p-3">
            <summary className="min-h-11 cursor-pointer py-3 text-sm">
              {s.radarNote}
            </summary>

            <svg
              viewBox="0 0 320 238"
              role="img"
              aria-label={s.radarNote}
              className="mx-auto mt-3 block w-full max-w-[390px]"
            >
              {[.25, .5, .75, 1].map(s => (
                <polygon
                  key={s}
                  points={ring(Array(6).fill(s))}
                  fill="none"
                  stroke="var(--rooma-control)"
                />
              ))}

              {match.breakdown.map((item, i) => {
                const [x, y] = point(i, 1);

                const [lx, ly] = point(i, 1.37);

                return (
                  <g key={item.key}>
                    <line
                      x1="160"
                      y1="112"
                      x2={x}
                      y2={y}
                      stroke="var(--rooma-control)"
                    />

                    <text
                      x={lx}
                      y={ly + 3}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--rooma-ink)"
                    >
                      {i + 1}
                    </text>
                  </g>
                );
              })}

              <polygon
                points={ring(
                  match.breakdown.map(
                    item => item.similarity
                  )
                )}
                fill="var(--rooma-link)"
                fillOpacity=".32"
                stroke="var(--rooma-link)"
                strokeWidth="2"
              />

              {match.breakdown.map((item, i) => {
                const [cx, cy] = point(
                  i,
                  item.similarity
                );

                return (
                  <circle
                    key={item.key}
                    cx={cx}
                    cy={cy}
                    r="3"
                    fill="var(--rooma-link)"
                  />
                );
              })}
            </svg>
          </details>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] bg-[var(--rooma-soft)] p-4">
              <h3 className="font-bold">
                {s.shared}
              </h3>

              <p className="mt-2 text-sm">
                {shared.length
                  ? shared.map(i => a[i.key]).join(" · ")
                  : s.noShared}
              </p>
            </div>

            <div className="rounded-[10px] bg-[var(--rooma-raised)] p-4">
              <h3 className="font-bold">
                {s.discuss}
              </h3>

              <p className="mt-2 text-sm">
                {differences.length
                  ? differences
                      .map(i => a[i.key])
                      .join(" · ")
                  : s.allShared}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {match.breakdown.map((item, i) => (
              <div key={item.key}>
                <div className="mb-1 flex flex-wrap justify-between gap-1 text-sm">
                  <span>
                    {i + 1}. {a[item.key]}
                  </span>

                  <span className="font-semibold tabular-nums">
                    <bdi>
                      {item.points} / {item.weight}
                    </bdi>
                  </span>
                </div>

                <div
                  className="h-2 overflow-hidden rounded-full bg-[var(--rooma-raised)]"
                  role="progressbar"
                  aria-label={a[item.key]}
                  aria-valuenow={item.points}
                  aria-valuemin={0}
                  aria-valuemax={item.weight}
                >
                  <div
                    className="h-full rounded-full bg-[var(--rooma-link)]"
                    style={{
                      width: `${item.similarity * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-[14px] bg-[var(--rooma-raised)] p-5">
            <p className="text-xs font-medium">
              {t("startConversation")}
            </p>

            <h3 className="mt-2 text-xl font-semibold">
              {s.discuss}
            </h3>

            <div className="mt-3 flex flex-wrap gap-2">
              {suggested.map((item, i) => (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={
                    chosen?.key === item.key
                  }
                  onClick={() => {
                    setSelected(i);
                    setFeedback("");
                  }}
                  className={`min-h-11 rounded-[8px] px-3 py-2 text-xs font-semibold transition-colors ${
                    chosen?.key === item.key
                      ? "bg-[var(--rooma-ink)] text-[color:var(--rooma-canvas)]"
                      : "bg-[var(--rooma-surface)] text-[color:var(--rooma-ink)]"
                  }`}
                >
                  {a[item.key]}
                </button>
              ))}
            </div>

            <p className="mt-4 select-text rounded-xl bg-[var(--rooma-surface)] p-4 text-sm leading-relaxed">
              {draft}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyDraft}
                className="rooma-motion-press min-h-11 rounded-[10px] bg-[var(--rooma-ink)] px-4 py-3 text-sm font-medium text-[color:var(--rooma-canvas)]"
              >
                <span className="inline-flex items-center gap-2">
                  <AccountIcon name="note" />

                  {s.copy}
                </span>
              </button>

              <button
                type="button"
                onClick={startConversation}
                disabled={opening}
                aria-busy={opening}
                className="rooma-motion-press min-h-11 rounded-[10px] bg-[var(--rooma-surface)] px-4 py-3 text-sm font-bold"
              >
                {t("messages")} {arrow}
              </button>
            </div>

            <p
              aria-live="polite"
              className="mt-2 text-xs"
            >
              {feedback ? s[feedback] : ""}
            </p>
          </div>
        </>
      )}

      <p className="mt-5 text-xs leading-relaxed text-[color:var(--rooma-muted)]">
        {c.matchNote} {c.deepNote}
      </p>
    </section>
  );
}
