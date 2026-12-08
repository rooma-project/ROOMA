
"use client";

import { useState } from "react";
import Link from "next/link";

import RoomaIcon from "@/components/ui/RoomaIcon";

import {
  ReportPanel,
  ReviewPanel,
} from "@/components/ui/TrustPanels";

import { useLanguage } from "@/lib/useLanguage";
import { trustCopy } from "@/lib/trustCopy";

import {
  reportReasons,
  type ReviewKind,
} from "@/lib/trustPlan";

import {
  formatSafetyTimestamp,
  previewLegacySafety,
  type ReportTarget,
  type ReportStatus,
  type VerificationStatus,
  type CloudSafetyReport,
  type LegacySafetyEntry,
} from "@/lib/supabase/trust";

import {
  useTrust,
  usePublicRoomVerification,
} from "@/lib/useTrust";

// ============================================
// 1. BİLEŞEN MODELLERİ
// ============================================

type Controller = ReturnType<typeof useTrust>;

type SafetyTab =
  | "reports"
  | "blocks"
  | "verification"
  | "reviews"
  | "archives";

type ReportFilter =
  | "all"
  | ReportStatus;

type CloudReportProps = {
  target: ReportTarget;
  label?: string;
  demoTarget?: string;
};

type CloudBlockProps = {
  targetUserId: string;
  displayName?: string;
};

const reportStatuses: ReportStatus[] = [
  "pending",
  "reviewing",
  "resolved",
  "dismissed",
  "withdrawn",
];

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ============================================
// 2. ROOMA V2.2 TASARIM SINIFLARI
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

const heading =
  "flex items-center gap-2 text-lg font-semibold";

const card =
  "grid min-w-0 gap-3 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4";

const information =
  "grid gap-2 rounded-[10px] bg-[var(--rooma-raised)] p-3 text-sm leading-relaxed";

const warning =
  "grid gap-2 rounded-[10px] border border-amber-500/40 bg-[var(--rooma-raised)] p-3 text-sm leading-relaxed";

const errorBox =
  "grid gap-3 rounded-[10px] border border-red-300 bg-red-50 p-3 text-sm text-red-800";

// ============================================
// 3. ÇEVİRİLER
// ============================================

