
"use client";

import { useState } from "react";
import Link from "next/link";

import type { Room } from "@/data/rooms";

import RentalPanel from "@/components/rooms/RentalPanel";
import DesignDateRange from "@/components/ui/DesignDateRange";
import RoomaIcon from "@/components/ui/RoomaIcon";

import { useLanguage } from "@/lib/useLanguage";
import { rentalCopy } from "@/lib/rentalCopy";
import { listingCopy } from "@/lib/listingCopy";
import { planningCopy } from "@/lib/planningCopy";
import { exchangeCopy } from "@/lib/exchangeCopy";

import { LAST_DATE } from "@/lib/calendarDate";

import {
  rentalToday,
  formatRentalMoney,
  formatRentalRange,
  previewLegacyRental,
  isActiveRental,
  type RentalQuote,
  type RentalStatus,
  type RentalAction,
  type CloudRentalRequest,
  type LegacyRentalEntry,
} from "@/lib/supabase/rental";

import { useRental } from "@/lib/useRental";

// ============================================
// 1. BİLEŞEN MODELLERİ
// ============================================

type Props = {
  roomId: string;
  demoRoom?: Room;
};

type Controller = ReturnType<typeof useRental>;

type DashboardRole =
  | "all"
  | "student"
  | "host";

type RentalFilter =
  | "all"
  | "active"
  | RentalStatus;

type CostModel = Pick<
  RentalQuote,
  | "currency"
  | "nights"
  | "rent"
  | "bills"
  | "stay"
  | "deposit"
  | "total"
>;

const statuses: RentalStatus[] = [
  "pending",
  "accepted",
  "declined",
  "cancelled",
];

// ============================================
// 2. ÇEVİRİ VE GÖRÜNTÜLEME
// ============================================

