
"use client";

import { useState } from "react";
import Link from "next/link";

import RoomaIcon from "@/components/ui/RoomaIcon";
import {
  ReviewPanel,
  RoomReviews,
} from "@/components/ui/TrustPanels";

import { useLanguage } from "@/lib/useLanguage";
import { trustCopy } from "@/lib/trustCopy";

import {
  reviewCategories,
  reviewSummary,
  type ReviewKind,
  type Scores,
} from "@/lib/trustPlan";

import {
  formatSafetyTimestamp,
  type ReviewStatus,
} from "@/lib/supabase/trust";

import {
  formatReviewAverage,
  reviewStatusLabel,
  type CloudReview,
  type PublicTrustReview,
  type RentalReviewKind,
  type ReviewOpportunity,
} from "@/lib/supabase/reviews";

import {
  useReviews,
  usePublicReviews,
} from "@/lib/useReviews";

// ============================================
// 1. BİLEŞEN MODELLERİ
// ============================================

type Controller = ReturnType<typeof useReviews>;

type ReviewFilter = "all" | ReviewStatus;

type CloudReviewPanelProps = {
  kind: ReviewKind;
  targetId?: string;
  demoId?: number;
};

type DashboardProps = {
  roomId?: string;
  hostId?: string;
  kind?: RentalReviewKind;
};

const statuses: ReviewStatus[] = [
  "draft",
  "pending",
  "published",
  "rejected",
  "withdrawn",
];

// ============================================
// 2. ROOMA TASARIM SINIFLARI
// ============================================

const panel =
  "min-w-0 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 sm:p-6";

const button =
  "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-3 py-2 text-sm font-semibold hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const primary =
  button +
  " bg-[var(--rooma-lime)] text-[var(--rooma-on-accent)] hover:!bg-[var(--rooma-accent-hover)]";

const field =
  "w-full min-w-0 rounded-[10px] border border-[var(--rooma-control)] bg-[var(--rooma-canvas)] px-3 py-3 text-sm text-[var(--rooma-ink)] focus-visible:outline-2 focus-visible:outline-offset-2";

const muted =
  "text-sm leading-relaxed text-[var(--rooma-muted)]";

const card =
  "grid min-w-0 gap-3 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4";

const information =
  "grid gap-2 rounded-[10px] bg-[var(--rooma-raised)] p-3 text-sm leading-relaxed";

const warning =
  "grid gap-3 rounded-[10px] border border-amber-500/40 bg-[var(--rooma-raised)] p-3 text-sm leading-relaxed";

// ============================================
// 3. ÇEVİRİLER
// ============================================

function useReviewLabels() {
  const { locale, dir } = useLanguage();

  return {
    locale,
    dir,
    tr: locale === "tr",
    c: trustCopy(locale),
  };
}

// ============================================
// 4. YILDIZ SİMGESİ
// ============================================

function Star({
  filled = false,
  size = 23,
}: {
  filled?: boolean;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      fill={filled ? "currentColor" : "none"}
      className="shrink-0"
    >
      <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2 2 9.3l6.9-1L12 2Z" />
    </svg>
  );
}

// ============================================
// 5. ORTALAMA PUAN GÖSTERİMİ
// ============================================

export function ReviewAverage({
  average,
  count,
}: {
  average: number | null;
  count?: number;
}) {
  const { locale, tr } = useReviewLabels();

  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--rooma-link)]">
          <Star
            filled={average !== null}
            size={25}
          />
        </span>

        <strong className="text-2xl font-semibold tabular-nums">
          <bdi>
            {formatReviewAverage(
              average,
              locale
            )}
          </bdi>
        </strong>

        <span className={muted}>/ 5</span>
      </div>

      {count !== undefined && (
        <p className={muted}>
          {new Intl.NumberFormat(locale).format(count)}
          {" "}
          {tr
            ? "değerlendirme"
            : "reviews"}
        </p>
      )}
    </div>
  );
}

// ============================================
// 6. KATEGORİ PUAN ÇUBUĞU
// ============================================

function ScoreBar({
  label,
  score,
  count,
}: {
  label: string;
  score: number | null;
  count?: number;
}) {
  const { locale, tr } = useReviewLabels();

  const value =
    score !== null &&
    Number.isFinite(score) &&
    score >= 1 &&
    score <= 5
      ? score
      : null;

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>

        <strong className="tabular-nums">
          <bdi>
            {formatReviewAverage(value, locale)}
            {" / 5"}
          </bdi>
        </strong>
      </div>

      <div
        className="h-1.5 overflow-hidden rounded-full bg-[var(--rooma-raised)]"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value ?? 0}
        aria-valuetext={
          value === null
            ? tr
              ? "Puanlanmadı"
              : "Not rated"
            : `${value} / 5`
        }
      >
        <div
          className="h-full rounded-full bg-[var(--rooma-link)]"
          style={{
            width: `${(value ?? 0) * 20}%`,
          }}
        />
      </div>

      {count !== undefined && (
        <small className="text-xs text-[var(--rooma-muted)]">
          {count}
          {" "}
          {tr ? "puanlama" : "ratings"}
        </small>
      )}
    </div>
  );
}

// ============================================
// 7. TEK DEĞERLENDİRMENİN PUANLARI
// ============================================

