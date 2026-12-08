
"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import { foldCity } from "@/lib/markets";

import {
  localizeRoomTitle,
  localizedNumber,
} from "@/lib/sampleContentCopy";

import { planningCopy } from "@/lib/planningCopy";

import {
  usePlanning,
  toggleTask,
  clearTasks,
  splitCosts,
  refreshPlanning,
  importLegacyPlanning,
  type TaskId,
} from "@/lib/planningStore";

import {
  getPublishedRooms,
  type PublishedRoom,
} from "@/lib/supabase/rooms";

import {
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";
import CloudHouseholdPanel from "@/components/discovery/CloudHouseholdPanel";

// ============================================
// 1. İLAN VERİ MODELİ
// ============================================

type PlanningRoom = PublishedRoom & {
  displayId: number | string;
};

function normalizeCountry(
  value: string
) {
  const country =
    foldCity(value).trim();

  if (
    [
      "turkey",
      "turkiye",
      "tr",
    ].includes(country)
  ) {
    return "turkiye";
  }

  return country;
}

// ============================================
// 2. EV PLANLAMA EKRANI
// ============================================

export default function LivingTools() {
  const {
    locale,
    dir,
    t,
  } = useLanguage();

  const c = planningCopy[locale];

  const region = useRegion();

  const state = usePlanning();

  const tr = locale === "tr";

  const [roomId, setRoomId] =
    useState("");

  const [people, setPeople] =
    useState("2");

  const [months, setMonths] =
    useState("4");

  const [ids, setIds] =
    useState<string[]>([]);

  const [status, setStatus] =
    useState("");

  const [copiedText, setCopiedText] =
    useState("");

  const [publishedRooms, setPublishedRooms] =
    useState<PlanningRoom[]>([]);

  const [roomsLoading, setRoomsLoading] =
    useState(true);

  const [roomsError, setRoomsError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [confirmOwner, setConfirmOwner] =
    useState<string | null>(null);

  const [confirmReset, setConfirmReset] =
    useState(false);

  const [migrationNotice, setMigrationNotice] =
    useState<{
      userId: string;
      success: boolean;
    } | null>(null);

  // ==========================================
  // 3. GERÇEK SUPABASE İLANLARINI YÜKLE
  // ==========================================

  useEffect(() => {
    let active = true;

    getPublishedRooms()
      .then((data) => {
        if (!active) return;

        setPublishedRooms(
          data.map(
            (room): PlanningRoom => ({
              ...room,

              displayId: room.isDemo
                ? favoriteRoomDisplayId(
                    room.id
                  )
                : room.id,

              title: room.isDemo
                ? room.title.replace(
                    /^ÖRNEK\s*-\s*/i,
                    ""
                  )
                : room.title,
            })
          )
        );
      })
      .catch((reason: unknown) => {
        if (!active) return;

        setRoomsError(
          reason instanceof Error
            ? reason.message
            : "Unable to load listings."
        );
      })
      .finally(() => {
        if (active) {
          setRoomsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reload]);

  function retryRooms() {
    setRoomsError("");

    setRoomsLoading(true);

    setReload(
      (value) => value + 1
    );
  }

  // Hesap değiştiğinde önceki
  // hesaba ait işlem durumlarını temizle.

  useEffect(() => {
    setConfirmOwner(null);

    setConfirmReset(false);

    setStatus("");

    setIds([]);

    setCopiedText("");
  }, [state.userId]);

  // ==========================================
  // 4. ŞEHRE GÖRE GERÇEK İLANLARI FİLTRELE
  // ==========================================

  const rooms = region.ready
    ? publishedRooms.filter(
        (room) => {
          const city =
            foldCity(region.city);

          const cityMatches =
            foldCity(room.city) === city ||

            foldCity(
              `${room.city}, ${room.country}`
            ) === city;

          const countryMatches =
            !region.market ||

            normalizeCountry(
              room.country
            ) ===
              normalizeCountry(
                region.market.country
              );

          return (
            cityMatches &&
            countryMatches
          );
        }
      )
    : [];

  const available =
    region.ready &&
    !roomsLoading &&
    !roomsError &&
    rooms.length > 0;

  const room =
    rooms.find(
      (item) =>
        item.id === roomId
    ) ?? rooms[0];

  // ==========================================
  // 5. GİDER PAYLAŞIMI HESAPLAMA
  // ==========================================

  const result = room
    ? splitCosts(
        room.rent,

        room.utilities,

        Number(people),

        Number(months)
      )
    : null;

  function title(
    item: PlanningRoom
  ) {
    if (
      item.isDemo &&
      typeof item.displayId === "number"
    ) {
      return localizeRoomTitle(
        locale,
        {
          id: item.displayId,

          title: item.title,
        }
      );
    }

    return item.title;
  }

  function money(
    amount: number,

    currency: string
  ) {
    try {
      return new Intl.NumberFormat(
        locale,
        {
          style: "currency",

          currency,

          maximumFractionDigits: 2,
        }
      ).format(amount);
    } catch {
      return `${currency} ${localizedNumber(
        locale,
        amount
      )}`;
    }
  }

  // ==========================================
  // 6. PLANLAMA KAYIT DURUMU
  // ==========================================

  const planningBusy =
    state.loading ||

    state.busy ||

    state.migrating ||

    state.mode === "loading";

  const planningDisabled =
    planningBusy ||
    Boolean(state.error);

  function successMessage() {
    if (state.mode === "cloud") {
      return tr
        ? "ROOMA hesabına kaydedildi."
        : "Saved to your ROOMA account.";
    }

    return c.saved;
  }

  function failureMessage() {
    if (state.mode === "cloud") {
      return tr
        ? "Kayıt işlemi tamamlanamadı."
        : "Unable to save to your account.";
    }

    return c.error;
  }

  // ==========================================
  // 7. TAŞINMA VE GÜVENLİ KİRALAMA GÖREVLERİ
  // ==========================================

  async function handleTask(
    taskId: TaskId
  ) {
    if (planningDisabled) {
      return;
    }

    setStatus("");

    setConfirmReset(false);

    try {
      const success =
        await toggleTask(
          taskId
        );

      setStatus(
        success
          ? successMessage()
          : failureMessage()
      );
    } catch {
      setStatus(
        failureMessage()
      );
    }
  }

  function task(
    id: TaskId,

    label: string
  ) {
    return (
      <label
        key={id}
        className="lt-task"
      >
        <input
          type="checkbox"
          checked={
            state.tasks.includes(id)
          }
          disabled={
            planningDisabled
          }
          onChange={() => {
            void handleTask(id);
          }}
        />

        <span>
          {label}
        </span>
      </label>
    );
  }

  const moveInCount =
    state.tasks.filter(
      (id) =>
        [
          "rules",
          "cleaning",
          "bills",
          "keys",
        ].includes(id)
    ).length;

  const safetyCount =
    state.tasks.filter(
      (id) =>
        [
          "verify",
          "visit",
          "terms",
        ].includes(id)
    ).length;

  // ==========================================
  // 8. KONTROL LİSTESİNİ SIFIRLAMA
  // ==========================================

  async function handleClearTasks() {
    if (
      planningDisabled ||

      !confirmReset ||

      state.tasks.length === 0
    ) {
      return;
    }

    setStatus("");

    try {
      const success =
        await clearTasks();

      setStatus(
        success
          ? successMessage()
          : failureMessage()
      );

      if (success) {
        setConfirmReset(false);
      }
    } catch {
      setStatus(
        failureMessage()
      );
    }
  }

  // ==========================================
  // 9. ESKİ VERİLERİ HESABA AKTAR
  // ==========================================

  const migrationConfirmed =
    state.userId !== null &&

    confirmOwner === state.userId;

  async function handleMigration() {
    if (
      !migrationConfirmed ||

      !state.userId ||

      !state.migrationAvailable ||

      planningDisabled
    ) {
      return;
    }

    const ownerId =
      state.userId;

    setMigrationNotice(null);

    setStatus("");

    try {
      const success =
        await importLegacyPlanning(
          true
        );

      setMigrationNotice({
        userId: ownerId,

        success,
      });

      if (success) {
        setConfirmOwner(null);
      }
    } catch {
      setMigrationNotice({
        userId: ownerId,

        success: false,
      });
    }
  }

  const visibleMigrationNotice =
    migrationNotice?.userId ===
      state.userId

      ? migrationNotice

      : null;

  // ==========================================
  // 10. PAYLAŞILABİLİR İLAN LİSTESİ
  // ==========================================

  const selected =
    rooms.filter(
      (item) =>
        ids.includes(item.id)
    );

  const shareText =
    copiedText ||

    selected
      .map(
        (item) =>
          `${title(item)} — ${item.location} — ${money(
            item.rent + item.utilities,

            item.currency
          )} (${t("estimatedTotal")})`
      )
      .join("\n");

  function toggleRoom(
    itemId: string
  ) {
    setCopiedText("");

    setIds((previous) =>
      previous.includes(itemId)

        ? previous.filter(
            (id) =>
              id !== itemId
          )

        : [
            ...previous,
            itemId,
          ]
    );
  }

  async function copyList() {
    if (
      !selected.length
    ) {
      return;
    }

    const heading =
      tr
        ? "ROOMA · Paylaşılan ilanlar"
        : "ROOMA · Shared listings";

    const text =
      `${heading}\n\n` +

      selected
        .map((item) => {
          const total =
            money(
              item.rent + item.utilities,

              item.currency
            );

          const link =
            `${window.location.origin}/rooms/${encodeURIComponent(
              String(item.displayId)
            )}`;

          const sampleLabel =
            item.isDemo

              ? `\n${t("sampleListings")}`

              : "";

          return `${title(item)}\n${item.location}${sampleLabel}\n${total} (${t("estimatedTotal")})\n${link}`;
        })
        .join("\n\n");

    setCopiedText(text);

    try {
      await navigator.clipboard.writeText(
        text
      );

      setStatus(c.copied);
    } catch {
      setStatus(c.copyFallback);
    }
  }

  // Bölge değiştiğinde önceki şehre ait
  // kopyalanmış ilan metnini gösterme.

  useEffect(() => {
    setCopiedText("");

    setIds([]);

    setRoomId("");
  }, [region.city]);

  // ==========================================
  // 11. FRONTEND V2.2 TASARIMI
  // ==========================================

  return (
    <main
      id="main-content"
      className="lt-root"
      lang={locale}
      dir={dir}
    >
      <style>
        {styles}
      </style>

      {/* Orijinal sayfa başlığı */}

      <header className="lt-head">
        <h1>
          {c.title}
        </h1>

        <p>
          {tr
            ? "Ev planlama, gider paylaşımı ve güvenli taşınma araçları."
            : "Home planning, cost sharing and safe move-in tools."}
        </p>

        <p>
          {tr
            ? "Bu araçlar üzerinden ödeme, rezervasyon veya kiralama başvurusu yapılmaz."
            : "These tools do not submit payments, bookings or rental applications."}
        </p>
      </header>

      {/* Orijinal gezinme bağlantıları */}

      <nav
        className="lt-nav"
        aria-label={c.title}
      >
        <Link href="/rooms">
          <RoomaIcon name="search" />

          {c.savedSearches}
        </Link>

        <Link href="/roommates">
          <RoomaIcon name="people" />

          {t("roommates")}
        </Link>

        <Link href="/compare">
          <RoomaIcon name="compare" />

          {t("compare")}
        </Link>

        <Link href="/vibe">
          <RoomaIcon name="compass" />

          {t("vibe")}
        </Link>
      </nav>

      {/* ====================================
          MEVCUT HOUSEHOLD PANELİ
          ==================================== */}

      <CloudHouseholdPanel />

      {/* ====================================
          PLANLAMA KAYIT SİSTEMİ
          ==================================== */}

      <h2 className="mb-4">
        {c.title}
      </h2>

      <section
        className="lt-panel lt-storage-panel"
        aria-busy={planningBusy}
      >
        <div className="lt-storage-heading">
          <span
            className="lt-storage-dot"
            data-mode={
              state.error
                ? "error"
                : state.loading
                  ? "loading"
                  : state.mode
            }
            aria-hidden="true"
          />

          <h2>
            {state.loading

              ? tr
                ? "Kayıtlar yükleniyor..."
                : "Loading saved data..."

              : state.mode === "cloud"

                ? tr
                  ? "ROOMA hesabına kayıt"
                  : "ROOMA account storage"

                : tr
                  ? "Bu tarayıcıya kayıt"
                  : "Browser storage"}
          </h2>
        </div>

        {state.mode === "cloud" &&
          !state.loading && (
            <p>
              {tr
                ? "Taşınma ve güvenli kiralama görevlerin hesabına kaydedilir. Aynı hesapla başka cihazlardan da bu kayıtlara ulaşabilirsin."
                : "Your move-in and rental safety tasks are saved to your account and can be accessed on other devices."}
            </p>
          )}

        {state.mode === "guest" &&
          !state.loading && (
            <>
              <p>
                {tr
                  ? "Misafir olarak oluşturduğun görevler bu tarayıcıda saklanır. Hesabına giriş yaptıktan sonra kayıtlarını aktarabilirsin."
                  : "Guest tasks are saved in this browser. Sign in to import them into your account."}
              </p>

              <Link href="/login">
                {tr
                  ? "ROOMA hesabına giriş yap"
                  : "Sign in to ROOMA"}

                <RoomaIcon
                  name="arrow"
                  size={16}
                />
              </Link>
            </>
          )}

        {/* Supabase bağlantı hatası */}

        {state.error && (
          <div
            role="alert"
            className="lt-error"
          >
            <strong>
              {failureMessage()}
            </strong>

            <p>
              {state.error}
            </p>

            <button
              type="button"
              className="lt-inline-button"
              disabled={planningBusy}
              onClick={() => {
                void refreshPlanning();
              }}
            >
              {tr
                ? "Tekrar dene"
                : "Try again"}
            </button>
          </div>
        )}
      </section>

      {/* ====================================
          ESKİ VERİLERİ HESABA AKTAR
          ==================================== */}

      {state.mode === "cloud" &&
        state.migrationAvailable && (
          <section
            className="lt-panel lt-migration"
            aria-labelledby="lt-migration-title"
          >
            <h2 id="lt-migration-title">
              {tr
                ? "Mevcut kayıtlarını hesabına aktar"
                : "Import your existing data"}
            </h2>

            <p>
              {tr
                ? "Bu tarayıcıda önceki ROOMA sürümünden kalan planlama kayıtları bulundu."
                : "Planning data from an earlier version of ROOMA was found in this browser."}
            </p>

            <div className="lt-migration-counts">
              <span>
                {c.savedSearches}

                {": "}

                <strong>
                  <bdi>
                    {localizedNumber(
                      locale,

                      state.legacySearchCount
                    )}
                  </bdi>
                </strong>
              </span>

              <span>
                {tr
                  ? "Tamamlanmış görevler"
                  : "Completed tasks"}

                {": "}

                <strong>
                  <bdi>
                    {localizedNumber(
                      locale,

                      state.legacyTaskCount
                    )}
                  </bdi>
                </strong>
              </span>
            </div>

            <p>
              {tr
                ? "Aktarım mevcut hesap kayıtlarının üzerine yazmaz. Tarayıcıdaki orijinal kayıtlar ve ayrı yedek korunur."
                : "Importing does not overwrite existing account records. Original browser data and a separate backup are retained."}
            </p>

            <label className="lt-task lt-confirm">
              <input
                type="checkbox"
                checked={
                  migrationConfirmed
                }
                disabled={
                  planningDisabled
                }
                onChange={(event) =>
                  setConfirmOwner(
                    event.target.checked

                      ? state.userId

                      : null
                  )
                }
              />

              <span>
                {tr
                  ? "Bu kayıtların bana ait olduğunu ve mevcut hesabıma aktarılmasını onaylıyorum."
                  : "I confirm that this data belongs to me and approve importing it into my current account."}
              </span>
            </label>

            <button
              className="lt-primary"
              type="button"
              disabled={
                !migrationConfirmed ||
                planningDisabled
              }
              onClick={() => {
                void handleMigration();
              }}
            >
              {state.migrating

                ? tr
                  ? "Kayıtlar aktarılıyor..."
                  : "Importing data..."

                : tr
                  ? "Kayıtlarımı hesabıma aktar"
                  : "Import my data"}
            </button>

            {state.migrating && (
              <p role="status">
                {tr
                  ? "Kayıtlar yedekleniyor, aktarılıyor ve doğrulanıyor."
                  : "Backing up, importing and verifying records."}
              </p>
            )}
          </section>
        )}

      {/* Migrasyon sonucu */}

      {visibleMigrationNotice && (
        <section
          className="lt-panel lt-migration"
          role={
            visibleMigrationNotice.success
              ? "status"
              : "alert"
          }
        >
          <h2>
            {visibleMigrationNotice.success

              ? tr
                ? "Veri aktarımı tamamlandı."
                : "Data import completed."

              : tr
                ? "Veri aktarımı tamamlanamadı."
                : "Data import could not be completed."}
          </h2>

          <p>
            {visibleMigrationNotice.success

              ? tr
                ? "Geçerli kayıtların hesabına aktarıldı. Orijinal tarayıcı kayıtların korunuyor."
                : "Your valid records have been imported. Original browser data has been retained."

              : tr
                ? "Eski kayıtların silinmedi. Bağlantıyı kontrol edip aktarımı tekrar deneyebilirsin."
                : "Your original data has not been deleted. Check the connection and try importing again."}
          </p>
        </section>
      )}

      {/* ====================================
          ORİJİNAL PLANLAMA KARTLARI
          ==================================== */}

      <div className="lt-grid">

        {/* Gerçek ilan yüklenme durumu */}

        {!region.ready ||
        roomsLoading ? (
          <section
            className="lt-panel"
            role="status"
          >
            <h2>
              {c.split}
            </h2>

            <p>
              {!region.ready

                ? t("checkingRegion")

                : tr
                  ? "İlanlar yükleniyor..."
                  : "Loading listings..."}
            </p>
          </section>

        ) : roomsError ? (
          <section
            className="lt-panel"
            role="alert"
          >
            <h2>
              {tr
                ? "İlanlar yüklenemedi."
                : "Unable to load listings."}
            </h2>

            <p>
              {roomsError}
            </p>

            <button
              type="button"
              onClick={retryRooms}
            >
              {tr
                ? "Tekrar dene"
                : "Try again"}
            </button>
          </section>

        ) : available && room ? (
          <>

            {/* =================================
                GİDER PAYLAŞIMI HESAPLAYICISI
                ================================= */}

            <section className="lt-panel">
              <h2>
                {c.split}
              </h2>

              <p>
                {room.isDemo

                  ? t("sampleListings")

                  : tr
                    ? "Yayımlanmış ilan"
                    : "Published listing"}

                {" · "}

                <bdi>
                  {room.currency}
                </bdi>

                {" · "}

                {t("rentUtilities")}
              </p>

              {/* Gerçek Supabase ilan seçimi */}

              <DesignSelect
                label={t("rooms")}
                value={room.id}
                options={
                  rooms.map(
                    (item) => ({
                      value: item.id,

                      label:
                        title(item),
                    })
                  )
                }
                onChange={setRoomId}
                icon="location"
              />

              {/* Kişi ve ay sayısı */}

              <div className="lt-fields">
                <DesignSelect
                  label={c.people}
                  value={people}
                  options={
                    Array.from(
                      {
                        length: 8,
                      },
                      (_, index) => ({
                        value:
                          String(index + 1),

                        label:
                          localizedNumber(
                            locale,

                            index + 1
                          ),
                      })
                    )
                  }
                  onChange={setPeople}
                  icon="wallet"
                />

                <DesignSelect
                  label={c.months}
                  value={months}
                  options={
                    Array.from(
                      {
                        length: 12,
                      },
                      (_, index) => ({
                        value:
                          String(index + 1),

                        label:
                          localizedNumber(
                            locale,

                            index + 1
                          ),
                      })
                    )
                  }
                  onChange={setMonths}
                  icon="wallet"
                />
              </div>

              {/* Gerçek kira ve fatura tutarları */}

              <dl className="lt-cost">
                <div>
                  <dt>
                    {t("rentExcluding")}
                  </dt>

                  <dd>
                    <bdi>
                      {money(
                        room.rent,

                        room.currency
                      )}
                    </bdi>
                  </dd>
                </div>

                <div>
                  <dt>
                    {tr
                      ? "Aylık faturalar"
                      : "Monthly utilities"}
                  </dt>

                  <dd>
                    <bdi>
                      {money(
                        room.utilities,

                        room.currency
                      )}
                    </bdi>
                  </dd>
                </div>
              </dl>

              {/* Mevcut hesaplama sonuçları */}

              {result && (
                <dl className="lt-cost">
                  <div>
                    <dt>
                      {t("estimatedTotal")}
                    </dt>

                    <dd>
                      <bdi>
                        {money(
                          result.monthly,

                          room.currency
                        )}
                      </bdi>
                    </dd>
                  </div>

                  <div className="lt-highlight">
                    <dt>
                      {c.perPerson}
                    </dt>

                    <dd>
                      <bdi>
                        {money(
                          result.perPerson,

                          room.currency
                        )}
                      </bdi>
                    </dd>
                  </div>

                  <div>
                    <dt>
                      {c.stay}
                    </dt>

                    <dd>
                      <bdi>
                        {money(
                          result.stay,

                          room.currency
                        )}
                      </bdi>
                    </dd>
                  </div>

                  <div>
                    <dt>
                      {tr
                        ? "Konaklama boyunca kişi başı"
                        : "Per person for the stay"}
                    </dt>

                    <dd>
                      <bdi>
                        {money(
                          result.stay /
                            Number(people),

                          room.currency
                        )}
                      </bdi>
                    </dd>
                  </div>
                </dl>
              )}

              <p>
                {c.costNote}
              </p>

              <Link
                href={`/rooms/${room.displayId}`}
              >
                {t("rooms")}

                <RoomaIcon
                  name="arrow"
                  size={16}
                />
              </Link>
            </section>

            {/* =================================
                PAYLAŞILABİLİR İLAN LİSTESİ
                ================================= */}

            <section className="lt-panel">
              <h2>
                {c.shortlist}
              </h2>

              <p>
                {c.shareNote}
              </p>

              <p>
                {tr
                  ? "Seçili ilanlar"
                  : "Selected listings"}

                {": "}

                <bdi>
                  {localizedNumber(
                    locale,

                    selected.length
                  )}
                </bdi>
              </p>

              {/* Gerçek Supabase ilanları */}

              <div className="lt-room-list">
                {rooms.map(
                  (item) => (
                    <label
                      key={item.id}
                      className="lt-task"
                    >
                      <input
                        type="checkbox"
                        checked={
                          ids.includes(
                            item.id
                          )
                        }
                        onChange={() =>
                          toggleRoom(
                            item.id
                          )
                        }
                      />

                      <span>
                        {title(item)}

                        <small>
                          <bdi>
                            {item.location}
                          </bdi>
                        </small>

                        <small>
                          <bdi>
                            {money(
                              item.rent +
                                item.utilities,

                              item.currency
                            )}
                          </bdi>

                          {" · "}

                          {t("estimatedTotal")}
                        </small>

                        {item.isDemo && (
                          <small>
                            {t("sampleListings")}
                          </small>
                        )}
                      </span>
                    </label>
                  )
                )}
              </div>

              <textarea
                aria-label={c.shortlist}
                rows={4}
                value={shareText}
                readOnly
              />

              <button
                className="lt-primary"
                type="button"
                disabled={
                  !selected.length
                }
                onClick={() => {
                  void copyList();
                }}
              >
                {c.copy}
              </button>

              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setIds([]);

                    setCopiedText("");

                    setStatus("");
                  }}
                >
                  {tr
                    ? "İlan seçimini temizle"
                    : "Clear listing selection"}
                </button>
              )}

              <Link href="/messages">
                <RoomaIcon
                  name="chat"
                  size={18}
                />

                {t("messages")}
              </Link>
            </section>
          </>

        ) : (
          <section className="lt-panel">
            <p>
              {t(
                "noCityListings",
                {
                  city:
                    region.city ||
                    t("yourRegion"),
                }
              )}
            </p>

            <Link href="/cities">
              {t("region")}
            </Link>
          </section>
        )}

        {/* ===================================
            TAŞINMA KONTROL LİSTESİ
            =================================== */}

        <section
          className="lt-panel"
          aria-busy={planningBusy}
        >
          <h2>
            {c.moveIn}
          </h2>

          <p>
            {state.loading

              ? "…"

              : (
                  <>
                    {localizedNumber(
                      locale,

                      moveInCount
                    )}

                    {" / 4"}
                  </>
                )}
          </p>

          <progress
            className="lt-progress"
            max={4}
            value={moveInCount}
            aria-label={c.moveIn}
          />

          {task(
            "rules",

            c.taskRules
          )}

          {task(
            "cleaning",

            c.taskCleaning
          )}

          {task(
            "bills",

            c.taskBills
          )}

          {task(
            "keys",

            c.taskKeys
          )}

          {state.busy &&
            !state.migrating && (
              <p role="status">
                {tr
                  ? "Değişiklikler kaydediliyor..."
                  : "Saving changes..."}
              </p>
            )}
        </section>

        {/* ===================================
            GÜVENLİ KİRALAMA KONTROL LİSTESİ
            =================================== */}

        <section
          className="lt-panel"
          aria-busy={planningBusy}
        >
          <h2>
            {c.safety}
          </h2>

          <p>
            {c.warning}
          </p>

          <p>
            {state.loading

              ? "…"

              : (
                  <>
                    {localizedNumber(
                      locale,

                      safetyCount
                    )}

                    {" / 3"}
                  </>
                )}
          </p>

          <progress
            className="lt-progress"
            max={3}
            value={safetyCount}
            aria-label={c.safety}
          />

          {task(
            "verify",

            c.taskVerify
          )}

          {task(
            "visit",

            c.taskVisit
          )}

          {task(
            "terms",

            c.taskTerms
          )}

          <p className="lt-safety-note">
            {tr
              ? "Bu kontrol listesi kişisel takibin içindir. Bir görevin işaretlenmesi, ilanın veya ev sahibinin ROOMA tarafından doğrulandığı anlamına gelmez."
              : "This checklist is for personal tracking. Completing a task does not mean that ROOMA has verified the listing or landlord."}
          </p>
        </section>
      </div>

      {/* ====================================
          KONTROL LİSTESİNİ SIFIRLAMA
          ==================================== */}

      <div className="lt-actions">
        <button
          type="button"
          disabled={
            planningDisabled ||

            state.tasks.length === 0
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
          {c.reset}
        </button>

        <p
          role="status"
          aria-live="polite"
        >
          {status}
        </p>
      </div>

      {/* Yanlışlıkla kayıt silinmesini önle */}

      {confirmReset && (
        <section className="lt-panel lt-reset-panel">
          <h2>
            {tr
              ? "Kontrol listelerini sıfırla"
              : "Reset checklists"}
          </h2>

          <p>
            {tr
              ? "Taşınma ve güvenli kiralama listelerindeki bütün tamamlanma işaretleri kaldırılacak. Kayıtlı aramaların, ilanların ve diğer hesap bilgilerin değişmeyecek."
              : "All completion marks in the move-in and rental safety checklists will be removed. Saved searches, listings and other account data will not be changed."}
          </p>

          <div className="lt-actions">
            <button
              type="button"
              className="lt-danger"
              disabled={
                planningDisabled
              }
              onClick={() => {
                void handleClearTasks();
              }}
            >
              {state.busy

                ? tr
                  ? "İşleniyor..."
                  : "Processing..."

                : c.reset}
            </button>

            <button
              type="button"
              disabled={
                planningBusy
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
    </main>
  );
}

// ============================================
// 12. FRONTEND V2.2 CSS TASARIMI
// ============================================

const styles = `
.lt-root{
  width:min(100%,1180px);
  margin-inline:auto;
  padding:32px clamp(16px,3vw,40px) 56px;
  color:var(--rooma-ink,#242424);
  overflow-wrap:anywhere;
}

.lt-root *{
  box-sizing:border-box;
}

.lt-root h1{
  font-size:clamp(28px,4vw,44px);
  font-weight:700;
  line-height:1.12;
  letter-spacing:-.035em;
}

.lt-root h2{
  font-size:21px;
  font-weight:650;
  line-height:1.3;
}

.lt-root p,
.lt-root small{
  color:var(--rooma-muted,#595959);
  font-size:14px;
  line-height:1.5;
}

.lt-head{
  display:grid;
  gap:8px;
  margin-bottom:24px;
}

.lt-nav{
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  margin-bottom:24px;
}

.lt-nav a,
.lt-actions button,
.lt-panel>button,
.lt-inline-button{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  min-height:44px;
  border:1px solid var(--rooma-line,#d5d2ca);
  border-radius:10px;
  padding:9px 14px;
  background:var(--rooma-surface,#fff);
  color:var(--rooma-ink,#242424);
  font:inherit;
  font-size:14px;
  text-decoration:none;
}

.lt-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px;
}

.lt-panel{
  min-width:0;
  display:grid;
  align-content:start;
  gap:14px;
  padding:24px;
  border:1px solid var(--rooma-line,#d5d2ca);
  border-radius:16px;
  background:var(--rooma-surface,#fff);
}

.lt-fields{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:12px;
}

.lt-cost{
  display:grid;
  gap:10px;
}

.lt-cost>div{
  display:flex;
  align-items:baseline;
  justify-content:space-between;
  gap:12px;
  border-bottom:1px solid var(--rooma-line,#d5d2ca);
  padding-block:8px;
}

.lt-cost dt{
  font-size:14px;
  color:var(--rooma-muted,#595959);
}

.lt-cost dd{
  font-weight:650;
  font-variant-numeric:tabular-nums;
  text-align:end;
}

.lt-task{
  display:flex;
  align-items:center;
  gap:12px;
  min-height:44px;
  padding:8px 0;
  border-bottom:1px solid var(--rooma-line,#d5d2ca);
  font-size:14px;
  cursor:pointer;
}

.lt-task input{
  width:20px;
  height:20px;
  flex:none;
  accent-color:#78983f;
}

.lt-task small{
  display:block;
}

.lt-task input:disabled{
  opacity:.55;
  cursor:not-allowed;
}

.lt-panel textarea{
  width:100%;
  resize:vertical;
  min-height:100px;
  border:1px solid var(--rooma-line,#d5d2ca);
  border-radius:10px;
  background:var(--rooma-canvas,#f7f6f2);
  color:inherit;
  padding:12px;
  font:inherit;
  font-size:14px;
}

.lt-panel>button.lt-primary{
  background:#c8e66b;
  color:#242424;
  border-color:transparent;
  font-weight:600;
}

.lt-root button:disabled{
  opacity:.5;
  cursor:not-allowed;
}

.lt-panel>a{
  display:inline-flex;
  align-items:center;
  gap:6px;
  min-height:44px;
  color:var(--rooma-link,#435d20);
  text-decoration:underline;
  font-size:14px;
}

.lt-actions{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:12px;
  margin-top:20px;
}

.lt-root :is(a,button,input,textarea):focus-visible{
  outline:2px solid var(--rooma-focus,#435d20);
  outline-offset:3px;
}

/* Supabase kayıt durumu */

.lt-storage-panel{
  margin-bottom:16px;
}

.lt-storage-heading{
  display:flex;
  align-items:center;
  gap:10px;
}

.lt-storage-heading h2{
  font-size:16px;
}

.lt-storage-dot{
  display:inline-block;
  width:10px;
  height:10px;
  border-radius:50%;
  background:#94a3b8;
  flex:none;
}

.lt-storage-dot[data-mode="cloud"]{
  background:#52863f;
}

.lt-storage-dot[data-mode="guest"]{
  background:#c29237;
}

.lt-storage-dot[data-mode="error"]{
  background:#b91c1c;
}

/* Veri migrasyon paneli */

.lt-migration{
  margin-bottom:16px;
}

.lt-migration-counts{
  display:flex;
  flex-wrap:wrap;
  gap:10px;
}

.lt-migration-counts>span{
  padding:10px 14px;
  border:1px solid var(--rooma-line,#d5d2ca);
  border-radius:10px;
  background:var(--rooma-raised,#f7f6f2);
  font-size:14px;
}

.lt-confirm{
  align-items:flex-start;
}

.lt-confirm input{
  margin-top:2px;
}

/* Gider paylaşımı vurgusu */

.lt-cost>div.lt-highlight{
  background:var(--rooma-soft,#eaf3cf);
  border:0;
  border-radius:10px;
  padding:14px;
}

.lt-highlight dt{
  color:var(--rooma-ink,#242424);
}

.lt-highlight dd{
  font-size:18px;
}

/* İlan listesi */

.lt-room-list{
  max-height:340px;
  overflow-y:auto;
  overscroll-behavior:contain;
  padding-inline-end:4px;
}

/* Görev ilerlemesi */

.lt-progress{
  display:block;
  width:100%;
  height:9px;
  accent-color:#78983f;
  border:0;
  border-radius:999px;
  overflow:hidden;
  background:var(--rooma-raised,#e5e5e5);
}

.lt-progress::-webkit-progress-bar{
  background:var(--rooma-raised,#e5e5e5);
  border-radius:999px;
}

.lt-progress::-webkit-progress-value{
  background:#78983f;
  border-radius:999px;
}

.lt-progress::-moz-progress-bar{
  background:#78983f;
  border-radius:999px;
}

/* Hata yönetimi */

.lt-error{
  display:grid;
  gap:10px;
  border:1px solid #fecaca;
  border-radius:10px;
  background:#fef2f2;
  padding:14px;
  color:#991b1b;
  font-size:14px;
}

.lt-error p{
  color:#991b1b;
}

/* Güvenli kiralama açıklaması */

.lt-safety-note{
  padding:12px;
  border:1px solid var(--rooma-line,#d5d2ca);
  border-radius:10px;
  background:var(--rooma-raised,#f7f6f2);
}

/* Sıfırlama onay paneli */

.lt-reset-panel{
  margin-top:16px;
}

.lt-reset-panel .lt-actions{
  margin-top:0;
}

.lt-actions button.lt-danger{
  border-color:#b91c1c;
  background:#b91c1c;
  color:#fff;
}

/* Mobil uyumluluk */

@media(max-width:760px){
  .lt-grid{
    grid-template-columns:1fr;
  }

  .lt-panel{
    padding:16px;
  }

  .lt-root{
    padding-block:20px 36px;
  }
}
`;
