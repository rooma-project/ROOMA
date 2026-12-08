
"use client";

import {
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import DesignDateRange from "@/components/ui/DesignDateRange";
import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";

import { useLanguage } from "@/lib/useLanguage";

import {
  exchangeCopy,
  periodMatchCopy,
} from "@/lib/exchangeCopy";

import { planningCopy } from "@/lib/planningCopy";

import {
  exchangeCurrencies,
  exchangePurposes,
  estimateStay,
  overlapNights,
  stayNights,
  validExchangePlan,
  type ExchangePlan,
} from "@/lib/exchangePlan";

import {
  parseCalendarDate,
  type CalendarRange,
} from "@/lib/calendarDate";

import {
  useExchangePlan,
} from "@/lib/useExchangePlan";

const emptyRange = (): CalendarRange => ({
  start: "",
  end: "",
});

type ExchangeController =
  ReturnType<typeof useExchangePlan>;

// ============================================
// 1. OTURUM VE EXCHANGE KAYIT YÖNETİMİ
// ============================================

export default function ExchangeExperience() {
  const state = useExchangePlan();

  // Hesap değiştiğinde önceki hesaba ait
  // form taslaklarını, karşılaştırma tarihlerini
  // ve işlem onaylarını temizle.

  return (
    <ExchangeScreen
      key={`${state.mode}:${state.userId ?? "guest"}`}
      state={state}
    />
  );
}

// ============================================
// 2. EXCHANGE EKRANI
// ============================================

function ExchangeScreen({
  state,
}: {
  state: ExchangeController;
}) {
  const {
    locale,
    dir,
    t,
  } = useLanguage();

  const [
    title,
    intro,
    city,
    university,
    purpose,
    exchange,
    internship,
    other,
    arrival,
    departure,
    budget,
    currencyPlaceholder,
    languages,
    save,
    clear,
    nightsLabel,
    estimateLabel,
    estimateNote,
    buddyTitle,
    buddyNote,
    ,
    compareNote,
    sharedNights,
    invalid,
    localOnly,
  ] = exchangeCopy[locale];

  const common =
    planningCopy[locale];

  const [
    periodTitle,
    autoDates,
    missingDates,
    matchUnavailable,
    manualCompare,
    useOwnDates,
  ] = periodMatchCopy[locale];

  const tr =
    locale === "tr";

  // Kaydedilmiş plan ile düzenlenen
  // form taslağı birbirinden ayrılır.

  const [draft, setDraft] =
    useState<ExchangePlan | null>(
      null
    );

  const [comparison, setComparison] =
    useState<CalendarRange>(
      emptyRange
    );

  const [manualOpen, setManualOpen] =
    useState(false);

  const [notice, setNotice] =
    useState<
      "invalid" | "error" | null
    >(null);

  const [confirmImport, setConfirmImport] =
    useState(false);

  const [confirmReset, setConfirmReset] =
    useState(false);

  const [restoreId, setRestoreId] =
    useState<string | null>(null);

  const plan =
    draft ?? state.plan;

  const locked =
    !state.ready ||

    state.loading ||

    state.busy ||

    Boolean(state.error);

  // ==========================================
  // 3. ORİJİNAL TARİH VE BÜTÇE HESAPLAMALARI
  // ==========================================

  const nights =
    stayNights(
      plan.dates
    );

  const estimate =
    estimateStay(
      plan
    );

  const overlap =
    overlapNights(
      plan.dates,

      comparison
    );

  function formatDate(
    value: string
  ) {
    const date =
      parseCalendarDate(value);

    return date

      ? new Intl.DateTimeFormat(
          locale,
          {
            dateStyle: "medium",

            timeZone: "UTC",
          }
        ).format(date)

      : "—";
  }

  function formatTimestamp(
    value: string
  ) {
    const date =
      new Date(value);

    if (
      !Number.isFinite(
        date.getTime()
      )
    ) {
      return "—";
    }

    return new Intl.DateTimeFormat(
      locale,
      {
        dateStyle: "medium",

        timeStyle: "short",
      }
    ).format(date);
  }

  const number = (
    value: number
  ) =>
    new Intl.NumberFormat(
      locale,
      {
        maximumFractionDigits: 0,
      }
    ).format(value);

  function money(
    value: number,

    currency = plan.currency
  ) {
    try {
      return new Intl.NumberFormat(
        locale,
        {
          style: "currency",

          currency,

          currencyDisplay: "code",
        }
      ).format(value);
    } catch {
      return `${number(value)} ${currency}`;
    }
  }

  // ==========================================
  // 4. FORM GÜNCELLEME
  // ==========================================

  function update<
    K extends keyof ExchangePlan
  >(
    key: K,

    value: ExchangePlan[K]
  ) {
    if (locked) {
      return;
    }

    setDraft(
      (previous) => ({
        ...(previous ?? state.plan),

        [key]: value,
      })
    );

    setNotice(null);

    setConfirmReset(false);

    setRestoreId(null);

    setConfirmImport(false);

    state.clearNotice();
  }

  // ==========================================
  // 5. EXCHANGE PLANINI KAYDET
  // ==========================================

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (locked) {
      return;
    }

    const checked: ExchangePlan = {
      ...plan,

      city:
        plan.city.trim(),

      university:
        plan.university.trim(),

      languages:
        plan.languages.trim(),

      budget:
        plan.budget.trim(),

      dates: {
        ...plan.dates,
      },
    };

    if (
      !validExchangePlan(
        checked
      )
    ) {
      setNotice("invalid");

      return;
    }

    setNotice(null);

    setConfirmReset(false);

    setRestoreId(null);

    setConfirmImport(false);

    try {
      const success =
        await state.savePlan(
          checked
        );

      if (success) {
        // Yalnızca kayıt başarıyla
        // tamamlandıktan sonra taslağı kaldır.

        setDraft(null);

        return;
      }

      setNotice("error");
    } catch {
      setNotice("error");
    }
  }

  // ==========================================
  // 6. YEDEKLEYEREK PLAN SIFIRLAMA
  // ==========================================

  async function reset() {
    if (
      locked ||

      !confirmReset
    ) {
      return;
    }

    setNotice(null);

    try {
      const success =
        await state.resetPlan(
          true
        );

      if (!success) {
        setNotice("error");

        return;
      }

      setDraft(null);

      setComparison(
        emptyRange()
      );

      setManualOpen(false);

      setConfirmReset(false);

      setRestoreId(null);

      setConfirmImport(false);
    } catch {
      setNotice("error");
    }
  }

  // ==========================================
  // 7. MEVCUT YEREL VERİLERİ HESABA AKTAR
  // ==========================================

  async function importLegacy() {
    if (
      locked ||

      !confirmImport ||

      !state.userId ||

      !state.migrationAvailable ||

      draft !== null
    ) {
      return;
    }

    setNotice(null);

    try {
      const success =
        await state.importLegacy(
          true,

          state.userId
        );

      if (success) {
        setDraft(null);

        setConfirmImport(false);

        setConfirmReset(false);

        setRestoreId(null);
      } else {
        setNotice("error");
      }
    } catch {
      setNotice("error");
    }
  }

  // ==========================================
  // 8. ESKİ EXCHANGE PLANINI GERİ YÜKLE
  // ==========================================

  async function restore(
    backupId: string
  ) {
    if (
      locked ||

      !state.userId ||

      restoreId !== backupId ||

      draft !== null
    ) {
      return;
    }

    setNotice(null);

    try {
      const success =
        await state.restoreBackup(
          backupId,

          true,

          state.userId
        );

      if (success) {
        setDraft(null);

        setRestoreId(null);

        setConfirmReset(false);

        setComparison(
          emptyRange()
        );

        setManualOpen(false);
      } else {
        setNotice("error");
      }
    } catch {
      setNotice("error");
    }
  }

  // ==========================================
  // 9. İŞLEM BİLDİRİMLERİ
  // ==========================================

  function getNotice() {
    switch (state.notice) {
      case "saved":
        return state.authenticated

          ? tr
            ? "Exchange planın ROOMA hesabına kaydedildi."
            : "Your Exchange plan has been saved to your ROOMA account."

          : common.saved;

      case "reset":
        return tr
          ? "Aktif plan sıfırlandı. Önceki planın yedeği korundu."
          : "The active plan was reset. The previous plan backup was retained.";

      case "imported":
        return tr
          ? "Eski Exchange planın hesabına aktarıldı. Orijinal tarayıcı kaydın korunuyor."
          : "Your previous Exchange plan was imported. Original browser data has been retained.";

      case "already_exists":
        return tr
          ? "Bu plan hesabında zaten mevcut. Tekrar kayıt oluşturulmadı."
          : "This plan already exists in your account. No duplicate was created.";

      case "backed_up":
        return tr
          ? "Hesabındaki aktif plan korundu. Eski tarayıcı planın yedekler bölümüne kaydedildi."
          : "Your active account plan was retained. Your previous browser plan was saved to backups.";

      case "restored":
        return tr
          ? "Yedekteki plan geri yüklendi. Önceki aktif planın da yedeklendi."
          : "The backup plan was restored. Your previous active plan was also backed up.";

      case "empty":
        return tr
          ? "Aktarılabilecek yerel Exchange planı bulunamadı."
          : "No local Exchange plan was found to import.";

      default:
        return null;
    }
  }

  const actionNotice =
    getNotice();

  const actionLabel =
    state.saving

      ? tr
        ? "Plan kaydediliyor..."
        : "Saving plan..."

      : state.resetting

        ? tr
          ? "Plan yedekleniyor ve sıfırlanıyor..."
          : "Backing up and resetting plan..."

        : state.migrating

          ? tr
            ? "Eski plan aktarılıyor..."
            : "Importing previous plan..."

          : state.restoring

            ? tr
              ? "Plan geri yükleniyor..."
              : "Restoring plan..."

            : "";

  // ==========================================
  // 10. FRONTEND V2.2 EXCHANGE ARAYÜZÜ
  // ==========================================

  return (
    <main
      id="main-content"
      className="rex-root"
      lang={locale}
      dir={dir}
    >
      <style>
        {styles}
      </style>

      {/* Orijinal Exchange başlığı */}

      <header className="rex-header">
        <div>
          <p className="rex-eyebrow">
            <RoomaIcon
              name="globe"
              size={18}
            />

            ROOMA / {title}
          </p>

          <h1>
            {title}
          </h1>

          <p>
            {intro}
          </p>
        </div>

        <Link
          href="/living-tools"
          className="rex-secondary"
        >
          <RoomaIcon
            name="home"
            size={18}
          />

          {common.title}
        </Link>
      </header>

      {/* ====================================
          SUPABASE KAYIT DURUMU
          ==================================== */}

      <div
        className="rex-notice"
        aria-live="polite"
      >
        <RoomaIcon
          name="info"
          size={18}
        />

        <div className="rex-storage-copy">
          <strong>
            {state.loading

              ? tr
                ? "Exchange kayıtları yükleniyor..."
                : "Loading Exchange records..."

              : state.error

                ? tr
                  ? "Kayıt bağlantısı kontrol edilmeli"
                  : "Storage connection needs attention"

                : state.authenticated

                  ? tr
                    ? "ROOMA hesabına kayıt"
                    : "ROOMA account storage"

                  : tr
                    ? "Yerel tarayıcı kaydı"
                    : "Local browser storage"}
          </strong>

          {!state.loading && (
            <p>
              {state.authenticated

                ? tr
                  ? "Exchange planın kişisel hesabında saklanır. Aynı hesapla başka cihazlardan da erişebilirsin."
                  : "Your Exchange plan is stored in your personal account and is available on other devices."

                : localOnly}
            </p>
          )}

          {state.authenticated &&
            state.cloudPlan && (
              <p className="rex-muted">
                {tr
                  ? "Son güncelleme"
                  : "Last updated"}

                {": "}

                <bdi>
                  {formatTimestamp(
                    state.cloudPlan.updatedAt
                  )}
                </bdi>
              </p>
            )}

          {state.mode === "guest" &&
            !state.loading && (
              <Link
                href="/login"
                className="rex-account-link"
              >
                {tr
                  ? "Planını hesabına kaydetmek için giriş yap"
                  : "Sign in to save your plan to your account"}

                <RoomaIcon
                  name="external"
                  size={15}
                />
              </Link>
            )}
        </div>
      </div>

      {/* Supabase bağlantı hatası */}

      {state.error && (
        <section
          className="rex-panel rex-error"
          role="alert"
        >
          <strong>
            {tr
              ? "Exchange kayıt işlemi tamamlanamadı."
              : "Exchange operation could not be completed."}
          </strong>

          <p>
            {state.error}
          </p>

          <button
            type="button"
            className="rex-secondary"
            disabled={
              state.busy ||
              state.loading
            }
            onClick={() => {
              // Kaydedilmemiş taslak varsa
              // güncel veriyi yüklemeden önce onay al.

              if (
                draft !== null &&

                !window.confirm(
                  tr
                    ? "Kaydedilmemiş değişikliklerin kaldırılacak. Güncel planı yüklemek istiyor musun?"
                    : "Unsaved changes will be discarded. Reload the current plan?"
                )
              ) {
                return;
              }

              void state.refresh().then(
                (success) => {
                  if (success) {
                    setDraft(null);

                    setNotice(null);

                    setConfirmImport(false);

                    setConfirmReset(false);

                    setRestoreId(null);
                  }
                }
              );
            }}
          >
            {tr
              ? "Güncel planı yeniden yükle"
              : "Reload current plan"}
          </button>
        </section>
      )}

      {/* ====================================
          ESKİ EXCHANGE PLANINI AKTAR
          ==================================== */}

      {state.authenticated &&
        state.migrationAvailable &&
        state.legacyPlan && (
          <section className="rex-panel rex-migration">
            <div className="rex-heading">
              <RoomaIcon
                name="info"
                size={22}
              />

              <h2>
                {tr
                  ? "Mevcut Exchange planını hesabına aktar"
                  : "Import your existing Exchange plan"}
              </h2>
            </div>

            <p className="rex-muted">
              {tr
                ? "Bu tarayıcıda daha önce oluşturulmuş bir Erasmus veya Exchange planı bulundu."
                : "An existing Erasmus or Exchange plan was found in this browser."}
            </p>

            {/* Eski plan bilgileri */}

            <div className="rex-backup-preview">
              <strong dir="auto">
                {state.legacyPlan.city}
              </strong>

              {state.legacyPlan.university && (
                <p dir="auto">
                  {state.legacyPlan.university}
                </p>
              )}

              <p>
                <bdi>
                  {formatDate(
                    state.legacyPlan.dates.start
                  )}
                </bdi>

                {" — "}

                <bdi>
                  {formatDate(
                    state.legacyPlan.dates.end
                  )}
                </bdi>
              </p>

              <strong>
                <bdi>
                  {money(
                    Number(
                      state.legacyPlan.budget
                    ),

                    state.legacyPlan.currency
                  )}
                </bdi>
              </strong>
            </div>

            <p className="rex-muted">
              {state.cloudPlan

                ? tr
                  ? "Hesabında aktif bir plan mevcut. Eski tarayıcı planın farklıysa aktif plan değiştirilmeden ayrı bir yedek oluşturulacak."
                  : "Your account already has an active plan. If the browser plan is different, it will be stored as a separate backup without replacing the active plan."

                : tr
                  ? "Hesabında aktif bir plan yok. Eski planın mevcut bilgileriyle hesabına aktarılacak."
                  : "Your account has no active plan. Your previous plan will be imported with its existing details."}
            </p>

            <p className="rex-muted">
              {tr
                ? "Orijinal tarayıcı kayıtların aktarım sırasında silinmez."
                : "Original browser records are not deleted during import."}
            </p>

            {draft !== null && (
              <p className="rex-status">
                {tr
                  ? "Aktarımdan önce formdaki değişiklikleri kaydet veya düzenlemeyi iptal et."
                  : "Save or discard your form changes before importing."}
              </p>
            )}

            <label className="rex-checkbox">
              <input
                type="checkbox"
                checked={confirmImport}
                disabled={
                  locked ||
                  draft !== null
                }
                onChange={(event) =>
                  setConfirmImport(
                    event.target.checked
                  )
                }
              />

              <span>
                {tr
                  ? "Bu planın bana ait olduğunu ve mevcut ROOMA hesabıma aktarılmasını onaylıyorum."
                  : "I confirm this plan belongs to me and approve importing it into my current ROOMA account."}
              </span>
            </label>

            <div className="rex-actions">
              <button
                type="button"
                className="rex-primary"
                disabled={
                  !confirmImport ||

                  locked ||

                  draft !== null
                }
                onClick={() => {
                  void importLegacy();
                }}
              >
                {state.migrating

                  ? tr
                    ? "Aktarılıyor..."
                    : "Importing..."

                  : tr
                    ? "Eski planımı hesabıma aktar"
                    : "Import my previous plan"}
              </button>
            </div>
          </section>
        )}

      {/* İşlem sonuçları */}

      {actionNotice && (
        <p
          className="rex-status rex-global-status"
          role="status"
        >
          {actionNotice}
        </p>
      )}

      {state.busy && (
        <p
          className="rex-status rex-global-status"
          role="status"
        >
          {actionLabel}
        </p>
      )}

      {/* ====================================
          ORİJİNAL EXCHANGE FORMU
          ==================================== */}

      <div className="rex-layout">
        <form
          className="rex-panel rex-form"
          onSubmit={submit}
          noValidate
          aria-busy={
            state.loading ||
            state.busy
          }
        >
          <fieldset
            className="rex-form-fields"
            disabled={locked}
          >
            {/* Erasmus, değişim, staj, diğer */}

            <fieldset className="rex-purpose">
              <legend>
                {purpose}
              </legend>

              <div className="rex-options">
                {exchangePurposes.map(
                  (id, index) => (
                    <label
                      key={id}
                      data-selected={
                        plan.purpose === id
                      }
                    >
                      <input
                        type="radio"
                        name="exchange-purpose"
                        checked={
                          plan.purpose === id
                        }
                        onChange={() =>
                          update(
                            "purpose",

                            id
                          )
                        }
                      />

                      <span>
                        {[
                          "Erasmus+",
                          exchange,
                          internship,
                          other,
                        ][index]}
                      </span>
                    </label>
                  )
                )}
              </div>
            </fieldset>

            {/* Şehir ve üniversite */}

            <div className="rex-pair">
              <label className="rex-field">
                <span>
                  {city}
                </span>

                <input
                  dir="auto"
                  value={plan.city}
                  maxLength={120}
                  required
                  onChange={(event) =>
                    update(
                      "city",

                      event.target.value
                    )
                  }
                />
              </label>

              <label className="rex-field">
                <span>
                  {university}
                </span>

                <input
                  dir="auto"
                  value={plan.university}
                  maxLength={160}
                  onChange={(event) =>
                    update(
                      "university",

                      event.target.value
                    )
                  }
                />
              </label>
            </div>

            {/* Orijinal tarih seçicisi */}

            <DesignDateRange
              startLabel={arrival}
              endLabel={departure}
              value={plan.dates}
              allowSameDay={false}
              onChange={(value) =>
                update(
                  "dates",

                  value
                )
              }
            />

            {/* Bütçe ve para birimi */}

            <div className="rex-budget">
              <label className="rex-field">
                <span>
                  {budget}
                </span>

                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="100000000"
                  value={plan.budget}
                  required
                  onChange={(event) =>
                    update(
                      "budget",

                      event.target.value
                    )
                  }
                />
              </label>

              <DesignSelect
                label={t("currencyTitle")}
                value={plan.currency}
                options={[
                  {
                    value: "",

                    label:
                      currencyPlaceholder,
                  },

                  ...exchangeCurrencies.map(
                    (code) => ({
                      value: code,

                      label: code,
                    })
                  ),
                ]}
                icon="wallet"
                onChange={(value) =>
                  update(
                    "currency",

                    value
                  )
                }
              />
            </div>

            {/* Konuşulan diller */}

            <label className="rex-field">
              <span>
                {languages}
              </span>

              <input
                dir="auto"
                value={plan.languages}
                maxLength={120}
                onChange={(event) =>
                  update(
                    "languages",

                    event.target.value
                  )
                }
              />
            </label>

            {/* Erasmus buddy tercihi */}

            <section className="rex-buddy">
              <div className="rex-heading">
                <RoomaIcon name="people" />

                <h2>
                  {buddyTitle}
                </h2>
              </div>

              <label className="rex-checkbox">
                <input
                  type="checkbox"
                  checked={plan.buddy}
                  onChange={(event) =>
                    update(
                      "buddy",

                      event.target.checked
                    )
                  }
                />

                <span>
                  {buddyNote}
                </span>
              </label>

              <p className="rex-muted">
                {tr
                  ? "Bu tercih kişisel planında saklanır. Henüz başka kullanıcılarla otomatik eşleştirme yapılmaz."
                  : "This preference is stored in your personal plan. Automatic matching with other users is not available yet."}
              </p>
            </section>
          </fieldset>

          {/* Kayıt ve sıfırlama işlemleri */}

          <div className="rex-actions">
            <button
              type="submit"
              className="rex-primary"
              disabled={locked}
            >
              <RoomaIcon
                name="check"
                size={18}
              />

              {state.saving

                ? tr
                  ? "Kaydediliyor..."
                  : "Saving..."

                : save}
            </button>

            <button
              type="button"
              className="rex-secondary"
              disabled={
                locked ||

                (
                  !state.hasPlan &&
                  draft === null
                )
              }
              onClick={() =>
                setConfirmReset(
                  !confirmReset
                )
              }
              aria-expanded={
                confirmReset
              }
            >
              {clear}
            </button>

            {draft !== null && (
              <button
                type="button"
                className="rex-secondary"
                disabled={
                  state.busy
                }
                onClick={() => {
                  setDraft(null);

                  setNotice(null);

                  setConfirmReset(false);
                }}
              >
                {tr
                  ? "Düzenlemeyi iptal et"
                  : "Discard changes"}
              </button>
            )}
          </div>

          {draft !== null && (
            <p className="rex-muted">
              {tr
                ? "Henüz kaydedilmemiş değişikliklerin var."
                : "You have unsaved changes."}
            </p>
          )}

          {/* Sıfırlama onayı */}

          {confirmReset && (
            <section className="rex-confirm-panel">
              <strong>
                {tr
                  ? "Aktif Exchange planını sıfırla"
                  : "Reset the active Exchange plan"}
              </strong>

              <p className="rex-muted">
                {state.authenticated

                  ? tr
                    ? "Mevcut kayıtlı planın yedekler bölümüne kaydedilecek ve aktif plan kaldırılacak. Kaydedilmemiş değişiklikler de iptal edilecek."
                    : "Your saved plan will be backed up before the active plan is removed. Unsaved changes will also be discarded."

                  : tr
                    ? "Mevcut yerel planın tarayıcıda ayrı bir anahtara yedeklenecek. Aktif plan ve kaydedilmemiş değişiklikler kaldırılacak."
                    : "Your saved local plan will be backed up under a separate browser key. The active plan and unsaved changes will be cleared."}
              </p>

              <div className="rex-actions">
                <button
                  type="button"
                  className="rex-secondary rex-danger"
                  disabled={locked}
                  onClick={() => {
                    void reset();
                  }}
                >
                  {state.resetting

                    ? tr
                      ? "Sıfırlanıyor..."
                      : "Resetting..."

                    : tr
                      ? "Onayla ve sıfırla"
                      : "Confirm reset"}
                </button>

                <button
                  type="button"
                  className="rex-secondary"
                  disabled={
                    state.busy
                  }
                  onClick={() =>
                    setConfirmReset(false)
                  }
                >
                  {tr
                    ? "Vazgeç"
                    : "Cancel"}
                </button>
              </div>
            </section>
          )}

          {notice && (
            <p
              role="alert"
              className="rex-status"
            >
              {notice === "invalid"

                ? invalid

                : common.error}
            </p>
          )}
        </form>

        {/* ==================================
            ORİJİNAL MALİYET HESAPLAMASI
            ================================== */}

        <aside className="rex-side">
          <section className="rex-panel rex-summary">
            <div className="rex-heading">
              <RoomaIcon name="wallet" />

              <h2>
                {estimateLabel}
              </h2>
            </div>

            {plan.city.trim() && (
              <p
                className="rex-destination"
                dir="auto"
              >
                <RoomaIcon
                  name="pin"
                  size={16}
                />

                {plan.city}
              </p>
            )}

            <strong className="rex-total">
              <bdi>
                {estimate === null

                  ? "—"

                  : money(estimate)}
              </bdi>
            </strong>

            <div className="rex-stat">
              <span>
                {nightsLabel}
              </span>

              <strong>
                {nights === null

                  ? "—"

                  : number(nights)}
              </strong>
            </div>

            <p className="rex-muted">
              {estimateNote}
            </p>
          </section>

          {/* Orijinal keşif bağlantıları */}

          <section className="rex-panel rex-links">
            <Link href="/cities">
              <RoomaIcon name="globe" />

              {t("chooseCity")}

              <RoomaIcon
                name="external"
                size={16}
              />
            </Link>

            <Link href="/rooms">
              <RoomaIcon name="search" />

              {t("rooms")}

              <RoomaIcon
                name="external"
                size={16}
              />
            </Link>

            <Link href="/roommates">
              <RoomaIcon name="people" />

              {t("roommates")}

              <RoomaIcon
                name="external"
                size={16}
              />
            </Link>
          </section>
        </aside>
      </div>

      {/* ====================================
          ORİJİNAL ORTAK KONAKLAMA ANALİZİ
          ==================================== */}

      <section className="rex-panel rex-compare">
        <div className="rex-heading">
          <RoomaIcon name="people" />

          <h2>
            {periodTitle}
          </h2>
        </div>

        <p className="rex-muted">
          {autoDates}
        </p>

        {nights !== null ? (
          <div
            className="rex-period"
            aria-live="polite"
          >
            <div className="rex-period-dates">
              <div>
                <span>
                  {arrival}
                </span>

                <strong>
                  <bdi>
                    {formatDate(
                      plan.dates.start
                    )}
                  </bdi>
                </strong>
              </div>

              <div>
                <span>
                  {departure}
                </span>

                <strong>
                  <bdi>
                    {formatDate(
                      plan.dates.end
                    )}
                  </bdi>
                </strong>
              </div>

              <div>
                <span>
                  {nightsLabel}
                </span>

                <strong>
                  {number(nights)}
                </strong>
              </div>
            </div>

            {(
              plan.city.trim() ||

              plan.university.trim()
            ) && (
              <div className="rex-period-place">
                <RoomaIcon
                  name="pin"
                  size={16}
                />

                <span dir="auto">
                  {[
                    plan.city.trim(),

                    plan.university.trim(),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            )}
          </div>
        ) : (
          <p
            className="rex-muted"
            role="status"
          >
            {missingDates}
          </p>
        )}

        <div className="rex-match-notice">
          <RoomaIcon
            name="info"
            size={18}
          />

          <p>
            {matchUnavailable}
          </p>
        </div>

        {/* Manuel tarih karşılaştırması */}

        <details
          className="rex-manual"
          open={manualOpen}
          onToggle={(event) =>
            setManualOpen(
              event.currentTarget.open
            )
          }
        >
          <summary>
            <span>
              <RoomaIcon
                name="calendar"
                size={18}
              />

              {manualCompare}
            </span>

            <RoomaIcon
              name="chevron"
              size={18}
            />
          </summary>

          {manualOpen && (
            <div className="rex-manual-body">
              <p className="rex-muted">
                {compareNote}
              </p>

              <div className="rex-manual-actions">
                <button
                  type="button"
                  className="rex-secondary"
                  disabled={
                    nights === null ||
                    state.loading
                  }
                  onClick={() =>
                    setComparison({
                      ...plan.dates,
                    })
                  }
                >
                  {useOwnDates}
                </button>
              </div>

              <div className="rex-compare-grid">
                <DesignDateRange
                  startLabel={arrival}
                  endLabel={departure}
                  value={comparison}
                  allowSameDay={false}
                  onChange={setComparison}
                />

                <div
                  className="rex-result"
                  aria-live="polite"
                >
                  <span>
                    {sharedNights}
                  </span>

                  <strong>
                    {overlap === null

                      ? "—"

                      : number(overlap)}
                  </strong>

                  {overlap !== null &&
                    nights !== null &&
                    nights > 0 && (
                      <div
                        className="rex-track"
                        role="meter"
                        aria-label={
                          sharedNights
                        }
                        aria-valuemin={0}
                        aria-valuemax={
                          nights
                        }
                        aria-valuenow={
                          overlap
                        }
                      >
                        <i
                          style={{
                            width:
                              `${overlap / nights * 100}%`,
                          }}
                        />
                      </div>
                    )}
                </div>
              </div>
            </div>
          )}
        </details>
      </section>

      {/* ====================================
          SUPABASE EXCHANGE PLAN YEDEKLERİ
          ==================================== */}

      {state.authenticated &&
        !state.loading && (
          <section className="rex-panel rex-backups">
            <div className="rex-heading">
              <RoomaIcon
                name="calendar"
                size={22}
              />

              <h2>
                {tr
                  ? "Önceki Exchange planların"
                  : "Your previous Exchange plans"}
              </h2>

              <span className="rex-backup-count">
                {number(
                  state.backups.length
                )}
              </span>
            </div>

            <p className="rex-muted">
              {tr
                ? "Eski planların ve önceki kayıt sürümlerin burada korunur. Bir planı geri yüklediğinde mevcut aktif planın da yedeklenir."
                : "Previous plans and saved versions are retained here. Restoring a plan also backs up your current active plan."}
            </p>

            {state.backups.length === 0 ? (
              <p className="rex-muted">
                {state.error

                  ? tr
                    ? "Yedekler şu anda doğrulanamıyor."
                    : "Backups cannot currently be verified."

                  : tr
                    ? "Henüz kayıtlı plan yedeğin bulunmuyor."
                    : "You do not have any saved plan backups yet."}
              </p>
            ) : (
              <div className="rex-backup-grid">
                {state.backups.map(
                  (backup) => (
                    <article
                      key={backup.id}
                      className="rex-backup-card"
                    >
                      <div className="rex-backup-meta">
                        <span>
                          {backup.source === "legacy_import"

                            ? tr
                              ? "Eski tarayıcı planı"
                              : "Previous browser plan"

                            : backup.source === "before_update"

                              ? tr
                                ? "Önceki plan sürümü"
                                : "Previous plan version"

                              : tr
                                ? "Sıfırlama öncesi plan"
                                : "Plan before reset"}
                        </span>

                        <time
                          dateTime={
                            backup.createdAt
                          }
                        >
                          {formatTimestamp(
                            backup.createdAt
                          )}
                        </time>
                      </div>

                      <h3 dir="auto">
                        {backup.plan.city}
                      </h3>

                      {backup.plan.university && (
                        <p
                          className="rex-muted"
                          dir="auto"
                        >
                          {backup.plan.university}
                        </p>
                      )}

                      <p className="rex-backup-dates">
                        <RoomaIcon
                          name="calendar"
                          size={16}
                        />

                        <bdi>
                          {formatDate(
                            backup.plan.dates.start
                          )}
                        </bdi>

                        {" — "}

                        <bdi>
                          {formatDate(
                            backup.plan.dates.end
                          )}
                        </bdi>
                      </p>

                      <div className="rex-stat">
                        <span>
                          {budget}
                        </span>

                        <strong>
                          <bdi>
                            {money(
                              Number(
                                backup.plan.budget
                              ),

                              backup.plan.currency
                            )}
                          </bdi>
                        </strong>
                      </div>

                      <button
                        type="button"
                        className="rex-secondary"
                        disabled={
                          locked ||

                          draft !== null
                        }
                        onClick={() => {
                          setRestoreId(
                            backup.id
                          );

                          setConfirmReset(false);

                          setConfirmImport(false);
                        }}
                      >
                        {tr
                          ? "Bu planı geri yükle"
                          : "Restore this plan"}
                      </button>

                      {restoreId === backup.id && (
                        <div className="rex-confirm-panel">
                          <p className="rex-muted">
                            {tr
                              ? "Bu plan aktif Exchange planın olacak. Mevcut kayıtlı planın silinmeden önce ayrı olarak yedeklenecek."
                              : "This plan will become your active Exchange plan. Your current saved plan will be backed up before replacement."}
                          </p>

                          <div className="rex-actions">
                            <button
                              type="button"
                              className="rex-primary"
                              disabled={
                                locked ||

                                draft !== null
                              }
                              onClick={() => {
                                void restore(
                                  backup.id
                                );
                              }}
                            >
                              {state.restoring

                                ? tr
                                  ? "Yükleniyor..."
                                  : "Restoring..."

                                : tr
                                  ? "Geri yüklemeyi onayla"
                                  : "Confirm restore"}
                            </button>

                            <button
                              type="button"
                              className="rex-secondary"
                              disabled={
                                state.busy
                              }
                              onClick={() =>
                                setRestoreId(null)
                              }
                            >
                              {tr
                                ? "Vazgeç"
                                : "Cancel"}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  )
                )}
              </div>
            )}

            {draft !== null && (
              <p className="rex-muted">
                {tr
                  ? "Bir yedeği geri yüklemeden önce formdaki değişiklikleri kaydet veya iptal et."
                  : "Save or discard your form changes before restoring a backup."}
              </p>
            )}
          </section>
        )}
    </main>
  );
}

// ============================================
// 11. FRONTEND V2.2 CSS
// ============================================

const styles = `
.rex-period{
  border:1px solid var(--rooma-line);
  border-radius:10px;
  overflow:hidden;
  background:var(--rooma-raised)
}

.rex-period-dates{
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:0
}

.rex-period-dates>div{
  display:grid;
  gap:6px;
  min-width:0;
  padding:14px;
  align-content:start
}

.rex-period-dates>div+div{
  border-inline-start:1px solid var(--rooma-line)
}

.rex-period-dates span{
  font-size:.8rem;
  color:var(--rooma-muted)
}

.rex-period-dates strong{
  font-size:.95rem;
  overflow-wrap:anywhere;
  font-weight:650
}

.rex-period-place{
  display:flex;
  align-items:center;
  gap:8px;
  padding:10px 14px;
  border-block-start:1px solid var(--rooma-line);
  font-size:.85rem;
  overflow-wrap:anywhere
}

.rex-period-place svg,
.rex-match-notice svg{
  flex:none
}

.rex-match-notice{
  display:flex;
  align-items:start;
  gap:10px;
  color:var(--rooma-muted);
  font-size:.85rem;
  line-height:1.5
}

.rex-manual{
  border-block-start:1px solid var(--rooma-line);
  padding-block-start:4px;
  min-width:0
}

.rex-manual summary{
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:12px;
  cursor:pointer;
  min-height:48px;
  list-style:none;
  font-size:.875rem;
  font-weight:600
}

.rex-manual summary::-webkit-details-marker{
  display:none
}

.rex-manual summary>span{
  display:flex;
  align-items:center;
  gap:8px
}

.rex-manual[open] summary>svg{
  transform:rotate(180deg)
}

.rex-manual summary:focus-visible{
  outline:2px solid var(--rooma-focus);
  outline-offset:3px;
  border-radius:8px
}

.rex-manual-body{
  display:grid;
  gap:12px;
  padding-block-start:8px
}

.rex-manual-actions{
  display:flex;
  flex-wrap:wrap;
  gap:8px
}

.rex-manual-actions button:disabled{
  opacity:.5;
  cursor:not-allowed
}

.rex-root{
  max-width:1160px;
  margin:auto;
  padding:28px clamp(14px,3vw,36px) 56px;
  color:var(--rooma-ink);
  min-width:0
}

.rex-root *{
  box-sizing:border-box
}

.rex-header{
  display:flex;
  align-items:end;
  justify-content:space-between;
  gap:16px;
  flex-wrap:wrap;
  padding-block-end:20px;
  border-bottom:1px solid var(--rooma-line)
}

.rex-header h1{
  font-size:clamp(1.9rem,3.8vw,2.65rem);
  font-weight:650;
  letter-spacing:-.035em;
  line-height:1.15;
  margin:7px 0 8px;
  overflow-wrap:anywhere
}

.rex-eyebrow{
  display:flex;
  align-items:center;
  gap:8px;
  color:var(--rooma-muted);
  font-size:.8rem;
  font-weight:600
}

.rex-header p:not(.rex-eyebrow),
.rex-muted{
  font-size:.875rem;
  line-height:1.6;
  color:var(--rooma-muted)
}

.rex-notice{
  display:flex;
  align-items:start;
  gap:10px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  padding:12px 14px;
  background:var(--rooma-raised);
  margin-block:18px;
  font-size:.82rem;
  line-height:1.5
}

.rex-layout{
  display:grid;
  grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);
  gap:20px;
  align-items:start
}

.rex-panel{
  min-width:0;
  background:var(--rooma-surface);
  border:1px solid var(--rooma-line);
  border-radius:14px;
  padding:clamp(14px,2.5vw,24px)
}

.rex-form,
.rex-side{
  display:grid;
  gap:20px
}

.rex-form-fields{
  display:grid;
  gap:20px;
  min-width:0;
  border:0;
  padding:0;
  margin:0
}

.rex-purpose{
  padding:0;
  border:0;
  margin:0;
  min-width:0
}

.rex-purpose legend,
.rex-field>span{
  font-size:.875rem;
  font-weight:600;
  line-height:1.4;
  margin-bottom:8px;
  overflow-wrap:anywhere
}

.rex-options{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:8px
}

.rex-options label{
  display:flex;
  align-items:center;
  gap:8px;
  min-height:48px;
  padding:10px;
  border:1px solid var(--rooma-control);
  border-radius:10px;
  font-size:.875rem;
  cursor:pointer;
  overflow-wrap:anywhere
}

.rex-options label[data-selected=true]{
  background:var(--rooma-soft);
  border-color:var(--rooma-focus)
}

.rex-options label input,
.rex-checkbox input{
  accent-color:var(--rooma-focus);
  width:18px;
  height:18px;
  flex:none
}

.rex-pair,
.rex-budget{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px;
  align-items:end
}

.rex-budget{
  grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)
}

.rex-field{
  min-width:0;
  display:grid;
  gap:0
}

.rex-field>input{
  min-width:0;
  width:100%;
  min-height:52px;
  padding:11px 12px;
  border:1px solid var(--rooma-control);
  border-radius:10px;
  background:var(--rooma-canvas);
  color:var(--rooma-ink);
  font:inherit;
  font-size:1rem
}

.rex-root .rex-budget .rh-select{
  position:relative;
  display:grid;
  min-width:0;
  gap:0
}

.rex-root .rex-budget .rh-selectLabel{
  font-size:.875rem;
  font-weight:600;
  margin:0 0 8px;
  line-height:1.4;
  color:var(--rooma-ink)
}

.rex-root .rex-budget .rh-selectTrigger{
  display:flex;
  align-items:center;
  gap:10px;
  width:100%;
  min-width:0;
  min-height:52px;
  border:1px solid var(--rooma-control);
  border-radius:10px;
  background:var(--rooma-canvas);
  color:var(--rooma-ink);
  padding:10px 12px;
  text-align:start;
  cursor:pointer;
  font:inherit;
  font-size:.875rem
}

.rex-root .rh-selectValue{
  flex:1;
  min-width:0;
  overflow-wrap:anywhere
}

.rex-root .rh-selectIcon,
.rex-root .rh-selectChevron{
  flex:none;
  color:var(--rooma-muted)
}

.rex-root .rh-selectMenu{
  position:absolute;
  inset-inline:0;
  top:100%;
  z-index:30;
  max-height:min(280px,45vh);
  overflow-y:auto;
  touch-action:pan-y;
  padding:4px;
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  border:1px solid var(--rooma-line);
  border-radius:10px;
  box-shadow:0 8px 20px #0002
}

.rex-root .rh-selectMenu[hidden]{
  display:none
}

.rex-root .rh-selectOption{
  display:flex;
  align-items:center;
  justify-content:space-between;
  min-height:44px;
  gap:8px;
  padding:8px 10px;
  border-radius:7px;
  cursor:pointer;
  font-size:.875rem
}

.rex-root .rh-selectOption:is(
  [data-active=true],
  [aria-selected=true]
){
  background:var(--rooma-soft)
}

.rex-root .rh-optionCopy{
  min-width:0;
  overflow-wrap:anywhere
}

.rex-root .rh-optionCheck{
  flex:none
}

.rex-heading{
  display:flex;
  align-items:center;
  gap:10px;
  min-width:0
}

.rex-heading h2{
  font-size:1.1rem;
  font-weight:650;
  line-height:1.35;
  overflow-wrap:anywhere
}

.rex-buddy{
  padding:14px;
  background:var(--rooma-raised);
  border:1px solid var(--rooma-line);
  border-radius:10px;
  display:grid;
  gap:10px
}

.rex-checkbox{
  display:flex;
  align-items:start;
  gap:10px;
  cursor:pointer;
  font-size:.875rem;
  line-height:1.5
}

.rex-actions{
  display:flex;
  flex-wrap:wrap;
  gap:8px
}

.rex-primary,
.rex-secondary{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  min-height:46px;
  padding:10px 16px;
  border-radius:10px;
  font:inherit;
  font-size:.875rem;
  font-weight:650;
  line-height:1.4;
  text-align:center;
  cursor:pointer;
  text-decoration:none;
  overflow-wrap:anywhere
}

.rex-primary{
  background:var(--rooma-lime);
  color:var(--rooma-on-accent);
  border:1px solid transparent
}

.rex-secondary{
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  border:1px solid var(--rooma-control)
}

.rex-status{
  border-inline-start:3px solid var(--rooma-focus);
  padding:10px 12px;
  background:var(--rooma-raised);
  font-size:.875rem;
  line-height:1.5
}

.rex-summary{
  display:grid;
  gap:16px
}

.rex-destination{
  display:flex;
  align-items:center;
  gap:7px;
  font-size:.875rem;
  overflow-wrap:anywhere
}

.rex-total{
  font-size:clamp(1.6rem,3vw,2.4rem);
  line-height:1.15;
  font-weight:650;
  overflow-wrap:anywhere;
  font-variant-numeric:tabular-nums;
  letter-spacing:-.025em
}

.rex-stat{
  display:flex;
  justify-content:space-between;
  gap:10px;
  border-block:1px solid var(--rooma-line);
  padding:12px 0;
  font-size:.875rem
}

.rex-links{
  padding:10px;
  display:grid;
  gap:2px
}

.rex-links a{
  display:grid;
  grid-template-columns:auto minmax(0,1fr) auto;
  align-items:center;
  gap:10px;
  padding:12px;
  min-height:46px;
  border-radius:8px;
  text-decoration:none;
  color:var(--rooma-ink);
  font-size:.875rem;
  font-weight:550
}

.rex-links a+a{
  border-block-start:1px solid var(--rooma-line)
}

.rex-compare{
  margin-block-start:20px;
  display:grid;
  gap:12px
}

.rex-compare-grid{
  display:grid;
  grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);
  gap:16px;
  align-items:start
}

.rex-result{
  padding:16px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-raised);
  display:grid;
  gap:8px
}

.rex-result span{
  font-size:.85rem;
  color:var(--rooma-muted)
}

.rex-result strong{
  font-size:2rem;
  font-weight:650;
  font-variant-numeric:tabular-nums
}

.rex-track{
  height:6px;
  background:var(--rooma-line);
  border-radius:4px;
  overflow:hidden
}

.rex-track i{
  display:block;
  height:100%;
  background:var(--rooma-focus)
}

.rex-root :is(button,a,input):focus-visible{
  outline:2px solid var(--rooma-focus);
  outline-offset:3px
}

/* =========================================
   YENİ BACKEND VE MİGRASYON CSS
   ========================================= */

.rex-root button:disabled{
  opacity:.5;
  cursor:not-allowed
}

.rex-form-fields:disabled{
  opacity:.7
}

.rex-notice>svg{
  flex:none
}

.rex-storage-copy{
  display:grid;
  gap:5px;
  min-width:0
}

.rex-storage-copy strong{
  font-size:.9rem
}

.rex-account-link{
  display:inline-flex;
  align-items:center;
  gap:8px;
  color:var(--rooma-link);
  text-decoration:underline;
  min-height:36px
}

.rex-migration{
  display:grid;
  gap:14px;
  margin-bottom:20px
}

.rex-backup-preview{
  display:grid;
  gap:6px;
  padding:14px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-raised);
  font-size:.875rem;
  overflow-wrap:anywhere
}

.rex-global-status{
  margin-block:16px
}

.rex-confirm-panel{
  display:grid;
  gap:12px;
  padding:14px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-raised);
  border-radius:10px
}

.rex-confirm-panel>strong{
  font-size:.9rem
}

.rex-danger{
  color:#fff;
  background:#b91c1c;
  border-color:#b91c1c
}

.rex-error{
  display:grid;
  gap:12px;
  margin-bottom:20px;
  background:#fef2f2;
  color:#991b1b;
  border-color:#fecaca;
  font-size:.875rem;
  overflow-wrap:anywhere
}

.rex-error button{
  justify-self:start
}

.rex-backups{
  margin-top:20px;
  display:grid;
  gap:16px
}

.rex-backup-count{
  margin-inline-start:auto;
  border:1px solid var(--rooma-line);
  border-radius:8px;
  background:var(--rooma-raised);
  padding:5px 10px;
  font-size:.8rem;
  font-weight:600
}

.rex-backup-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:14px
}

.rex-backup-card{
  min-width:0;
  display:grid;
  align-content:start;
  gap:12px;
  padding:16px;
  border:1px solid var(--rooma-line);
  border-radius:12px;
  overflow-wrap:anywhere
}

.rex-backup-card h3{
  font-size:1.15rem;
  font-weight:650;
  line-height:1.4
}

.rex-backup-meta{
  display:flex;
  flex-wrap:wrap;
  justify-content:space-between;
  gap:8px;
  color:var(--rooma-muted);
  font-size:.75rem
}

.rex-backup-dates{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:6px;
  font-size:.85rem
}

.rex-backup-dates svg{
  flex:none
}

/* =========================================
   ORİJİNAL RESPONSIVE KURALLARI
   ========================================= */

@media(hover:hover){
  .rex-primary:hover{
    background:var(--rooma-accent-hover)
  }

  .rex-secondary:hover,
  .rex-links a:hover{
    background:var(--rooma-raised)
  }

  .rex-danger:hover{
    background:#991b1b
  }
}

@media(max-width:850px){
  .rex-layout{
    grid-template-columns:minmax(0,1fr)
  }

  .rex-compare-grid{
    grid-template-columns:minmax(0,1fr)
  }
}

@media(max-width:640px){
  .rex-backup-grid{
    grid-template-columns:minmax(0,1fr)
  }
}

@media(max-width:540px){
  .rex-period-dates{
    grid-template-columns:repeat(2,minmax(0,1fr))
  }

  .rex-period-dates>div:last-child{
    grid-column:1/-1;
    border-inline-start:0;
    border-block-start:1px solid var(--rooma-line)
  }
}

@media(max-width:500px){
  .rex-pair,
  .rex-budget{
    grid-template-columns:minmax(0,1fr)
  }

  .rex-actions>*{
    flex:1
  }

  .rex-root{
    padding-block-start:20px
  }
}

@media(max-width:350px){
  .rex-options{
    grid-template-columns:minmax(0,1fr)
  }
}
`;