function useRentalLabels() {
  const { locale, dir, t } = useLanguage();

  const tr = locale === "tr";

  const r = rentalCopy[locale];
  const l = listingCopy[locale];
  const p = planningCopy[locale];
  const e = exchangeCopy[locale];

  function statusLabel(status: RentalStatus) {
    switch (status) {
      case "pending":
        return tr
          ? "Yanıt bekleniyor"
          : "Pending";

      case "accepted":
        return tr
          ? "Kabul edildi"
          : "Accepted";

      case "declined":
        return tr
          ? "Reddedildi"
          : "Declined";

      case "cancelled":
        return tr
          ? "İptal edildi"
          : "Cancelled";
    }
  }

  return {
    locale,
    dir,
    tr,
    t,
    r,
    l,
    p,
    e,
    statusLabel,
  };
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
// 3. ORTAK MALİYET KARTI
// ============================================

function RentalCostCard({
  cost,
}: {
  cost: CostModel;
}) {
  const { locale, t, l, p, e } =
    useRentalLabels();

  const money = (value: number) =>
    formatRentalMoney(
      value,
      cost.currency,
      locale
    );

  return (
    <div className="crp-estimate">
      <dl>
        <div>
          <dt>{e[15]}</dt>

          <dd>
            {new Intl.NumberFormat(locale).format(
              cost.nights
            )}
          </dd>
        </div>

        <div>
          <dt>{l.rent}</dt>
          <dd><bdi>{money(cost.rent)}</bdi></dd>
        </div>

        <div>
          <dt>{l.utilities}</dt>
          <dd><bdi>{money(cost.bills)}</bdi></dd>
        </div>

        <div>
          <dt>{p.stay}</dt>
          <dd><bdi>{money(cost.stay)}</bdi></dd>
        </div>

        <div>
          <dt>{l.deposit}</dt>
          <dd><bdi>{money(cost.deposit)}</bdi></dd>
        </div>

        <div className="crp-total">
          <dt>{t("estimatedTotal")}</dt>

          <dd>
            <bdi>{money(cost.total)}</bdi>
          </dd>
        </div>
      </dl>
    </div>
  );
}

// ============================================
// 4. İŞLEM BİLDİRİMLERİ
// ============================================

function RentalFeedback({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useRentalLabels();

  const notices: Record<string, string> = {
    quote_loaded: tr
      ? "Güncel maliyet hesaplandı."
      : "Current rental estimate calculated.",

    dates_unavailable: tr
      ? "Seçilen tarihler müsait değil."
      : "The selected dates are unavailable.",

    rental_requested: tr
      ? "Kiralama başvurun gönderildi."
      : "Your rental application was submitted.",

    rental_requested_price_changed: tr
      ? "Başvuru kaydedildi ancak kayıt sırasında fiyat değişti. Güncel tutarı kontrol et. Kabul etmiyorsan başvurunu iptal et."
      : "Your application was saved, but the price changed during submission. Review the saved amount and cancel if you disagree.",

    rental_accepted: tr
      ? "Kiralama başvurusu kabul edildi."
      : "Rental application accepted.",

    rental_declined: tr
      ? "Kiralama başvurusu reddedildi."
      : "Rental application declined.",

    rental_cancelled: tr
      ? "Kiralama başvurusu iptal edildi."
      : "Rental application cancelled.",

    availability_added: tr
      ? "Kapalı tarih aralığı kaydedildi."
      : "Unavailable date range saved.",

    availability_removed: tr
      ? "Kapalı tarih aralığı yeniden açıldı."
      : "Unavailable date range reopened.",

    refreshed: tr
      ? "Kiralama bilgileri güncellendi."
      : "Rental information refreshed.",

    export_started: tr
      ? "JSON dışa aktarma başlatıldı."
      : "JSON export started.",
  };

  const migration =
    state.notice?.startsWith("legacy_archived:")
      ? state.notice.split(":")[1]
      : null;

  return (
    <>
      {state.loading && (
        <p className="crp-note" role="status">
          {tr
            ? "Kiralama bilgileri yükleniyor..."
            : "Loading rental information..."}
        </p>
      )}

      {state.error && (
        <div className="crp-error" role="alert">
          <strong>
            {tr
              ? "İşlem tamamlanamadı."
              : "Operation could not be completed."}
          </strong>

          <p>{state.error}</p>

          {state.needsRefresh && (
            <p>
              {tr
                ? "Yeni işlem yapmadan önce güncel kayıtları yükle."
                : "Reload current records before making another change."}
            </p>
          )}

          <button
            type="button"
            className="crp-button"
            disabled={state.loading || state.busy}
            onClick={() => {
              void state.refresh();
            }}
          >
            {tr ? "Yeniden yükle" : "Reload"}
          </button>
        </div>
      )}

      {state.priceChanged && (
        <div className="crp-warning" role="alert">
          <strong>
            {tr
              ? "Başvuru sırasında fiyat değişti."
              : "The price changed during submission."}
          </strong>

          <p>
            {tr
              ? "Kaydedilmiş başvurundaki maliyeti kontrol et. Önceki fiyat önizlemesi artık geçerli değil."
              : "Review the cost in your saved application. The previous estimate is no longer valid."}
          </p>
        </div>
      )}

      <p
        className="crp-note"
        role="status"
        aria-live="polite"
      >
        {state.busy
          ? tr
            ? "İşlem gerçekleştiriliyor..."
            : "Processing..."
          : migration !== null
            ? tr
              ? `${migration} eski kayıt işlendi ve arşivlendi.`
              : `${migration} previous records processed and archived.`
            : state.notice
              ? notices[state.notice] ?? ""
              : ""}
      </p>
    </>
  );
}

// ============================================
// 5. DEMO VE GERÇEK İLAN AYRIMI
// ============================================

export default function CloudRentalPanel({
  roomId,
  demoRoom,
}: Props) {
  // Orijinal demo deneyimini ve
  // localStorage kayıtlarını koru.

  if (demoRoom) {
    return <RentalPanel room={demoRoom} />;
  }

  return (
    <RealRentalPanel
      key={roomId}
      roomId={roomId}
    />
  );
}

// ============================================
// 6. GERÇEK KİRALAMA PANELİ
// ============================================

function RealRentalPanel({
  roomId,
}: {
  roomId: string;
}) {
  const state = useRental(roomId);

  const { locale, dir, tr, r } =
    useRentalLabels();

  if (state.mode === "loading") {
    return (
      <section className="crp-root">
        <style>{styles}</style>

        <p role="status" className="crp-note">
          {tr
            ? "Oturum kontrol ediliyor..."
            : "Checking your session..."}
        </p>
      </section>
    );
  }

  return (
    <section
      className="crp-root"
      lang={locale}
      dir={dir}
      aria-busy={state.loading || state.busy}
    >
      <style>{styles}</style>

      <header className="crp-header">
        <h2>
          <RoomaIcon name="calendar" size={21} />

          {r[0]}
        </h2>

        <button
          type="button"
          className="crp-button"
          disabled={state.loading || state.busy}
          onClick={() => {
            void state.refresh();
          }}
        >
          {tr ? "Yenile" : "Refresh"}
        </button>
      </header>

      <p className="crp-note">
        {tr
          ? "Konaklama tarihlerini seç, güncel maliyeti hesapla ve ilan sahibine kiralama başvurusu gönder."
          : "Select your accommodation dates, calculate the current cost and send a rental application to the host."}
      </p>

      {state.room?.isDemo && (
        <p className="crp-warning">
          {tr
            ? "Bu örnek ilan gerçek kiralama başvurusu kabul etmiyor."
            : "This sample listing does not accept real rental applications."}
        </p>
      )}

      {state.mode === "guest" && (
        <RentalComposer state={state} />
      )}

      {state.authenticated && state.room && (
        <AuthenticatedRentalWorkspace
          key={`${state.userId}:${roomId}`}
          state={state}
        />
      )}

      <RentalFeedback state={state} />

      <p className="crp-note">
        {tr
          ? "ROOMA üzerinden yapılan başvurular ödeme, para transferi veya hukuki kira sözleşmesi oluşturmaz."
          : "Applications submitted through ROOMA do not create payments, money transfers or legal rental agreements."}
      </p>
    </section>
  );
}

// ============================================
// 7. GİRİŞ YAPMIŞ KULLANICI ÇALIŞMA ALANI
// ============================================

function AuthenticatedRentalWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { tr } = useRentalLabels();

  const [showHistory, setShowHistory] =
    useState(false);

  const requests = showHistory
    ? state.requests
    : state.requests.filter((request) => isActiveRental(request));

  const historicalCount =
    state.requests.filter(
      (request) => !isActiveRental(request)
    ).length;

  return (
    <>
      {state.isStudent && (
        <RentalComposer state={state} />
      )}

      <section className="crp-section">
        <h3>
          {state.isHost
            ? tr
              ? "Gelen kiralama başvuruları"
              : "Incoming rental applications"
            : tr
              ? "Kiralama başvurularım"
              : "My rental applications"}
        </h3>

        {historicalCount > 0 && (
          <label className="crp-check">
            <input
              type="checkbox"
              checked={showHistory}
              onChange={(event) =>
                setShowHistory(event.target.checked)
              }
            />

            <span>
              {tr
                ? "Geçmiş başvuruları da göster"
                : "Include previous applications"}

              {" ("}{historicalCount}{")"}
            </span>
          </label>
        )}

        {requests.length === 0 && (
          <p className="crp-note">
            {tr
              ? "Gösterilecek kiralama başvurusu bulunmuyor."
              : "No rental applications to display."}
          </p>
        )}

        {requests.map((request) => (
          <RentalRequestCard
            key={request.id}
            request={request}
            state={state}
          />
        ))}
      </section>

      {state.isHost && !state.room?.isDemo && (
        <RentalAvailability state={state} />
      )}

      <RentalHistory state={state} />

      <Link
        href="/dashboard#rental-requests"
        className="crp-link"
      >
        {tr
          ? "Tüm kiralama başvurularına git"
          : "View all rental applications"}
      </Link>
    </>
  );
}

// ============================================
// 8. KONAKLAMA TARİHLERİ VE BAŞVURU FORMU
// ============================================

function RentalComposer({
  state,
}: {
  state: Controller;
}) {
  const { tr, r, e, locale } =
    useRentalLabels();

  const [confirmed, setConfirmed] =
    useState(false);

  // Mevcut DesignDateRange bileşeni
  // çıkış gününü de kapalı gün kontrolüne
  // dahil ediyor.
  //
  // Gerçek kiralama sistemi ise çıkış
  // gününü konaklama gecesi saymıyor.
  //
  // Bu nedenle kapalı aralıklar ayrıca
  // gösterilir ve doğrulama backend
  // kurallarına göre gerçekleştirilir.

  const disabled =
    state.loading ||
    state.busy ||
    state.needsRefresh;

  async function loadQuote() {
    setConfirmed(false);

    await state.loadQuote();
  }

  async function submit() {
    if (
      !confirmed ||
      !state.requestDraftValid ||
      !state.quote
    ) {
      return;
    }

    const total = formatRentalMoney(
      state.quote.total,
      state.quote.currency,
      locale
    );

    const accepted = window.confirm(
      tr
        ? `${total} tahmini toplam maliyet ile kiralama başvurusu gönderilsin mi?`
        : `Submit your rental application with an estimated total of ${total}?`
    );

    if (!accepted) return;

    const success =
      await state.submitRequest(true);

    if (success) {
      setConfirmed(false);
    }
  }

  return (
    <div className="crp-stack">
      <section className="crp-section">
        <h3>{r[0]}</h3>

        <fieldset
          className="crp-fields"
          disabled={disabled}
        >
          <DesignDateRange
            startLabel={e[8]}
            endLabel={e[9]}
            min={rentalToday()}
            max={LAST_DATE}
            value={state.draft.dates}
            allowSameDay={false}
            onChange={(dates) => {
              state.setDates(dates);
              setConfirmed(false);
            }}
          />

          {state.nights > 0 && (
            <p className="crp-note">
              {e[15]}: {state.nights}
            </p>
          )}

          {state.datesBlocked && (
            <p className="crp-warning" role="alert">
              {tr
                ? "Seçtiğin konaklama aralığında müsait olmayan geceler bulunuyor."
                : "Your selected stay contains unavailable nights."}
            </p>
          )}

          <button
            type="button"
            className="crp-button crp-primary"
            disabled={
              !state.canLoadQuote ||
              state.datesBlocked ||
              disabled
            }
            onClick={() => {
              void loadQuote();
            }}
          >
            <RoomaIcon name="wallet" size={18} />

            {state.quoting
              ? tr
                ? "Hesaplanıyor..."
                : "Calculating..."
              : tr
                ? "Güncel maliyeti hesapla"
                : "Calculate current cost"}
          </button>
        </fieldset>

        {state.blockedDates.length > 0 && (
          <details className="crp-details">
            <summary>
              {tr
                ? "Konaklamaya kapalı tarihler"
                : "Unavailable accommodation dates"}
            </summary>

            <div className="crp-stack">
              {state.blockedDates.map(
                (block, index) => (
                  <p
                    key={`${block.start}:${block.end}:${index}`}
                    className="crp-block"
                  >
                    <bdi>
                      {formatRentalRange(
                        block,
                        locale
                      )}
                    </bdi>
                  </p>
                )
              )}
            </div>
          </details>
        )}

        {state.quote && (
          <>
            <RentalCostCard cost={state.quote} />

            {!state.quote.available && (
              <p className="crp-warning">
                {tr
                  ? "Bu tarihler için gerçek başvuru gönderilemiyor."
                  : "A real application cannot be submitted for these dates."}
              </p>
            )}

            <p className="crp-note">
              {tr
                ? "Maliyet güncel ilan fiyatlarından hesaplanmıştır. Depozito toplam tutara dahildir. Nihai kira koşullarını ilan sahibiyle doğrula."
                : "The estimate uses current listing prices and includes the deposit. Confirm final rental terms with the host."}
            </p>
          </>
        )}
      </section>

      <section className="crp-section">
        <h3>
          <RoomaIcon name="note" size={21} />

          {r[9]}
        </h3>

        {!state.authenticated ? (
          <>
            <p className="crp-note">
              {tr
                ? "Maliyet hesaplamasını giriş yapmadan kullanabilirsin. Gerçek başvuru göndermek için hesabına giriş yapmalısın."
                : "You can calculate costs without signing in. Sign in to submit a real application."}
            </p>

            <Link
              href="/login"
              className="crp-button crp-primary"
            >
              {tr ? "Giriş yap" : "Sign in"}
            </Link>
          </>
        ) : state.workspace?.canRequest ? (
          <fieldset
            className="crp-fields"
            disabled={!state.canEdit}
          >
            <label className="crp-label">
              {tr
                ? "İlan sahibine başvuru notu"
                : "Application note to the host"}

              <textarea
                rows={4}
                maxLength={1000}
                dir="auto"
                value={state.draft.studentNote}
                placeholder={
                  tr
                    ? "Kendinden ve konaklama planından bahset..."
                    : "Tell the host about yourself and your accommodation plans..."
                }
                onChange={(event) => {
                  state.setStudentNote(
                    event.target.value
                  );

                  setConfirmed(false);
                }}
              />
            </label>

            <small className="crp-note">
              {state.draft.studentNote.length}
              {" / 1000"}
            </small>

            <label className="crp-check">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={!state.quoteValid}
                onChange={(event) =>
                  setConfirmed(event.target.checked)
                }
              />

              <span>
                {tr
                  ? "Konaklama tarihlerini ve güncel tahmini maliyeti kontrol ettim. Başvurunun ilan sahibine gönderilmesini onaylıyorum."
                  : "I have reviewed the accommodation dates and current estimated cost. I approve sending this application to the host."}
              </span>
            </label>

            <button
              type="button"
              className="crp-button crp-primary"
              disabled={
                !confirmed ||
                !state.requestDraftValid
              }
              onClick={() => {
                void submit();
              }}
            >
              <RoomaIcon name="check" size={18} />

              {state.requesting
                ? tr
                  ? "Gönderiliyor..."
                  : "Submitting..."
                : tr
                  ? "Kiralama başvurusu gönder"
                  : "Submit rental application"}
            </button>

            <button
              type="button"
              className="crp-button"
              onClick={() => {
                const accepted = window.confirm(
                  tr
                    ? "Kaydedilmemiş başvuru taslağı temizlensin mi?"
                    : "Clear the unsaved application draft?"
                );

                if (state.discardDraft(accepted)) {
                  setConfirmed(false);
                }
              }}
            >
              {tr
                ? "Taslağı temizle"
                : "Clear draft"}
            </button>
          </fieldset>
        ) : (
          <p className="crp-note">
            {tr
              ? "Bekleyen bir başvurun bulunuyor veya bu ilan yeni başvuru kabul etmiyor."
              : "You already have a pending application or this listing is not accepting new applications."}
          </p>
        )}
      </section>
    </div>
  );
}

// ============================================
// 9. KİRALAMA BAŞVURUSU DURUM KARTI
// ============================================

function RentalRequestCard({
  state,
  request,
}: {
  state: Controller;
  request: CloudRentalRequest;
}) {
  const {
    locale,
    tr,
    statusLabel,
  } = useRentalLabels();

  const actor = state.actorFor(request);

  const [hostNote, setHostNote] =
    useState<string | null>(null);

  const [draftRevision, setDraftRevision] =
    useState<number | null>(null);

  const draftConflict =
    hostNote !== null &&
    draftRevision !== request.revision;

  const started = state.hasStarted(request);

  async function perform(action: RentalAction) {
    if (draftConflict) return;

    if (
      action === "accept" &&
      !state.canAccept(request)
    ) {
      return;
    }

    if (
      action === "decline" &&
      !state.canDecline(request)
    ) {
      return;
    }

    if (
      action === "cancel" &&
      !state.canCancel(request)
    ) {
      return;
    }

    const message =
      action === "accept"
        ? tr
          ? "Bu başvuru kabul edilsin mi? İlgili konaklama tarihleri diğer başvurulara kapanacaktır."
          : "Accept this application? The accommodation dates will become unavailable to other applications."
        : action === "decline"
          ? tr
            ? "Bu kiralama başvurusu reddedilsin mi?"
            : "Decline this rental application?"
          : tr
            ? "Bu kiralama başvurusu iptal edilsin mi?"
            : "Cancel this rental application?";

    if (!window.confirm(message)) {
      return;
    }

    const success = await state.act(
      request.id,
      action,
      request.revision,
      actor === "host"
        ? hostNote
        : null,
      true
    );

    if (success) {
      setHostNote(null);
      setDraftRevision(null);
    }
  }

  return (
    <article
      className="crp-request"
      data-status={request.status}
    >
      <header className="crp-header">
        <span className="crp-status">
          {statusLabel(request.status)}
        </span>

        <small className="crp-note">
          {actor === "host"
            ? tr
              ? "Gelen başvuru"
              : "Incoming application"
            : tr
              ? "Gönderilen başvuru"
              : "Outgoing application"}
        </small>
      </header>

      <h3 dir="auto">
        {request.roomTitle}
      </h3>

      <p>
        <bdi>
          {formatRentalRange(
            request.dates,
            locale
          )}
        </bdi>
      </p>

      <p className="crp-note">
        {request.nights}
        {" "}
        {tr ? "gece" : "nights"}
      </p>

      <div className="crp-request-total">
        <span>
          {tr
            ? "Başvuru anındaki tahmini toplam"
            : "Estimated total at submission"}
        </span>

        <strong>
          <bdi>
            {formatRentalMoney(
              request.total,
              request.currency,
              locale
            )}
          </bdi>
        </strong>
      </div>

      <details className="crp-details">
        <summary>
          {tr
            ? "Maliyet ayrıntıları"
            : "Cost breakdown"}
        </summary>

        <RentalCostCard cost={request} />
      </details>

      {request.studentNote && (
        <div className="crp-textbox">
          <strong>
            {tr
              ? "Öğrenci notu"
              : "Student note"}
          </strong>

          <p dir="auto">
            {request.studentNote}
          </p>
        </div>
      )}

      {request.hostNote && (
        <div className="crp-textbox">
          <strong>
            {tr
              ? "İlan sahibi yanıtı"
              : "Host response"}
          </strong>

          <p dir="auto">
            {request.hostNote}
          </p>
        </div>
      )}

      {actor === "host" &&
        request.status === "pending" && (
          <div className="crp-stack">
            <label className="crp-label">
              {tr
                ? "Yanıt notu"
                : "Response note"}

              <textarea
                rows={3}
                maxLength={1000}
                dir="auto"
                value={hostNote ?? request.hostNote}
                disabled={
                  !state.canEdit ||
                  draftConflict
                }
                onChange={(event) => {
                  if (hostNote === null) {
                    setDraftRevision(
                      request.revision
                    );
                  }

                  setHostNote(
                    event.target.value
                  );
                }}
              />
            </label>

            {draftConflict && (
              <div
                className="crp-warning"
                role="alert"
              >
                <p>
                  {tr
                    ? "Başvuru başka bir cihazda değiştirildi. Eski yanıt taslağını kontrol et."
                    : "The application changed on another device. Review your previous response draft."}
                </p>

                <button
                  type="button"
                  className="crp-button"
                  onClick={() => {
                    setDraftRevision(
                      request.revision
                    );
                  }}
                >
                  {tr
                    ? "Taslağı güncel sürümle kullan"
                    : "Use draft with current revision"}
                </button>
              </div>
            )}

            <div className="crp-actions">
              <button
                type="button"
                className="crp-button crp-primary"
                disabled={
                  !state.canAccept(request) ||
                  draftConflict
                }
                onClick={() => {
                  void perform("accept");
                }}
              >
                {tr
                  ? "Başvuruyu kabul et"
                  : "Accept application"}
              </button>

              <button
                type="button"
                className="crp-button"
                disabled={
                  !state.canDecline(request) ||
                  draftConflict
                }
                onClick={() => {
                  void perform("decline");
                }}
              >
                {tr ? "Reddet" : "Decline"}
              </button>
            </div>
          </div>
        )}

      {state.canCancel(request) && (
        <button
          type="button"
          className="crp-button"
          disabled={draftConflict}
          onClick={() => {
            void perform("cancel");
          }}
        >
          {tr
            ? "Başvuruyu iptal et"
            : "Cancel application"}
        </button>
      )}

      {request.status === "accepted" && (
        <div className="crp-information">
          <strong>
            {tr
              ? "Kiralama başvurusu kabul edildi."
              : "Rental application accepted."}
          </strong>

          <p>
            {tr
              ? "Konaklama aralığı sistemde kapatılmıştır. Ödeme, anahtar teslimi ve kira sözleşmesi koşullarını karşı tarafla ayrıca doğrula."
              : "The accommodation dates are blocked in the system. Confirm payment, key collection and rental agreement terms separately."}
          </p>

          {started && (
            <p className="crp-note">
              {tr
                ? "Konaklama başlangıç tarihine ulaşıldığı için standart iptal işlemi kullanılamaz."
                : "Standard cancellation is unavailable after the accommodation start date."}
            </p>
          )}
        </div>
      )}

      <small className="crp-note">
        {tr ? "Son güncelleme" : "Last updated"}
        {": "}
        {formatTimestamp(
          request.updatedAt,
          locale
        )}
      </small>

      <div className="crp-actions">
        <button
          type="button"
          className="crp-button"
          disabled={state.loading || state.busy}
          onClick={() => {
            void state.loadHistory(
              request.id
            );
          }}
        >
          {tr
            ? "Değişiklik geçmişi"
            : "View history"}
        </button>

        <button
          type="button"
          className="crp-button"
          disabled={state.loading || state.busy}
          onClick={() => {
            void state.exportRequest(
              request.id
            );
          }}
        >
          {tr
            ? "JSON dışa aktar"
            : "Export JSON"}
        </button>
      </div>

      <Link
        href={`/rooms/${encodeURIComponent(request.roomId)}`}
        className="crp-link"
      >
        {tr
          ? "İlanı görüntüle"
          : "View listing"}
      </Link>
    </article>
  );
}

// ============================================
// 10. KONAKLAMA MÜSAİTLİK TAKVİMİ
// ============================================

function RentalAvailability({
  state,
}: {
  state: Controller;
}) {
  const { locale, tr, e } =
    useRentalLabels();

  const [showInactive, setShowInactive] =
    useState(false);

  async function addBlock() {
    if (!state.blockDraftValid) return;

    const confirmed = window.confirm(
      tr
        ? "Seçilen tarih aralığı konaklamaya kapatılsın mı?"
        : "Block the selected accommodation dates?"
    );

    if (!confirmed) return;

    await state.submitBlockDraft(true);
  }

  async function removeBlock(blockId: string) {
    if (!state.canManageAvailability) {
      return;
    }

    const confirmed = window.confirm(
      tr
        ? "Bu manuel tarih engeli kaldırılsın mı? Kabul edilmiş konaklamalar korunacaktır."
        : "Remove this manual date block? Accepted stays will remain protected."
    );

    if (!confirmed) return;

    await state.removeAvailability(
      blockId,
      true
    );
  }

  return (
    <section className="crp-section">
      <h3>
        <RoomaIcon name="calendar" size={21} />

        {tr
          ? "Konaklama müsaitlik takvimi"
          : "Accommodation availability"}
      </h3>

      <p className="crp-note">
        {tr
          ? "Bu takvim görüntüleme randevularından bağımsızdır. Kabul edilmiş konaklamaların tarihleri otomatik olarak korunur."
          : "This calendar is independent of viewing appointments. Accepted accommodation dates are protected automatically."}
      </p>

      <fieldset
        className="crp-fields"
        disabled={!state.canManageAvailability}
      >
        <DesignDateRange
          startLabel={e[8]}
          endLabel={e[9]}
          min={rentalToday()}
          max={LAST_DATE}
          allowSameDay={true}
          value={state.blockDraft}
          onChange={state.setBlockDraft}
        />

        <button
          type="button"
          className="crp-button crp-primary"
          disabled={!state.blockDraftValid}
          onClick={() => {
            void addBlock();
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
          ? "Manuel kapalı tarihler"
          : "Manually blocked dates"}

        {" · "}{state.activeBlocks.length}
      </h3>

      {state.activeBlocks.length === 0 && (
        <p className="crp-note">
          {tr
            ? "Manuel olarak kapatılmış tarih bulunmuyor."
            : "No manually blocked dates."}
        </p>
      )}

      {state.activeBlocks.map((block) => (
        <div
          className="crp-block"
          key={block.id}
        >
          <bdi>
            {formatRentalRange(
              block,
              locale
            )}
          </bdi>

          <button
            type="button"
            className="crp-button"
            disabled={!state.canManageAvailability}
            onClick={() => {
              void removeBlock(block.id);
            }}
          >
            {tr
              ? "Yeniden aç"
              : "Reopen"}
          </button>
        </div>
      ))}

      <h3>
        {tr
          ? "Kabul edilmiş konaklamalar"
          : "Accepted stays"}
      </h3>

      {state.acceptedHostRequests.length === 0 && (
        <p className="crp-note">
          {tr
            ? "Kabul edilmiş konaklama bulunmuyor."
            : "No accepted stays."}
        </p>
      )}

      {state.acceptedHostRequests.map((request) => (
        <div
          key={request.id}
          className="crp-information"
        >
          <strong dir="auto">
            {request.roomTitle}
          </strong>

          <bdi>
            {formatRentalRange(
              request.dates,
              locale
            )}
          </bdi>

          <p className="crp-note">
            {tr
              ? "Çıkış günü konaklama gecesi olarak sayılmaz."
              : "The departure date is not counted as an occupied night."}
          </p>
        </div>
      ))}

      {state.inactiveBlocks.length > 0 && (
        <>
          <label className="crp-check">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) =>
                setShowInactive(
                  event.target.checked
                )
              }
            />

            <span>
              {tr
                ? "Önceki kapalı tarihleri göster"
                : "Show previous date blocks"}
            </span>
          </label>

          {showInactive &&
            state.inactiveBlocks.map((block) => (
              <div
                className="crp-block"
                key={block.id}
              >
                <div>
                  <bdi>
                    {formatRentalRange(
                      block,
                      locale
                    )}
                  </bdi>

                  <p className="crp-note">
                    {tr
                      ? "Yeniden açıldı"
                      : "Reopened"}
                  </p>

                  {block.deactivatedAt && (
                    <small className="crp-note">
                      {formatTimestamp(
                        block.deactivatedAt,
                        locale
                      )}
                    </small>
                  )}
                </div>
              </div>
            ))}
        </>
      )}
    </section>
  );
}

