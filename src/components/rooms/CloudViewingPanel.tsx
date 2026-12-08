
"use client";

import { useState } from "react";
import Link from "next/link";

import type { Room } from "@/data/rooms";

import ViewingPanel from "@/components/rooms/ViewingPanel";
import DesignCalendar from "@/components/ui/DesignCalendar";
import DesignDateRange from "@/components/ui/DesignDateRange";
import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";

import { useLanguage } from "@/lib/useLanguage";
import { viewingCopy } from "@/lib/viewingCopy";
import { rentalCopy } from "@/lib/rentalCopy";
import { listingCopy } from "@/lib/listingCopy";

import {
  viewingTimes,
} from "@/lib/rentalPlan";

import {
  VIEWING_ZONE,
  viewingNow,
  futureSlot,
  type ViewingSlot,
  type ViewingStatus,
} from "@/lib/viewingPlan";

import {
  parseCalendarDate,
  rangeAllowed,
  LAST_DATE,
} from "@/lib/calendarDate";

import {
  formatCloudViewing,
  isUpcomingViewing,
  previewLegacyViewing,
  type CloudViewingRequest,
} from "@/lib/supabase/viewing";

import {
  useViewing,
  type ViewingDecision,
} from "@/lib/useViewing";

// ============================================
// 1. BİLEŞEN MODELLERİ
// ============================================

type Props = {
  roomId: string;
  demoRoom?: Room;
  initial?: ViewingSlot;
};

type Controller = ReturnType<typeof useViewing>;

type DashboardRole = "all" | "student" | "host";

type RequestFilter =
  | "all"
  | "upcoming"
  | ViewingStatus;

const statusIndex: Record<
  ViewingStatus,
  4 | 5 | 6 | 7 | 8
> = {
  pending: 4,
  proposed: 5,
  confirmed: 6,
  declined: 7,
  cancelled: 8,
};

const requestStatuses: ViewingStatus[] = [
  "pending",
  "proposed",
  "confirmed",
  "declined",
  "cancelled",
];

// ============================================
// 2. TARİH GÖRÜNTÜLEME
// ============================================

function formatDate(
  value: string,
  locale: string
): string {
  const date = parseCalendarDate(value);

  if (!date) return "—";

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
    calendar: "gregory",
  }).format(date);
}

function formatTimestamp(
  value: string,
  locale: string
): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

// ============================================
// 3. GERÇEK RANDEVU DURUM ETİKETLERİ
// ============================================

function useViewingLabels() {
  const { locale } = useLanguage();

  const c = viewingCopy[locale];
  const r = rentalCopy[locale];
  const l = listingCopy[locale];

  const tr = locale === "tr";

  function statusLabel(status: ViewingStatus) {
    // Orijinal confirmed çevirisi
    // demo ibaresi içerdiği için gerçek
    // randevularda ayrı metin kullanılır.

    if (status === "confirmed") {
      return tr ? "Onaylandı" : "Confirmed";
    }

    return c[statusIndex[status]];
  }

  return {
    locale,
    tr,
    c,
    r,
    l,
    statusLabel,
  };
}

// ============================================
// 4. ORTAK TARİH VE SAAT FORMU
// ============================================

function SlotFields({
  value,
  onChange,
  disabled,
  dateBlocked,
}: {
  value: ViewingSlot;
  onChange: (slot: ViewingSlot) => void;
  disabled: boolean;
  dateBlocked?: (date: string) => boolean;
}) {
  const { c, r, tr } = useViewingLabels();

  const blocked = Boolean(
    value.date &&
    dateBlocked?.(value.date)
  );

  return (
    <fieldset
      className="rvw-fields"
      disabled={disabled}
    >
      <div className="rvw-pair">
        <DesignCalendar
          label={c[2]}
          value={value.date}
          min={viewingNow().date}
          max={LAST_DATE}
          popover
          required
          onChange={(date) =>
            onChange({
              ...value,
              date,
            })
          }
        />

        <DesignSelect
          label={`${r[5]} · ${VIEWING_ZONE}`}
          icon="clock"
          value={value.time}
          options={[
            {
              value: "",
              label: r[6],
            },
            ...viewingTimes.map((time) => ({
              value: time,
              label: time,
            })),
          ]}
          onChange={(time) =>
            onChange({
              ...value,
              time,
            })
          }
        />
      </div>

      <div className="rvw-actions">
        {(["online", "inPerson"] as const).map(
          (mode) => (
            <button
              key={mode}
              type="button"
              className="rvw-btn"
              aria-pressed={value.mode === mode}
              onClick={() =>
                onChange({
                  ...value,
                  mode,
                })
              }
            >
              {mode === "online" ? r[7] : r[8]}
            </button>
          )
        )}
      </div>

      {blocked && (
        <p className="rvw-warning" role="alert">
          {tr
            ? "Seçtiğin tarih ilan sahibi tarafından kapatılmış."
            : "The selected date is blocked by the host."}
        </p>
      )}

      {value.date &&
        value.time &&
        !futureSlot(value) && (
          <p className="rvw-warning" role="status">
            {tr
              ? "Gelecekte geçerli bir tarih ve saat seç."
              : "Choose a valid future date and time."}
          </p>
        )}

      <p className="rvw-note">
        {tr
          ? "Saatler İstanbul saat dilimine göre gösterilir. İşaretlenmemiş tarihler kesin müsaitlik anlamına gelmez."
          : "Times are displayed in the Istanbul timezone. Unblocked dates do not guarantee availability."}
      </p>
    </fieldset>
  );
}

// ============================================
// 5. YÜKLEME VE HATA DURUMLARI
// ============================================

