
"use client";

import { useState } from "react";
import Link from "next/link";

import { useLanguage } from "@/lib/useLanguage";

import {
  reviewCategories,
  reviewSummary,
} from "@/lib/trustPlan";

import {
  formatSafetyTimestamp,
  type CloudSafetyReport,
  type CloudRoomVerification,
  type ModerationStatus,
  type VerificationDecision,
} from "@/lib/supabase/trust";

import {
  formatReviewAverage,
  reviewStatusLabel,
  type CloudReview,
  type ReviewDecision,
} from "@/lib/supabase/reviews";

import { useTrust } from "@/lib/useTrust";
import { useReviews } from "@/lib/useReviews";

// ============================================
// 1. BİLEŞEN MODELLERİ
// ============================================

type TrustController = ReturnType<typeof useTrust>;
type ReviewController = ReturnType<typeof useReviews>;

type ModerationTab =
  | "reports"
  | "verifications"
  | "reviews";

type LanguageProps = {
  tr: boolean;
  locale: string;
};

type DecisionOption<T extends string> = {
  value: T;
  label: string;
  enabled: boolean;
};

// ============================================
// 2. ROOMA TASARIM SINIFLARI
// ============================================

const panel =
  "min-w-0 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 sm:p-6";

const card =
  "grid min-w-0 gap-4 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4";

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-3 py-2 text-sm font-semibold hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const primary =
  button +
  " bg-[var(--rooma-lime)] text-[var(--rooma-on-accent)]";

const field =
  "w-full min-w-0 rounded-[10px] border border-[var(--rooma-control)] bg-[var(--rooma-canvas)] px-3 py-3 text-sm text-[var(--rooma-ink)]";

const muted =
  "text-sm leading-relaxed text-[var(--rooma-muted)]";

const information =
  "grid gap-2 rounded-[10px] bg-[var(--rooma-raised)] p-3 text-sm leading-relaxed";

const warning =
  "grid gap-2 rounded-[10px] border border-amber-500/40 p-3 text-sm leading-relaxed";

const statusPill =
  "inline-flex w-fit rounded-full border border-[var(--rooma-line)] bg-[var(--rooma-raised)] px-3 py-1 text-xs font-semibold";

// ============================================
// 3. YÖNETİM SİMGESİ
// ============================================