// ============================================
// 11. BAŞVURU DEĞİŞİKLİK GEÇMİŞİ
// ============================================

function RentalHistory({
  state,
}: {
  state: Controller;
}) {
  const {
    locale,
    tr,
    statusLabel,
  } = useRentalLabels();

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
    <section className="crp-card">
      <header className="crp-header">
        <h3>
          {tr
            ? "Başvuru değişiklik geçmişi"
            : "Application change history"}
        </h3>

        <button
          type="button"
          className="crp-button"
          disabled={state.busy}
          onClick={state.clearHistory}
        >
          {tr ? "Kapat" : "Close"}
        </button>
      </header>

      {state.loadingHistory && (
        <p role="status" className="crp-note">
          {tr
            ? "Geçmiş yükleniyor..."
            : "Loading history..."}
        </p>
      )}

      {current && (
        <div className="crp-information">
          <strong>
            {tr
              ? "Mevcut sürüm"
              : "Current revision"}

            {" · "}{current.revision}
          </strong>

          <p>{statusLabel(current.status)}</p>

          <bdi>
            {formatRentalRange(
              current.dates,
              locale
            )}
          </bdi>
        </div>
      )}

      {state.historyLoaded &&
        state.history.length === 0 && (
          <p className="crp-note">
            {tr
              ? "Henüz önceki başvuru sürümü bulunmuyor."
              : "No previous application revisions."}
          </p>
        )}

      {state.history.map((entry) => (
        <details
          className="crp-details"
          key={entry.id}
        >
          <summary>
            {tr ? "Sürüm" : "Revision"}

            {" "}{entry.revision}

            {" · "}

            {statusLabel(
              entry.snapshot.status
            )}
          </summary>

          <div className="crp-stack">
            <p className="crp-note">
              {formatTimestamp(
                entry.createdAt,
                locale
              )}
            </p>

            <p>
              <bdi>
                {formatRentalRange(
                  entry.snapshot.dates,
                  locale
                )}
              </bdi>
            </p>

            <RentalCostCard
              cost={entry.snapshot}
            />

            {entry.snapshot.studentNote && (
              <div className="crp-textbox">
                <strong>
                  {tr
                    ? "Önceki öğrenci notu"
                    : "Previous student note"}
                </strong>

                <p dir="auto">
                  {entry.snapshot.studentNote}
                </p>
              </div>
            )}

            {entry.snapshot.hostNote && (
              <div className="crp-textbox">
                <strong>
                  {tr
                    ? "Önceki ilan sahibi yanıtı"
                    : "Previous host response"}
                </strong>

                <p dir="auto">
                  {entry.snapshot.hostNote}
                </p>
              </div>
            )}
          </div>
        </details>
      ))}
    </section>
  );
}