function ViewingFeedback({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useViewingLabels();

  const notices: Record<string, string> = {
    viewing_requested: tr
      ? "Randevu talebin gönderildi."
      : "Your viewing request was submitted.",

    viewing_confirmed: tr
      ? "Randevu onaylandı."
      : "Viewing appointment confirmed.",

    viewing_declined: tr
      ? "Randevu talebi reddedildi."
      : "Viewing request declined.",

    viewing_proposed: tr
      ? "Alternatif randevu zamanı önerildi."
      : "An alternative viewing time was proposed.",

    viewing_cancelled: tr
      ? "Randevu iptal edildi."
      : "Viewing appointment cancelled.",

    availability_added: tr
      ? "Kapalı tarih aralığı kaydedildi."
      : "Unavailable date range saved.",

    availability_removed: tr
      ? "Kapalı tarih aralığı yeniden açıldı."
      : "Unavailable date range reopened.",

    refreshed: tr
      ? "Randevu bilgileri güncellendi."
      : "Viewing information refreshed.",
  };

  const migration =
    state.notice?.startsWith("legacy_archived:")
      ? state.notice.split(":")
      : null;

  return (
    <>
      {state.loading && (
        <p role="status" className="rvw-note">
          {tr
            ? "Randevu bilgileri yükleniyor..."
            : "Loading viewing information..."}
        </p>
      )}

      {state.error && (
        <div className="rvw-error" role="alert">
          <strong>
            {tr
              ? "İşlem tamamlanamadı."
              : "Operation could not be completed."}
          </strong>

          <p>{state.error}</p>

          {state.needsRefresh && (
            <p>
              {tr
                ? "İşlemi yeniden göndermeden önce güncel kayıtları yükle."
                : "Reload the current records before retrying the operation."}
            </p>
          )}

          <button
            type="button"
            className="rvw-btn"
            disabled={state.loading || state.busy}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr ? "Yeniden yükle" : "Reload"}
          </button>
        </div>
      )}

      {!state.error && state.needsRefresh && (
        <p className="rvw-warning">
          {tr
            ? "Yeni işlem yapmadan önce randevu bilgilerini yenile."
            : "Refresh viewing information before making changes."}
        </p>
      )}

      <p
        className="rvw-note"
        role="status"
        aria-live="polite"
      >
        {state.busy
          ? tr
            ? "İşlem gerçekleştiriliyor..."
            : "Processing..."
          : migration
            ? tr
              ? `${migration[1]} yeni kayıt arşivlendi. ${migration[2]} kayıt zaten arşivde bulunuyordu.`
              : `${migration[1]} records archived. ${migration[2]} records already existed.`
            : state.notice
              ? notices[state.notice] ?? ""
              : ""}
      </p>
    </>
  );
}

// ============================================
// 6. İLAN DETAY RANDEVU BİLEŞENİ
// ============================================

export default function CloudViewingPanel({
  roomId,
  demoRoom,
  initial,
}: Props) {
  // Demo ilanlar gerçek Supabase randevusu
  // oluşturmaz. Orijinal yerel arayüz kullanılır.

  if (demoRoom) {
    return (
      <ViewingPanel
        room={demoRoom}
        initial={initial}
      />
    );
  }

  return (
    <RealViewingPanel
      key={roomId}
      roomId={roomId}
      initial={initial}
    />
  );
}

// ============================================
// 7. GERÇEK İLAN RANDEVU ÇALIŞMA ALANI
// ============================================

function RealViewingPanel({
  roomId,
  initial,
}: {
  roomId: string;
  initial?: ViewingSlot;
}) {
  const state = useViewing(roomId);

  const { dir } = useLanguage();
  const { locale, tr, c } = useViewingLabels();

  if (state.mode === "loading") {
    return (
      <section
        className="rvw-root"
        aria-busy="true"
      >
        <style>{styles}</style>

        <p role="status" className="rvw-note">
          {tr
            ? "Oturum kontrol ediliyor..."
            : "Checking your session..."}
        </p>
      </section>
    );
  }

  if (!state.authenticated) {
    return (
      <section className="rvw-root">
        <style>{styles}</style>

        <h2>
          <RoomaIcon name="calendar" size={21} />
          {c[0]}
        </h2>

        <p className="rvw-note">
          {tr
            ? "Gerçek bir ev görme randevusu talep etmek için hesabına giriş yap."
            : "Sign in to request a real viewing appointment."}
        </p>

        <Link
          href="/login"
          className="rvw-btn rvw-primary"
        >
          {tr ? "Giriş yap" : "Sign in"}
        </Link>
      </section>
    );
  }

  return (
    <section
      className="rvw-root"
      lang={locale}
      dir={dir}
      aria-busy={state.busy || state.loading}
    >
      <style>{styles}</style>

      <header className="rvw-header">
        <h2>
          <RoomaIcon name="calendar" size={21} />
          {c[0]}
        </h2>

        <button
          type="button"
          className="rvw-btn"
          disabled={state.busy || state.loading}
          onClick={() => {
            void state.refresh();
          }}
        >
          {tr ? "Yenile" : "Refresh"}
        </button>
      </header>

      <p className="rvw-note">
        {tr
          ? "Bu çalışma alanındaki randevu talepleri gerçek hesaplar arasında gönderilir. Randevunun onaylanması konaklama rezervasyonu veya kira sözleşmesi oluşturmaz."
          : "Viewing requests in this workspace are sent between real accounts. Confirmation does not create an accommodation reservation or rental agreement."}
      </p>

      {state.room?.isDemo && (
        <p className="rvw-warning">
          {tr
            ? "Bu örnek ilan gerçek randevu kabul etmiyor."
            : "This sample listing does not accept real appointments."}
        </p>
      )}

      {state.room && (
        <RoomViewingWorkspace
          key={`${state.userId}:${roomId}`}
          state={state}
          initial={initial}
        />
      )}

      <ViewingFeedback state={state} />
    </section>
  );
}

// ============================================
// 8. İLANA AİT RANDEVULAR
// ============================================

function RoomViewingWorkspace({
  state,
  initial,
}: {
  state: Controller;
  initial?: ViewingSlot;
}) {
  const { tr, c } = useViewingLabels();

  const [showPast, setShowPast] = useState(false);

  const room = state.room!;

  const active = state.requests.filter(
    (request) => isUpcomingViewing(request)
  );

  const past = state.requests.filter(
    (request) => !isUpcomingViewing(request)
  );

  const requests = showPast
    ? state.requests
    : active;

  return (
    <>
      {state.isStudent && (
        <>
          {state.canRequest && (
            <RequestComposer
              state={state}
              initial={initial}
            />
          )}

          {!state.canRequest &&
            active.length === 0 &&
            !state.loading &&
            !state.busy &&
            !state.needsRefresh && (
              <p className="rvw-note">
                {tr
                  ? "Bu ilan şu anda yeni randevu talebi kabul etmiyor."
                  : "This listing is not currently accepting new viewing requests."}
              </p>
            )}
        </>
      )}

      <div className="rvw-stack">
        <h3>
          {state.isHost
            ? c[14]
            : tr
              ? "Randevu taleplerim"
              : "My viewing requests"}
        </h3>

        {past.length > 0 && (
          <label className="rvw-check">
            <input
              type="checkbox"
              checked={showPast}
              onChange={(event) =>
                setShowPast(event.target.checked)
              }
            />

            <span>
              {tr
                ? "Geçmiş randevuları da göster"
                : "Include past appointments"}

              {" ("}

              {past.length}

              {")"}
            </span>
          </label>
        )}

        {requests.length === 0 &&
          !state.loading && (
            <p className="rvw-note">
              {c[15]}
            </p>
          )}

        {requests.map((request) => (
          <ViewingRequestCard
            key={request.id}
            state={state}
            request={request}
            roomTitle={room.title}
          />
        ))}
      </div>

      {state.isHost && !room.isDemo && (
        <AvailabilityWorkspace state={state} />
      )}

      {state.blockedDates.length > 0 &&
        state.isStudent && (
          <BlockedDatesSummary
            state={state}
          />
        )}

      <HistoryViewer state={state} />

      <Link
        href="/dashboard#viewing-requests"
        className="rvw-link"
      >
        {tr
          ? "Randevu paneline git"
          : "Open viewing dashboard"}
      </Link>
    </>
  );
}