function ShieldIcon({
  size = 26,
}: {
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

// ============================================
// 4. DURUM VE KATEGORİ ETİKETLERİ
// ============================================

function statusLabel(
  status: string,
  tr: boolean
): string {
  const labels: Record<
    string,
    [string, string]
  > = {
    pending: [
      "İnceleme bekliyor",
      "Pending review",
    ],
    reviewing: [
      "İnceleniyor",
      "Reviewing",
    ],
    resolved: [
      "Sonuçlandırıldı",
      "Resolved",
    ],
    dismissed: [
      "Reddedildi",
      "Dismissed",
    ],
    withdrawn: [
      "Geri çekildi",
      "Withdrawn",
    ],
    unverified: [
      "Doğrulanmamış",
      "Unverified",
    ],
    verified: [
      "Doğrulanmış",
      "Verified",
    ],
    rejected: [
      "Reddedildi",
      "Rejected",
    ],
    revoked: [
      "Doğrulama kaldırıldı",
      "Revoked",
    ],
    draft: [
      "Taslak",
      "Draft",
    ],
    published: [
      "Yayınlandı",
      "Published",
    ],
  };

  return labels[status]?.[tr ? 0 : 1] ?? status;
}

function reasonLabel(
  reason: string,
  tr: boolean
): string {
  const labels: Record<
    string,
    [string, string]
  > = {
    fraud: [
      "Dolandırıcılık",
      "Fraud",
    ],
    accuracy: [
      "Yanlış veya yanıltıcı bilgi",
      "Misleading information",
    ],
    harassment: [
      "Taciz",
      "Harassment",
    ],
    privacy: [
      "Gizlilik ihlali",
      "Privacy violation",
    ],
    other: [
      "Diğer",
      "Other",
    ],
  };

  return labels[reason]?.[tr ? 0 : 1] ?? reason;
}

function kindLabel(
  kind: string,
  tr: boolean
): string {
  const labels: Record<
    string,
    [string, string]
  > = {
    room: [
      "İlan",
      "Listing",
    ],
    user: [
      "Kullanıcı",
      "User",
    ],
    general: [
      "Genel güvenlik",
      "General safety",
    ],
    roommate: [
      "Ev arkadaşı",
      "Roommate",
    ],
    host: [
      "İlan sahibi",
      "Host",
    ],
  };

  return labels[kind]?.[tr ? 0 : 1] ?? kind;
}

function categoryLabel(
  category: string,
  tr: boolean
): string {
  const labels: Record<
    string,
    [string, string]
  > = {
    light: ["Doğal ışık", "Natural light"],
    noise: ["Sessizlik", "Quietness"],
    clean: ["Temizlik", "Cleanliness"],
    thermal: ["Isı konforu", "Thermal comfort"],
    internet: ["İnternet", "Internet"],
    comfort: ["Konfor", "Comfort"],
    transport: ["Ulaşım", "Transport"],
    value: ["Fiyat-performans", "Value"],
    accuracy: ["İlan doğruluğu", "Accuracy"],
    communication: ["İletişim", "Communication"],
    responsibility: ["Sorumluluk", "Responsibility"],
    respect: ["Saygı", "Respect"],
    rules: ["Ev kuralları", "House rules"],
    reliability: ["Güvenilirlik", "Reliability"],
  };

  return labels[category]?.[tr ? 0 : 1] ?? category;
}

// ============================================
// 5. KİMLİK BİLGİSİ GÖSTERİMİ
// ============================================

function IdentityField({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="grid min-w-0 gap-1">
      <span className="text-xs text-[var(--rooma-muted)]">
        {label}
      </span>

      <span
        className="break-all font-mono text-xs"
        dir="ltr"
      >
        {value || "—"}
      </span>
    </div>
  );
}

// ============================================
// 6. MODERASYON İŞLEM BİLDİRİMLERİ
// ============================================

function Feedback({
  tr,
  loading,
  busy,
  error,
  notice,
  needsRefresh,
  refresh,
}: {
  tr: boolean;
  loading: boolean;
  busy: boolean;
  error: string | null;
  notice: string | null;
  needsRefresh: boolean;
  refresh: () => Promise<boolean>;
}) {
  const notices: Record<string, string> = {
    report_reviewing: tr
      ? "Şikâyet incelemeye alındı."
      : "Report marked as under review.",

    report_resolved: tr
      ? "Şikâyet sonuçlandırıldı."
      : "Report resolved.",

    report_dismissed: tr
      ? "Şikâyet reddedildi."
      : "Report dismissed.",

    verification_verified: tr
      ? "İlan doğrulaması onaylandı."
      : "Listing verification approved.",

    verification_rejected: tr
      ? "Doğrulama başvurusu reddedildi."
      : "Verification request rejected.",

    verification_revoked: tr
      ? "İlan doğrulaması kaldırıldı."
      : "Listing verification revoked.",

    review_published: tr
      ? "Değerlendirme yayınlandı."
      : "Review published.",

    review_rejected: tr
      ? "Değerlendirme reddedildi veya yayından kaldırıldı."
      : "Review rejected or removed.",

    refreshed: tr
      ? "Yönetim kayıtları güncellendi."
      : "Moderation records refreshed.",
  };

  return (
    <div className="grid gap-3">
      {loading && (
        <p role="status" className={muted}>
          {tr
            ? "Yönetim kayıtları yükleniyor..."
            : "Loading moderation records..."}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="grid gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          <strong>
            {tr
              ? "Yönetim işlemi başarısız"
              : "Moderation operation failed"}
          </strong>

          <p className="break-words">{error}</p>

          {needsRefresh && (
            <p>
              {tr
                ? "Kararı tekrar göndermeden önce kayıtları yenile."
                : "Refresh records before retrying the decision."}
            </p>
          )}

          <button
            type="button"
            className={button}
            disabled={loading || busy}
            onClick={() => {
              void refresh();
            }}
          >
            {tr ? "Yeniden yükle" : "Reload"}
          </button>
        </div>
      )}

      {!error && needsRefresh && (
        <div className={warning}>
          <p>
            {tr
              ? "Güncel veriler yeniden doğrulanmalıdır."
              : "Current records must be revalidated."}
          </p>

          <button
            type="button"
            className={button}
            disabled={loading || busy}
            onClick={() => {
              void refresh();
            }}
          >
            {tr ? "Yenile" : "Refresh"}
          </button>
        </div>
      )}

      <div role="status" aria-live="polite">
        {busy ? (
          <p className={muted}>
            {tr
              ? "İşlem gerçekleştiriliyor..."
              : "Processing..."}
          </p>
        ) : notice && notices[notice] ? (
          <p className={information}>
            {notices[notice]}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// ============================================
// 7. ORTAK MODERASYON KARAR FORMU
// ============================================

// Her işlem için açıklama ve açık
// moderatör onayı istenir.
//
// Karar değiştiğinde önceki onay sıfırlanır.

function DecisionForm<T extends string>({
  tr,
  options,
  disabled,
  onDecision,
}: {
  tr: boolean;
  options: DecisionOption<T>[];
  disabled: boolean;
  onDecision: (
    decision: T,
    note: string
  ) => Promise<boolean>;
}) {
  const [decision, setDecision] =
    useState<T | "">("");

  const [note, setNote] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const available = options.filter(
    (option) => option.enabled
  );

  const selected = available.find(
    (option) => option.value === decision
  );

  if (available.length === 0) {
    return (
      <p className={muted}>
        {tr
          ? "Bu kayıt için şu anda yönetim kararı verilemez."
          : "No moderation action is currently available for this record."}
      </p>
    );
  }

  async function submit() {
    if (
      disabled ||
      submitting ||
      !selected ||
      !confirmed ||
      !note.trim() ||
      note.trim().length > 1000
    ) {
      return;
    }

    const accepted = window.confirm(
      tr
        ? `Seçilen karar uygulansın mı?\n\n${selected.label}`
        : `Apply the selected decision?\n\n${selected.label}`
    );

    if (!accepted) return;

    setSubmitting(true);

    try {
      const success = await onDecision(
        selected.value,
        note.trim()
      );

      if (success) {
        setDecision("");
        setNote("");
        setConfirmed(false);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <fieldset
      disabled={disabled || submitting}
      className="grid min-w-0 gap-4 border-0 p-0"
    >
      <label className="grid gap-2 text-sm font-semibold">
        {tr ? "Moderatör kararı" : "Moderation decision"}

        <select
          className={field}
          value={decision}
          onChange={(event) => {
            const option = available.find(
              (item) =>
                item.value === event.target.value
            );

            setDecision(option?.value ?? "");
            setConfirmed(false);
          }}
        >
          <option value="">
            {tr ? "Karar seç" : "Select decision"}
          </option>

          {available.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-sm font-semibold">
        {tr ? "Karar açıklaması" : "Decision explanation"}

        <textarea
          className={field}
          rows={4}
          maxLength={1000}
          value={note}
          dir="auto"
          onChange={(event) => {
            setNote(event.target.value);
            setConfirmed(false);
          }}
        />

        <span className="text-end text-xs font-normal">
          {note.length} / 1000
        </span>
      </label>

      <p className={muted}>
        {tr
          ? "Bu açıklama ilgili kullanıcıya gösterilebilir. Gereksiz kişisel bilgi veya gizli yönetim bilgisi ekleme."
          : "This explanation may be visible to the affected user. Do not include unnecessary personal or confidential administration information."}
      </p>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 shrink-0"
          checked={confirmed}
          onChange={(event) =>
            setConfirmed(event.target.checked)
          }
        />

        <span>
          {tr
            ? "Kaydı ve kararın sonuçlarını inceledim."
            : "I have reviewed this record and the consequences of my decision."}
        </span>
      </label>

      <button
        type="button"
        className={primary}
        disabled={
          disabled ||
          submitting ||
          !selected ||
          !confirmed ||
          !note.trim()
        }
        onClick={() => {
          void submit();
        }}
      >
        {submitting
          ? tr
            ? "Karar uygulanıyor..."
            : "Applying decision..."
          : tr
            ? "Kararı uygula"
            : "Apply decision"}
      </button>
    </fieldset>
  );
}

// ============================================
// 8. ŞİKÂYET MODERASYON KARTI
// ============================================

function ReportModerationCard({
  report,
  state,
  tr,
  locale,
}: LanguageProps & {
  report: CloudSafetyReport;
  state: TrustController;
}) {
  const canDecide =
    state.canModerateReport(report);

  const ownConflict =
    report.reporterId === state.userId ||
    report.targetUserId === state.userId ||
    state.ownedRooms.some(
      (room) => room.id === report.targetRoomId
    );

  const options: DecisionOption<ModerationStatus>[] = [
    {
      value: "reviewing",
      label: tr ? "İncelemeye al" : "Start reviewing",
      enabled:
        canDecide &&
        report.status === "pending",
    },
    {
      value: "resolved",
      label: tr ? "Sonuçlandır" : "Resolve",
      enabled: canDecide,
    },
    {
      value: "dismissed",
      label: tr ? "Reddet" : "Dismiss",
      enabled: canDecide,
    },
  ];

  return (
    <article className={card}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h3
            className="break-words font-semibold"
            dir="auto"
          >
            {report.targetLabel}
          </h3>

          <span className={statusPill}>
            {statusLabel(report.status, tr)}
          </span>
        </div>

        <small className={muted}>
          {formatSafetyTimestamp(
            report.createdAt,
            locale
          )}
        </small>
      </header>

      <div className={information}>
        <p>
          {tr ? "Hedef türü" : "Target type"}:{" "}
          <strong>
            {kindLabel(report.targetKind, tr)}
          </strong>
        </p>

        <p>
          {tr ? "Şikâyet nedeni" : "Reason"}:{" "}
          <strong>
            {reasonLabel(report.reason, tr)}
          </strong>
        </p>

        <p
          className="whitespace-pre-wrap break-words"
          dir="auto"
        >
          {report.details}
        </p>
      </div>

      <details className="rounded-lg border border-[var(--rooma-line)] p-3">
        <summary className="cursor-pointer text-sm font-semibold">
          {tr
            ? "Kayıt kimlikleri"
            : "Record identities"}
        </summary>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <IdentityField
            label={tr ? "Şikâyet ID" : "Report ID"}
            value={report.id}
          />

          <IdentityField
            label={tr ? "Bildiren kullanıcı" : "Reporter"}
            value={report.reporterId}
          />

          <IdentityField
            label={tr ? "Hedef ilan" : "Target listing"}
            value={report.targetRoomId}
          />

          <IdentityField
            label={tr ? "Hedef kullanıcı" : "Target user"}
            value={report.targetUserId}
          />

          <IdentityField
            label={tr ? "Atanan moderatör" : "Assigned moderator"}
            value={report.assignedModeratorId}
          />
        </div>
      </details>

      {report.resolution && (
        <div className={information}>
          <strong>
            {tr
              ? "Önceki moderasyon açıklaması"
              : "Previous moderation response"}
          </strong>

          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {report.resolution}
          </p>
        </div>
      )}

      <p className={muted}>
        {tr ? "Sürüm" : "Revision"}{" "}
        {report.revision}

        {" · "}

        {formatSafetyTimestamp(
          report.updatedAt,
          locale
        )}
      </p>

      {ownConflict && (
        <div className={warning}>
          {tr
            ? "Çıkar çatışması: Bu şikâyetle ilişkili olduğun için karar veremezsin."
            : "Conflict of interest: you cannot decide on a report involving your account."}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {report.targetRoomId && (
          <Link
            className={button}
            href={`/rooms/${encodeURIComponent(
              report.targetRoomId
            )}`}
          >
            {tr ? "İlanı incele" : "Inspect listing"}
          </Link>
        )}

        <button
          type="button"
          className={button}
          disabled={
            state.busy ||
            state.loading ||
            !state.isModerator
          }
          onClick={() => {
            void state.loadReportHistory(report.id);
          }}
        >
          {tr ? "İşlem geçmişi" : "Activity history"}
        </button>
      </div>

      <div className="border-t border-[var(--rooma-line)] pt-4">
        <DecisionForm<ModerationStatus>
          key={`${report.id}:${report.revision}`}
          tr={tr}
          options={options}
          disabled={!state.canModerate}
          onDecision={(decision, note) =>
            state.moderateReport(
              report.id,
              decision,
              note,
              report.revision,
              true
            )
          }
        />
      </div>
    </article>
  );
}

// ============================================
// 9. ŞİKÂYET YÖNETİM ALANI
// ============================================

function ReportsWorkspace({
  state,
  tr,
  locale,
}: LanguageProps & {
  state: TrustController;
}) {
  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState("all");

  const query = search.trim().toLowerCase();

  const reports = state.moderationReports.filter(
    (report) => {
      if (
        status !== "all" &&
        report.status !== status
      ) {
        return false;
      }

      return [
        report.id,
        report.targetLabel,
        report.details,
        report.reporterId,
        report.targetRoomId ?? "",
        report.targetUserId ?? "",
        reasonLabel(report.reason, tr),
      ].some((value) =>
        value.toLowerCase().includes(query)
      );
    }
  );

  return (
    <section className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {tr ? "Şikâyet yönetimi" : "Report moderation"}
        </h2>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={state.moderationActiveOnly}
            disabled={
              state.busy ||
              state.loading ||
              !state.canModerate
            }
            onChange={(event) => {
              setStatus("all");

              void state.loadModeration(
                event.target.checked
              );
            }}
          />

          {tr
            ? "Yalnızca aktif kayıtlar"
            : "Active records only"}
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-2 text-sm">
          {tr ? "Şikâyet ara" : "Search reports"}

          <input
            className={field}
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>

        <label className="grid gap-2 text-sm">
          {tr ? "Durum" : "Status"}

          <select
            className={field}
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
          >
            <option value="all">
              {tr ? "Tümü" : "All"}
            </option>

            {[
              "pending",
              "reviewing",
              "resolved",
              "dismissed",
              "withdrawn",
            ].map((value) => (
              <option key={value} value={value}>
                {statusLabel(value, tr)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className={muted}>
        {reports.length}{" "}
        {tr ? "eşleşen kayıt" : "matching records"}
      </p>

      {!state.loading &&
        !state.error &&
        state.moderationLoaded &&
        reports.length === 0 && (
          <p className={information}>
            {tr
              ? "İncelenecek şikâyet bulunmuyor."
              : "No matching reports to review."}
          </p>
        )}

      <div className="grid gap-4 xl:grid-cols-2">
        {reports.map((report) => (
          <ReportModerationCard
            key={`${report.id}:${report.revision}`}
            report={report}
            state={state}
            tr={tr}
            locale={locale}
          />
        ))}
      </div>
    </section>
  );
}

// ============================================
// 10. İLAN DOĞRULAMA KARTI
// ============================================

function VerificationModerationCard({
  verification,
  state,
  tr,
  locale,
}: LanguageProps & {
  verification: CloudRoomVerification;
  state: TrustController;
}) {
  const checklistLabels = tr
    ? [
        "İlan verme yetkisi kontrolü",
        "Adres ve ilan bilgileri kontrolü",
        "Güncel oda fotoğrafları",
      ]
    : [
        "Authority to list the property",
        "Address and listing details",
        "Current room photographs",
      ];

  const options: DecisionOption<VerificationDecision>[] = [
    {
      value: "verified",
      label: tr
        ? "Doğrulamayı onayla"
        : "Approve verification",

      enabled: state.canDecideVerification(
        verification,
        "verified"
      ),
    },
    {
      value: "rejected",
      label: tr
        ? "Başvuruyu reddet"
        : "Reject request",

      enabled: state.canDecideVerification(
        verification,
        "rejected"
      ),
    },
    {
      value: "revoked",
      label: tr
        ? "Doğrulamayı kaldır"
        : "Revoke verification",

      enabled: state.canDecideVerification(
        verification,
        "revoked"
      ),
    },
  ];

  return (
    <article className={card}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">
          {tr
            ? "İlan doğrulama kaydı"
            : "Listing verification record"}
        </h3>

        <span className={statusPill}>
          {statusLabel(verification.status, tr)}
        </span>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <IdentityField
          label={tr ? "İlan ID" : "Listing ID"}
          value={verification.roomId}
        />

        <IdentityField
          label={tr ? "İlan sahibi" : "Host"}
          value={verification.hostId}
        />
      </div>

      <p className={muted}>
        {tr ? "Başvuru tarihi" : "Submitted at"}:{" "}

        {formatSafetyTimestamp(
          verification.submittedAt,
          locale
        )}
      </p>

      <div className={information}>
        <strong>
          {tr
            ? "İlan sahibinin hazırlık beyanı"
            : "Host preparation declaration"}
        </strong>

        {checklistLabels.map((label, index) => (
          <div
            key={index}
            className="flex items-start gap-2"
          >
            <span aria-hidden="true">
              {verification.checklist[index]
                ? "✓"
                : "○"}
            </span>

            <span>{label}</span>
          </div>
        ))}
      </div>

      <div className={warning}>
        {tr
          ? "Hazırlık listesinin tamamlanması tek başına doğrulama için yeterli değildir. Bağımsız inceleme yapılmadan doğrulama verme."
          : "Checklist completion alone is insufficient for verification. Do not approve without independent review."}
      </div>

      {verification.hostNote && (
        <div className={information}>
          <strong>
            {tr
              ? "İlan sahibi açıklaması"
              : "Host explanation"}
          </strong>

          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {verification.hostNote}
          </p>
        </div>
      )}

      {verification.moderatorNote && (
        <div className={information}>
          <strong>
            {tr
              ? "Önceki moderatör açıklaması"
              : "Previous moderator response"}
          </strong>

          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {verification.moderatorNote}
          </p>
        </div>
      )}

      {verification.verifiedAt && (
        <p className={muted}>
          {tr ? "Onay tarihi" : "Approval date"}:{" "}

          {formatSafetyTimestamp(
            verification.verifiedAt,
            locale
          )}
        </p>
      )}

      {verification.hostId === state.userId && (
        <p className={warning}>
          {tr
            ? "Kendi ilanını doğrulayamazsın."
            : "You cannot verify your own listing."}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Link
          className={button}
          href={`/rooms/${encodeURIComponent(
            verification.roomId
          )}`}
        >
          {tr ? "İlanı incele" : "Inspect listing"}
        </Link>

        <button
          type="button"
          className={button}
          disabled={
            state.busy ||
            state.loading ||
            !state.isModerator
          }
          onClick={() => {
            void state.loadVerificationHistory(
              verification.roomId
            );
          }}
        >
          {tr ? "İşlem geçmişi" : "Activity history"}
        </button>
      </div>

      <div className="border-t border-[var(--rooma-line)] pt-4">
        <DecisionForm<VerificationDecision>
          key={`${verification.roomId}:${verification.revision}`}
          tr={tr}
          options={options}
          disabled={!state.canModerate}
          onDecision={(decision, note) =>
            state.moderateVerification(
              verification.roomId,
              decision,
              note,
              verification.revision,
              true
            )
          }
        />
      </div>
    </article>
  );
}

// ============================================
// 11. DOĞRULAMA YÖNETİM ALANI
// ============================================

function VerificationsWorkspace({
  state,
  tr,
  locale,
}: LanguageProps & {
  state: TrustController;
}) {
  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState("all");

  const query =
    search.trim().toLowerCase();

  const verifications =
    state.moderationVerifications.filter(
      (item) => {
        if (
          status !== "all" &&
          item.status !== status
        ) {
          return false;
        }

        return [
          item.roomId,
          item.hostId,
          item.hostNote,
        ].some((value) =>
          value.toLowerCase().includes(query)
        );
      }
    );

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {tr
            ? "İlan doğrulama yönetimi"
            : "Listing verification management"}
        </h2>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={state.moderationActiveOnly}
            disabled={
              state.busy ||
              state.loading ||
              !state.canModerate
            }
            onChange={(event) => {
              setStatus("all");

              void state.loadModeration(
                event.target.checked
              );
            }}
          />

          {tr
            ? "Yalnızca bekleyen başvurular"
            : "Pending requests only"}
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-2 text-sm">
          {tr
            ? "İlan veya kullanıcı kimliği"
            : "Listing or user identity"}

          <input
            className={field}
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>

        <label className="grid gap-2 text-sm">
          {tr ? "Durum" : "Status"}

          <select
            className={field}
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
          >
            <option value="all">
              {tr ? "Tümü" : "All"}
            </option>

            {[
              "unverified",
              "pending",
              "verified",
              "rejected",
              "revoked",
            ].map((value) => (
              <option key={value} value={value}>
                {statusLabel(value, tr)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className={muted}>
        {verifications.length}{" "}
        {tr ? "eşleşen kayıt" : "matching records"}
      </p>

      {!state.loading &&
        !state.error &&
        state.moderationLoaded &&
        verifications.length === 0 && (
          <p className={information}>
            {tr
              ? "Gösterilecek doğrulama başvurusu bulunmuyor."
              : "No matching verification requests."}
          </p>
        )}

      <div className="grid gap-4 xl:grid-cols-2">
        {verifications.map((verification) => (
          <VerificationModerationCard
            key={`${verification.roomId}:${verification.revision}`}
            verification={verification}
            state={state}
            tr={tr}
            locale={locale}
          />
        ))}
      </div>
    </section>
  );
}

// ============================================
// 12. DEĞERLENDİRME MODERASYON KARTI
// ============================================

function ReviewModerationCard({
  review,
  state,
  tr,
  locale,
}: LanguageProps & {
  review: CloudReview;
  state: ReviewController;
}) {
  const summary = reviewSummary(
    review.scores,
    review.kind
  );

  const options: DecisionOption<ReviewDecision>[] = [
    {
      value: "published",
      label: tr
        ? "Yayınlamayı onayla"
        : "Approve publication",

      enabled: state.canModerateItem(
        review,
        "published"
      ),
    },
    {
      value: "rejected",
      label:
        review.status === "published"
          ? tr
            ? "Yayından kaldır"
            : "Remove from publication"
          : tr
            ? "Değerlendirmeyi reddet"
            : "Reject review",

      enabled: state.canModerateItem(
        review,
        "rejected"
      ),
    },
  ];

  return (
    <article className={card}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <h3 className="font-semibold">
            {kindLabel(review.kind, tr)}
            {" "}
            {tr ? "değerlendirmesi" : "review"}
          </h3>

          <span className={statusPill}>
            {reviewStatusLabel(
              review.status,
              locale
            )}
          </span>
        </div>

        <div className="grid gap-1 text-end">
          <strong className="text-2xl tabular-nums">
            {formatReviewAverage(
              summary.average,
              locale
            )}
            {" / 5"}
          </strong>

          <span className={muted}>
            {summary.count}{" "}
            {tr ? "puanlanan kriter" : "rated criteria"}
          </span>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {reviewCategories[review.kind].map(
          (category) => {
            const score =
              review.scores[category] ?? 0;

            return (
              <div
                key={category}
                className="grid gap-2"
              >
                <div className="flex justify-between gap-2 text-sm">
                  <span>
                    {categoryLabel(category, tr)}
                  </span>

                  <strong className="tabular-nums">
                    {score > 0
                      ? `${score}/5`
                      : "—"}
                  </strong>
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--rooma-raised)]">
                  <div
                    className="h-full rounded-full bg-[var(--rooma-link)]"
                    style={{
                      width: `${score * 20}%`,
                    }}
                  />
                </div>
              </div>
            );
          }
        )}
      </div>

      <div className={information}>
        <strong>
          {tr ? "Öğrenci yorumu" : "Student comment"}
        </strong>

        <p
          className="whitespace-pre-wrap break-words"
          dir="auto"
        >
          {review.comment ||
            (tr
              ? "Yazılı yorum eklenmemiş."
              : "No written comment.")}
        </p>
      </div>

      <details className="rounded-lg border border-[var(--rooma-line)] p-3">
        <summary className="cursor-pointer text-sm font-semibold">
          {tr
            ? "Değerlendirme ve kiralama bilgileri"
            : "Review and rental information"}
        </summary>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <IdentityField
            label={tr ? "Değerlendirme ID" : "Review ID"}
            value={review.id}
          />

          <IdentityField
            label={tr ? "Değerlendiren" : "Reviewer"}
            value={review.reviewerId}
          />

          <IdentityField
            label={tr ? "Kiralama kaydı" : "Rental record"}
            value={review.rentalRequestId}
          />

          <IdentityField
            label={tr ? "İlan ID" : "Listing ID"}
            value={review.roomId}
          />

          <IdentityField
            label={tr ? "Hedef kullanıcı" : "Target user"}
            value={review.targetUserId}
          />

          <IdentityField
            label={tr ? "İnceleyen moderatör" : "Moderator"}
            value={review.reviewedBy}
          />
        </div>

        <p className={`mt-3 ${muted}`}>
          {tr ? "Konaklama dönemi" : "Accommodation period"}:{" "}

          <bdi>{review.period || "—"}</bdi>
        </p>
      </details>

      <p className={muted}>
        {tr
          ? "Kiralama kaydıyla ilişkilendirilmiş olması, öğrencinin gerçekten konakladığını tek başına kanıtlamaz."
          : "A linked rental record does not independently prove that the student completed the stay."}
      </p>

      {review.moderatorNote && (
        <div className={information}>
          <strong>
            {tr
              ? "Önceki moderatör açıklaması"
              : "Previous moderation response"}
          </strong>

          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {review.moderatorNote}
          </p>
        </div>
      )}

      <p className={muted}>
        {tr ? "Gönderim tarihi" : "Submitted at"}:{" "}

        {formatSafetyTimestamp(
          review.submittedAt,
          locale
        )}
      </p>

      {review.publishedAt && (
        <p className={muted}>
          {tr ? "Yayın tarihi" : "Published at"}:{" "}

          {formatSafetyTimestamp(
            review.publishedAt,
            locale
          )}
        </p>
      )}

      {(
        review.reviewerId === state.userId ||
        review.targetUserId === state.userId
      ) && (
        <p className={warning}>
          {tr
            ? "Çıkar çatışması nedeniyle bu değerlendirme üzerinde karar veremezsin."
            : "You cannot moderate this review due to a conflict of interest."}
        </p>
      )}

      <div className={warning}>
        {tr
          ? "Yayınlamadan önce kişisel veri, taciz, tehdit, yanıltıcı içerik ve değerlendirmeyle ilgisiz bilgileri kontrol et."
          : "Before publishing, check for personal data, harassment, threats, misleading content and irrelevant information."}
      </div>

      <div className="flex flex-wrap gap-2">
        {review.roomId && (
          <Link
            className={button}
            href={`/rooms/${encodeURIComponent(
              review.roomId
            )}`}
          >
            {tr ? "İlanı incele" : "Inspect listing"}
          </Link>
        )}

        <button
          type="button"
          className={button}
          disabled={
            state.busy ||
            state.loading ||
            !state.isModerator
          }
          onClick={() => {
            void state.loadHistory(review.id);
          }}
        >
          {tr
            ? "Değerlendirme geçmişi"
            : "Review history"}
        </button>
      </div>

      <div className="border-t border-[var(--rooma-line)] pt-4">
        <DecisionForm<ReviewDecision>
          key={`${review.id}:${review.revision}`}
          tr={tr}
          options={options}
          disabled={!state.canModerate}
          onDecision={(decision, note) =>
            state.moderateReview(
              review.id,
              decision,
              note,
              review.revision,
              true
            )
          }
        />
      </div>
    </article>
  );
}

// ============================================
// 13. DEĞERLENDİRME YÖNETİM ALANI
// ============================================

function ReviewsWorkspace({
  state,
  tr,
  locale,
}: LanguageProps & {
  state: ReviewController;
}) {
  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState("all");

  const [kind, setKind] =
    useState("all");

  const query =
    search.trim().toLowerCase();

  const reviews =
    state.moderationReviews.filter(
      (review) => {
        if (
          status !== "all" &&
          review.status !== status
        ) {
          return false;
        }

        if (
          kind !== "all" &&
          review.kind !== kind
        ) {
          return false;
        }

        return [
          review.id,
          review.reviewerId,
          review.comment,
          review.roomId ?? "",
          review.targetUserId ?? "",
          review.rentalRequestId ?? "",
        ].some((value) =>
          value.toLowerCase().includes(query)
        );
      }
    );

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {tr
            ? "Değerlendirme yönetimi"
            : "Review moderation"}
        </h2>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={state.moderationPendingOnly}
            disabled={
              state.busy ||
              state.loading ||
              !state.canModerate
            }
            onChange={(event) => {
              setStatus("all");

              void state.loadModeration(
                event.target.checked
              );
            }}
          />

          {tr
            ? "Yalnızca bekleyen yorumlar"
            : "Pending reviews only"}
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-2 text-sm">
          {tr ? "Değerlendirme ara" : "Search reviews"}

          <input
            className={field}
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>

        <label className="grid gap-2 text-sm">
          {tr ? "Durum" : "Status"}

          <select
            className={field}
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
          >
            <option value="all">
              {tr ? "Tümü" : "All"}
            </option>

            {[
              "pending",
              "published",
              "rejected",
              "withdrawn",
            ].map((value) => (
              <option key={value} value={value}>
                {statusLabel(value, tr)}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-2 text-sm">
          {tr ? "Kategori" : "Category"}

          <select
            className={field}
            value={kind}
            onChange={(event) =>
              setKind(event.target.value)
            }
          >
            <option value="all">
              {tr ? "Tümü" : "All"}
            </option>

            {[
              "room",
              "host",
              "roommate",
            ].map((value) => (
              <option key={value} value={value}>
                {kindLabel(value, tr)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className={muted}>
        {reviews.length}{" "}
        {tr ? "eşleşen kayıt" : "matching records"}
      </p>

      {!state.loading &&
        !state.error &&
        state.moderationLoaded &&
        reviews.length === 0 && (
          <p className={information}>
            {tr
              ? "İncelenecek değerlendirme bulunmuyor."
              : "No matching reviews to moderate."}
          </p>
        )}

      <div className="grid gap-4 xl:grid-cols-2">
        {reviews.map((review) => (
          <ReviewModerationCard
            key={`${review.id}:${review.revision}`}
            review={review}
            state={state}
            tr={tr}
            locale={locale}
          />
        ))}
      </div>
    </section>
  );
}

// ============================================
// 14. GÜVENLİK İŞLEM GEÇMİŞİ
// ============================================

function SafetyHistoryPanel({
  state,
  tr,
  locale,
}: LanguageProps & {
  state: TrustController;
}) {
  if (
    !state.isModerator ||
    !state.history
  ) {
    return null;
  }

  const history = state.history;

  return (
    <section className={panel}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">
          {tr
            ? "Güvenlik işlem geçmişi"
            : "Safety activity history"}
        </h3>

        <button
          type="button"
          className={button}
          disabled={state.busy}
          onClick={state.clearHistory}
        >
          {tr ? "Kapat" : "Close"}
        </button>
      </header>

      {history.entries.length === 0 && (
        <p className={muted}>
          {tr
            ? "Önceki işlem kaydı bulunmuyor."
            : "No previous activity records."}
        </p>
      )}

      <div className="grid gap-3">
        {history.entries.map((entry) => (
          <details
            key={entry.id}
            className="rounded-lg border border-[var(--rooma-line)] p-3"
          >
            <summary className="cursor-pointer text-sm font-semibold">
              {formatSafetyTimestamp(
                entry.createdAt,
                locale
              )}
            </summary>

            <div className="mt-3 grid gap-3">
              <IdentityField
                label={
                  tr
                    ? "İşlemi gerçekleştiren"
                    : "Changed by"
                }
                value={entry.changedBy}
              />

              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--rooma-raised)] p-3 text-xs">
                {JSON.stringify(
                  entry.snapshot,
                  null,
                  2
                )}
              </pre>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

// ============================================
// 15. DEĞERLENDİRME İŞLEM GEÇMİŞİ
// ============================================

function ReviewHistoryPanel({
  state,
  tr,
  locale,
}: LanguageProps & {
  state: ReviewController;
}) {
  if (
    !state.isModerator ||
    !state.historyReviewId
  ) {
    return null;
  }

  return (
    <section className={panel}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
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
      </header>

      {state.historyLoaded &&
        state.history.length === 0 && (
          <p className={muted}>
            {tr
              ? "Önceki değerlendirme sürümü bulunmuyor."
              : "No previous review revisions."}
          </p>
        )}

      <div className="grid gap-3">
        {state.history.map((entry) => (
          <details
            key={entry.id}
            className="rounded-lg border border-[var(--rooma-line)] p-3"
          >
            <summary className="cursor-pointer text-sm font-semibold">
              {tr ? "Sürüm" : "Revision"}{" "}
              {entry.revision}

              {" · "}

              {reviewStatusLabel(
                entry.snapshot.status,
                locale
              )}
            </summary>

            <div className="mt-3 grid gap-3">
              <p className={muted}>
                {formatSafetyTimestamp(
                  entry.createdAt,
                  locale
                )}
              </p>

              <IdentityField
                label={
                  tr
                    ? "İşlemi gerçekleştiren"
                    : "Changed by"
                }
                value={entry.changedBy}
              />

              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--rooma-raised)] p-3 text-xs">
                {JSON.stringify(
                  entry.snapshot,
                  null,
                  2
                )}
              </pre>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

// ============================================
// 16. MODERASYON İSTATİSTİKLERİ
// ============================================

function ModerationStatistics({
  trust,
  reviews,
  tr,
}: {
  trust: TrustController;
  reviews: ReviewController;
  tr: boolean;
}) {
  const stats = [
    {
      label: tr
        ? "Bekleyen şikâyet"
        : "Pending reports",

      count:
        trust.moderationReportCounts.pending,
    },
    {
      label: tr
        ? "İncelenen şikâyet"
        : "Reports under review",

      count:
        trust.moderationReportCounts.reviewing,
    },
    {
      label: tr
        ? "Doğrulama başvurusu"
        : "Verification requests",

      count:
        trust.moderationVerificationCounts.pending,
    },
    {
      label: tr
        ? "Bekleyen değerlendirme"
        : "Pending reviews",

      count:
        reviews.moderationCounts.pending,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((item) => (
        <article
          key={item.label}
          className={card}
        >
          <span className={muted}>
            {item.label}
          </span>

          <strong className="text-3xl tabular-nums">
            {item.count}
          </strong>
        </article>
      ))}
    </div>
  );
}

// ============================================
// 17. YETKİLİ MODERASYON ÇALIŞMA ALANI
// ============================================

function ModerationWorkspace({
  trust,
  reviews,
  tr,
  locale,
}: LanguageProps & {
  trust: TrustController;
  reviews: ReviewController;
}) {
  const [tab, setTab] =
    useState<ModerationTab>("reports");

  const busy =
    trust.busy ||
    reviews.busy;

  const tabs: {
    value: ModerationTab;
    label: string;
    count: number;
  }[] = [
    {
      value: "reports",

      label: tr
        ? "Şikâyetler"
        : "Reports",

      count:
        trust.moderationReports.length,
    },
    {
      value: "verifications",

      label: tr
        ? "İlan doğrulama"
        : "Verifications",

      count:
        trust.moderationVerifications.length,
    },
    {
      value: "reviews",

      label: tr
        ? "Değerlendirmeler"
        : "Reviews",

      count:
        reviews.moderationReviews.length,
    },
  ];

  async function refreshAll() {
    if (busy) return;

    await Promise.all([
      trust.refresh(),
      reviews.refresh(),
    ]);
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-2">
            <h1 className="flex items-center gap-2 text-2xl font-semibold">
              <ShieldIcon />

              {tr
                ? "Moderasyon merkezi"
                : "Moderation center"}
            </h1>

            <p className={muted}>
              {tr
                ? "Yetkili güvenlik ve güvenilirlik yönetimi"
                : "Authorized safety and trust management"}
            </p>
          </div>

          <button
            type="button"
            className={button}
            disabled={
              busy ||
              trust.loading ||
              reviews.loading
            }
            onClick={() => {
              void refreshAll();
            }}
          >
            {tr ? "Tümünü yenile" : "Refresh all"}
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          <IdentityField
            label={
              tr
                ? "Aktif moderatör hesabı"
                : "Active moderator account"
            }
            value={trust.userId}
          />

          <div className={warning}>
            {tr
              ? "Bu ekran özel kullanıcı kayıtları içerir. Şikâyetleri yalnızca güvenlik ve moderasyon amacıyla incele."
              : "This screen contains private user records. Review them only for authorized safety and moderation purposes."}
          </div>
        </div>
      </header>

      <ModerationStatistics
        trust={trust}
        reviews={reviews}
        tr={tr}
      />

      <Feedback
        tr={tr}
        loading={trust.loading}
        busy={trust.busy}
        error={trust.error}
        notice={trust.notice}
        needsRefresh={trust.needsRefresh}
        refresh={trust.refresh}
      />

      <Feedback
        tr={tr}
        loading={reviews.loading}
        busy={reviews.busy}
        error={reviews.error}
        notice={reviews.notice}
        needsRefresh={reviews.needsRefresh}
        refresh={reviews.refresh}
      />

      <div className={panel}>
        <nav
          className="mb-6 flex flex-wrap gap-2"
          aria-label={
            tr
              ? "Moderasyon bölümleri"
              : "Moderation sections"
          }
        >
          {tabs.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={tab === item.value}
              className={`${button} ${
                tab === item.value
                  ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                  : ""
              }`}
              onClick={() =>
                setTab(item.value)
              }
            >
              {item.label}

              <span className="text-xs tabular-nums">
                ({item.count})
              </span>
            </button>
          ))}
        </nav>

        {/* Bölümler açık kalır.
            Sekme değişiminde form taslakları korunur. */}

        <div hidden={tab !== "reports"}>
          <ReportsWorkspace
            state={trust}
            tr={tr}
            locale={locale}
          />
        </div>

        <div hidden={tab !== "verifications"}>
          <VerificationsWorkspace
            state={trust}
            tr={tr}
            locale={locale}
          />
        </div>

        <div hidden={tab !== "reviews"}>
          <ReviewsWorkspace
            state={reviews}
            tr={tr}
            locale={locale}
          />
        </div>
      </div>

      {tab !== "reviews" && (
        <SafetyHistoryPanel
          state={trust}
          tr={tr}
          locale={locale}
        />
      )}

      {tab === "reviews" && (
        <ReviewHistoryPanel
          state={reviews}
          tr={tr}
          locale={locale}
        />
      )}
    </div>
  );
}

// ============================================
// 18. MODERATÖR ERİŞİM KONTROLÜ
// ============================================

export default function ModerationPanel() {
  const trust = useTrust({
    moderation: true,
  });

  const reviews = useReviews({
    moderation: true,
  });

  const { locale, dir } = useLanguage();

  const tr = locale === "tr";

  // Oturum henüz bilinmiyorsa
  // özel yönetim kayıtları gösterilmez.

  if (
    trust.mode === "loading" ||
    reviews.mode === "loading"
  ) {
    return (
      <section
        className={panel}
        dir={dir}
        role="status"
      >
        <p className={muted}>
          {tr
            ? "Moderatör oturumu kontrol ediliyor..."
            : "Checking moderator session..."}
        </p>
      </section>
    );
  }

  // Giriş yapılmamış hesap.

  if (
    !trust.authenticated ||
    !reviews.authenticated
  ) {
    return (
      <section
        className={`${panel} grid gap-4`}
        dir={dir}
      >
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <ShieldIcon />

          {tr
            ? "Yetkili erişim gerekli"
            : "Authorized access required"}
        </h1>

        <p className={muted}>
          {tr
            ? "Moderasyon merkezine erişmek için yetkili hesabınla giriş yap."
            : "Sign in with an authorized account to access moderation."}
        </p>

        <Link
          href="/login"
          className={primary}
        >
          {tr ? "Giriş yap" : "Sign in"}
        </Link>

        <Link
          href="/"
          className={button}
        >
          {tr ? "Ana sayfaya dön" : "Return home"}
        </Link>
      </section>
    );
  }

  // İki hook farklı hesapların verilerini
  // aynı anda gösteremez.

  if (
    !trust.userId ||
    trust.userId !== reviews.userId
  ) {
    return (
      <section className={panel} role="status">
        <p className={muted}>
          {tr
            ? "Hesap bilgileri yeniden doğrulanıyor..."
            : "Revalidating account information..."}
        </p>
      </section>
    );
  }

  // Yetki sorgusunda bağlantı hatası varsa
  // eski moderasyon verileri gösterilmez.

  if (
    trust.error ||
    reviews.error
  ) {
    if (
      !trust.isModerator ||
      !reviews.isModerator
    ) {
      return (
        <section
          className={`${panel} grid gap-4`}
          dir={dir}
        >
          <h1 className="text-xl font-semibold">
            {tr
              ? "Yönetim erişimi doğrulanamadı"
              : "Moderation access could not be verified"}
          </h1>

          <p className={muted}>
            {tr
              ? "Güvenlik nedeniyle özel yönetim kayıtları gösterilmiyor."
              : "Private moderation records are hidden for security reasons."}
          </p>

          <Feedback
            tr={tr}
            loading={trust.loading}
            busy={trust.busy}
            error={trust.error}
            notice={trust.notice}
            needsRefresh={trust.needsRefresh}
            refresh={trust.refresh}
          />

          <Feedback
            tr={tr}
            loading={reviews.loading}
            busy={reviews.busy}
            error={reviews.error}
            notice={reviews.notice}
            needsRefresh={reviews.needsRefresh}
            refresh={reviews.refresh}
          />

          <button
            type="button"
            className={primary}
            disabled={
              trust.loading ||
              reviews.loading ||
              trust.busy ||
              reviews.busy
            }
            onClick={() => {
              void Promise.all([
                trust.refresh(),
                reviews.refresh(),
              ]);
            }}
          >
            {tr
              ? "Yetkiyi yeniden kontrol et"
              : "Recheck access"}
          </button>
        </section>
      );
    }
  }

  // Yetki kontrolü henüz tamamlanmadı.

  if (
    trust.loading ||
    reviews.loading
  ) {
    return (
      <section
        className={panel}
        role="status"
        dir={dir}
      >
        <p className={muted}>
          {tr
            ? "Moderatör yetkisi ve kayıtlar kontrol ediliyor..."
            : "Checking moderator permissions and records..."}
        </p>
      </section>
    );
  }

  // Her iki backend çalışma alanında da
  // moderatör yetkisi doğrulanmalıdır.

  if (
    !trust.isModerator ||
    !reviews.isModerator
  ) {
    return (
      <section
        className={`${panel} grid gap-4`}
        dir={dir}
      >
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <ShieldIcon />

          {tr
            ? "Erişim yetkin bulunmuyor"
            : "Access denied"}
        </h1>

        <p className={muted}>
          {tr
            ? "Bu bölüm yalnızca yetkili ROOMA moderatörlerine açıktır."
            : "This section is restricted to authorized ROOMA moderators."}
        </p>

        <Link
          href="/dashboard"
          className={button}
        >
          {tr
            ? "Dashboard'a dön"
            : "Return to dashboard"}
        </Link>

        <Link
          href="/"
          className={button}
        >
          {tr
            ? "Ana sayfaya dön"
            : "Return home"}
        </Link>
      </section>
    );
  }

  // Yetkili moderatör.

  return (
    <section
      id="moderation-center"
      className="grid min-w-0 scroll-mt-24 gap-5 text-[var(--rooma-ink)]"
      lang={locale}
      dir={dir}
    >
      <ModerationWorkspace
        key={trust.userId}
        trust={trust}
        reviews={reviews}
        tr={tr}
        locale={locale}
      />
    </section>
  );
}