function ReviewScores({
  kind,
  scores,
}: {
  kind: ReviewKind;
  scores: Scores;
}) {
  const { c, tr } = useReviewLabels();

  const categories = reviewCategories[kind].filter(
    (category) =>
      (scores[category] ?? 0) >= 1
  );

  if (categories.length === 0) {
    return (
      <p className={muted}>
        {tr
          ? "Henüz kategori puanı bulunmuyor."
          : "No category ratings yet."}
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {categories.map((category) => (
        <ScoreBar
          key={category}
          label={c[category]}
          score={scores[category] ?? null}
        />
      ))}
    </div>
  );
}

// ============================================
// 8. İŞLEM BİLDİRİMLERİ
// ============================================

function ReviewFeedback({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useReviewLabels();

  const notices: Record<string, string> = {
    review_created: tr
      ? "Değerlendirme taslağın oluşturuldu."
      : "Your review draft has been created.",

    review_saved: tr
      ? "Değerlendirme taslağın kaydedildi."
      : "Your review draft has been saved.",

    review_submitted: tr
      ? "Değerlendirmen moderatör incelemesine gönderildi."
      : "Your review was submitted for moderation.",

    review_withdrawn: tr
      ? "Değerlendirmen geri çekildi."
      : "Your review was withdrawn.",

    review_reopened: tr
      ? "Değerlendirmen yeniden düzenlemeye açıldı."
      : "Your review was reopened for editing.",

    review_published: tr
      ? "Değerlendirme yayınlandı."
      : "The review was published.",

    review_rejected: tr
      ? "Değerlendirme reddedildi veya yayından kaldırıldı."
      : "The review was rejected or removed from publication.",

    refreshed: tr
      ? "Değerlendirmeler güncellendi."
      : "Reviews refreshed.",

    legacy_draft_prepared: tr
      ? "Eski taslak düzenleme alanına aktarıldı. Henüz kaydedilmedi."
      : "The previous draft was prepared but has not been saved.",

    export_started: tr
      ? "JSON dışa aktarma başlatıldı."
      : "JSON export started.",
  };

  return (
    <div className="grid gap-3">
      {state.loading && (
        <p role="status" className={muted}>
          {tr
            ? "Değerlendirmeler yükleniyor..."
            : "Loading reviews..."}
        </p>
      )}

      {state.error && (
        <div
          role="alert"
          className="grid gap-3 rounded-[10px] border border-red-300 bg-red-50 p-3 text-sm text-red-800"
        >
          <strong>
            {tr
              ? "İşlem veya bağlantı hatası"
              : "Operation or connection error"}
          </strong>

          <p className="break-words">
            {state.error}
          </p>

          {state.needsRefresh && (
            <p>
              {tr
                ? "İşlemi yeniden göndermeden önce güncel kayıtları yükle."
                : "Reload current records before retrying the operation."}
            </p>
          )}

          <button
            type="button"
            className={button}
            disabled={state.loading || state.busy}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr
              ? "Yeniden yükle"
              : "Reload"}
          </button>
        </div>
      )}

      {!state.error && state.needsRefresh && (
        <div className={warning}>
          <p>
            {tr
              ? "Yeni işlem yapmadan önce kayıtları yenile."
              : "Refresh records before making another change."}
          </p>

          <button
            type="button"
            className={button}
            disabled={state.loading || state.busy}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr ? "Yenile" : "Refresh"}
          </button>
        </div>
      )}

      <div role="status" aria-live="polite">
        {state.busy ? (
          <p className={muted}>
            {tr
              ? "İşlem gerçekleştiriliyor..."
              : "Processing..."}
          </p>
        ) : state.notice && notices[state.notice] ? (
          <p className={information}>
            {notices[state.notice]}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// ============================================
// 9. HERKESE AÇIK YORUM KARTI
// ============================================

function PublicReviewCard({
  review,
}: {
  review: PublicTrustReview;
}) {
  const { tr, locale } = useReviewLabels();

  const summary = reviewSummary(
    review.scores,
    review.kind
  );

  return (
    <article className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h3 className="font-semibold">
            {tr
              ? "Öğrenci değerlendirmesi"
              : "Student review"}
          </h3>

          <small className={muted}>
            {formatSafetyTimestamp(
              review.publishedAt,
              locale
            )}
          </small>
        </div>

        <ReviewAverage
          average={summary.average}
        />
      </div>

      <ReviewScores
        kind={review.kind}
        scores={review.scores}
      />

      {review.comment ? (
        <p
          className="whitespace-pre-wrap break-words text-sm leading-7"
          dir="auto"
        >
          {review.comment}
        </p>
      ) : (
        <p className={muted}>
          {tr
            ? "Yazılı yorum eklenmemiş."
            : "No written comment provided."}
        </p>
      )}

      <p className="text-xs text-[var(--rooma-muted)]">
        {tr
          ? "Moderatör tarafından yayınlanmasına izin verilmiş değerlendirme."
          : "Review approved for publication by a moderator."}
      </p>
    </article>
  );
}

// ============================================
// 10. HERKESE AÇIK DEĞERLENDİRME PANELİ
// ============================================

export function PublicReviewsPanel({
  kind,
  targetId,
}: {
  kind: RentalReviewKind;
  targetId: string;
}) {
  const state = usePublicReviews(
    kind,
    targetId
  );

  const { locale, dir, tr, c } =
    useReviewLabels();

  const [visibleCount, setVisibleCount] =
    useState(5);

  return (
    <section
      className={panel}
      lang={locale}
      dir={dir}
      aria-busy={state.loading}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Star />

          {c[kind]}
        </h2>

        <button
          type="button"
          className={button}
          disabled={state.loading}
          onClick={state.refresh}
        >
          {tr ? "Yenile" : "Refresh"}
        </button>
      </header>

      <p className={`mt-3 ${muted}`}>
        {tr
          ? "Bu bölümde yalnızca moderasyon sürecinden geçmiş gerçek değerlendirmeler gösterilir."
          : "Only real reviews approved through moderation appear here."}
      </p>

      {state.loading && (
        <p className={`mt-4 ${muted}`} role="status">
          {tr
            ? "Yorumlar yükleniyor..."
            : "Loading reviews..."}
        </p>
      )}

      {state.error && (
        <div
          role="alert"
          className={`mt-4 ${warning}`}
        >
          <strong>
            {tr
              ? "Değerlendirmeler alınamadı."
              : "Reviews could not be loaded."}
          </strong>

          <p className="break-words">
            {state.error}
          </p>

          <button
            type="button"
            className={button}
            onClick={state.refresh}
          >
            {tr
              ? "Tekrar dene"
              : "Try again"}
          </button>
        </div>
      )}

      {!state.loading &&
        !state.error &&
        !state.summaryCountMatches && (
          <div className={`mt-4 ${warning}`}>
            <p>
              {tr
                ? "Değerlendirmeler güncelleniyor olabilir. Güncel puan özeti için yeniden yükle."
                : "Reviews may be changing. Reload the current rating summary."}
            </p>

            <button
              type="button"
              className={button}
              onClick={state.refresh}
            >
              {tr ? "Yenile" : "Refresh"}
            </button>
          </div>
        )}

      {!state.loading &&
        !state.error &&
        state.summaryCountMatches &&
        state.count === 0 && (
          <div className={`mt-4 ${information}`}>
            <strong>{c.noReviews}</strong>

            <p className={muted}>
              {tr
                ? "Henüz yayınlanmış değerlendirme bulunmadığı için genel puan oluşturulmadı."
                : "No overall rating is available because no reviews have been published."}
            </p>
          </div>
        )}

      {!state.loading &&
        !state.error &&
        state.summaryCountMatches &&
        state.count > 0 && (
          <div className="mt-5 grid gap-5">
            <div className={information}>
              <ReviewAverage
                average={state.average}
                count={state.count}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {state.categoryAverages.map((item) => (
                <ScoreBar
                  key={item.category}
                  label={c[item.category]}
                  score={item.average}
                  count={item.count}
                />
              ))}
            </div>

            <p className={muted}>
              {tr
                ? "Puanlanmamış kategoriler ortalamaya dahil edilmez. Her değerlendirme genel puana eşit ağırlıkta katılır."
                : "Unrated categories are excluded. Each review contributes equally to the overall rating."}
            </p>

            <div className="grid gap-3">
              {state.reviews
                .slice(0, visibleCount)
                .map((review) => (
                  <PublicReviewCard
                    key={review.id}
                    review={review}
                  />
                ))}
            </div>

            {state.reviews.length > visibleCount && (
              <button
                type="button"
                className={button}
                onClick={() =>
                  setVisibleCount(
                    (previous) => previous + 5
                  )
                }
              >
                {tr
                  ? "Daha fazla değerlendirme göster"
                  : "Show more reviews"}
              </button>
            )}
          </div>
        )}
    </section>
  );
}

// ============================================
// 11. İLAN KARTI İÇİN KÜÇÜK PUAN ÖZETİ
// ============================================

export function CloudReviewRating({
  roomId,
}: {
  roomId: string;
}) {
  const state = usePublicReviews(
    "room",
    roomId
  );

  const { locale, tr } = useReviewLabels();

  if (
    state.loading ||
    state.error ||
    !state.summaryCountMatches
  ) {
    return null;
  }

  if (
    state.count === 0 ||
    state.average === null
  ) {
    return (
      <span className="text-xs text-[var(--rooma-muted)]">
        {tr
          ? "Henüz değerlendirme yok"
          : "No reviews yet"}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sm">
      <span className="text-[var(--rooma-link)]">
        <Star filled size={17} />
      </span>

      <strong className="tabular-nums">
        {formatReviewAverage(
          state.average,
          locale
        )}
      </strong>

      <span className="text-xs text-[var(--rooma-muted)]">
        ({state.count})
      </span>
    </span>
  );
}

// ============================================
// 12. GERÇEK YILDIZ PUANLAMA FORMU
// ============================================

function CloudReviewEditor({
  state,
}: {
  state: Controller;
}) {
  const { locale, tr, c } =
    useReviewLabels();

  const draft = state.draft;

  const review = state.selectedReview;

  const [confirmed, setConfirmed] =
    useState(false);

  if (!draft) {
    return null;
  }

  if (!review || state.draftConflict) {
    return (
      <section className={card}>
        <div className={warning} role="alert">
          <strong>
            {tr
              ? "Değerlendirme sürümü değişti."
              : "The review revision changed."}
          </strong>

          <p>
            {tr
              ? "Başka bir cihazda yapılan değişiklikler nedeniyle mevcut taslağın üzerine otomatik olarak yazılmadı."
              : "The current draft has not been overwritten by changes made on another device."}
          </p>
        </div>

        <label className="grid gap-2 text-sm">
          {tr
            ? "Kaydedilmemiş yorumun"
            : "Your unsaved comment"}

          <textarea
            className={field}
            value={draft.comment}
            rows={4}
            readOnly
            dir="auto"
          />
        </label>

        {Object.keys(draft.scores).length > 0 && (
          <pre className="overflow-auto rounded-lg bg-[var(--rooma-raised)] p-3 text-xs">
            {JSON.stringify(
              draft.scores,
              null,
              2
            )}
          </pre>
        )}

        <button
          type="button"
          className={button}
          disabled={!state.canEdit}
          onClick={() => {
            const accepted = window.confirm(
              tr
                ? "Kaydedilmemiş değişiklikler bırakılıp güncel sürüm açılsın mı?"
                : "Discard unsaved changes and open the current revision?"
            );

            if (state.resetDraft(accepted)) {
              setConfirmed(false);
            }
          }}
        >
          {tr
            ? "Güncel sürümden devam et"
            : "Continue from current revision"}
        </button>

        <button
          type="button"
          className={button}
          disabled={state.busy || state.loading}
          onClick={() => {
            state.discardDraft(
              window.confirm(
                tr
                  ? "Kaydedilmemiş taslak kapatılsın mı?"
                  : "Discard the unsaved draft?"
              )
            );
          }}
        >
          {c.cancel}
        </button>
      </section>
    );
  }

  async function save() {
    if (!state.draftValid) return;

    const success =
      await state.saveDraft();

    if (success) {
      setConfirmed(false);
    }
  }

  async function submit() {
    if (
      !confirmed ||
      !state.draftCanSubmit
    ) {
      return;
    }

    const accepted = window.confirm(
      tr
        ? "Değerlendirmen kaydedilip moderatör incelemesine gönderilsin mi? Onaylanırsa yorumun herkese açık olabilir."
        : "Save and submit your review for moderation? If approved, your review may become publicly visible."
    );

    if (!accepted) return;

    const success =
      await state.saveAndSubmitDraft(true);

    if (success) {
      setConfirmed(false);
    }
  }

  return (
    <section className={card}>
      <header>
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <Star />

          {c[review.kind]}
        </h3>

        <p className={`mt-2 ${muted}`}>
          {tr
            ? "Konaklama deneyimini kriterlere göre değerlendir. Puanlamak istemediğin kategorileri atlayabilirsin."
            : "Rate your accommodation experience. You may skip categories you do not wish to rate."}
        </p>
      </header>

      <fieldset
        className="grid min-w-0 gap-4 border-0 p-0"
        disabled={!state.canEdit}
      >
        {state.draftCategories.map((category) => {
          const score =
            draft.scores[category] ?? 0;

          return (
            <fieldset
              key={category}
              className="min-w-0 border-b border-[var(--rooma-line)] pb-3"
            >
              <legend className="text-sm font-semibold">
                {c[category]}
              </legend>

              <div
                role="group"
                aria-label={c[category]}
                className="mt-2 flex flex-wrap items-center gap-1"
              >
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${c[category]}: ${value}/5`}
                    aria-pressed={score === value}
                    className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[8px] hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-1"
                    style={{
                      color:
                        score >= value
                          ? "var(--rooma-link)"
                          : "var(--rooma-muted)",
                    }}
                    onClick={() => {
                      state.toggleScore(
                        category,
                        value
                      );

                      setConfirmed(false);
                    }}
                  >
                    <Star
                      filled={score >= value}
                    />
                  </button>
                ))}

                <bdi className="px-2 text-xs tabular-nums">
                  {score > 0
                    ? `${score}/5`
                    : "—"}
                </bdi>

                <button
                  type="button"
                  className={`${button} !min-h-9 text-xs`}
                  aria-pressed={score === 0}
                  onClick={() => {
                    state.setScore(
                      category,
                      0
                    );

                    setConfirmed(false);
                  }}
                >
                  {c.skip}
                </button>
              </div>
            </fieldset>
          );
        })}

        <div className={information}>
          <span className={muted}>
            {c.period}
          </span>

          <strong>
            <bdi>{review.period || "—"}</bdi>
          </strong>

          <p className={muted}>
            {tr
              ? "Konaklama dönemi kiralama kaydından alınmıştır."
              : "The accommodation period comes from the rental record."}
          </p>
        </div>

        <label className="grid gap-2 text-sm font-semibold">
          {c.comment}

          <textarea
            className={field}
            rows={5}
            maxLength={1500}
            dir="auto"
            value={draft.comment}
            placeholder={
              tr
                ? "Konaklama deneyimini anlat..."
                : "Describe your accommodation experience..."
            }
            onChange={(event) => {
              state.setComment(
                event.target.value
              );

              setConfirmed(false);
            }}
          />

          <span className="text-end text-xs font-normal">
            {draft.comment.length} / 1500
          </span>
        </label>

        <p className={muted}>
          {tr
            ? "Yorumunda kimlik bilgisi, telefon numarası, özel adres veya ödeme bilgisi paylaşma."
            : "Do not include identity information, phone numbers, private addresses or payment details in your review."}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[var(--rooma-raised)] p-4">
          <div className="grid gap-1">
            <span className={muted}>
              {c.score}
            </span>

            <span className="text-xs">
              {state.draftSummary.count}
              {" / "}
              {state.draftCategories.length}
              {" "}
              {tr
                ? "kategori puanlandı"
                : "categories rated"}
            </span>
          </div>

          <strong className="text-2xl tabular-nums">
            <bdi>
              {formatReviewAverage(
                state.draftSummary.average,
                locale
              )}

              {" / 5"}
            </bdi>
          </strong>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={button}
            disabled={!state.draftValid}
            onClick={() => {
              void save();
            }}
          >
            <RoomaIcon name="check" size={17} />

            {state.saving
              ? tr
                ? "Kaydediliyor..."
                : "Saving..."
              : tr
                ? "Taslağı kaydet"
                : "Save draft"}
          </button>

          <button
            type="button"
            className={button}
            onClick={() => {
              const accepted =
                !state.draftDirty ||
                window.confirm(
                  tr
                    ? "Kaydedilmemiş değişiklikler bırakılıp taslak kapatılsın mı?"
                    : "Discard unsaved changes and close the draft?"
                );

              state.discardDraft(accepted);
            }}
          >
            {c.cancel}
          </button>
        </div>

        {state.draftDirty && (
          <p className={muted}>
            {tr
              ? "Henüz kaydedilmemiş değişikliklerin bulunuyor."
              : "You have unsaved changes."}
          </p>
        )}

        <div className="grid gap-3 border-t border-[var(--rooma-line)] pt-4">
          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--rooma-focus)]"
              checked={confirmed}
              onChange={(event) =>
                setConfirmed(
                  event.target.checked
                )
              }
            />

            <span>
              {tr
                ? "Değerlendirmemin kendi deneyimimi yansıttığını, moderasyona gönderilmesini ve onaylanması durumunda yayınlanmasını kabul ediyorum."
                : "I confirm that this review reflects my own experience and agree to moderation and publication if approved."}
            </span>
          </label>

          <button
            type="button"
            className={primary}
            disabled={
              !confirmed ||
              !state.draftCanSubmit
            }
            onClick={() => {
              void submit();
            }}
          >
            {state.submitting
              ? tr
                ? "Gönderiliyor..."
                : "Submitting..."
              : tr
                ? "Kaydet ve incelemeye gönder"
                : "Save and submit for review"}
          </button>

          {!state.draftSummary.count && (
            <p className={muted}>
              {tr
                ? "İncelemeye göndermek için en az bir kategoriye puan ver."
                : "Rate at least one category before submitting."}
            </p>
          )}
        </div>
      </fieldset>
    </section>
  );
}

// ============================================
// 13. DEĞERLENDİRMEYE UYGUN KONAKLAMA
// ============================================

function ReviewOpportunityCard({
  state,
  opportunity,
  onlyKind,
}: {
  state: Controller;
  opportunity: ReviewOpportunity;
  onlyKind?: RentalReviewKind;
}) {
  const { tr, c, locale } =
    useReviewLabels();

  const { rental } = opportunity;

  const kinds: RentalReviewKind[] =
    onlyKind
      ? [onlyKind]
      : ["room", "host"];

  function confirmReplacement(): boolean {
    return (
      !state.draft ||
      !state.draftDirty ||
      window.confirm(
        tr
          ? "Açık değerlendirme taslağındaki kaydedilmemiş değişiklikler bırakılacak. Devam edilsin mi?"
          : "Unsaved changes in the current review draft will be discarded. Continue?"
      )
    );
  }

  async function create(
    kind: RentalReviewKind
  ) {
    if (
      !state.canCreate(
        rental.rentalRequestId,
        kind
      )
    ) {
      return;
    }

    if (!confirmReplacement()) {
      return;
    }

    if (
      !window.confirm(
        tr
          ? "Bu konaklama için değerlendirme taslağı oluşturulsun mu?"
          : "Create a review draft for this accommodation?"
      )
    ) {
      return;
    }

    await state.createReview(
      rental.rentalRequestId,
      kind,
      true,
      Boolean(state.draft)
    );
  }

  return (
    <article className={card}>
      <h3
        className="font-semibold break-words"
        dir="auto"
      >
        {rental.roomTitle}
      </h3>

      <p className={muted}>
        <bdi>
          {rental.arrivalDate}
          {" – "}
          {rental.departureDate}
        </bdi>
      </p>

      <p className={muted}>
        {tr
          ? "Kabul edilmiş kiralama başvurusunun konaklama bitiş tarihine ulaşıldı."
          : "The accepted rental application's departure date has been reached."}
      </p>

      <div className="grid gap-3">
        {kinds.map((kind) => {
          const existing =
            kind === "room"
              ? opportunity.roomReview
              : opportunity.hostReview;

          return (
            <div
              key={kind}
              className="grid gap-2 rounded-[10px] border border-[var(--rooma-line)] p-3"
            >
              <strong className="text-sm">
                {c[kind]}
              </strong>

              {existing ? (
                <>
                  <p className={muted}>
                    {reviewStatusLabel(
                      existing.status,
                      locale
                    )}
                  </p>

                  {state.canEditItem(existing) && (
                    <button
                      type="button"
                      className={button}
                      onClick={() => {
                        if (
                          state.draft?.reviewId ===
                          existing.id
                        ) {
                          return;
                        }

                        if (!confirmReplacement()) {
                          return;
                        }

                        state.beginEdit(
                          existing.id,
                          Boolean(state.draft)
                        );
                      }}
                    >
                      {c.edit}
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className={primary}
                  disabled={
                    !state.canCreate(
                      rental.rentalRequestId,
                      kind
                    )
                  }
                  onClick={() => {
                    void create(kind);
                  }}
                >
                  {tr
                    ? "Değerlendirme oluştur"
                    : "Create review"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <Link
        href={`/rooms/${encodeURIComponent(
          rental.roomId
        )}`}
        className="justify-self-start text-sm font-semibold text-[var(--rooma-link)] underline"
      >
        {tr
          ? "İlanı görüntüle"
          : "View listing"}
      </Link>
    </article>
  );
}

// ============================================
// 14. KULLANICININ DEĞERLENDİRME KARTI
// ============================================

function MyReviewCard({
  state,
  review,
}: {
  state: Controller;
  review: CloudReview;
}) {
  const { tr, c, locale } =
    useReviewLabels();

  const summary = reviewSummary(
    review.scores,
    review.kind
  );

  const rental = state.eligibleRentals.find(
    (item) =>
      item.rentalRequestId ===
      review.rentalRequestId
  );

  function confirmReplacement(): boolean {
    return (
      !state.draft ||
      !state.draftDirty ||
      window.confirm(
        tr
          ? "Mevcut kaydedilmemiş taslak değiştirilsin mi?"
          : "Replace the current unsaved draft?"
      )
    );
  }

  function edit() {
    if (!state.canEditItem(review)) {
      return;
    }

    if (
      state.draft?.reviewId === review.id
    ) {
      return;
    }

    if (!confirmReplacement()) {
      return;
    }

    state.beginEdit(
      review.id,
      Boolean(state.draft)
    );
  }

  async function submit() {
    if (!state.canSubmitItem(review)) {
      return;
    }

    const confirmed = window.confirm(
      tr
        ? "Kaydedilmiş değerlendirmen incelemeye gönderilsin mi? Onaylanırsa herkese açık olabilir."
        : "Submit your saved review for moderation? It may become public if approved."
    );

    if (!confirmed) return;

    await state.submitReview(
      review.id,
      review.revision,
      true
    );
  }

  async function withdraw() {
    if (!state.canWithdrawItem(review)) {
      return;
    }

    if (
      state.draft?.reviewId === review.id &&
      state.draftDirty
    ) {
      window.alert(
        tr
          ? "Önce açık taslağı kaydet veya kapat."
          : "Save or close the current draft first."
      );

      return;
    }

    const confirmed = window.confirm(
      tr
        ? "Değerlendirmen geri çekilsin mi? Yayınlanmışsa herkese açık görünümden kaldırılacaktır. Önceki sürümler korunur."
        : "Withdraw your review? If published, it will be removed from public view. Previous revisions will be retained."
    );

    if (!confirmed) return;

    await state.withdrawReview(
      review.id,
      review.revision,
      true
    );
  }

  async function reopen() {
    if (!state.canReopenItem(review)) {
      return;
    }

    if (!confirmReplacement()) return;

    const confirmed = window.confirm(
      tr
        ? "Değerlendirmen yeniden taslak olarak açılsın mı?"
        : "Reopen your review as a draft?"
    );

    if (!confirmed) return;

    await state.reopenReview(
      review.id,
      review.revision,
      true,
      Boolean(state.draft)
    );
  }

  return (
    <article className={card}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h3 className="font-semibold">
            {c[review.kind]}
          </h3>

          <span className="w-fit rounded-full border border-[var(--rooma-line)] bg-[var(--rooma-raised)] px-3 py-1 text-xs font-semibold">
            {reviewStatusLabel(
              review.status,
              locale
            )}
          </span>
        </div>

        <ReviewAverage
          average={summary.average}
        />
      </header>

      {rental && (
        <p
          className="break-words text-sm font-semibold"
          dir="auto"
        >
          {rental.roomTitle}
        </p>
      )}

      {review.period && (
        <p className={muted}>
          <bdi>{review.period}</bdi>
        </p>
      )}

      <ReviewScores
        kind={review.kind}
        scores={review.scores}
      />

      {review.comment && (
        <div className={information}>
          <strong>{c.comment}</strong>

          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {review.comment}
          </p>
        </div>
      )}

      {review.moderatorNote && (
        <div className={information}>
          <strong>
            {tr
              ? "Moderatör açıklaması"
              : "Moderator response"}
          </strong>

          <p
            dir="auto"
            className="whitespace-pre-wrap break-words"
          >
            {review.moderatorNote}
          </p>
        </div>
      )}

      {review.status === "pending" && (
        <p className={muted}>
          {tr
            ? "Değerlendirmen inceleme bekliyor. Henüz herkese açık değil."
            : "Your review is awaiting moderation and is not publicly visible."}
        </p>
      )}

      {review.status === "published" && (
        <p className={muted}>
          {tr
            ? "Değerlendirmen yayınlandı."
            : "Your review has been published."}

          {" · "}

          {formatSafetyTimestamp(
            review.publishedAt,
            locale
          )}
        </p>
      )}

      <small className={muted}>
        {tr
          ? "Son güncelleme"
          : "Last updated"}

        {": "}

        {formatSafetyTimestamp(
          review.updatedAt,
          locale
        )}

        {" · "}

        {tr ? "Sürüm" : "Revision"}
        {" "}
        {review.revision}
      </small>

      <div className="flex flex-wrap gap-2">
        {state.canEditItem(review) && (
          <button
            type="button"
            className={button}
            onClick={edit}
          >
            <RoomaIcon name="edit" size={17} />

            {c.edit}
          </button>
        )}

        {state.canSubmitItem(review) && (
          <button
            type="button"
            className={primary}
            onClick={() => {
              void submit();
            }}
          >
            {tr
              ? "İncelemeye gönder"
              : "Submit for moderation"}
          </button>
        )}

        {state.canWithdrawItem(review) && (
          <button
            type="button"
            className={button}
            onClick={() => {
              void withdraw();
            }}
          >
            {tr
              ? "Geri çek"
              : "Withdraw"}
          </button>
        )}

        {state.canReopenItem(review) && (
          <button
            type="button"
            className={button}
            onClick={() => {
              void reopen();
            }}
          >
            {tr
              ? "Yeniden taslak oluştur"
              : "Reopen draft"}
          </button>
        )}

        <button
          type="button"
          className={button}
          disabled={
            state.loading ||
            state.busy
          }
          onClick={() => {
            void state.loadHistory(
              review.id
            );
          }}
        >
          {tr ? "Geçmiş" : "History"}
        </button>

        <button
          type="button"
          className={button}
          disabled={
            state.loading ||
            state.busy
          }
          onClick={() => {
            void state.exportReview(
              review.id
            );
          }}
        >
          {tr
            ? "JSON dışa aktar"
            : "Export JSON"}
        </button>
      </div>
    </article>
  );
}

// ============================================
// 15. DEĞERLENDİRME DEĞİŞİKLİK GEÇMİŞİ
// ============================================

export function CloudReviewHistoryPanel({
  state,
}: {
  state: Controller;
}) {
  const { tr, c, locale } =
    useReviewLabels();

  if (!state.historyReviewId) {
    return null;
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">
          {tr
            ? "Değerlendirme geçmişi"
            : "Review history"}
        </h3>

        <button
          type="button"
          className={button}
          disabled={state.busy}
          onClick={state.clearHistory}
        >
          {tr ? "Kapat" : "Close"}
        </button>
      </div>

      {state.loadingHistory && (
        <p className={muted} role="status">
          {tr
            ? "Geçmiş yükleniyor..."
            : "Loading history..."}
        </p>
      )}

      {state.historyLoaded &&
        state.history.length === 0 && (
          <p className={muted}>
            {tr
              ? "Önceki değerlendirme sürümü bulunmuyor."
              : "No previous review revisions."}
          </p>
        )}

      {state.history.map((entry) => {
        const previous = entry.snapshot;

        const summary = reviewSummary(
          previous.scores,
          previous.kind
        );

        return (
          <details
            key={entry.id}
            className="rounded-[10px] border border-[var(--rooma-line)] p-3"
          >
            <summary className="cursor-pointer text-sm font-semibold">
              {tr ? "Sürüm" : "Revision"}
              {" "}
              {entry.revision}

              {" · "}

              {reviewStatusLabel(
                previous.status,
                locale
              )}
            </summary>

            <div className="mt-4 grid gap-3">
              <p className={muted}>
                {formatSafetyTimestamp(
                  entry.createdAt,
                  locale
                )}
              </p>

              <ReviewAverage
                average={summary.average}
              />

              <ReviewScores
                kind={previous.kind}
                scores={previous.scores}
              />

              {previous.comment && (
                <div className={information}>
                  <strong>{c.comment}</strong>

                  <p
                    dir="auto"
                    className="whitespace-pre-wrap break-words"
                  >
                    {previous.comment}
                  </p>
                </div>
              )}

              {previous.moderatorNote && (
                <div className={information}>
                  <strong>
                    {tr
                      ? "Önceki moderatör açıklaması"
                      : "Previous moderator response"}
                  </strong>

                  <p
                    dir="auto"
                    className="whitespace-pre-wrap break-words"
                  >
                    {previous.moderatorNote}
                  </p>
                </div>
              )}
            </div>
          </details>
        );
      })}
    </section>
  );
}

// ============================================
// 16. HESAP DEĞERLENDİRME ÇALIŞMA ALANI
// ============================================

function ReviewDashboardWorkspace({
  state,
  roomId,
  hostId,
  kind,
}: DashboardProps & {
  state: Controller;
}) {
  const { tr, locale } = useReviewLabels();

  const [filter, setFilter] =
    useState<ReviewFilter>("all");

  const opportunities =
    state.opportunities.filter((entry) => {
      if (
        roomId &&
        entry.rental.roomId !== roomId
      ) {
        return false;
      }

      if (
        hostId &&
        entry.rental.hostId !== hostId
      ) {
        return false;
      }

      return true;
    });

  const matchingReviews =
    state.reviews.filter((review) => {
      if (kind && review.kind !== kind) {
        return false;
      }

      if (roomId && review.roomId !== roomId) {
        return false;
      }

      if (
        hostId &&
        review.targetUserId !== hostId
      ) {
        return false;
      }

      return true;
    });

  const reviews =
    filter === "all"
      ? matchingReviews
      : matchingReviews.filter(
          (review) =>
            review.status === filter
        );

  return (
    <div className="grid min-w-0 gap-6">
      <section className="grid gap-3">
        <h3 className="text-lg font-semibold">
          {tr
            ? "Değerlendirebileceğin konaklamalar"
            : "Accommodation eligible for review"}
        </h3>

        {!state.loading &&
          !state.error &&
          opportunities.length === 0 && (
            <div className={information}>
              <p>
                {tr
                  ? "Henüz değerlendirmeye uygun bir konaklama kaydı bulunmuyor."
                  : "No accommodation record is currently eligible for review."}
              </p>

              <p className={muted}>
                {tr
                  ? "Oda ve ilan sahibi değerlendirmeleri, kabul edilmiş kiralama başvurusunun bitiş tarihine ulaşıldığında oluşturulabilir."
                  : "Room and host reviews become available after the departure date of an accepted rental application is reached."}
              </p>
            </div>
          )}

        <div className="grid gap-3 lg:grid-cols-2">
          {opportunities.map((entry) => (
            <ReviewOpportunityCard
              key={entry.rental.rentalRequestId}
              state={state}
              opportunity={entry}
              onlyKind={kind}
            />
          ))}
        </div>
      </section>

      {state.draft && (
        <CloudReviewEditor
          key={`${state.draft.reviewId}:${state.draft.revision}`}
          state={state}
        />
      )}

      <section className="grid gap-4">
        <h3 className="text-lg font-semibold">
          {tr
            ? "Değerlendirmelerim"
            : "My reviews"}

          {" · "}

          {matchingReviews.length}
        </h3>

        <label className="grid gap-2 text-sm font-semibold">
          {tr
            ? "Değerlendirme durumuna göre filtrele"
            : "Filter by review status"}

          <select
            className={field}
            value={filter}
            onChange={(event) => {
              const value =
                event.target.value;

              if (value === "all") {
                setFilter("all");
                return;
              }

              const status = statuses.find(
                (item) => item === value
              );

              if (status) {
                setFilter(status);
              }
            }}
          >
            <option value="all">
              {tr ? "Tümü" : "All"}
            </option>

            {statuses.map((status) => (
              <option
                key={status}
                value={status}
              >
                {reviewStatusLabel(
                  status,
                  locale
                )}
              </option>
            ))}
          </select>
        </label>

        {!state.loading &&
          !state.error &&
          reviews.length === 0 && (
            <p className={muted}>
              {tr
                ? "Bu filtreye uygun değerlendirme bulunmuyor."
                : "No reviews match this filter."}
            </p>
          )}

        <div className="grid gap-4 lg:grid-cols-2">
          {reviews.map((review) => (
            <MyReviewCard
              key={review.id}
              state={state}
              review={review}
            />
          ))}
        </div>
      </section>

      <CloudReviewHistoryPanel
        state={state}
      />
    </div>
  );
}

// ============================================
// 17. ANA DEĞERLENDİRME DASHBOARD
// ============================================

export function CloudReviewsDashboard(
  props: DashboardProps
) {
  const state = useReviews();

  const { tr, locale, dir } =
    useReviewLabels();

  const filtered =
    Boolean(
      props.roomId ||
      props.hostId ||
      props.kind
    );

  return (
    <section
      id={
        filtered
          ? undefined
          : "my-reviews"
      }
      className={`${panel} grid gap-5 scroll-mt-24`}
      lang={locale}
      dir={dir}
      aria-busy={
        state.loading ||
        state.busy
      }
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Star />

          {tr
            ? "Değerlendirme merkezi"
            : "Review center"}
        </h2>

        {state.authenticated && (
          <button
            type="button"
            className={button}
            disabled={
              state.loading ||
              state.busy
            }
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr ? "Yenile" : "Refresh"}
          </button>
        )}
      </header>

      <p className={muted}>
        {tr
          ? "Konaklama deneyimlerini değerlendir, taslaklarını yönet ve yorumlarının yayınlanma durumunu takip et."
          : "Review your accommodation experiences, manage drafts and track publication status."}
      </p>

      {state.mode === "guest" && (
        <div className="grid gap-3">
          <p className={muted}>
            {tr
              ? "Değerlendirme oluşturmak ve kendi yorumlarını yönetmek için giriş yap."
              : "Sign in to create reviews and manage your own comments."}
          </p>

          <Link
            href="/login"
            className={primary}
          >
            {tr ? "Giriş yap" : "Sign in"}
          </Link>
        </div>
      )}

      {state.authenticated &&
        !filtered && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              {
                label: tr
                  ? "Toplam"
                  : "Total",

                count: state.counts.total,
              },
              {
                label: tr
                  ? "Taslak"
                  : "Draft",

                count: state.counts.draft,
              },
              {
                label: tr
                  ? "Bekleyen"
                  : "Pending",

                count: state.counts.pending,
              },
              {
                label: tr
                  ? "Yayınlanan"
                  : "Published",

                count: state.counts.published,
              },
              {
                label: tr
                  ? "Reddedilen"
                  : "Rejected",

                count: state.counts.rejected,
              },
            ].map((item) => (
              <div
                key={item.label}
                className={card}
              >
                <small className={muted}>
                  {item.label}
                </small>

                <strong className="text-2xl tabular-nums">
                  {item.count}
                </strong>
              </div>
            ))}
          </div>
        )}

      <ReviewFeedback state={state} />

      {state.authenticated && (
        <ReviewDashboardWorkspace
          key={JSON.stringify([
            state.userId,
            props.roomId,
            props.hostId,
            props.kind,
          ])}
          state={state}
          {...props}
        />
      )}
    </section>
  );
}

// ============================================
// 18. GERÇEK VE DEMO DEĞERLENDİRME AYRIMI
// ============================================

export default function CloudReviewPanel({
  kind,
  targetId,
  demoId,
}: CloudReviewPanelProps) {
  const { tr, c } = useReviewLabels();

  // Orijinal demo değerlendirmeleri
  // ve localStorage kayıtları korunur.

  if (demoId !== undefined) {
    return (
      <ReviewPanel
        kind={kind}
        id={demoId}
      />
    );
  }

  if (kind === "roommate") {
    return (
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Star />

          {c.roommate}
        </h2>

        <p className={`mt-3 ${muted}`}>
          {tr
            ? "Gerçek ev arkadaşı değerlendirmeleri, ortak konaklama ilişkisinin doğrulanması tamamlandıktan sonra etkinleştirilecektir."
            : "Real roommate reviews require verified shared accommodation relationships before they can be enabled."}
        </p>
      </section>
    );
  }

  if (!targetId) {
    return (
      <section className={panel}>
        <h2 className="text-lg font-semibold">
          {c[kind]}
        </h2>

        <p className={`mt-3 ${muted}`}>
          {tr
            ? "Değerlendirme hedefi bulunamadı."
            : "Review target unavailable."}
        </p>
      </section>
    );
  }

  return (
    <div
      key={`${kind}:${targetId}`}
      className="grid min-w-0 gap-4"
    >
      <PublicReviewsPanel
        kind={kind}
        targetId={targetId}
      />

      <CloudReviewsDashboard
        kind={kind}
        roomId={
          kind === "room"
            ? targetId
            : undefined
        }
        hostId={
          kind === "host"
            ? targetId
            : undefined
        }
      />
    </div>
  );
}

// ============================================
// 19. ODA VE İLAN SAHİBİ DEĞERLENDİRMELERİ
// ============================================

export function CloudRoomReviews({
  roomId,
  hostId,
  demoId,
}: {
  roomId?: string;
  hostId?: string;
  demoId?: number;
}) {
  if (demoId !== undefined) {
    return (
      <RoomReviews id={demoId} />
    );
  }

  if (!roomId) {
    return null;
  }

  return (
    <RealRoomReviews
      key={`${roomId}:${hostId ?? ""}`}
      roomId={roomId}
      hostId={hostId}
    />
  );
}

function RealRoomReviews({
  roomId,
  hostId,
}: {
  roomId: string;
  hostId?: string;
}) {
  const { c, tr } = useReviewLabels();

  const [kind, setKind] =
    useState<RentalReviewKind>("room");

  const targetId =
    kind === "room"
      ? roomId
      : hostId;

  return (
    <section className="grid min-w-0 gap-4">
      <nav
        aria-label={
          tr
            ? "Değerlendirme kategorileri"
            : "Review categories"
        }
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={kind === "room"}
          className={`${button} ${
            kind === "room"
              ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
              : ""
          }`}
          onClick={() => {
            if (kind === "room") return;

            if (
              window.confirm(
                tr
                  ? "Oda değerlendirmesine geçilsin mi? Kaydedilmemiş form değişiklikleri kaybolabilir."
                  : "Switch to room reviews? Unsaved form changes may be lost."
              )
            ) {
              setKind("room");
            }
          }}
        >
          {c.room}
        </button>

        {hostId && (
          <button
            type="button"
            aria-pressed={kind === "host"}
            className={`${button} ${
              kind === "host"
                ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                : ""
            }`}
            onClick={() => {
              if (kind === "host") return;

              if (
                window.confirm(
                  tr
                    ? "İlan sahibi değerlendirmesine geçilsin mi? Kaydedilmemiş form değişiklikleri kaybolabilir."
                    : "Switch to host reviews? Unsaved form changes may be lost."
                )
              ) {
                setKind("host");
              }
            }}
          >
            {c.host}
          </button>
        )}
      </nav>

      {targetId && (
        <CloudReviewPanel
          kind={kind}
          targetId={targetId}
        />
      )}
    </section>
  );
}