// ============================================
// 9. YENİ RANDEVU TALEBİ FORMU
// ============================================

function RequestComposer({
  state,
  initial,
}: {
  state: Controller;
  initial?: ViewingSlot;
}) {
  const { tr } = useViewingLabels();

  async function submit() {
    if (!state.requestDraftValid) return;

    const confirmed = window.confirm(
      tr
        ? "Seçtiğin tarih ve saatte ilan sahibine gerçek randevu talebi gönderilsin mi?"
        : "Send a real viewing request for the selected date and time?"
    );

    if (!confirmed) return;

    await state.submitRequestDraft(true);
  }

  return (
    <div className="rvw-card">
      <h3>
        {tr
          ? "Yeni randevu talebi"
          : "New viewing request"}
      </h3>

      {initial &&
        initial.date &&
        initial.time && (
          <button
            type="button"
            className="rvw-btn"
            disabled={!state.canEdit}
            onClick={() => {
              state.setRequestDraft({
                ...initial,
              });
            }}
          >
            {tr
              ? "Önceki seçtiğim tarih ve saati kullan"
              : "Use my previously selected date and time"}
          </button>
        )}

      <SlotFields
        value={state.requestDraft}
        onChange={state.setRequestDraft}
        disabled={!state.canRequest}
        dateBlocked={state.dateBlocked}
      />

      <button
        type="button"
        className="rvw-btn rvw-primary"
        disabled={!state.requestDraftValid}
        onClick={() => {
          void submit();
        }}
      >
        <RoomaIcon name="calendar" size={18} />

        {state.requesting
          ? tr
            ? "Gönderiliyor..."
            : "Submitting..."
          : tr
            ? "Randevu talebi gönder"
            : "Send viewing request"}
      </button>

      <p className="rvw-note">
        {tr
          ? "İlan sahibi talebini kabul edebilir, reddedebilir veya alternatif bir tarih önerebilir."
          : "The host may approve, reject or propose another time."}
      </p>
    </div>
  );
}

// ============================================
// 10. RANDEVU DURUM KARTI
// ============================================

function ViewingRequestCard({
  state,
  request,
  roomTitle,
}: {
  state: Controller;
  request: CloudViewingRequest;
  roomTitle?: string;
}) {
  const {
    locale,
    tr,
    c,
    r,
    l,
    statusLabel,
  } = useViewingLabels();

  const actor = state.actorFor(request);

  const upcoming = isUpcomingViewing(request);

  const editing =
    state.proposalDraft?.requestId === request.id;

  const passed =
    Date.parse(request.scheduledAt) <= Date.now();

  async function perform(
    decision: ViewingDecision,
    label: string
  ) {
    if (!state.canAct(request, decision)) return;

    if (!window.confirm(`${label}?`)) return;

    await state.act(
      request.id,
      decision,
      request.revision,
      true
    );
  }

  function openProposal() {
    if (!state.canPropose(request)) return;

    if (
      state.proposalDraft &&
      !window.confirm(
        tr
          ? "Mevcut kaydedilmemiş tarih önerisi değiştirilsin mi?"
          : "Replace your current unsaved proposal?"
      )
    ) {
      return;
    }

    state.beginProposal(
      request.id,
      Boolean(state.proposalDraft)
    );
  }

  return (
    <article
      className="rvw-status"
      data-status={request.status}
    >
      <div className="rvw-header">
        <strong>
          {statusLabel(request.status)}
        </strong>

        <span className="rvw-chip">
          {actor === "host"
            ? tr
              ? "Gelen talep"
              : "Incoming request"
            : tr
              ? "Gönderilen talep"
              : "Outgoing request"}
        </span>
      </div>

      {roomTitle && (
        <strong dir="auto">{roomTitle}</strong>
      )}

      <p>
        <bdi>
          {formatCloudViewing(request, locale)}
        </bdi>

        {" · "}

        {request.slot.mode === "online"
          ? r[7]
          : r[8]}
      </p>

      <p className="rvw-note">
        {request.timezone}
      </p>

      {passed && (
        <p className="rvw-note">
          {tr
            ? "Randevu tarihi geçmiş."
            : "The appointment date has passed."}
        </p>
      )}

      <small className="rvw-note">
        {tr ? "Son güncelleme" : "Last updated"}

        {": "}

        {formatTimestamp(
          request.updatedAt,
          locale
        )}
      </small>

      {actor === "host" &&
        request.status === "pending" && (
          <div className="rvw-actions">
            <button
              type="button"
              className="rvw-btn rvw-primary"
              disabled={
                !state.canAct(
                  request,
                  { type: "approve" }
                ) ||
                (
                  state.room?.id === request.roomId &&
                  state.dateBlocked(request.slot.date)
                )
              }
              onClick={() => {
                void perform(
                  { type: "approve" },
                  tr
                    ? "Randevu onaylansın mı"
                    : "Approve this appointment"
                );
              }}
            >
              {c[9]}
            </button>

            <button
              type="button"
              className="rvw-btn"
              disabled={
                !state.canAct(
                  request,
                  { type: "reject" }
                )
              }
              onClick={() => {
                void perform(
                  { type: "reject" },
                  tr
                    ? "Randevu talebi reddedilsin mi"
                    : "Reject this viewing request"
                );
              }}
            >
              {c[11]}
            </button>
          </div>
        )}

      {actor === "host" &&
        ["pending", "proposed"].includes(
          request.status
        ) &&
        !editing && (
          <button
            type="button"
            className="rvw-btn"
            disabled={!state.canPropose(request)}
            onClick={openProposal}
          >
            {c[10]}
          </button>
        )}

      {actor === "host" &&
        editing &&
        state.proposalDraft && (
          <ProposalComposer
            state={state}
            request={request}
          />
        )}

      {actor === "student" &&
        request.status === "proposed" && (
          <div className="rvw-actions">
            <button
              type="button"
              className="rvw-btn rvw-primary"
              disabled={
                !state.canAct(
                  request,
                  { type: "accept" }
                ) ||
                (
                  state.room?.id === request.roomId &&
                  state.dateBlocked(request.slot.date)
                )
              }
              onClick={() => {
                void perform(
                  { type: "accept" },
                  tr
                    ? "Önerilen randevu zamanı kabul edilsin mi"
                    : "Accept the proposed viewing time"
                );
              }}
            >
              {c[12]}
            </button>

            <button
              type="button"
              className="rvw-btn"
              disabled={
                !state.canAct(
                  request,
                  { type: "decline" }
                )
              }
              onClick={() => {
                void perform(
                  { type: "decline" },
                  tr
                    ? "Önerilen tarih reddedilsin mi"
                    : "Decline the proposed viewing time"
                );
              }}
            >
              {c[13]}
            </button>
          </div>
        )}

      {upcoming &&
        state.canAct(
          request,
          { type: "cancel" }
        ) && (
          <button
            type="button"
            className="rvw-btn"
            onClick={() => {
              void perform(
                { type: "cancel" },
                tr
                  ? "Randevu iptal edilsin mi"
                  : "Cancel this appointment"
              );
            }}
          >
            {l.cancel}
          </button>
        )}

      {request.status === "confirmed" && upcoming && (
        <p className="rvw-information">
          <RoomaIcon name="info" size={18} />

          {request.slot.mode === "online"
            ? tr
              ? "Online görüşme onaylandı. Görüşme bağlantısını karşı tarafla ayrıca paylaşman gerekiyor."
              : "Online viewing confirmed. Arrange and share the meeting link separately."
            : tr
              ? "Yüz yüze görüşme onaylandı. Buluşma ayrıntılarını karşı tarafla ayrıca doğrula."
              : "In-person viewing confirmed. Confirm meeting arrangements separately."}
        </p>
      )}

      <div className="rvw-actions">
        <button
          type="button"
          className="rvw-btn"
          disabled={state.loading || state.busy}
          onClick={() => {
            void state.loadHistory(request.id);
          }}
        >
          {tr ? "Geçmişi görüntüle" : "View history"}
        </button>

        <button
          type="button"
          className="rvw-btn"
          disabled={
            state.loading ||
            state.busy ||
            state.needsRefresh
          }
          onClick={() => {
            void state.exportRequest(request.id);
          }}
        >
          {tr ? "JSON dışa aktar" : "Export JSON"}
        </button>
      </div>

      <Link
        href={`/rooms/${encodeURIComponent(request.roomId)}`}
        className="rvw-link"
      >
        {tr ? "İlanı görüntüle" : "View listing"}
      </Link>
    </article>
  );
}