// ============================================
// 12. HESAP BAZLI KİRALAMA DASHBOARD
// ============================================

export function CloudRentalDashboard({
  role = "all",
}: {
  role?: DashboardRole;
}) {
  const state = useRental();

  const { locale, dir, tr } =
    useRentalLabels();

  return (
    <section
      id="rental-requests"
      className="crp-root crp-dashboard"
      lang={locale}
      dir={dir}
      aria-busy={state.loading || state.busy}
    >
      <style>{styles}</style>

      <h2>
        <RoomaIcon name="note" size={21} />

        {role === "host"
          ? tr
            ? "Gelen kiralama başvuruları"
            : "Incoming rental applications"
          : tr
            ? "Kiralama başvurularım"
            : "My rental applications"}
      </h2>

      {state.mode === "loading" && (
        <p role="status" className="crp-note">
          {tr
            ? "Oturum kontrol ediliyor..."
            : "Checking your session..."}
        </p>
      )}

      {state.mode === "guest" && (
        <Link
          href="/login"
          className="crp-button crp-primary"
        >
          {tr
            ? "Başvurularını görmek için giriş yap"
            : "Sign in to view your applications"}
        </Link>
      )}

      {state.authenticated && (
        <DashboardWorkspace
          key={`${state.userId}:${role}`}
          state={state}
          role={role}
        />
      )}

      <RentalFeedback state={state} />
    </section>
  );
}