function useTrustLabels() {
  const { locale, dir } = useLanguage();

  // Orijinal trustCopy bir fonksiyondur.
  const c = trustCopy(locale);

  const tr = locale === "tr";

  const reportStatus = (
    status: ReportStatus
  ): string => {
    const labels: Record<
      ReportStatus,
      [string, string]
    > = {
      pending: [
        "İnceleme bekliyor",
        "Pending",
      ],
      reviewing: [
        "İnceleniyor",
        "Under review",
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
    };

    return labels[status][tr ? 0 : 1];
  };

  const verificationStatus = (
    status: VerificationStatus
  ): string => {
    const labels: Record<
      VerificationStatus,
      [string, string]
    > = {
      unverified: [
        "Doğrulanmamış",
        "Unverified",
      ],
      pending: [
        "Doğrulama bekliyor",
        "Verification pending",
      ],
      verified: [
        "Doğrulanmış",
        "Verified",
      ],
      rejected: [
        "Doğrulama reddedildi",
        "Verification rejected",
      ],
      revoked: [
        "Doğrulama kaldırıldı",
        "Verification revoked",
      ],
    };

    return labels[status][tr ? 0 : 1];
  };

  return {
    locale,
    dir,
    tr,
    c,
    reportStatus,
    verificationStatus,
  };
}

// ============================================
// 4. YÜKLEME VE İŞLEM BİLDİRİMLERİ
// ============================================

function TrustFeedback({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useTrustLabels();

  const messages: Record<string, string> = {
    report_submitted: tr
      ? "Şikâyetin incelemeye gönderildi."
      : "Your report was submitted for review.",

    report_withdrawn: tr
      ? "Şikâyetin geri çekildi."
      : "Your report was withdrawn.",

    user_blocked: tr
      ? "Kullanıcı engelleme kaydı oluşturuldu."
      : "The user block has been recorded.",

    user_unblocked: tr
      ? "Kullanıcının engeli kaldırıldı."
      : "The user has been unblocked.",

    verification_submitted: tr
      ? "İlan doğrulama başvurun gönderildi."
      : "Your listing verification request was submitted.",

    refreshed: tr
      ? "Güvenlik kayıtları güncellendi."
      : "Safety records refreshed.",

    export_started: tr
      ? "JSON dışa aktarma başlatıldı."
      : "JSON export started.",
  };

  const migrated =
    state.notice?.startsWith("legacy_archived:")
      ? state.notice.split(":")[1]
      : null;

  return (
    <div className="grid min-w-0 gap-3">
      {state.loading && (
        <p role="status" className={muted}>
          {tr
            ? "Güvenlik bilgileri yükleniyor..."
            : "Loading safety information..."}
        </p>
      )}

      {state.error && (
        <div className={errorBox} role="alert">
          <strong>
            {tr
              ? "İşlem veya veri yükleme hatası"
              : "Operation or loading error"}
          </strong>

          <p className="break-words">
            {state.error}
          </p>

          {state.needsRefresh && (
            <p>
              {tr
                ? "İşlemi tekrar göndermeden önce güncel kayıtları yükle."
                : "Reload current records before retrying."}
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
              ? "Yeni işlem yapmadan önce güvenlik kayıtlarını yenile."
              : "Refresh safety records before making another change."}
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
        ) : migrated !== null ? (
          <p className={information}>
            {tr
              ? `${migrated} eski kayıt işlendi ve arşivlendi.`
              : `${migrated} previous records processed and archived.`}
          </p>
        ) : state.notice &&
          messages[state.notice] ? (
          <p className={information}>
            {messages[state.notice]}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// ============================================
// 5. GİRİŞ YAPMA BİLGİLENDİRMESİ
// ============================================

function SignInNotice({
  text,
}: {
  text?: string;
}) {
  const { tr } = useTrustLabels();

  return (
    <div className="grid gap-3">
      <p className={muted}>
        {text ??
          (tr
            ? "Bu güvenlik işlemini gerçekleştirmek için hesabına giriş yap."
            : "Sign in to perform this safety action.")}
      </p>

      <Link href="/login" className={primary}>
        {tr ? "Giriş yap" : "Sign in"}
      </Link>
    </div>
  );
}

// ============================================
// 6. HERKESE AÇIK DOĞRULAMA ROZETİ
// ============================================

export function CloudVerificationBadge({
  roomId,
  compact = false,
}: {
  roomId: string;
  compact?: boolean;
}) {
  const state =
    usePublicRoomVerification(roomId);

  const { tr, locale } =
    useTrustLabels();

  if (state.loading) {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-2 text-xs text-[var(--rooma-muted)]"
      >
        <RoomaIcon name="info" size={16} />

        {tr
          ? "Doğrulama kontrol ediliyor..."
          : "Checking verification..."}
      </span>
    );
  }

  if (state.error) {
    return (
      <span
        className="inline-flex items-center gap-2 text-xs text-[var(--rooma-muted)]"
        title={state.error}
      >
        <RoomaIcon name="info" size={16} />

        {tr
          ? "Doğrulama bilgisi alınamadı"
          : "Verification unavailable"}
      </span>
    );
  }

  return (
    <div className="grid gap-2">
      <span
        className={[
          "inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",

          state.verified
            ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
            : "border-[var(--rooma-line)] bg-[var(--rooma-raised)] text-[var(--rooma-muted)]",
        ].join(" ")}
      >
        <RoomaIcon
          name={state.verified ? "check" : "info"}
          size={17}
        />

        {state.verified
          ? tr
            ? "Doğrulanmış ilan"
            : "Verified listing"
          : tr
            ? "Doğrulanmamış ilan"
            : "Unverified listing"}
      </span>

      {!compact && state.verified && (
        <>
          <p className={muted}>
            {tr
              ? "Moderatör onay tarihi"
              : "Moderator approval date"}

            {": "}

            <bdi>
              {formatSafetyTimestamp(
                state.verifiedAt,
                locale
              )}
            </bdi>
          </p>

          <p className={muted}>
            {tr
              ? "Doğrulama rozeti, ilanın tamamen güvenli olduğunu veya ödeme işlemlerinin güvence altında bulunduğunu garanti etmez."
              : "Verification does not guarantee complete listing safety or payment protection."}
          </p>
        </>
      )}
    </div>
  );
}

// ============================================
// 7. GERÇEK ŞİKÂYET FORMU
// ============================================

function CloudReportComposer({
  state,
  fixedTarget = false,
  targetLabel,
}: {
  state: Controller;
  fixedTarget?: boolean;
  targetLabel?: string;
}) {
  const { tr, c } = useTrustLabels();

  const draft = state.reportDraft;

  const [confirmed, setConfirmed] =
    useState(false);

  if (!state.authenticated) {
    return <SignInNotice />;
  }

  function setTargetKind(
    kind: string
  ) {
    setConfirmed(false);

    if (kind === "room") {
      state.setReportTarget({
        kind: "room",
        roomId: "",
      });
    } else if (kind === "user") {
      state.setReportTarget({
        kind: "user",
        userId: "",
      });
    } else {
      state.setReportTarget({
        kind: "general",
        label: "",
      });
    }
  }

  function setTargetValue(
    value: string
  ) {
    setConfirmed(false);

    if (draft.target.kind === "room") {
      state.setReportTarget({
        kind: "room",
        roomId: value.trim(),
      });
    } else if (
      draft.target.kind === "user"
    ) {
      state.setReportTarget({
        kind: "user",
        userId: value.trim(),
      });
    } else {
      state.setReportTarget({
        kind: "general",
        label: value,
      });
    }
  }

  const targetValue =
    draft.target.kind === "room"
      ? draft.target.roomId
      : draft.target.kind === "user"
        ? draft.target.userId
        : draft.target.label;

  async function submit() {
    if (
      !confirmed ||
      !state.reportDraftValid
    ) {
      return;
    }

    const accepted = window.confirm(
      tr
        ? "Bu şikâyet yetkili ROOMA moderatörlerine gönderilsin mi?"
        : "Submit this report to authorized ROOMA moderators?"
    );

    if (!accepted) return;

    const success =
      await state.submitReport(true);

    if (success) {
      setConfirmed(false);
    }
  }

  return (
    <fieldset
      disabled={!state.canEdit}
      className="grid min-w-0 gap-4 border-0 p-0"
    >
      <p className={muted}>
        {tr
          ? "Gerçek bir güvenlik şikâyeti oluşturuyorsun. Şikâyet açıklamanı yetkili moderatörler inceleyebilir."
          : "You are creating a real safety report. Authorized moderators may review its contents."}
      </p>

      {!fixedTarget && (
        <label className="grid gap-2 text-sm font-semibold">
          {tr
            ? "Şikâyet türü"
            : "Report target type"}

          <select
            className={field}
            value={draft.target.kind}
            onChange={(event) =>
              setTargetKind(
                event.target.value
              )
            }
          >
            <option value="general">
              {tr
                ? "Genel güvenlik sorunu"
                : "General safety issue"}
            </option>

            <option value="room">
              {tr ? "İlan" : "Listing"}
            </option>

            <option value="user">
              {tr ? "Kullanıcı" : "User"}
            </option>
          </select>
        </label>
      )}

      {fixedTarget ? (
        <div className={information}>
          <strong>{c.target}</strong>

          <p dir="auto" className="break-all">
            {targetLabel || targetValue}
          </p>
        </div>
      ) : (
        <label className="grid gap-2 text-sm font-semibold">
          {draft.target.kind === "general"
            ? tr
              ? "Şikâyet konusu"
              : "Report subject"
            : draft.target.kind === "room"
              ? tr
                ? "İlan kimliği (UUID)"
                : "Listing ID (UUID)"
              : tr
                ? "Kullanıcı kimliği (UUID)"
                : "User ID (UUID)"}

          <input
            className={field}
            dir="auto"
            maxLength={
              draft.target.kind === "general"
                ? 160
                : 36
            }
            value={targetValue}
            onChange={(event) =>
              setTargetValue(
                event.target.value
              )
            }
          />
        </label>
      )}

      <label className="grid gap-2 text-sm font-semibold">
        {c.reason}

        <select
          className={field}
          value={draft.reason}
          onChange={(event) => {
            const reason =
              reportReasons.find(
                (item) =>
                  item === event.target.value
              );

            if (reason) {
              state.setReportReason(reason);
              setConfirmed(false);
            }
          }}
        >
          {reportReasons.map((reason) => (
            <option
              key={reason}
              value={reason}
            >
              {c[reason]}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-sm font-semibold">
        {c.details}

        <textarea
          className={field}
          rows={5}
          maxLength={1000}
          dir="auto"
          value={draft.details}
          onChange={(event) => {
            state.setReportDetails(
              event.target.value
            );

            setConfirmed(false);
          }}
        />

        <span className="text-end text-xs font-normal">
          {draft.details.length} / 1000
        </span>
      </label>

      <p className={muted}>
        {tr
          ? "Şifre, banka kartı bilgisi, kimlik belgesi veya gereksiz kişisel bilgi paylaşma."
          : "Do not include passwords, payment card details, identity documents or unnecessary personal information."}
      </p>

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
            ? "Şikâyet bilgilerimi kontrol ettim ve moderasyon ekibine gönderilmesini onaylıyorum."
            : "I have reviewed my report and approve submitting it to the moderation team."}
        </span>
      </label>

      <button
        type="button"
        className={primary}
        disabled={
          !confirmed ||
          !state.reportDraftValid
        }
        onClick={() => {
          void submit();
        }}
      >
        <RoomaIcon name="check" size={18} />

        {state.reporting
          ? tr
            ? "Gönderiliyor..."
            : "Submitting..."
          : tr
            ? "Şikâyeti gönder"
            : "Submit report"}
      </button>

      <button
        type="button"
        className={button}
        onClick={() => {
          const accepted = window.confirm(
            tr
              ? "Kaydedilmemiş şikâyet taslağı temizlensin mi?"
              : "Clear the unsaved report draft?"
          );

          if (
            state.discardReportDraft(
              accepted
            )
          ) {
            setConfirmed(false);
          }
        }}
      >
        {tr
          ? "Taslağı temizle"
          : "Clear draft"}
      </button>
    </fieldset>
  );
}

// ============================================
// 8. İLAN VE PROFİL ŞİKÂYET PANELİ
// ============================================

export function CloudReportPanel({
  target,
  label,
  demoTarget,
}: CloudReportProps) {
  // Demo ilanların orijinal yerel
  // şikâyet sistemi korunur.

  if (demoTarget !== undefined) {
    return (
      <ReportPanel target={demoTarget} />
    );
  }

  return (
    <RealReportPanel
      key={JSON.stringify(target)}
      target={target}
      label={label}
    />
  );
}

function RealReportPanel({
  target,
  label,
}: {
  target: ReportTarget;
  label?: string;
}) {
  const state = useTrust({
    initialTarget: target,
  });

  const { tr, c, dir } =
    useTrustLabels();

  const [expanded, setExpanded] =
    useState(false);

  return (
    <section className={panel} dir={dir}>
      <h2 className={heading}>
        <RoomaIcon name="info" size={21} />

        {c.report}
      </h2>

      <p className={`mt-2 ${muted}`}>
        {tr
          ? "Yanıltıcı ilanları, şüpheli davranışları ve güvenlik sorunlarını bildir."
          : "Report misleading listings, suspicious behavior and safety concerns."}
      </p>

      <button
        type="button"
        className={`mt-4 ${button}`}
        aria-expanded={expanded}
        onClick={() =>
          setExpanded((previous) => !previous)
        }
      >
        {expanded
          ? tr
            ? "Formu kapat"
            : "Close form"
          : tr
            ? "Şikâyet oluştur"
            : "Create report"}
      </button>

      {expanded && (
        <div className="mt-4 grid gap-4">
          {state.mode !== "loading" && (
            <CloudReportComposer
              key={state.userId ?? "guest"}
              state={state}
              fixedTarget
              targetLabel={label}
            />
          )}

          <TrustFeedback state={state} />
        </div>
      )}

      <Link
        href="/safety"
        className="mt-4 inline-block text-sm font-semibold text-[var(--rooma-link)] underline"
      >
        {c.safety}
      </Link>
    </section>
  );
}

// ============================================
// 9. ŞİKÂYET DURUM KARTI
// ============================================

function SafetyReportCard({
  report,
  state,
}: {
  report: CloudSafetyReport;
  state: Controller;
}) {
  const {
    tr,
    c,
    locale,
    reportStatus,
  } = useTrustLabels();

  async function withdraw() {
    if (!state.canWithdraw(report)) {
      return;
    }

    const confirmed = window.confirm(
      tr
        ? "Bu şikâyet geri çekilsin mi? Önceki kayıt ve değişiklik geçmişi korunacaktır."
        : "Withdraw this report? Its previous records and history will be retained."
    );

    if (!confirmed) return;

    await state.withdrawReport(
      report.id,
      report.revision,
      true
    );
  }

  return (
    <article className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-[var(--rooma-line)] bg-[var(--rooma-raised)] px-3 py-1 text-xs font-semibold">
          {reportStatus(report.status)}
        </span>

        <small className={muted}>
          {formatSafetyTimestamp(
            report.createdAt,
            locale
          )}
        </small>
      </div>

      <h3
        className="break-words font-semibold"
        dir="auto"
      >
        {report.targetLabel}
      </h3>

      <p className="text-sm">
        {c.reason}:{" "}
        <strong>{c[report.reason]}</strong>
      </p>

      <div className={information}>
        <strong>{c.details}</strong>

        <p
          className="whitespace-pre-wrap break-words"
          dir="auto"
        >
          {report.details}
        </p>
      </div>

      {report.resolution && (
        <div className={information}>
          <strong>
            {tr
              ? "Moderasyon yanıtı"
              : "Moderation response"}
          </strong>

          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {report.resolution}
          </p>
        </div>
      )}

      <small className={muted}>
        {tr
          ? "Son güncelleme"
          : "Last updated"}

        {": "}

        {formatSafetyTimestamp(
          report.updatedAt,
          locale
        )}
      </small>

      <div className="flex flex-wrap gap-2">
        {state.canWithdraw(report) && (
          <button
            type="button"
            className={button}
            onClick={() => {
              void withdraw();
            }}
          >
            {tr
              ? "Şikâyeti geri çek"
              : "Withdraw report"}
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
            void state.loadReportHistory(
              report.id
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
            void state.exportReport(
              report.id
            );
          }}
        >
          {tr
            ? "JSON dışa aktar"
            : "Export JSON"}
        </button>
      </div>

      {report.targetRoomId && (
        <Link
          href={`/rooms/${encodeURIComponent(
            report.targetRoomId
          )}`}
          className="text-sm font-semibold text-[var(--rooma-link)] underline"
        >
          {tr
            ? "İlanı görüntüle"
            : "View listing"}
        </Link>
      )}
    </article>
  );
}

// ============================================
// 10. ŞİKÂYET TAKİP PANELİ
// ============================================

function ReportsWorkspace({
  state,
}: {
  state: Controller;
}) {
  const {
    tr,
    c,
    reportStatus,
  } = useTrustLabels();

  const [filter, setFilter] =
    useState<ReportFilter>("all");

  const [showForm, setShowForm] =
    useState(false);

  const reports =
    filter === "all"
      ? state.reports
      : state.reports.filter(
          (report) =>
            report.status === filter
        );

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: tr ? "Toplam" : "Total",
            value: state.reportCounts.total,
          },
          {
            label: tr ? "Bekleyen" : "Pending",
            value: state.reportCounts.pending,
          },
          {
            label: tr ? "İncelenen" : "Reviewing",
            value: state.reportCounts.reviewing,
          },
          {
            label: tr ? "Sonuçlanan" : "Closed",
            value: state.closedReports.length,
          },
        ].map((item) => (
          <div
            className={card}
            key={item.label}
          >
            <span className={muted}>
              {item.label}
            </span>

            <strong className="text-2xl tabular-nums">
              {item.value}
            </strong>
          </div>
        ))}
      </div>

      <button
        type="button"
        className={primary}
        aria-expanded={showForm}
        onClick={() =>
          setShowForm((previous) => !previous)
        }
      >
        {showForm
          ? tr
            ? "Yeni şikâyet formunu kapat"
            : "Close new report form"
          : c.report}
      </button>

      {showForm && (
        <div className={card}>
          <CloudReportComposer state={state} />
        </div>
      )}

      <label className="grid gap-2 text-sm font-semibold">
        {tr
          ? "Şikâyet durumuna göre filtrele"
          : "Filter by report status"}

        <select
          className={field}
          value={filter}
          onChange={(event) => {
            if (event.target.value === "all") {
              setFilter("all");
              return;
            }

            const status =
              reportStatuses.find(
                (item) =>
                  item === event.target.value
              );

            if (status) {
              setFilter(status);
            }
          }}
        >
          <option value="all">
            {tr ? "Tümü" : "All"}
          </option>

          {reportStatuses.map((status) => (
            <option key={status} value={status}>
              {reportStatus(status)}
            </option>
          ))}
        </select>
      </label>

      {!state.loading &&
        !state.error &&
        reports.length === 0 && (
          <p className={muted}>
            {tr
              ? "Gösterilecek şikâyet bulunmuyor."
              : "No reports to display."}
          </p>
        )}

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {reports.map((report) => (
          <SafetyReportCard
            key={report.id}
            report={report}
            state={state}
          />
        ))}
      </div>
    </div>
  );
}

// ============================================
// 11. KULLANICI ENGELLEME BUTONU
// ============================================

export function CloudBlockUserButton({
  targetUserId,
  displayName,
}: CloudBlockProps) {
  const state = useTrust();

  const { tr } = useTrustLabels();

  if (
    !uuidPattern.test(targetUserId) ||
    targetUserId === state.userId
  ) {
    return null;
  }

  if (state.mode === "loading") {
    return (
      <p className={muted}>
        {tr ? "Yükleniyor..." : "Loading..."}
      </p>
    );
  }

  if (!state.authenticated) {
    return <SignInNotice />;
  }

  const blocked =
    state.isBlocked(targetUserId);

  async function toggle() {
    const confirmed = window.confirm(
      blocked
        ? tr
          ? `${displayName ?? "Kullanıcı"} için engel kaldırılsın mı?`
          : `Unblock ${displayName ?? "this user"}?`
        : tr
          ? `${displayName ?? "Kullanıcı"} engellensin mi?`
          : `Block ${displayName ?? "this user"}?`
    );

    if (!confirmed) return;

    if (blocked) {
      await state.unblockUser(
        targetUserId,
        true
      );
    } else {
      await state.blockUser(
        targetUserId,
        true
      );
    }
  }

  return (
    <div className="grid gap-3">
      <button
        type="button"
        className={button}
        disabled={
          blocked
            ? !state.canUnblock(targetUserId)
            : !state.canBlock(targetUserId)
        }
        onClick={() => {
          void toggle();
        }}
      >
        {blocked
          ? tr
            ? "Engeli kaldır"
            : "Unblock user"
          : tr
            ? "Kullanıcıyı engelle"
            : "Block user"}
      </button>

      <TrustFeedback state={state} />
    </div>
  );
}

// ============================================
// 12. ENGELLENEN KULLANICILAR PANELİ
// ============================================

function BlocksWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { tr, locale } =
    useTrustLabels();

  const [targetId, setTargetId] =
    useState("");

  const [showInactive, setShowInactive] =
    useState(false);

  const target = targetId.trim();

  const valid =
    uuidPattern.test(target) &&
    target !== state.userId;

  async function block() {
    if (
      !valid ||
      !state.canBlock(target)
    ) {
      return;
    }

    if (
      !window.confirm(
        tr
          ? "Bu kullanıcı engellensin mi?"
          : "Block this user?"
      )
    ) {
      return;
    }

    const success =
      await state.blockUser(
        target,
        true
      );

    if (success) {
      setTargetId("");
    }
  }

  async function unblock(
    userId: string
  ) {
    if (!state.canUnblock(userId)) {
      return;
    }

    if (
      !window.confirm(
        tr
          ? "Bu kullanıcının engeli kaldırılsın mı?"
          : "Unblock this user?"
      )
    ) {
      return;
    }

    await state.unblockUser(
      userId,
      true
    );
  }

  const blocks = showInactive
    ? state.blocks
    : state.activeBlocks;

  return (
    <div className="grid min-w-0 gap-4">
      <div className={card}>
        <h3 className="font-semibold">
          {tr
            ? "Kullanıcı engelle"
            : "Block a user"}
        </h3>

        <p className={muted}>
          {tr
            ? "Engelleme tercihin hesabına kaydedilir. Mesajlaşma ve keşif üzerindeki engelleme kuralları ilgili backend entegrasyonları tamamlandığında uygulanacaktır."
            : "Your block preference is saved to your account. Messaging and discovery restrictions require their corresponding backend integrations."}
        </p>

        <label className="grid gap-2 text-sm font-semibold">
          {tr
            ? "Kullanıcı kimliği (UUID)"
            : "User ID (UUID)"}

          <input
            className={field}
            dir="ltr"
            maxLength={36}
            value={targetId}
            disabled={!state.canEdit}
            onChange={(event) =>
              setTargetId(
                event.target.value
              )
            }
          />
        </label>

        <button
          type="button"
          className={primary}
          disabled={
            !valid ||
            !state.canBlock(target)
          }
          onClick={() => {
            void block();
          }}
        >
          {tr
            ? "Kullanıcıyı engelle"
            : "Block user"}
        </button>
      </div>

      <h3 className="font-semibold">
        {tr
          ? "Engellenen kullanıcılar"
          : "Blocked users"}

        {" · "}
        {state.activeBlocks.length}
      </h3>

      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 accent-[var(--rooma-focus)]"
          checked={showInactive}
          onChange={(event) =>
            setShowInactive(
              event.target.checked
            )
          }
        />

        {tr
          ? "Önceki engel kayıtlarını da göster"
          : "Show previous block records"}
      </label>

      {!state.loading &&
        !state.error &&
        blocks.length === 0 && (
          <p className={muted}>
            {tr
              ? "Engel kaydı bulunmuyor."
              : "No block records."}
          </p>
        )}

      {blocks.map((block) => (
        <article
          key={block.blockedId}
          className={card}
        >
          <strong>
            {block.active
              ? tr
                ? "Engellendi"
                : "Blocked"
              : tr
                ? "Engel kaldırıldı"
                : "Unblocked"}
          </strong>

          <p
            dir="ltr"
            className="break-all text-sm"
          >
            {block.blockedId}
          </p>

          <p className={muted}>
            {formatSafetyTimestamp(
              block.updatedAt,
              locale
            )}
          </p>

          <div className="flex flex-wrap gap-2">
            {block.active ? (
              <button
                type="button"
                className={button}
                disabled={
                  !state.canUnblock(
                    block.blockedId
                  )
                }
                onClick={() => {
                  void unblock(
                    block.blockedId
                  );
                }}
              >
                {tr
                  ? "Engeli kaldır"
                  : "Unblock"}
              </button>
            ) : (
              <button
                type="button"
                className={button}
                disabled={
                  !state.canBlock(
                    block.blockedId
                  )
                }
                onClick={() => {
                  const confirmed =
                    window.confirm(
                      tr
                        ? "Kullanıcı yeniden engellensin mi?"
                        : "Block this user again?"
                    );

                  if (confirmed) {
                    void state.blockUser(
                      block.blockedId,
                      true
                    );
                  }
                }}
              >
                {tr
                  ? "Yeniden engelle"
                  : "Block again"}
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
                void state.loadBlockHistory(
                  block.blockedId
                );
              }}
            >
              {tr ? "Geçmiş" : "History"}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

// ============================================
// 13. İLAN DOĞRULAMA BAŞVURU FORMU
// ============================================

function VerificationComposer({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useTrustLabels();

  const draft =
    state.verificationDraft;

  const [confirmed, setConfirmed] =
    useState(false);

  if (!draft) return null;

  // Orijinal üç maddelik hazırlık
  // listesinin anlamı korunur.

  const checklist = tr
    ? [
        "İlan verme yetkimi kontrol ettim.",
        "Adres ve ilan bilgilerini kontrol ettim.",
        "Güncel oda fotoğraflarını hazırladım.",
      ]
    : [
        "I have checked my authority to list the property.",
        "I have checked the address and property details.",
        "I have prepared current room photographs.",
      ];

  const room =
    state.ownedRooms.find(
      (item) => item.id === draft.roomId
    );

  async function submit() {
    if (
      !confirmed ||
      !state.verificationDraftValid
    ) {
      return;
    }

    if (
      !window.confirm(
        tr
          ? "İlan doğrulama başvurusu moderatör incelemesine gönderilsin mi?"
          : "Submit the listing verification request for moderator review?"
      )
    ) {
      return;
    }

    const success =
      await state.submitVerification(true);

    if (success) {
      setConfirmed(false);
    }
  }

  return (
    <div className={card}>
      <h3 className="font-semibold">
        {tr
          ? "İlan doğrulama hazırlığı"
          : "Listing verification preparation"}
      </h3>

      <p className="break-words text-sm" dir="auto">
        {room?.title ?? draft.roomId}
      </p>

      <p className={information}>
        {tr
          ? "Bu liste yalnızca kendi hazırlığını belirtir. Kutuların tamamlanması doğrulanmış ilan rozeti oluşturmaz."
          : "This checklist describes your own preparation. Completing it does not grant a verified listing badge."}
      </p>

      {state.verificationConflict && (
        <div className={warning} role="alert">
          <p>
            {tr
              ? "Doğrulama kaydı değişmiş veya ilan artık başvuruya uygun değil. Mevcut taslağı kontrol et."
              : "The verification record changed or the listing is no longer eligible. Review the current draft."}
          </p>

          <button
            type="button"
            className={button}
            disabled={state.busy || state.loading}
            onClick={() => {
              const accepted = window.confirm(
                tr
                  ? "Eski taslak bırakılıp güncel kayıt üzerinden yeni taslak oluşturulsun mu?"
                  : "Discard this draft and start a new one using the current record?"
              );

              if (!accepted) return;

              if (
                state.beginVerification(
                  draft.roomId,
                  true
                )
              ) {
                setConfirmed(false);
              }
            }}
          >
            {tr
              ? "Güncel sürümden başla"
              : "Restart from current revision"}
          </button>
        </div>
      )}

      <fieldset
        disabled={
          !state.canEdit ||
          state.verificationConflict
        }
        className="grid gap-4 border-0 p-0"
      >
        {checklist.map((label, index) => (
          <label
            key={index}
            className="flex items-start gap-3 text-sm leading-relaxed"
          >
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--rooma-focus)]"
              checked={
                draft.checklist[index] === true
              }
              onChange={() => {
                state.toggleVerificationItem(
                  index
                );

                setConfirmed(false);
              }}
            />

            <span>{label}</span>
          </label>
        ))}

        <p className={muted}>
          {draft.checklist.filter(Boolean).length}
          {" / 3"}
        </p>

        <div className="h-2 overflow-hidden rounded-full bg-[var(--rooma-raised)]">
          <div
            className="h-full rounded-full bg-[var(--rooma-link)]"
            style={{
              width: `${
                draft.checklist.filter(Boolean)
                  .length / 3 * 100
              }%`,
            }}
          />
        </div>

        <label className="grid gap-2 text-sm font-semibold">
          {tr
            ? "Moderatöre açıklama"
            : "Note to moderator"}

          <textarea
            className={field}
            rows={4}
            maxLength={1000}
            dir="auto"
            value={draft.hostNote}
            onChange={(event) => {
              state.setVerificationNote(
                event.target.value
              );

              setConfirmed(false);
            }}
          />
        </label>

        <p className={muted}>
          {tr
            ? "Bu alana kimlik, tapu, banka bilgileri veya diğer hassas belgeleri ekleme."
            : "Do not include identity documents, property deeds, bank details or other sensitive documents here."}
        </p>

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
              ? "Hazırlık bilgilerimin doğru olduğunu ve incelemeye gönderilmesini onaylıyorum."
              : "I confirm that my preparation information is accurate and approve its submission for review."}
          </span>
        </label>

        <button
          type="button"
          className={primary}
          disabled={
            !confirmed ||
            !state.verificationDraftValid
          }
          onClick={() => {
            void submit();
          }}
        >
          {state.submittingVerification
            ? tr
              ? "Gönderiliyor..."
              : "Submitting..."
            : tr
              ? "Doğrulama başvurusu gönder"
              : "Submit verification request"}
        </button>
      </fieldset>

      <button
        type="button"
        className={button}
        disabled={state.loading || state.busy}
        onClick={() => {
          const accepted = window.confirm(
            tr
              ? "Kaydedilmemiş doğrulama taslağı kapatılsın mı?"
              : "Discard the unsaved verification draft?"
          );

          state.discardVerificationDraft(
            accepted
          );
        }}
      >
        {tr ? "Vazgeç" : "Cancel"}
      </button>
    </div>
  );
}

// ============================================
// 14. İLAN SAHİBİ DOĞRULAMA PANELİ
// ============================================

function VerificationWorkspace({
  state,
  onlyRoomId,
}: {
  state: Controller;
  onlyRoomId?: string;
}) {
  const {
    tr,
    locale,
    verificationStatus,
  } = useTrustLabels();

  const rooms = onlyRoomId
    ? state.ownedRooms.filter(
        (room) =>
          room.id === onlyRoomId
      )
    : state.ownedRooms;

  function begin(roomId: string) {
    const replacing =
      state.verificationDraft !== null;

    if (
      replacing &&
      !window.confirm(
        tr
          ? "Mevcut kaydedilmemiş doğrulama taslağı değiştirilsin mi?"
          : "Replace the current unsaved verification draft?"
      )
    ) {
      return;
    }

    state.beginVerification(
      roomId,
      replacing
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <p className={muted}>
        {tr
          ? "Yayınlanmış gerçek ilanların için doğrulama başvurusu oluşturabilirsin. Son karar yetkili moderatöre aittir."
          : "Request verification for published real listings. Final decisions belong to authorized moderators."}
      </p>

      {!state.loading &&
        !state.error &&
        rooms.length === 0 && (
          <p className={information}>
            {tr
              ? "Doğrulama yönetimi için hesabına ait bir ilan bulunmuyor."
              : "No owned listing is available for verification management."}
          </p>
        )}

      {rooms.map((room) => {
        const verification =
          state.verificationFor(room.id);

        const status =
          verification?.status ??
          "unverified";

        return (
          <article
            key={room.id}
            className={card}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3
                className="break-words font-semibold"
                dir="auto"
              >
                {room.title}
              </h3>

              <span
                className={[
                  "rounded-full border px-3 py-1 text-xs font-semibold",

                  status === "verified"
                    ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                    : "border-[var(--rooma-line)] bg-[var(--rooma-raised)]",
                ].join(" ")}
              >
                {verificationStatus(status)}
              </span>
            </div>

            <p className={muted}>
              {room.city}
              {" · "}
              {room.status}
            </p>

            {verification && (
              <>
                <p className={muted}>
                  {tr
                    ? "Başvuru tarihi"
                    : "Submitted at"}

                  {": "}

                  {formatSafetyTimestamp(
                    verification.submittedAt,
                    locale
                  )}
                </p>

                {verification.hostNote && (
                  <div className={information}>
                    <strong>
                      {tr
                        ? "Başvuru açıklaman"
                        : "Your request note"}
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
                        ? "Moderatör yanıtı"
                        : "Moderator response"}
                    </strong>

                    <p
                      className="whitespace-pre-wrap break-words"
                      dir="auto"
                    >
                      {verification.moderatorNote}
                    </p>
                  </div>
                )}
              </>
            )}

            {state.canRequestVerification(
              room.id
            ) && (
              <button
                type="button"
                className={primary}
                onClick={() =>
                  begin(room.id)
                }
              >
                {tr
                  ? "Doğrulama başvurusu hazırla"
                  : "Prepare verification request"}
              </button>
            )}

            {status === "pending" && (
              <p className={muted}>
                {tr
                  ? "Başvurun moderatör incelemesini bekliyor."
                  : "Your request is awaiting moderator review."}
              </p>
            )}

            {status === "verified" && (
              <p className={muted}>
                {tr
                  ? "İlan bilgilerinde değişiklik yapılırsa yeniden doğrulama gerekebilir."
                  : "Changes to listing information may require renewed verification."}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {verification && (
                <>
                  <button
                    type="button"
                    className={button}
                    disabled={
                      state.loading ||
                      state.busy
                    }
                    onClick={() => {
                      void state.loadVerificationHistory(
                        room.id
                      );
                    }}
                  >
                    {tr
                      ? "Geçmiş"
                      : "History"}
                  </button>

                  <button
                    type="button"
                    className={button}
                    disabled={
                      state.loading ||
                      state.busy
                    }
                    onClick={() => {
                      void state.exportVerification(
                        room.id
                      );
                    }}
                  >
                    {tr
                      ? "JSON dışa aktar"
                      : "Export JSON"}
                  </button>
                </>
              )}

              <Link
                className={button}
                href={`/rooms/${encodeURIComponent(
                  room.id
                )}`}
              >
                {tr ? "İlanı aç" : "View listing"}
              </Link>
            </div>
          </article>
        );
      })}

      {state.verificationDraft &&
        (
          !onlyRoomId ||
          state.verificationDraft.roomId ===
            onlyRoomId
        ) && (
          <VerificationComposer
            key={`${
              state.verificationDraft.roomId
            }:${
              state.verificationDraft.revision
            }`}
            state={state}
          />
        )}
    </div>
  );
}

// ============================================
// 15. TEK İLANA AİT DOĞRULAMA YÖNETİMİ
// ============================================

export function CloudVerificationPanel({
  roomId,
}: {
  roomId: string;
}) {
  const state = useTrust();

  const { tr } = useTrustLabels();

  return (
    <section className={panel}>
      <h2 className={heading}>
        <RoomaIcon name="info" size={21} />

        {tr
          ? "İlan doğrulaması"
          : "Listing verification"}
      </h2>

      <div className="mt-4 grid gap-4">
        <CloudVerificationBadge
          roomId={roomId}
        />

        {state.authenticated &&
          state.ownedRooms.some(
            (room) => room.id === roomId
          ) && (
            <VerificationWorkspace
              key={state.userId}
              state={state}
              onlyRoomId={roomId}
            />
          )}

        <TrustFeedback state={state} />

        <TrustHistoryViewer state={state} />
      </div>
    </section>
  );
}

// ============================================
// 16. GÜVENLİK DEĞİŞİKLİK GEÇMİŞİ
// ============================================

function TrustHistoryViewer({
  state,
}: {
  state: Controller;
}) {
  const {
    tr,
    locale,
    reportStatus,
  } = useTrustLabels();

  const history = state.history;

  if (
    !state.authenticated ||
    !history
  ) {
    return null;
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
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
      </div>

      {history.entries.length === 0 && (
        <p className={muted}>
          {tr
            ? "Önceki işlem kaydı bulunmuyor."
            : "No previous activity records."}
        </p>
      )}

      {history.kind === "report"
        ? history.entries.map((entry) => (
            <article
              key={entry.id}
              className={information}
            >
              <strong>
                {tr ? "Sürüm" : "Revision"}
                {" "}
                {entry.revision}
              </strong>

              <p>
                {reportStatus(
                  entry.snapshot.status
                )}
              </p>

              <p className={muted}>
                {formatSafetyTimestamp(
                  entry.createdAt,
                  locale
                )}
              </p>

              {entry.snapshot.resolution && (
                <p
                  className="whitespace-pre-wrap break-words"
                  dir="auto"
                >
                  {entry.snapshot.resolution}
                </p>
              )}
            </article>
          ))
        : history.entries.map((entry) => {
            const snapshot =
              entry.snapshot;

            return (
              <article
                key={entry.id}
                className={information}
              >
                <p className={muted}>
                  {formatSafetyTimestamp(
                    entry.createdAt,
                    locale
                  )}
                </p>

                {entry.entityKind === "block" && (
                  <strong>
                    {snapshot.active === true
                      ? tr
                        ? "Önceki durum: Engellendi"
                        : "Previous state: Blocked"
                      : tr
                        ? "Önceki durum: Engel kaldırıldı"
                        : "Previous state: Unblocked"}
                  </strong>
                )}

                {entry.entityKind ===
                  "verification" && (
                  <>
                    <strong>
                      {tr
                        ? "Önceki doğrulama durumu"
                        : "Previous verification state"}
                    </strong>

                    <p>
                      {typeof snapshot.status ===
                      "string"
                        ? snapshot.status
                        : "—"}
                    </p>

                    {typeof snapshot.moderator_note ===
                      "string" &&
                      snapshot.moderator_note && (
                        <p
                          dir="auto"
                          className="whitespace-pre-wrap break-words"
                        >
                          {snapshot.moderator_note}
                        </p>
                      )}
                  </>
                )}
              </article>
            );
          })}
    </section>
  );
}

// ============================================
// 17. DEĞERLENDİRME KAYITLARI
// ============================================

function ReviewsWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { tr, c, locale } =
    useTrustLabels();

  return (
    <div className="grid gap-4">
      <p className={information}>
        {tr
          ? "Gerçek değerlendirme kayıtları burada görüntülenecek. Değerlendirme oluşturma ve moderasyon sistemi henüz tamamlanmadı. Yerel demo değerlendirmelerin korunmaktadır."
          : "Real review records will appear here. Review creation and moderation are not yet complete. Your local demo reviews are retained."}
      </p>

      {!state.loading &&
        !state.error &&
        state.reviews.length === 0 && (
          <p className={muted}>
            {tr
              ? "Hesabında gerçek değerlendirme kaydı bulunmuyor."
              : "No real review records in your account."}
          </p>
        )}

      {state.reviews.map((review) => (
        <article
          key={review.id}
          className={card}
        >
          <h3 className="font-semibold">
            {c[review.kind]}
          </h3>

          <p className={muted}>
            {review.status}
            {" · "}
            {formatSafetyTimestamp(
              review.updatedAt,
              locale
            )}
          </p>

          <div className="grid gap-2">
            {Object.entries(
              review.scores
            ).map(([key, score]) => (
              <div
                key={key}
                className="flex justify-between gap-3 text-sm"
              >
                <span>{key}</span>

                <strong>
                  {score ? `${score}/5` : "—"}
                </strong>
              </div>
            ))}
          </div>

          {review.period && (
            <p className={muted}>
              {review.period}
            </p>
          )}

          {review.comment && (
            <p
              className="whitespace-pre-wrap break-words text-sm"
              dir="auto"
            >
              {review.comment}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

// ============================================
// 18. ORİJİNAL DEMO DEĞERLENDİRMELERİ
// ============================================

export function CloudReviewPanel({
  kind,
  demoId,
}: {
  kind: ReviewKind;
  demoId?: number;
}) {
  const { tr, c } = useTrustLabels();

  if (demoId !== undefined) {
    return (
      <ReviewPanel
        kind={kind}
        id={demoId}
      />
    );
  }

  return (
    <section className={panel}>
      <h2 className={heading}>
        {c[kind]}
      </h2>

      <p className={`mt-3 ${muted}`}>
        {tr
          ? "Gerçek değerlendirmelerin gönderilmesi ve yayınlanması henüz etkin değil."
          : "Submitting and publishing real reviews is not yet enabled."}
      </p>
    </section>
  );
}

// ============================================
// 19. ESKİ YEREL VERİ ÖNİZLEMESİ
// ============================================

function LegacySafetyPreview({
  entry,
}: {
  entry: LegacySafetyEntry;
}) {
  const { tr, c } = useTrustLabels();

  const preview =
    previewLegacySafety(entry);

  if (preview.kind === "reports") {
    return (
      <div className="grid gap-2">
        <p className={muted}>
          {tr
            ? "Yerel şikâyet taslakları"
            : "Local report drafts"}

          {": "}
          {preview.reports.length}
        </p>

        {preview.reports.map((report) => (
          <details
            key={report.id}
            className="rounded-lg border border-[var(--rooma-line)] p-3"
          >
            <summary className="cursor-pointer break-words text-sm font-semibold">
              {report.target}
              {" · "}
              {c[report.reason]}
            </summary>

            <p
              className="mt-2 whitespace-pre-wrap break-words text-sm"
              dir="auto"
            >
              {report.details}
            </p>
          </details>
        ))}
      </div>
    );
  }

  if (preview.kind === "review") {
    return (
      <div className={information}>
        <strong>
          {c[preview.reviewKind]}
        </strong>

        <p>
          {tr
            ? "Puanlanan kategori"
            : "Rated categories"}

          {": "}
          {preview.summary.count}
        </p>

        <p>
          {tr
            ? "Ortalama puan"
            : "Average score"}

          {": "}

          {preview.summary.average === null
            ? "—"
            : preview.summary.average.toFixed(1)}

          {" / 5"}
        </p>

        {preview.draft.comment && (
          <p
            className="whitespace-pre-wrap break-words"
            dir="auto"
          >
            {preview.draft.comment}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={information}>
      <strong>
        {tr
          ? "Yerel doğrulama hazırlığı"
          : "Local verification preparation"}
      </strong>

      <p>
        {preview.checklist.filter(Boolean).length}
        {" / 3"}
      </p>

      <p className={muted}>
        {tr
          ? "Bu kayıt gerçek ilan doğrulaması değildir."
          : "This record is not a real listing verification."}
      </p>
    </div>
  );
}

// ============================================
// 20. ESKİ GÜVENLİK VERİLERİNİ ARŞİVLE
// ============================================

function LegacySafetyWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { tr, locale } =
    useTrustLabels();

  const [selected, setSelected] =
    useState<LegacySafetyEntry[]>([]);

  const [confirmed, setConfirmed] =
    useState(false);

  const entries =
    state.unarchivedEntries;

  const currentSelection =
    selected.filter((entry) =>
      entries.some(
        (current) =>
          current.key === entry.key &&
          current.rawData === entry.rawData
      )
    );

  const changed =
    currentSelection.length !==
    selected.length;

  async function archive() {
    if (
      !confirmed ||
      changed ||
      !state.userId ||
      !state.canEdit ||
      currentSelection.length === 0
    ) {
      return;
    }

    const success =
      await state.importLegacy(
        currentSelection.map(
          (entry) => entry.key
        ),

        true,

        state.userId,

        currentSelection
      );

    if (success) {
      setSelected([]);
      setConfirmed(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className={information}>
        <strong>
          {tr
            ? "Eski güvenlik verilerini koru"
            : "Preserve previous safety data"}
        </strong>

        <p>
          {tr
            ? "Seçtiğin eski yerel kayıtları hesabına özel arşive aktarabilirsin. Tarayıcı kayıtların silinmez. Eski şikâyetler gönderilmez, yorumlar yayınlanmaz ve doğrulama rozeti oluşturulmaz."
            : "Archive selected local records privately in your account. Browser records are retained. Reports are not submitted, reviews are not published and verification badges are not granted."}
        </p>
      </div>

      {entries.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              disabled={!state.canEdit}
              onClick={() => {
                setSelected(
                  entries.map(
                    (entry) => ({ ...entry })
                  )
                );

                setConfirmed(false);
              }}
            >
              {tr
                ? "Tümünü seç"
                : "Select all"}
            </button>

            <button
              type="button"
              className={button}
              disabled={!state.canEdit}
              onClick={() => {
                setSelected([]);
                setConfirmed(false);
              }}
            >
              {tr
                ? "Seçimi temizle"
                : "Clear selection"}
            </button>
          </div>

          {changed && (
            <p className={warning} role="alert">
              {tr
                ? "Seçilen bazı kayıtlar değişti. Seçimi temizleyip güncel kayıtları yeniden incele."
                : "Some selected records changed. Clear the selection and review the current records."}
            </p>
          )}

          {entries.map((entry) => (
            <article
              key={entry.key}
              className={card}
            >
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-[var(--rooma-focus)]"
                  disabled={!state.canEdit}
                  checked={currentSelection.some(
                    (item) =>
                      item.key === entry.key
                  )}
                  onChange={(event) => {
                    const checked =
                      event.target.checked;

                    setSelected((previous) => {
                      const remaining =
                        previous.filter(
                          (item) =>
                            item.key !== entry.key
                        );

                      return checked
                        ? [
                            ...remaining,
                            { ...entry },
                          ]
                        : remaining;
                    });

                    setConfirmed(false);
                  }}
                />

                <span className="break-all">
                  {entry.key}
                </span>
              </label>

              <LegacySafetyPreview
                entry={entry}
              />
            </article>
          ))}

          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--rooma-focus)]"
              checked={confirmed && !changed}
              disabled={
                !state.canEdit ||
                changed ||
                currentSelection.length === 0
              }
              onChange={(event) =>
                setConfirmed(
                  event.target.checked
                )
              }
            />

            <span>
              {tr
                ? "Seçilen yerel kayıtların bana ait olduğunu ve mevcut hesabıma özel olarak arşivlenmesini onaylıyorum."
                : "I confirm that these selected records belong to me and approve archiving them privately in my current account."}
            </span>
          </label>

          <button
            type="button"
            className={primary}
            disabled={
              !state.canEdit ||
              !confirmed ||
              changed ||
              currentSelection.length === 0
            }
            onClick={() => {
              void archive();
            }}
          >
            {state.migrating
              ? tr
                ? "Arşivleniyor..."
                : "Archiving..."
              : tr
                ? `${currentSelection.length} kaydı arşivle`
                : `Archive ${currentSelection.length} records`}
          </button>
        </>
      )}

      {!state.loading &&
        !state.error &&
        entries.length === 0 && (
          <p className={muted}>
            {tr
              ? "Arşivlenmemiş yerel güvenlik kaydı bulunmuyor."
              : "No unarchived local safety records."}
          </p>
        )}

      <h3 className="font-semibold">
        {tr
          ? "Hesabındaki arşivler"
          : "Your archived records"}

        {" · "}
        {state.archives.length}
      </h3>

      {state.archives.map((archive) => (
        <article
          key={archive.id}
          className={card}
        >
          <strong className="break-all text-sm">
            {archive.sourceKey}
          </strong>

          <p className={muted}>
            {formatSafetyTimestamp(
              archive.createdAt,
              locale
            )}
          </p>

          <button
            type="button"
            className={button}
            disabled={
              state.loading ||
              state.busy
            }
            onClick={() => {
              void state.exportArchive(
                archive.id
              );
            }}
          >
            {tr
              ? "JSON dışa aktar"
              : "Export JSON"}
          </button>
        </article>
      ))}
    </div>
  );
}

// ============================================
// 21. GÜVENLİK BİLGİLENDİRMESİ
// ============================================

export function CloudSafetyTips() {
  const { tr } = useTrustLabels();

  const tips = tr
    ? [
        "Ödeme yapmadan önce ilanı ve ilan sahibinin yetkisini bağımsız olarak doğrula.",
        "Konaklama koşullarını yazılı olarak kontrol et.",
        "Şifreni, doğrulama kodlarını veya banka kartı bilgilerini paylaşma.",
        "Görüntüleme randevusunda güvenli buluşma koşullarını tercih et.",
        "Şüpheli davranışları güvenlik merkezi üzerinden bildir.",
      ]
    : [
        "Independently verify the listing and the host's authority before making payments.",
        "Review accommodation terms in writing.",
        "Never share passwords, verification codes or payment card details.",
        "Choose safe meeting arrangements for viewing appointments.",
        "Report suspicious behavior through the safety center.",
      ];

  return (
    <section className={panel}>
      <h2 className={heading}>
        <RoomaIcon name="info" size={21} />

        {tr
          ? "Güvenli konaklama"
          : "Safer accommodation"}
      </h2>

      <ul className="mt-4 grid gap-3">
        {tips.map((tip) => (
          <li
            key={tip}
            className="flex items-start gap-3 text-sm leading-relaxed"
          >
            <span className="mt-1 shrink-0">
              <RoomaIcon
                name="check"
                size={17}
              />
            </span>

            <span>{tip}</span>
          </li>
        ))}
      </ul>

      <p className={`mt-4 ${muted}`}>
        {tr
          ? "Acil tehlike durumlarında uygulama içi moderasyon yanıtını bekleme; bulunduğun ülkenin acil yardım hizmetlerine başvur."
          : "In immediate danger, do not wait for an in-app moderation response. Contact local emergency services."}
      </p>
    </section>
  );
}

// ============================================
// 22. ANA GÜVENLİK MERKEZİ
// ============================================

export function CloudSafetyDashboard() {
  const state = useTrust();

  const { tr, c, dir, locale } =
    useTrustLabels();

  return (
    <section
      id="safety-center"
      lang={locale}
      dir={dir}
      className="grid min-w-0 scroll-mt-24 gap-6"
    >
      <div className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={heading}>
            <RoomaIcon name="info" size={22} />

            {c.safety}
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
        </div>

        <p className={`mt-3 ${muted}`}>
          {tr
            ? "Şikâyetlerini, engellenen kullanıcıları, ilan doğrulama taleplerini ve eski güvenlik kayıtlarını yönet."
            : "Manage your reports, blocked users, listing verification requests and previous safety records."}
        </p>

        {state.mode === "guest" && (
          <div className="mt-4">
            <SignInNotice />
          </div>
        )}

        <div className="mt-4">
          <TrustFeedback state={state} />
        </div>
      </div>

      {state.authenticated && (
        <SafetyDashboardWorkspace
          key={state.userId}
          state={state}
        />
      )}

      <CloudSafetyTips />
    </section>
  );
}

// ============================================
// 23. GÜVENLİK MERKEZİ SEKMELERİ
// ============================================

function SafetyDashboardWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useTrustLabels();

  const [tab, setTab] =
    useState<SafetyTab>("reports");

  const tabs: {
    value: SafetyTab;
    label: string;
    count: number;
  }[] = [
    {
      value: "reports",
      label: tr
        ? "Şikâyetlerim"
        : "My reports",

      count: state.reports.length,
    },
    {
      value: "blocks",
      label: tr
        ? "Engellenenler"
        : "Blocked users",

      count: state.activeBlocks.length,
    },
    {
      value: "verification",
      label: tr
        ? "İlan doğrulama"
        : "Verification",

      count: state.pendingVerifications.length,
    },
    {
      value: "reviews",
      label: tr
        ? "Değerlendirmeler"
        : "Reviews",

      count: state.reviews.length,
    },
    {
      value: "archives",
      label: tr
        ? "Eski kayıtlar"
        : "Legacy records",

      count: state.unarchivedEntries.length,
    },
  ];

  return (
    <div className={panel}>
      <nav
        className="mb-6 flex flex-wrap gap-2"
        aria-label={
          tr
            ? "Güvenlik merkezi bölümleri"
            : "Safety center sections"
        }
      >
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={tab === item.value}
            className={[
              button,

              tab === item.value
                ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                : "",
            ].join(" ")}
            onClick={() =>
              setTab(item.value)
            }
          >
            {item.label}

            <span className="text-xs tabular-nums">
              {item.count}
            </span>
          </button>
        ))}
      </nav>

      {/* Sekme değiştirilirken taslaklar
          bileşen belleğinde korunur. */}

      <div hidden={tab !== "reports"}>
        <ReportsWorkspace state={state} />
      </div>

      <div hidden={tab !== "blocks"}>
        <BlocksWorkspace state={state} />
      </div>

      <div hidden={tab !== "verification"}>
        <VerificationWorkspace state={state} />
      </div>

      <div hidden={tab !== "reviews"}>
        <ReviewsWorkspace state={state} />
      </div>

      <div hidden={tab !== "archives"}>
        <LegacySafetyWorkspace state={state} />
      </div>

      {state.history && (
        <div className="mt-6">
          <TrustHistoryViewer state={state} />
        </div>
      )}
    </div>
  );
}

// ============================================
// 24. İLAN DETAY GÜVENLİK BİLEŞENİ
// ============================================

export function CloudRoomTrustPanel({
  roomId,
  title,
}: {
  roomId: string;
  title: string;
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <CloudVerificationPanel
        roomId={roomId}
      />

      <CloudReportPanel
        target={{
          kind: "room",
          roomId,
        }}
        label={title}
      />

      <CloudReviewPanel kind="room" />

      <CloudSafetyTips />
    </div>
  );
}

// ============================================
// 25. KULLANICI PROFİLİ GÜVENLİK BİLEŞENİ
// ============================================

export function CloudUserTrustPanel({
  targetUserId,
  displayName,
}: CloudBlockProps) {
  return (
    <div className="grid min-w-0 gap-4">
      <CloudReportPanel
        target={{
          kind: "user",
          userId: targetUserId,
        }}
        label={displayName}
      />

      <section className={panel}>
        <CloudBlockUserButton
          targetUserId={targetUserId}
          displayName={displayName}
        />
      </section>
    </div>
  );
}

// ============================================
// 26. DEFAULT EXPORT
// ============================================

export default CloudSafetyDashboard;