// ============================================
// 11. ALTERNATİF RANDEVU TARİHİ
// ============================================

function ProposalComposer({
  state,
  request,
}: {
  state: Controller;
  request: CloudViewingRequest;
}) {
  const { tr, c } = useViewingLabels();

  const proposal = state.proposalDraft;

  if (!proposal) return null;

  async function submit() {
    if (!state.proposalDraftValid) return;

    const confirmed = window.confirm(
      tr
        ? "Öğrenciye yeni bir randevu zamanı önerilsin mi?"
        : "Send an alternative viewing time to the student?"
    );

    if (!confirmed) return;

    await state.submitProposal(true);
  }

  return (
    <div className="rvw-card">
      <h3>{c[10]}</h3>

      <SlotFields
        value={proposal.slot}
        onChange={state.updateProposalDraft}
        disabled={
          !state.canEdit ||
          state.proposalConflict
        }
        dateBlocked={
          state.room?.id === request.roomId
            ? state.dateBlocked
            : undefined
        }
      />

      {state.proposalConflict && (
        <p className="rvw-warning" role="alert">
          {tr
            ? "Randevu başka bir cihazda değiştirildi. Eski taslak korunuyor ancak göndermek için güncel randevudan yeni bir öneri oluşturmalısın."
            : "The request changed on another device. Your draft is retained, but a new proposal must be created from the current request."}
        </p>
      )}

      <div className="rvw-actions">
        <button
          type="button"
          className="rvw-btn rvw-primary"
          disabled={!state.proposalDraftValid}
          onClick={() => {
            void submit();
          }}
        >
          {state.proposing
            ? tr
              ? "Gönderiliyor..."
              : "Submitting..."
            : tr
              ? "Yeni zamanı öner"
              : "Send proposed time"}
        </button>

        <button
          type="button"
          className="rvw-btn"
          disabled={state.busy}
          onClick={() => {
            const confirmed = window.confirm(
              tr
                ? "Kaydedilmemiş tarih önerisi iptal edilsin mi?"
                : "Discard the unsaved proposal?"
            );

            state.discardProposal(confirmed);
          }}
        >
          {tr ? "Vazgeç" : "Cancel"}
        </button>
      </div>
    </div>
  );
}

// ============================================
// 12. ÖĞRENCİ İÇİN KAPALI TARİHLER
// ============================================

function BlockedDatesSummary({
  state,
}: {
  state: Controller;
}) {
  const { locale, tr, c } = useViewingLabels();

  return (
    <details className="rvw-availability">
      <summary>
        {c[16]}

        {" · "}

        {state.blockedDates.length}
      </summary>

      <div className="rvw-stack">
        <p className="rvw-note">
          {tr
            ? "Bu tarihler ilan sahibi tarafından ev görüntüleme randevularına kapatılmıştır."
            : "These dates have been blocked for viewing appointments by the host."}
        </p>

        {state.blockedDates.map(
          (block, index) => (
            <div
              className="rvw-block"
              key={`${block.start}:${block.end}:${index}`}
            >
              <bdi>
                {formatDate(block.start, locale)}

                {" — "}

                {formatDate(block.end, locale)}
              </bdi>
            </div>
          )
        )}
      </div>
    </details>
  );
}

// ============================================
// 13. İLAN SAHİBİ MÜSAİTLİK TAKVİMİ
// ============================================