// ============================================
// 13. DASHBOARD ÇALIŞMA ALANI
// ============================================

function DashboardWorkspace({
  state,
  role,
}: {
  state: Controller;
  role: DashboardRole;
}) {
  const { tr, statusLabel } =
    useRentalLabels();

  const [selectedRole, setSelectedRole] =
    useState<DashboardRole>(role);

  const [filter, setFilter] =
    useState<RentalFilter>("all");

  const [selectedRoomId, setSelectedRoomId] =
    useState("");

  const activeRole =
    role === "all"
      ? selectedRole
      : role;

  const base =
    activeRole === "host"
      ? state.hostRequests
      : activeRole === "student"
        ? state.studentRequests
        : state.requests;

  const requests = base.filter((request) => {
    if (filter === "all") return true;

    if (filter === "active") {
      return isActiveRental(request);
    }

    return request.status === filter;
  });

  const count = (status: RentalStatus) =>
    base.filter(
      (request) => request.status === status
    ).length;

  return (
    <>
      <div className="crp-header">
        <p className="crp-note">
          {tr
            ? "Gönderilen ve gelen gerçek kiralama başvurularını yönet."
            : "Manage real incoming and outgoing rental applications."}
        </p>

        <button
          type="button"
          className="crp-button"
          disabled={state.loading || state.busy}
          onClick={() => {
            void state.refresh();
          }}
        >
          {tr ? "Yenile" : "Refresh"}
        </button>
      </div>

      {role === "all" && (
        <div className="crp-actions">
          {([
            {
              value: "all",
              label: tr ? "Tümü" : "All",
            },
            {
              value: "student",
              label: tr
                ? "Gönderdiğim"
                : "Outgoing",
            },
            {
              value: "host",
              label: tr
                ? "Gelen"
                : "Incoming",
            },
          ] as const).map((item) => (
            <button
              key={item.value}
              type="button"
              className="crp-button"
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

      <div className="crp-stats">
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
            {tr ? "Kabul edilen" : "Accepted"}
          </small>

          <strong>{count("accepted")}</strong>
        </div>

        <div>
          <small>
            {tr ? "Sonuçlanan" : "Closed"}
          </small>

          <strong>
            {count("declined") +
              count("cancelled")}
          </strong>
        </div>
      </div>

      <label className="crp-label">
        {tr
          ? "Başvuru durumuna göre filtrele"
          : "Filter by application status"}

        <select
          value={filter}
          onChange={(event) => {
            const value = event.target.value;

            if (
              value === "all" ||
              value === "active"
            ) {
              setFilter(value);
              return;
            }

            const status = statuses.find(
              (item) => item === value
            );

            if (status) setFilter(status);
          }}
        >
          <option value="all">
            {tr
              ? "Bütün başvurular"
              : "All applications"}
          </option>

          <option value="active">
            {tr
              ? "Aktif başvurular"
              : "Active applications"}
          </option>

          {statuses.map((status) => (
            <option
              key={status}
              value={status}
            >
              {statusLabel(status)}
            </option>
          ))}
        </select>
      </label>

      {!state.loading &&
        !state.error &&
        requests.length === 0 && (
          <p className="crp-note">
            {tr
              ? "Bu filtreye uygun başvuru bulunamadı."
              : "No applications match this filter."}
          </p>
        )}

      <div className="crp-grid">
        {requests.map((request) => (
          <RentalRequestCard
            key={request.id}
            state={state}
            request={request}
          />
        ))}
      </div>

      <RentalHistory state={state} />

      {activeRole !== "student" &&
        state.ownedRooms.length > 0 && (
          <section className="crp-card">
            <h3>
              {tr
                ? "İlanlarımın konaklama takvimleri"
                : "My listings' accommodation calendars"}
            </h3>

            <label className="crp-label">
              {tr ? "İlan seç" : "Select listing"}

              <select
                value={selectedRoomId}
                disabled={state.busy || state.loading}
                onChange={(event) => {
                  setSelectedRoomId(
                    event.target.value
                  );
                }}
              >
                <option value="">—</option>

                {state.ownedRooms.map((room) => (
                  <option
                    key={room.id}
                    value={room.id}
                  >
                    {room.title} · {room.city}
                  </option>
                ))}
              </select>
            </label>

            {selectedRoomId &&
              state.ownedRooms.some(
                (room) =>
                  room.id === selectedRoomId
              ) && (
                <OwnerRentalCalendar
                  key={`${state.userId}:${selectedRoomId}`}
                  roomId={selectedRoomId}
                />
              )}
          </section>
        )}

      <LegacyRentalWorkspace state={state} />
    </>
  );
}

// ============================================
// 14. İLAN SAHİBİ DASHBOARD TAKVİMİ
// ============================================

function OwnerRentalCalendar({
  roomId,
}: {
  roomId: string;
}) {
  const state = useRental(roomId);

  const { tr } = useRentalLabels();

  return (
    <div className="crp-stack">
      {state.isHost && (
        <RentalAvailability state={state} />
      )}

      {!state.loading &&
        !state.isHost &&
        !state.error && (
          <p className="crp-warning">
            {tr
              ? "Bu ilanın takvimini düzenleme yetkin bulunmuyor."
              : "You do not have permission to manage this listing's calendar."}
          </p>
        )}

      <RentalFeedback state={state} />
    </div>
  );
}

// ============================================
// 15. ESKİ YEREL KAYITLARI ARŞİVLE
// ============================================

function LegacyRentalWorkspace({
  state,
}: {
  state: Controller;
}) {
  const { locale, tr } =
    useRentalLabels();

  const [selected, setSelected] =
    useState<LegacyRentalEntry[]>([]);

  const [confirmed, setConfirmed] =
    useState(false);

  const entries = state.unarchivedEntries;

  // Yalnızca anahtarı değil, kullanıcının
  // gördüğü ham veri sürümünü de sakla.

  const selectedEntries = selected.filter(
    (entry) =>
      entries.some(
        (current) =>
          current.key === entry.key &&
          current.rawData === entry.rawData
      )
  );

  const changed =
    selectedEntries.length !==
    selected.length;

  async function archive() {
    if (
      !confirmed ||
      changed ||
      !state.userId ||
      selectedEntries.length === 0 ||
      !state.canEdit
    ) {
      return;
    }

    const success = await state.importLegacy(
      selectedEntries.map(
        (entry) => entry.key
      ),
      true,
      state.userId,
      selectedEntries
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
    <section className="crp-card">
      <h3>
        {tr
          ? "Eski kiralama kayıtların"
          : "Previous rental records"}
      </h3>

      {entries.length > 0 && (
        <>
          <p className="crp-note">
            {tr
              ? "Eski yerel kiralama taslaklarını hesabına arşivleyebilirsin. Bu işlem tarayıcı kayıtlarını silmez ve gerçek kiralama başvurusu oluşturmaz."
              : "Archive your previous local rental drafts in your account. This does not remove browser records or create real rental applications."}
          </p>

          <div className="crp-actions">
            <button
              type="button"
              className="crp-button"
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
              className="crp-button"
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
            <p className="crp-warning" role="alert">
              {tr
                ? "Seçilen yerel kayıtlardan bazıları değişti. Seçimi temizleyip güncel verileri yeniden kontrol et."
                : "Some selected local records changed. Clear the selection and review the current data."}
            </p>
          )}

          {entries.map((entry) => {
            const preview =
              previewLegacyRental(entry);

            return (
              <article
                className="crp-request"
                key={entry.key}
              >
                <label className="crp-check">
                  <input
                    type="checkbox"
                    disabled={!state.canEdit}
                    checked={selectedEntries.some(
                      (item) =>
                        item.key === entry.key
                    )}
                    onChange={(event) => {
                      setSelected((old) => {
                        const remaining =
                          old.filter(
                            (item) =>
                              item.key !== entry.key
                          );

                        return event.target.checked
                          ? [
                              ...remaining,
                              { ...entry },
                            ]
                          : remaining;
                      });

                      setConfirmed(false);
                    }}
                  />

                  <span>
                    {tr
                      ? "Yerel ilan kaydı"
                      : "Local listing record"}

                    {" #"}{entry.roomId}
                  </span>
                </label>

                {preview.dates.start &&
                  preview.dates.end && (
                    <p>
                      <bdi>
                        {formatRentalRange(
                          preview.dates,
                          locale
                        )}
                      </bdi>
                    </p>
                  )}

                <p className="crp-note">
                  {preview.application
                    ? tr
                      ? "Önceki yerel başvuru taslağı"
                      : "Previous local application draft"
                    : tr
                      ? "Yerel planlama kaydı"
                      : "Local planning record"}
                </p>

                {preview.viewing.date && (
                  <p className="crp-note">
                    {tr
                      ? "Yerel görüntüleme tercihi de içeriyor."
                      : "Also contains a local viewing preference."}
                  </p>
                )}

                <small className="crp-note">
                  {entry.key}
                </small>
              </article>
            );
          })}

          <label className="crp-check">
            <input
              type="checkbox"
              checked={confirmed && !changed}
              disabled={
                !state.canEdit ||
                changed ||
                selectedEntries.length === 0
              }
              onChange={(event) =>
                setConfirmed(
                  event.target.checked
                )
              }
            />

            <span>
              {tr
                ? "Seçilen yerel kayıtların bana ait olduğunu ve mevcut hesabıma arşivlenmesini onaylıyorum."
                : "I confirm that the selected records belong to me and approve archiving them in my current account."}
            </span>
          </label>

          <button
            type="button"
            className="crp-button crp-primary"
            disabled={
              !state.canEdit ||
              !confirmed ||
              changed ||
              selectedEntries.length === 0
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
                ? `${selectedEntries.length} kaydı arşivle`
                : `Archive ${selectedEntries.length} records`}
          </button>
        </>
      )}

      {state.archives.length > 0 && (
        <>
          <h3>
            {tr
              ? "Hesabındaki arşivler"
              : "Archived records"}

            {" · "}{state.archives.length}
          </h3>

          {state.archives.map((archive) => (
            <article
              className="crp-request"
              key={archive.id}
            >
              <strong>
                {formatTimestamp(
                  archive.createdAt,
                  locale
                )}
              </strong>

              <small className="crp-note">
                {archive.sourceKey}
              </small>

              <button
                type="button"
                className="crp-button"
                disabled={
                  state.loading ||
                  state.busy
                }
                onClick={() => {
                  state.exportArchive(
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
        </>
      )}
    </section>
  );
}

// ============================================
// 16. İLAN SAHİBİ DASHBOARD BİLEŞENİ
// ============================================

export function CloudLandlordRentalPanel() {
  return (
    <CloudRentalDashboard role="host" />
  );
}

// ============================================
// 17. ÖĞRENCİ DASHBOARD BİLEŞENİ
// ============================================

export function CloudStudentRentalPanel() {
  return (
    <CloudRentalDashboard role="student" />
  );
}

// ============================================
// 18. ROOMA FRONTEND V2.2 TASARIMI
// ============================================

const styles = `
.crp-root {
  display:grid;
  gap:24px;
  min-width:0;
  color:var(--rooma-ink);
  overflow-wrap:anywhere;
}

.crp-root * {
  box-sizing:border-box;
}

.crp-root h2 {
  display:flex;
  align-items:center;
  gap:9px;
  font-size:1.3rem;
  font-weight:650;
  line-height:1.35;
  margin:0;
}

.crp-root h3 {
  display:flex;
  align-items:center;
  gap:8px;
  font-size:1rem;
  font-weight:650;
  line-height:1.4;
  margin:0;
}

.crp-root svg {
  flex:none;
}

.crp-root p {
  margin:0;
  line-height:1.55;
}

.crp-note {
  font-size:.86rem;
  color:var(--rooma-muted);
  line-height:1.55;
  overflow-wrap:anywhere;
}

.crp-stack {
  display:grid;
  gap:14px;
  min-width:0;
}

.crp-section {
  display:grid;
  gap:14px;
  min-width:0;
  padding-block:20px;
  border-block-end:1px solid var(--rooma-line);
}

.crp-card {
  display:grid;
  gap:16px;
  padding:18px;
  min-width:0;
  border:1px solid var(--rooma-line);
  background:var(--rooma-surface);
  border-radius:14px;
}

.crp-estimate {
  display:grid;
  gap:12px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-raised);
  border-radius:12px;
  padding:16px;
  min-width:0;
}

.crp-estimate dl {
  display:grid;
  gap:10px;
  margin:0;
  font-size:.9rem;
}

.crp-estimate dl>div {
  display:flex;
  justify-content:space-between;
  align-items:baseline;
  gap:12px;
  flex-wrap:wrap;
}

.crp-estimate dt {
  min-width:0;
  overflow-wrap:anywhere;
}

.crp-estimate dd {
  margin:0;
  text-align:end;
  font-variant-numeric:tabular-nums;
}

.crp-total {
  border-block-start:1px solid var(--rooma-line);
  padding-block-start:12px;
  font-weight:650;
}

.crp-header {
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:12px;
  min-width:0;
}

.crp-fields {
  display:grid;
  gap:14px;
  border:0;
  padding:0;
  margin:0;
  min-width:0;
}

.crp-fields:disabled {
  opacity:.65;
}

.crp-label {
  display:grid;
  gap:8px;
  min-width:0;
  font-size:.88rem;
  font-weight:550;
}

.crp-root textarea,
.crp-root select {
  width:100%;
  min-width:0;
  min-height:44px;
  padding:12px;
  border:1px solid var(--rooma-control);
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  border-radius:10px;
  font:inherit;
}

.crp-root textarea {
  resize:vertical;
  line-height:1.6;
}

.crp-root select {
  cursor:pointer;
}

.crp-check {
  display:flex;
  align-items:flex-start;
  gap:10px;
  font-size:.87rem;
  line-height:1.55;
}

.crp-check input {
  width:19px;
  height:19px;
  flex:none;
  accent-color:var(--rooma-focus);
}

.crp-actions {
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  min-width:0;
}

.crp-actions>.crp-button {
  flex:1 1 130px;
}

.crp-button {
  display:flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  min-height:44px;
  padding:10px 14px;
  min-width:0;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  font:inherit;
  font-size:.87rem;
  font-weight:600;
  cursor:pointer;
  text-align:center;
  text-decoration:none;
  overflow-wrap:anywhere;
}

.crp-button:hover:not(:disabled) {
  background:var(--rooma-raised);
}

.crp-button:disabled {
  opacity:.5;
  cursor:not-allowed;
}

.crp-button[aria-pressed=true] {
  background:var(--rooma-soft);
  border-color:var(--rooma-focus);
}

.crp-primary {
  background:var(--rooma-lime);
  color:var(--rooma-on-accent);
  border-color:transparent;
}

.crp-primary:hover:not(:disabled) {
  background:var(--rooma-accent-hover);
}

.crp-request {
  display:grid;
  gap:13px;
  padding:16px;
  min-width:0;
  border:1px solid var(--rooma-line);
  border-radius:12px;
  background:var(--rooma-surface);
  font-size:.9rem;
  overflow-wrap:anywhere;
}

.crp-request[data-status=accepted] {
  border-color:var(--rooma-focus);
}

.crp-request[data-status=pending] {
  border-inline-start:3px solid var(--rooma-sand);
}

.crp-status {
  display:inline-flex;
  width:fit-content;
  padding:6px 10px;
  border:1px solid var(--rooma-line);
  border-radius:7px;
  background:var(--rooma-raised);
  font-size:.78rem;
  font-weight:600;
}

.crp-request[data-status=accepted] .crp-status {
  background:var(--rooma-soft);
}

.crp-request-total {
  display:grid;
  gap:5px;
  background:var(--rooma-raised);
  padding:12px;
  border-radius:10px;
}

.crp-request-total span {
  font-size:.78rem;
  color:var(--rooma-muted);
}

.crp-request-total strong {
  font-size:1.25rem;
  font-weight:650;
  font-variant-numeric:tabular-nums;
}

.crp-details {
  border:1px solid var(--rooma-line);
  border-radius:10px;
  padding:12px;
  min-width:0;
}

.crp-details summary {
  cursor:pointer;
  font-size:.86rem;
  font-weight:600;
  overflow-wrap:anywhere;
}

.crp-details[open]>summary {
  margin-bottom:12px;
}

.crp-block {
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  padding-block:10px;
  border-block-end:1px solid var(--rooma-line);
  font-size:.87rem;
}

.crp-textbox {
  display:grid;
  gap:7px;
  padding:12px;
  background:var(--rooma-raised);
  border-radius:10px;
  font-size:.86rem;
  min-width:0;
}

.crp-textbox p {
  white-space:pre-wrap;
  overflow-wrap:anywhere;
}

.crp-information,
.crp-warning,
.crp-error {
  display:grid;
  gap:9px;
  padding:12px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-raised);
  font-size:.86rem;
  overflow-wrap:anywhere;
}

.crp-warning {
  border-inline-start:3px solid #a96b63;
}

.crp-error {
  background:#fef2f2;
  border-color:#fecaca;
  color:#991b1b;
}

.crp-link {
  justify-self:start;
  color:var(--rooma-link);
  font-size:.86rem;
  font-weight:600;
  text-decoration:underline;
  text-underline-offset:3px;
}

.crp-dashboard {
  margin-block:28px;
  scroll-margin-block-start:100px;
}

.crp-stats {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:12px;
}

.crp-stats>div {
  display:grid;
  gap:7px;
  padding:14px;
  min-width:0;
  border:1px solid var(--rooma-line);
  background:var(--rooma-surface);
  border-radius:12px;
}

.crp-stats small {
  font-size:.8rem;
  color:var(--rooma-muted);
}

.crp-stats strong {
  font-size:1.5rem;
  font-weight:650;
  font-variant-numeric:tabular-nums;
}

.crp-grid {
  display:grid;
  gap:16px;
  min-width:0;
}

.crp-root :is(
  button,
  a,
  input,
  textarea,
  select,
  summary
):focus-visible {
  outline:2px solid var(--rooma-focus);
  outline-offset:3px;
}

@media(min-width:850px) {
  .crp-stats {
    grid-template-columns:repeat(4,minmax(0,1fr));
  }

  .crp-grid {
    grid-template-columns:repeat(2,minmax(0,1fr));
    align-items:start;
  }
}

@media(max-width:560px) {
  .crp-card,
  .crp-request,
  .crp-estimate {
    padding:12px;
  }

  .crp-stats strong {
    font-size:1.25rem;
  }

  .crp-actions>.crp-button {
    flex:1 1 100%;
  }

  .crp-request-total strong {
    font-size:1.1rem;
  }
}
`;