function AvailabilityWorkspace({
  state,
}: {
  state: Controller;
}) {
  const {
    locale,
    tr,
    c,
    l,
  } = useViewingLabels();

  const [showInactive, setShowInactive] =
    useState(false);

  const valid =
    state.canManageAvailability &&
    rangeAllowed(
      state.blockDraft,
      viewingNow().date,
      LAST_DATE,
      [],
      true
    );

  async function add() {
    if (!valid) return;

    const confirmed = window.confirm(
      tr
        ? "Bu tarih aralığı yeni ev görüntüleme randevularına kapatılsın mı?"
        : "Block this date range for new viewing appointments?"
    );

    if (!confirmed) return;

    await state.submitBlockDraft(true);
  }

  async function remove(blockId: string) {
    if (!state.canManageAvailability) return;

    const confirmed = window.confirm(
      tr
        ? "Bu kapalı tarih aralığı yeniden açılsın mı?"
        : "Reopen this unavailable date range?"
    );

    if (!confirmed) return;

    await state.removeAvailability(
      blockId,
      true
    );
  }

  return (
    <details
      className="rvw-availability"
      open
    >
      <summary>
        {c[16]}
      </summary>

      <div className="rvw-stack">
        <p className="rvw-note">
          {tr
            ? "Müsait olmadığın tarihleri belirle. Mevcut onaylanmış randevular otomatik olarak iptal edilmez."
            : "Manage your unavailable dates. Existing confirmed appointments are not automatically cancelled."}
        </p>

        <fieldset
          className="rvw-fields"
          disabled={!state.canManageAvailability}
        >
          <DesignDateRange
            startLabel={c[20]}
            endLabel={c[21]}
            min={viewingNow().date}
            max={LAST_DATE}
            value={state.blockDraft}
            allowSameDay={true}
            onChange={state.setBlockDraft}
          />

          <button
            type="button"
            className="rvw-btn rvw-primary"
            disabled={!valid}
            onClick={() => {
              void add();
            }}
          >
            <RoomaIcon name="plus" size={18} />

            {state.savingAvailability
              ? tr
                ? "Kaydediliyor..."
                : "Saving..."
              : tr
                ? "Tarih aralığını kapat"
                : "Block date range"}
          </button>
        </fieldset>

        <h3>
          {tr
            ? "Aktif kapalı tarihler"
            : "Active unavailable dates"}

          {" · "}

          {state.activeBlocks.length}
        </h3>

        {state.activeBlocks.length === 0 && (
          <p className="rvw-note">
            {tr
              ? "Henüz kapalı tarih aralığı yok."
              : "No unavailable dates have been added."}
          </p>
        )}

        {state.activeBlocks.map((block) => (
          <div
            className="rvw-block"
            key={block.id}
          >
            <bdi>
              {formatDate(block.start, locale)}

              {" — "}

              {formatDate(block.end, locale)}
            </bdi>

            <button
              type="button"
              className="rvw-btn"
              disabled={!state.canManageAvailability}
              onClick={() => {
                void remove(block.id);
              }}
            >
              {l.remove}
            </button>
          </div>
        ))}

        {state.inactiveBlocks.length > 0 && (
          <>
            <label className="rvw-check">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(event) =>
                  setShowInactive(event.target.checked)
                }
              />

              <span>
                {tr
                  ? "Önceki kapalı tarih kayıtlarını göster"
                  : "Show previous availability blocks"}
              </span>
            </label>

            {showInactive &&
              state.inactiveBlocks.map((block) => (
                <div
                  className="rvw-block"
                  key={block.id}
                >
                  <div>
                    <bdi>
                      {formatDate(block.start, locale)}

                      {" — "}

                      {formatDate(block.end, locale)}
                    </bdi>

                    <p className="rvw-note">
                      {tr
                        ? "Yeniden açıldı"
                        : "Reopened"}

                      {block.deactivatedAt &&
                        ` · ${formatTimestamp(
                          block.deactivatedAt,
                          locale
                        )}`}
                    </p>
                  </div>
                </div>
              ))}
          </>
        )}
      </div>
    </details>
  );
}

// ============================================
// 14. RANDEVU DEĞİŞİKLİK GEÇMİŞİ
// ============================================

function HistoryViewer({
  state,
}: {
  state: Controller;
}) {
  const {
    locale,
    tr,
    r,
    statusLabel,
  } = useViewingLabels();

  if (
    !state.historyRequestId &&
    !state.loadingHistory
  ) {
    return null;
  }

  const current = state.requests.find(
    (request) =>
      request.id === state.historyRequestId
  );

  return (
    <section className="rvw-card">
      <div className="rvw-header">
        <h3>
          {tr
            ? "Randevu değişiklik geçmişi"
            : "Viewing change history"}
        </h3>

        <button
          type="button"
          className="rvw-btn"
          disabled={state.busy}
          onClick={state.clearHistory}
        >
          {tr ? "Kapat" : "Close"}
        </button>
      </div>

      {state.loadingHistory && (
        <p role="status" className="rvw-note">
          {tr
            ? "Geçmiş yükleniyor..."
            : "Loading history..."}
        </p>
      )}

      {current && (
        <div className="rvw-status">
          <strong>
            {tr
              ? "Mevcut sürüm"
              : "Current revision"}

            {" · "}

            {current.revision}
          </strong>

          <p>{statusLabel(current.status)}</p>

          <bdi>
            {formatCloudViewing(current, locale)}
          </bdi>
        </div>
      )}

      {state.historyLoaded &&
        state.history.length === 0 && (
          <p className="rvw-note">
            {tr
              ? "Henüz önceki randevu sürümü bulunmuyor."
              : "There are no previous request revisions."}
          </p>
        )}

      {state.history.map((entry) => (
        <article
          className="rvw-status"
          key={entry.id}
        >
          <strong>
            {tr ? "Sürüm" : "Revision"}

            {" "}

            {entry.revision}
          </strong>

          <p>
            {statusLabel(entry.snapshot.status)}
          </p>

          <p>
            <bdi>
              {formatCloudViewing(
                entry.snapshot,
                locale
              )}
            </bdi>

            {" · "}

            {entry.snapshot.slot.mode === "online"
              ? r[7]
              : r[8]}
          </p>

          <p className="rvw-note">
            {tr
              ? "Değişiklik tarihi"
              : "Changed at"}

            {": "}

            {formatTimestamp(
              entry.createdAt,
              locale
            )}
          </p>
        </article>
      ))}
    </section>
  );
}

// ============================================
// 15. HESAP BAZLI RANDEVU DASHBOARD
// ============================================

export function CloudViewingDashboard({
  role = "all",
}: {
  role?: DashboardRole;
}) {
  const state = useViewing();

  const { dir } = useLanguage();
  const { locale, tr, c } = useViewingLabels();

  return (
    <section
      id="viewing-requests"
      className="rvw-root rvw-dashboard"
      lang={locale}
      dir={dir}
    >
      <style>{styles}</style>

      <h2>
        <RoomaIcon name="calendar" size={21} />

        {role === "host"
          ? c[14]
          : tr
            ? "Randevularım"
            : "My viewing appointments"}
      </h2>

      {state.mode === "loading" && (
        <p role="status" className="rvw-note">
          {tr
            ? "Oturum kontrol ediliyor..."
            : "Checking your session..."}
        </p>
      )}

      {state.mode === "guest" && (
        <Link
          href="/login"
          className="rvw-btn rvw-primary"
        >
          {tr
            ? "Randevularını görmek için giriş yap"
            : "Sign in to view your appointments"}
        </Link>
      )}

      {state.authenticated && (
        <DashboardWorkspace
          key={state.userId}
          state={state}
          role={role}
        />
      )}

      <ViewingFeedback state={state} />
    </section>
  );
}

// ============================================
// 16. DASHBOARD ÇALIŞMA ALANI
// ============================================

function DashboardWorkspace({
  state,
  role,
}: {
  state: Controller;
  role: DashboardRole;
}) {
  const {
    tr,
    statusLabel,
  } = useViewingLabels();

  const [selectedRole, setSelectedRole] =
    useState<DashboardRole>(role);

  const [filter, setFilter] =
    useState<RequestFilter>("all");

  const [selectedRoomId, setSelectedRoomId] =
    useState("");

  const activeRole =
    role === "all" ? selectedRole : role;

  const base =
    activeRole === "host"
      ? state.hostRequests
      : activeRole === "student"
        ? state.studentRequests
        : state.requests;

  const requests = base.filter((request) => {
    if (filter === "all") return true;

    if (filter === "upcoming") {
      return isUpcomingViewing(request);
    }

    return request.status === filter;
  });

  const count = (
    status: ViewingStatus
  ) => base.filter(
    (request) => request.status === status
  ).length;

  return (
    <>
      <div className="rvw-header">
        <p className="rvw-note">
          {tr
            ? "Gerçek randevu taleplerini ve görüşme geçmişini yönet."
            : "Manage real viewing requests and appointment history."}
        </p>

        <button
          type="button"
          className="rvw-btn"
          disabled={state.loading || state.busy}
          onClick={() => {
            void state.refresh();
          }}
        >
          {tr ? "Yenile" : "Refresh"}
        </button>
      </div>

      {role === "all" && (
        <div className="rvw-actions">
          {([
            {
              value: "all",
              label: tr ? "Tümü" : "All",
            },
            {
              value: "student",
              label: tr
                ? "Gönderdiğim talepler"
                : "Sent requests",
            },
            {
              value: "host",
              label: tr
                ? "Gelen talepler"
                : "Incoming requests",
            },
          ] as const).map((item) => (
            <button
              type="button"
              className="rvw-btn"
              key={item.value}
              aria-pressed={
                selectedRole === item.value
              }
              onClick={() =>
                setSelectedRole(item.value)
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="rvw-stats">
        <div>
          <small>
            {tr ? "Toplam" : "Total"}
          </small>

          <strong>{base.length}</strong>
        </div>

        <div>
          <small>
            {tr ? "Bekleyen" : "Pending"}
          </small>

          <strong>{count("pending")}</strong>
        </div>

        <div>
          <small>
            {tr ? "Yeni öneriler" : "Proposed"}
          </small>

          <strong>{count("proposed")}</strong>
        </div>

        <div>
          <small>
            {tr ? "Onaylanan" : "Confirmed"}
          </small>

          <strong>{count("confirmed")}</strong>
        </div>
      </div>

      <DesignSelect
        label={tr ? "Randevu filtresi" : "Filter appointments"}
        icon="calendar"
        value={filter}
        options={[
          {
            value: "all",
            label: tr ? "Bütün randevular" : "All appointments",
          },
          {
            value: "upcoming",
            label: tr ? "Yaklaşan randevular" : "Upcoming appointments",
          },

          ...requestStatuses.map((status) => ({
            value: status,
            label: statusLabel(status),
          })),
        ]}
        onChange={(value) => {
          if (
            value === "all" ||
            value === "upcoming"
          ) {
            setFilter(value);
            return;
          }

          const status = requestStatuses.find(
            (item) => item === value
          );

          if (status) {
            setFilter(status);
          }
        }}
      />

      {!state.loading &&
        !state.error &&
        requests.length === 0 && (
          <p className="rvw-note">
            {tr
              ? "Bu filtreye uygun randevu bulunamadı."
              : "No appointments match this filter."}
          </p>
        )}

      <div className="rvw-dashboard-grid">
        {requests.map((request) => (
          <ViewingRequestCard
            key={request.id}
            state={state}
            request={request}
            roomTitle={
              state.ownedRooms.find(
                (room) =>
                  room.id === request.roomId
              )?.title
            }
          />
        ))}
      </div>

      <HistoryViewer state={state} />

      {activeRole !== "student" &&
        state.ownedRooms.length > 0 && (
          <section className="rvw-card">
            <h3>
              {tr
                ? "İlanlarımın müsaitlik takvimi"
                : "My listings' availability"}
            </h3>

            <DesignSelect
              label={tr ? "İlan seç" : "Select listing"}
              icon="location"
              value={selectedRoomId}
              options={[
                {
                  value: "",
                  label: "—",
                },

                ...state.ownedRooms.map((room) => ({
                  value: room.id,
                  label: room.title,
                  detail: room.city,
                })),
              ]}
              onChange={setSelectedRoomId}
            />

            {selectedRoomId &&
              state.ownedRooms.some(
                (room) =>
                  room.id === selectedRoomId
              ) && (
                <OwnerCalendar
                  key={`${state.userId}:${selectedRoomId}`}
                  roomId={selectedRoomId}
                />
              )}
          </section>
        )}

      <LegacyViewingWorkspace state={state} />
    </>
  );
}

// ============================================
// 17. DASHBOARD İLAN TAKVİMİ
// ============================================

function OwnerCalendar({
  roomId,
}: {
  roomId: string;
}) {
  const state = useViewing(roomId);

  const { tr } = useViewingLabels();

  return (
    <div className="rvw-stack">
      {state.isHost && (
        <AvailabilityWorkspace state={state} />
      )}

      {!state.loading &&
        !state.isHost &&
        !state.error && (
          <p className="rvw-warning">
            {tr
              ? "Bu ilanın takvimini düzenleme yetkin bulunmuyor."
              : "You do not have permission to manage this listing's calendar."}
          </p>
        )}

      <ViewingFeedback state={state} />
    </div>
  );
}

// ============================================
// 18. ESKİ YEREL RANDEVULARIN ARŞİVLENMESİ
// ============================================

function LegacyViewingWorkspace({
  state,
}: {
  state: Controller;
}) {
  const {
    locale,
    tr,
    statusLabel,
  } = useViewingLabels();

  const [selected, setSelected] =
    useState<string[]>([]);

  const [confirmed, setConfirmed] =
    useState(false);

  const entries = state.unarchivedEntries;

  const selectedKeys = selected.filter(
    (key) =>
      entries.some(
        (entry) => entry.key === key
      )
  );

  async function archive() {
    if (
      !state.userId ||
      !confirmed ||
      selectedKeys.length === 0 ||
      !state.canEdit
    ) {
      return;
    }

    const success = await state.importLegacy(
      selectedKeys,
      true,
      state.userId
    );

    if (success) {
      setSelected([]);
      setConfirmed(false);
    }
  }

  if (
    entries.length === 0 &&
    state.archives.length === 0
  ) {
    return null;
  }

  return (
    <section className="rvw-card">
      <h3>
        {tr
          ? "Eski randevu kayıtların"
          : "Previous viewing records"}
      </h3>

      {entries.length > 0 && (
        <>
          <p className="rvw-note">
            {tr
              ? "Önceki yerel demo randevularını ve kapalı tarih kayıtlarını hesabına arşivleyebilirsin. Bu işlem gerçek randevu oluşturmaz ve mevcut tarayıcı verilerini silmez."
              : "Archive your previous local demo requests and availability blocks in your account. This does not create real appointments or delete browser data."}
          </p>

          <div className="rvw-actions">
            <button
              type="button"
              className="rvw-btn"
              disabled={!state.canEdit}
              onClick={() => {
                setSelected(
                  entries.map((entry) => entry.key)
                );

                setConfirmed(false);
              }}
            >
              {tr ? "Tümünü seç" : "Select all"}
            </button>

            <button
              type="button"
              className="rvw-btn"
              disabled={!state.canEdit}
              onClick={() => {
                setSelected([]);
                setConfirmed(false);
              }}
            >
              {tr ? "Seçimi temizle" : "Clear selection"}
            </button>
          </div>

          {entries.map((entry) => {
            const preview =
              previewLegacyViewing(entry);

            return (
              <article
                className="rvw-status"
                key={entry.key}
              >
                <label className="rvw-check">
                  <input
                    type="checkbox"
                    checked={selectedKeys.includes(entry.key)}
                    disabled={!state.canEdit}
                    onChange={(event) => {
                      setSelected((old) =>
                        event.target.checked
                          ? [...new Set([...old, entry.key])]
                          : old.filter(
                              (key) => key !== entry.key
                            )
                      );

                      setConfirmed(false);
                    }}
                  />

                  <span>
                    {entry.kind === "request"
                      ? tr
                        ? "Yerel randevu"
                        : "Local viewing request"
                      : tr
                        ? "Yerel müsaitlik takvimi"
                        : "Local availability calendar"}

                    {" · #"}

                    {entry.roomId}
                  </span>
                </label>

                {preview.kind === "request" &&
                  preview.request && (
                    <>
                      <p>
                        {statusLabel(preview.request.status)}

                        {" · Demo"}
                      </p>

                      <p>
                        <bdi>
                          {formatDate(
                            preview.request.slot.date,
                            locale
                          )}

                          {" · "}

                          {preview.request.slot.time}
                        </bdi>
                      </p>
                    </>
                  )}

                {preview.kind === "request" &&
                  !preview.request && (
                    <p className="rvw-note">
                      {tr
                        ? "Eski kayıt önizlenemiyor. Ham veri yine de arşivlenebilir."
                        : "The previous record cannot be previewed. Its original data can still be archived."}
                    </p>
                  )}

                {preview.kind === "availability" &&
                  preview.blocks.map(
                    (block, index) => (
                      <p
                        className="rvw-note"
                        key={`${entry.key}:${index}`}
                      >
                        <bdi>
                          {formatDate(
                            block.start,
                            locale
                          )}

                          {" — "}

                          {formatDate(
                            block.end,
                            locale
                          )}
                        </bdi>
                      </p>
                    )
                  )}

                <small className="rvw-note">
                  {entry.key}
                </small>
              </article>
            );
          })}

          <label className="rvw-check">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={
                !state.canEdit ||
                selectedKeys.length === 0
              }
              onChange={(event) =>
                setConfirmed(event.target.checked)
              }
            />

            <span>
              {tr
                ? "Seçilen yerel kayıtların mevcut hesabıma ait olduğunu ve arşivlenmesini onaylıyorum."
                : "I confirm that the selected local records belong to me and approve archiving them in this account."}
            </span>
          </label>

          <button
            type="button"
            className="rvw-btn rvw-primary"
            disabled={
              !state.canEdit ||
              !confirmed ||
              selectedKeys.length === 0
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
                ? `Seçilen ${selectedKeys.length} kaydı arşivle`
                : `Archive ${selectedKeys.length} selected records`}
          </button>
        </>
      )}

      {state.archives.length > 0 && (
        <>
          <h3>
            {tr
              ? "Hesabındaki arşivler"
              : "Archived records"}

            {" · "}

            {state.archives.length}
          </h3>

          {state.archives.map((archive) => (
            <article
              className="rvw-status"
              key={archive.id}
            >
              <strong>
                {formatTimestamp(
                  archive.createdAt,
                  locale
                )}
              </strong>

              <small className="rvw-note">
                {archive.sourceKey}
              </small>

              <button
                type="button"
                className="rvw-btn"
                disabled={state.loading || state.busy}
                onClick={() => {
                  state.exportArchive(archive.id);
                }}
              >
                {tr ? "JSON dışa aktar" : "Export JSON"}
              </button>
            </article>
          ))}
        </>
      )}
    </section>
  );
}

// ============================================
// 19. İLAN SAHİBİ DASHBOARD BAĞLANTISI
// ============================================

export function CloudLandlordViewingPanel() {
  return <CloudViewingDashboard role="host" />;
}

// ============================================
// 20. ÖĞRENCİ DASHBOARD BAĞLANTISI
// ============================================

export function CloudStudentViewingPanel() {
  return <CloudViewingDashboard role="student" />;
}

// ============================================
// 21. FRONTEND V2.2 TASARIMI
// ============================================

const styles = `
.rvw-root,
.rvw-stack {
  display:grid;
  gap:14px;
  min-width:0;
  color:var(--rooma-ink);
  overflow:visible;
}

.rvw-root h2 {
  display:flex;
  align-items:center;
  gap:8px;
  font-size:1.25rem;
  font-weight:650;
  line-height:1.4;
  margin:0;
  overflow-wrap:anywhere;
}

.rvw-root h3 {
  font-size:1rem;
  font-weight:650;
  line-height:1.4;
  overflow-wrap:anywhere;
}

.rvw-root svg {
  flex:none;
}

.rvw-root p {
  margin:0;
  line-height:1.55;
  overflow-wrap:anywhere;
}

.rvw-root .rvw-note {
  color:var(--rooma-muted);
  font-size:.86rem;
}

.rvw-stack {
  container-type:inline-size;
}

.rvw-pair {
  display:grid;
  gap:12px;
  align-items:start;
  min-width:0;
}

.rvw-pair>div {
  min-width:0;
}

.rvw-pair .rc-label,
.rvw-pair .rh-selectLabel {
  font-size:.85rem;
  min-height:1.4em;
}

.rvw-pair .rc-trigger,
.rvw-pair .rh-selectTrigger {
  min-height:52px!important;
  box-sizing:border-box;
}

.rvw-actions {
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  min-width:0;
}

.rvw-actions .rvw-btn {
  flex:1 1 130px;
}

.rvw-btn {
  min-height:44px;
  display:flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  padding:10px 14px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  font-size:.87rem;
  font-weight:600;
  cursor:pointer;
  min-width:0;
  overflow-wrap:anywhere;
  text-align:center;
  text-decoration:none;
}

.rvw-btn:hover:not(:disabled) {
  background:var(--rooma-raised);
}

.rvw-btn:disabled {
  opacity:.5;
  cursor:not-allowed;
}

.rvw-btn[aria-pressed=true] {
  background:var(--rooma-soft);
  border-color:var(--rooma-focus);
}

.rvw-primary {
  background:var(--rooma-lime);
  color:var(--rooma-on-accent);
  border-color:transparent;
}

.rvw-primary:hover:not(:disabled) {
  background:var(--rooma-accent-hover);
}

.rvw-root :is(
  button,
  a,
  input,
  summary
):focus-visible {
  outline:2px solid var(--rooma-focus);
  outline-offset:3px;
}

.rvw-status {
  display:grid;
  gap:10px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-raised);
  border-radius:12px;
  padding:14px;
  min-width:0;
  font-size:.9rem;
  overflow-wrap:anywhere;
}

.rvw-status[data-status=confirmed] {
  border-color:var(--rooma-focus);
  background:var(--rooma-soft);
}

.rvw-status[data-status=proposed] {
  border-inline-start:4px solid var(--rooma-sand);
}

.rvw-link {
  font-size:.87rem;
  color:var(--rooma-link);
  font-weight:600;
  text-decoration:underline;
  text-underline-offset:3px;
  justify-self:start;
}

.rvw-dashboard {
  margin-block:28px;
  scroll-margin-block-start:100px;
}

.rvw-card {
  display:grid;
  gap:16px;
  border:1px solid var(--rooma-line);
  border-radius:14px;
  background:var(--rooma-surface);
  padding:18px;
  min-width:0;
}

.rvw-card h3 {
  font-size:1rem;
  font-weight:650;
  overflow-wrap:anywhere;
}

.rvw-card .rvw-root h2 {
  font-size:1rem;
}

.rvw-availability {
  border-block-start:1px solid var(--rooma-line);
  padding-block-start:12px;
  min-width:0;
}

.rvw-availability summary {
  cursor:pointer;
  font-weight:600;
  min-height:44px;
  align-content:center;
}

.rvw-availability .rvw-stack {
  padding-block-start:8px;
}

.rvw-block {
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  font-size:.87rem;
  padding-block:8px;
  border-bottom:1px solid var(--rooma-line);
}

/* Yeni Supabase kontrolleri */

.rvw-fields {
  display:grid;
  gap:14px;
  padding:0;
  margin:0;
  border:0;
  min-width:0;
}

.rvw-fields:disabled {
  opacity:.65;
}

.rvw-header {
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:10px;
  min-width:0;
}

.rvw-chip {
  font-size:.75rem;
  border:1px solid var(--rooma-line);
  padding:5px 8px;
  border-radius:7px;
  background:var(--rooma-surface);
}

.rvw-check {
  display:flex;
  align-items:flex-start;
  gap:10px;
  font-size:.87rem;
  line-height:1.5;
}

.rvw-check input {
  width:19px;
  height:19px;
  flex:none;
  accent-color:var(--rooma-focus);
}

.rvw-warning,
.rvw-information,
.rvw-error {
  display:grid;
  gap:10px;
  padding:12px;
  border-radius:10px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-raised);
  font-size:.85rem;
  overflow-wrap:anywhere;
}

.rvw-information {
  grid-template-columns:auto minmax(0,1fr);
  align-items:start;
}

.rvw-error {
  border-color:#fecaca;
  color:#991b1b;
  background:#fef2f2;
}

.rvw-stats {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px;
}

.rvw-stats>div {
  display:grid;
  gap:7px;
  padding:14px;
  border:1px solid var(--rooma-line);
  border-radius:12px;
  background:var(--rooma-surface);
  min-width:0;
}

.rvw-stats small {
  font-size:.8rem;
  color:var(--rooma-muted);
}

.rvw-stats strong {
  font-size:1.5rem;
  font-weight:650;
  font-variant-numeric:tabular-nums;
}

.rvw-dashboard-grid {
  display:grid;
  gap:14px;
  min-width:0;
}

/* Responsive */

@media(min-width:850px) {
  .rvw-stats {
    grid-template-columns:repeat(4,minmax(0,1fr));
  }

  .rvw-dashboard-grid {
    grid-template-columns:repeat(2,minmax(0,1fr));
    align-items:start;
  }
}

@container(min-width:540px) {
  .rvw-pair {
    grid-template-columns:repeat(2,minmax(0,1fr));
  }

  .rvw-pair :is(
    .rc-label,
    .rh-selectLabel
  ) {
    min-height:2.8em;
    display:flex;
    align-items:flex-end;
  }
}

@supports(grid-template-rows:subgrid) {
  @container(min-width:540px) {
    .rvw-pair {
      row-gap:8px;
    }

    .rvw-pair>div {
      display:grid!important;
      grid-row:span 2;
      grid-template-rows:subgrid!important;
      row-gap:8px!important;
    }

    .rvw-pair :is(
      .rc-label,
      .rh-selectLabel
    ) {
      min-height:0;
    }
  }
}

@media(max-width:560px) {
  .rvw-card {
    padding:12px;
  }

  .rvw-header {
    align-items:flex-start;
  }

  .rvw-stats strong {
    font-size:1.25rem;
  }
}
`;
