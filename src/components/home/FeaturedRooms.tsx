
"use client";

import {
  useEffect,
  useId,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import { foldCity, roomInRegion } from "@/lib/markets";
import { exploreCopy } from "@/lib/exploreCopy";
import { mobileCopy } from "@/lib/mobileNav";

import {
  localizedNumber,
} from "@/lib/sampleContentCopy";

import {
  parseSmartSearch,
  type SearchIntent,
} from "@/lib/smartSearch";

import {
  defaultFilters,
  invalidDiscovery,
  filtersFromIntent,
  locationList,
  matchesLocation,
  toggleLocation,
  type DiscoveryFilters,
} from "@/lib/roomDiscovery";

import {
  getPublishedRooms,
  type PublishedRoom,
} from "@/lib/supabase/rooms";

import {
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import {
  PLANNING_SEARCH_LIMIT,
} from "@/lib/supabase/planning";

import { planningCopy } from "@/lib/planningCopy";

import {
  usePlanning,
  saveSearch,
  removeSearch,
  searchKey,
  refreshPlanning,
  importLegacyPlanning,
  type SavedSearch,
} from "@/lib/planningStore";

import RoomCard from "@/components/rooms/RoomCard";
import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";

import {
  discoveryStyles,
} from "./room-discovery-styles";

type ListingRoom = {
  id: number | string;
  title: string;
  location: string;
  price: number;
  size: number;
  furnished: boolean;
  image: string;
  description: string;
  deposit: number;
  utilities: number;
  amenities: string[];
  isDemo: boolean;
  currency: string;
};

// ============================================
// 1. SUPABASE İLAN VERİLERİ
// ============================================

function toCardRoom(
  room: PublishedRoom
): ListingRoom {
  return {
    id: room.isDemo
      ? favoriteRoomDisplayId(room.id)
      : room.id,

    title: room.isDemo
      ? room.title.replace(
          /^ÖRNEK\s*-\s*/i,
          ""
        )
      : room.title,

    location: room.location,

    price: room.rent,

    size: room.size,

    furnished: room.furnished,

    image:
      room.imageUrl ??
      "/images/main3.webp",

    description: room.description,

    deposit: room.deposit,

    utilities: room.utilities,

    amenities: room.amenities,

    isDemo: room.isDemo,

    currency: room.currency,
  };
}

// ============================================
// 2. GELİŞMİŞ İLAN FİLTRELEME
// ============================================

function filterListings(
  rooms: ListingRoom[],

  filters: DiscoveryFilters,

  currency: string
) {
  if (
    invalidDiscovery(filters)
  ) {
    return [];
  }

  const cost = (
    room: ListingRoom
  ) =>
    room.price +
    (
      filters.budgetMode === "total"
        ? room.utilities
        : 0
    );

  const hasBudget =
    filters.minPrice !== "" ||
    filters.maxPrice !== "";

  return rooms
    .filter((room) =>
      // Birden fazla konum seçilebilir;
      // boş seçim tüm konumlar demektir.
      matchesLocation(
        room.location,
        filters.location
      ) &&

      (
        !hasBudget ||
        room.currency === currency
      ) &&

      (
        filters.minPrice === "" ||

        cost(room) >=
          Number(filters.minPrice)
      ) &&

      (
        filters.maxPrice === "" ||

        cost(room) <=
          Number(filters.maxPrice)
      ) &&

      (
        filters.minSize === "" ||

        room.size >=
          Number(filters.minSize)
      ) &&

      (
        filters.furnished === "all" ||

        (
          filters.furnished === "yes" &&
          room.furnished
        ) ||

        (
          filters.furnished === "no" &&
          !room.furnished
        )
      )
    )
    .sort((a, b) => {
      switch (filters.sort) {
        case "price-asc":
          return (
            a.currency.localeCompare(
              b.currency
            ) ||

            cost(a) - cost(b)
          );

        case "price-desc":
          return (
            a.currency.localeCompare(
              b.currency
            ) ||

            cost(b) - cost(a)
          );

        case "size-asc":
          return a.size - b.size;

        case "size-desc":
          return b.size - a.size;

        default:
          return 0;
      }
    });
}

// ============================================
// 3. İLAN KEŞİF EKRANI
// ============================================

export default function FeaturedRooms() {
  const {
    locale,
    dir,
    t,
  } = useLanguage();

  const region = useRegion();

  const copy =
    exploreCopy[locale];

  const pc =
    planningCopy[locale];

  const tr =
    locale === "tr";

  const id = useId();

  // Yeni Supabase planlama store'u.

  const saved =
    usePlanning();

  const [saveStatus, setSaveStatus] =
    useState<
      "saved" | "error" | null
    >(null);

  const [confirmOwner, setConfirmOwner] =
    useState<string | null>(null);

  const [migrationNotice, setMigrationNotice] =
    useState<{
      userId: string;
      success: boolean;
    } | null>(null);

  const [filters, setFilters] =
    useState<DiscoveryFilters>({
      ...defaultFilters,
    });

  const [query, setQuery] =
    useState("");

  const [intent, setIntent] =
    useState<SearchIntent | null>(
      null
    );

  const [publishedRooms, setPublishedRooms] =
    useState<PublishedRoom[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  // ==========================================
  // 4. GERÇEK İLANLARI YÜKLE
  // ==========================================

  useEffect(() => {
    let active = true;

    getPublishedRooms()
      .then((data) => {
        if (active) {
          setPublishedRooms(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load listings."
          );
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
  }, [reload]);

  function retryListings() {
    setLoadError("");
    setLoading(true);

    setReload(
      (value) => value + 1
    );
  }

  // Büyük/küçük harf ve alternatif
  // şehir/ülke adları eşleşmeyi bozmaz.
  const rooms = region.ready
    ? publishedRooms
        .filter((room) =>
          roomInRegion(
            region.city,
            region.market,
            room
          )
        )
        .map(toCardRoom)
    : [];

  const areas = [
    ...new Set(
      rooms.map((room) =>
        room.location
          .split(",")[0]
          .trim()
      )
    ),
  ].filter(Boolean);

  const available =
    region.ready &&
    rooms.length > 0;

  const invalid =
    invalidDiscovery(filters);

  const marketId =
    region.market?.id ??
    foldCity(region.city);

  const currency =
    region.market?.currency ??
    rooms[0]?.currency ??
    "TRY";

  const results = available
    ? filterListings(
        rooms,
        filters,
        currency
      )
    : [];

  const budgetLabel =
    filters.budgetMode === "total"
      ? t("monthlyTotal")
      : t("rentExcluding");

  // "Tüm odalar" seçeneği yok: seçili
  // durumu tekrar seçmek filtreyi kaldırır.
  const furniture = [
    {
      value: "yes",
      label: t("furnished"),
    },

    {
      value: "no",
      label: t("unfurnished"),
    },
  ];

  const sorts = [
    {
      value: "default",
      label: t("sortRecommended"),
    },

    {
      value: "price-asc",
      label: t("sortCheap"),
    },

    {
      value: "price-desc",
      label: t("sortExpensive"),
    },

    {
      value: "size-desc",
      label: t("sortLargest"),
    },

    {
      value: "size-asc",
      label: t("sortSmallest"),
    },
  ];

  function money(
    amount: number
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
      return `${currency} ${amount}`;
    }
  }

  // ==========================================
  // 5. FİLTRE YÖNETİMİ
  // ==========================================

  const update = (
    key: keyof DiscoveryFilters,

    value: string
  ) => {
    setFilters((previous) => ({
      ...previous,

      [key]: value,
    }));

    setIntent(null);

    setSaveStatus(null);
  };

  const reset = () => {
    setFilters({
      ...defaultFilters,
    });

    setQuery("");

    setIntent(null);

    setSaveStatus(null);
  };

  const active = (
    Object.keys(
      defaultFilters
    ) as (keyof DiscoveryFilters)[]
  ).filter(
    (key) =>
      filters[key] !==
        defaultFilters[key] &&

      key !== "sort"
  );

  function tag(
    key: keyof DiscoveryFilters
  ) {
    switch (key) {
      case "location":
        return locationList(
          filters.location
        ).join(", ");

      case "minPrice":
        return `${budgetLabel} · ${t("minimum")}: ${money(
          Number(filters.minPrice)
        )}`;

      case "maxPrice":
        return `${budgetLabel} · ${t("maximum")}: ${money(
          Number(filters.maxPrice)
        )}`;

      case "minSize":
        return t("minSizeTag", {
          size: localizedNumber(
            locale,
            Number(filters.minSize)
          ),
        });

      case "furnished":
        return (
          furniture.find(
            (option) =>
              option.value ===
              filters.furnished
          )?.label ?? ""
        );

      case "budgetMode":
        return budgetLabel;

      default:
        return "";
    }
  }

  // ==========================================
  // 6. AKILLI ARAMA
  // ==========================================

  function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (query.trim()) {
      setIntent(
        parseSmartSearch(query)
      );
    }
  }

  function applyIntent() {
    if (
      intent?.hasFilters &&
      !intent.issues.length
    ) {
      setFilters(
        filtersFromIntent(
          intent.filters
        )
      );

      setIntent(null);

      setQuery("");

      setSaveStatus(null);
    }
  }

  // ==========================================
  // 7. SUPABASE KAYITLI ARAMALAR
  // ==========================================

  const planningBusy =
    saved.loading ||
    saved.busy ||
    saved.migrating ||
    saved.mode === "loading";

  const savedSearches =
    saved.searches.filter(
      (search) =>
        search.market === marketId
    );

  const currentSearch: SavedSearch = {
    market: marketId,

    filters,
  };

  const alreadySaved =
    savedSearches.some(
      (item) =>
        searchKey(item) ===
        searchKey(currentSearch)
    );

  const limitReached =
    saved.searches.length >=
      PLANNING_SEARCH_LIMIT &&

    !alreadySaved;

  // Kayıt işlemi tamamlanana kadar
  // başarılı bildirimi gösterme.

  async function handleSaveSearch() {
    if (
      planningBusy ||
      invalid ||
      !marketId ||
      limitReached
    ) {
      return;
    }

    setSaveStatus(null);

    try {
      const success =
        await saveSearch(
          marketId,
          filters
        );

      setSaveStatus(
        success
          ? "saved"
          : "error"
      );
    } catch {
      setSaveStatus("error");
    }
  }

  // Sadece seçilen aramayı kaldır.

  async function handleRemoveSearch(
    search: SavedSearch
  ) {
    if (planningBusy) {
      return;
    }

    setSaveStatus(null);

    try {
      const success =
        await removeSearch(
          search
        );

      setSaveStatus(
        success
          ? "saved"
          : "error"
      );
    } catch {
      setSaveStatus("error");
    }
  }

  function openSavedSearch(
    search: SavedSearch
  ) {
    setFilters({
      ...search.filters,
    });

    setIntent(null);

    setQuery("");

    setSaveStatus(null);
  }

  // ==========================================
  // 8. ESKİ VERİLERİ GÜVENLE AKTAR
  // ==========================================

  const migrationConfirmed =
    saved.userId !== null &&

    confirmOwner === saved.userId;

  async function handleMigration() {
    if (
      !migrationConfirmed ||

      !saved.userId ||

      !saved.migrationAvailable ||

      planningBusy
    ) {
      return;
    }

    const ownerId =
      saved.userId;

    setMigrationNotice(null);

    setSaveStatus(null);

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
      saved.userId

      ? migrationNotice

      : null;

  // ==========================================
  // 9. FRONTEND V2.2 ARAYÜZÜ
  // ==========================================

  return (
    <section
      lang={locale}
      dir={dir}
      id="rooms"
      className="eld"
    >
      <style>
        {discoveryStyles}
      </style>

      <div className="eld-shell">

        {/* Sayfa başlığı */}

        <header className="eld-head">
          <div>
            <h1>
              {t("rooms")}
            </h1>

            <p>
              {tr
                ? "Yayımlanmış ilanlar"
                : "Published listings"}

              {" · "}

              <bdi>
                {region.ready
                  ? region.city ||
                    t("yourRegion")

                  : t("checkingRegion")}
              </bdi>
            </p>
          </div>

          <Link
            className="eld-link"
            href="/cities"
          >
            <RoomaIcon
              name="globe"
              size={18}
            />

            {t("region")}
          </Link>
        </header>

        {/* ==================================
            ESKİ VERİLERİ HESABA AKTARMA
            ================================== */}

        {saved.mode === "cloud" &&
          saved.migrationAvailable && (
            <section
              className="eld-panel"
              aria-labelledby={`${id}-migration`}
            >
              <div className="eld-review">

                <strong
                  id={`${id}-migration`}
                  className="flex items-center gap-2"
                >
                  <RoomaIcon
                    name="info"
                    size={20}
                  />

                  {tr
                    ? "Mevcut kayıtlarını hesabına aktar"
                    : "Import your existing data"}
                </strong>

                <p>
                  {tr
                    ? "Bu tarayıcıda daha önce oluşturulmuş planlama kayıtları bulundu. İstersen bu kayıtları ROOMA hesabına aktarabilirsin."
                    : "Existing planning data was found in this browser. You can import it into your ROOMA account."}
                </p>

                <div className="flex flex-wrap gap-3 text-sm">
                  <span className="rounded-[10px] bg-[var(--rooma-raised)] px-3 py-2">
                    {pc.savedSearches}

                    {": "}

                    <bdi>
                      {localizedNumber(
                        locale,

                        saved.legacySearchCount
                      )}
                    </bdi>
                  </span>

                  <span className="rounded-[10px] bg-[var(--rooma-raised)] px-3 py-2">
                    {tr
                      ? "Tamamlanmış görevler"
                      : "Completed tasks"}

                    {": "}

                    <bdi>
                      {localizedNumber(
                        locale,

                        saved.legacyTaskCount
                      )}
                    </bdi>
                  </span>
                </div>

                <p>
                  {tr
                    ? "Mevcut hesap kayıtların silinmez veya değiştirilmez. Aynı kayıtlar tekrar oluşturulmaz. Tarayıcıdaki orijinal veriler ve ayrı yedek korunur."
                    : "Your existing account data will not be removed or overwritten. Duplicate records are skipped. Original browser data and a separate backup are retained."}
                </p>

                <label className="flex min-h-11 items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-[var(--rooma-link)]"
                    checked={
                      migrationConfirmed
                    }
                    disabled={
                      planningBusy
                    }
                    onChange={(event) =>
                      setConfirmOwner(
                        event.target.checked
                          ? saved.userId
                          : null
                      )
                    }
                  />

                  <span>
                    {tr
                      ? "Bu tarayıcıdaki kayıtların bana ait olduğunu ve mevcut ROOMA hesabıma aktarılmasını onaylıyorum."
                      : "I confirm that this browser data belongs to me and approve importing it into my current ROOMA account."}
                  </span>
                </label>

                <button
                  type="button"
                  className="eld-primary"
                  disabled={
                    !migrationConfirmed ||
                    planningBusy
                  }
                  onClick={() => {
                    void handleMigration();
                  }}
                >
                  {saved.migrating
                    ? tr
                      ? "Kayıtlar aktarılıyor..."
                      : "Importing data..."

                    : tr
                      ? "Kayıtlarımı hesabıma aktar"
                      : "Import my data"}
                </button>

                {saved.migrating && (
                  <p role="status">
                    {tr
                      ? "Yerel kayıtlar yedekleniyor, Supabase'e aktarılıyor ve doğrulanıyor."
                      : "Backing up, importing and verifying your records."}
                  </p>
                )}
              </div>
            </section>
          )}

        {/* Migrasyon sonucu */}

        {visibleMigrationNotice && (
          <div
            role={
              visibleMigrationNotice.success
                ? "status"
                : "alert"
            }
            className="eld-panel"
          >
            <div className="eld-review">
              <strong>
                {visibleMigrationNotice.success

                  ? tr
                    ? "Veri aktarımı tamamlandı."
                    : "Data import completed."

                  : tr
                    ? "Veri aktarımı tamamlanamadı."
                    : "Data import could not be completed."}
              </strong>

              <p>
                {visibleMigrationNotice.success

                  ? tr
                    ? "Geçerli eski kayıtların hesabına aktarıldı. Orijinal tarayıcı verilerin korunuyor."
                    : "Your valid legacy data has been imported. Original browser data has been retained."

                  : tr
                    ? "Orijinal kayıtların silinmedi. İşlemi tekrar deneyebilirsin."
                    : "Your original records have not been deleted. You can try again."}
              </p>
            </div>
          </div>
        )}

        {/* İlan yüklenme durumu */}

        {!region.ready || loading ? (
          <>
            <p role="status">
              {!region.ready
                ? t("checkingRegion")

                : tr
                  ? "İlanlar yükleniyor..."
                  : "Loading listings..."}
            </p>

            <div
              className="eld-grid"
              aria-hidden="true"
            >
              {[1, 2, 3].map((n) => (
                <div
                  className="eld-skeleton"
                  key={n}
                >
                  <div />

                  <span />

                  <span />
                </div>
              ))}
            </div>
          </>
        ) : loadError ? (
          <div
            className="eld-empty"
            role="alert"
          >
            <h2>
              {tr
                ? "İlanlar yüklenemedi."
                : "Unable to load listings."}
            </h2>

            <p>
              {loadError}
            </p>

            <button
              type="button"
              className="eld-primary"
              onClick={retryListings}
            >
              {tr
                ? "Tekrar dene"
                : "Try again"}
            </button>
          </div>
        ) : (
          <>

            {/* Konum ve sıralama */}

            <div className="eld-toolbar">
              <DesignSelect
                label={t("location")}
                value={filters.location}
                // Çoklu seçim: bir konuma tekrar
                // basmak seçimi kaldırır. Hiç konum
                // seçili değilse tüm odalar görünür.
                multiple
                selectedValues={locationList(
                  filters.location
                )}
                placeholder={
                  tr
                    ? "Tüm konumlar"
                    : "All locations"
                }
                options={[
                  ...areas.map((area) => ({
                    value: area,

                    label: area,
                  })),

                  // Kayıtlı aramadan gelen ve
                  // listede olmayan konumlar.
                  ...locationList(
                    filters.location
                  )
                    .filter(
                      (location) =>
                        !areas.includes(
                          location
                        )
                    )
                    .map((location) => ({
                      value: location,

                      label: location,
                    })),
                ]}
                onChange={(value) =>
                  update(
                    "location",
                    toggleLocation(
                      filters.location,
                      value
                    )
                  )
                }
                icon="location"
              />

              <DesignSelect
                label={t("sortBy")}
                value={filters.sort}
                options={sorts}
                onChange={(value) =>
                  update(
                    "sort",
                    value
                  )
                }
                icon="wallet"
              />

              <Link
                className="eld-secondary"
                href="/map"
              >
                <RoomaIcon name="map" />

                {t("map")}
              </Link>
            </div>

            {/* Gelişmiş filtreleme */}

            <details className="eld-panel">
              <summary>
                <RoomaIcon
                  name="settings"
                />

                <span>
                  {mobileCopy[locale][4]}

                  {active.length > 0
                    ? ` (${localizedNumber(
                        locale,
                        active.length
                      )})`

                    : ""}
                </span>

                <RoomaIcon
                  name="chevron"
                  size={18}
                />
              </summary>

              <div className="eld-fields">
                <DesignSelect
                  label={t("furnishing")}
                  value={filters.furnished}
                  options={furniture}
                  placeholder={t("allRooms")}
                  onChange={(value) =>
                    update(
                      "furnished",
                      value ===
                        filters.furnished
                        ? "all"
                        : value
                    )
                  }
                  icon="location"
                />

                <DesignSelect
                  label={t("quickBudget")}
                  value={filters.budgetMode}
                  options={[
                    {
                      value: "rent",

                      label: t("rentExcluding"),
                    },

                    {
                      value: "total",

                      label: t("monthlyTotal"),
                    },
                  ]}
                  onChange={(value) =>
                    update(
                      "budgetMode",
                      value
                    )
                  }
                  icon="wallet"
                />

                <label
                  className="eld-field"
                  htmlFor={`${id}-min`}
                >
                  {t("minimum")}

                  {" · "}

                  {budgetLabel}

                  {" ("}

                  {currency}

                  {")"}

                  <input
                    id={`${id}-min`}
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={filters.minPrice}
                    onChange={(event) =>
                      update(
                        "minPrice",

                        event.target.value
                      )
                    }
                    placeholder="0"
                    aria-invalid={
                      invalid || undefined
                    }
                  />
                </label>

                <label
                  className="eld-field"
                  htmlFor={`${id}-max`}
                >
                  {t("maximum")}

                  {" · "}

                  {budgetLabel}

                  {" ("}

                  {currency}

                  {")"}

                  <input
                    id={`${id}-max`}
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={filters.maxPrice}
                    onChange={(event) =>
                      update(
                        "maxPrice",

                        event.target.value
                      )
                    }
                    placeholder={
                      t("noRentLimit")
                    }
                    aria-invalid={
                      invalid || undefined
                    }
                  />
                </label>

                <label
                  className="eld-field"
                  htmlFor={`${id}-size`}
                >
                  {t("minSize")}

                  <input
                    id={`${id}-size`}
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={filters.minSize}
                    onChange={(event) =>
                      update(
                        "minSize",

                        event.target.value
                      )
                    }
                    placeholder={
                      t("anySize")
                    }
                    aria-invalid={
                      invalid || undefined
                    }
                  />
                </label>

                <button
                  className="eld-secondary"
                  type="button"
                  onClick={reset}
                >
                  {t("resetFilters")}
                </button>
              </div>
            </details>

            {/* Akıllı arama */}

            <details className="eld-panel">
              <summary>
                <RoomaIcon
                  name="search"
                />

                <span>
                  {t("smartSearch")}
                </span>

                <RoomaIcon
                  name="chevron"
                  size={18}
                />
              </summary>

              <form
                onSubmit={submit}
                className="eld-query"
              >
                <label
                  htmlFor={`${id}-query`}
                >
                  {copy.describe}
                </label>

                <div>
                  <input
                    id={`${id}-query`}
                    value={query}
                    onChange={(event) => {
                      setQuery(
                        event.target.value
                      );

                      setIntent(null);
                    }}
                    maxLength={400}
                    required
                    placeholder={
                      tr
                        ? "Kadıköy eşyalı en fazla 18000 TL"
                        : "Furnished room in Kadikoy under 18000 TRY"
                    }
                  />

                  <button
                    type="submit"
                    className="eld-primary"
                  >
                    {t("search")}
                  </button>
                </div>

                <p>
                  {copy.queryNote}
                </p>
              </form>

              {intent && (
                <div
                  className="eld-review"
                  aria-live="polite"
                >
                  <strong>
                    {intent.hasFilters
                      ? copy.recognized
                      : copy.none}
                  </strong>

                  {intent.hasFilters && (
                    <p>
                      {[
                        intent.filters.area,

                        intent.filters.maxBudget !== null

                          ? `${
                              intent.filters.budgetMode === "total"
                                ? t("monthlyTotal")
                                : t("rentExcluding")
                            }: ${money(
                              intent.filters.maxBudget
                            )}`

                          : null,

                        intent.filters.furnished !== null

                          ? t(
                              intent.filters.furnished

                                ? "furnished"

                                : "unfurnished"
                            )

                          : null,

                        intent.filters.minSize !== null

                          ? t("minSizeTag", {
                              size: localizedNumber(
                                locale,

                                intent.filters.minSize
                              ),
                            })

                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}

                  {(
                    intent.remaining ||

                    intent.issues.length > 0
                  ) && (
                    <>
                      <p>
                        {copy.review}
                      </p>

                      {intent.remaining && (
                        <p>
                          {copy.unknown}

                          {": "}

                          <bdi>
                            {intent.remaining}
                          </bdi>
                        </p>
                      )}

                      {intent.issues.length > 0 && (
                        <p>
                          {copy.queryHelp}
                        </p>
                      )}
                    </>
                  )}

                  {intent.hasFilters &&
                    !intent.issues.length && (
                      <button
                        className="eld-primary"
                        type="button"
                        onClick={
                          applyIntent
                        }
                      >
                        {copy.recognizedOnly}
                      </button>
                    )}
                </div>
              )}
            </details>

            {/* ==================================
                SUPABASE KAYITLI ARAMALAR
                ================================== */}

            <details className="eld-panel">
              <summary>
                <RoomaIcon
                  name="note"
                />

                <span>
                  {pc.savedSearches}

                  {!saved.loading && (
                    <>
                      {" ("}

                      {localizedNumber(
                        locale,

                        savedSearches.length
                      )}

                      {")"}
                    </>
                  )}
                </span>

                <RoomaIcon
                  name="chevron"
                  size={18}
                />
              </summary>

              <div
                className="eld-review"
                aria-busy={planningBusy}
              >

                {/* Aktif kayıt sistemi */}

                <p className="flex items-center gap-2 text-sm">
                  <span
                    aria-hidden="true"
                    className={`size-2 shrink-0 rounded-full ${
                      saved.error

                        ? "bg-red-500"

                        : saved.mode === "cloud"

                          ? "bg-green-600"

                          : "bg-amber-500"
                    }`}
                  />

                  {saved.loading

                    ? tr
                      ? "Kayıtlar yükleniyor..."
                      : "Loading saved data..."

                    : saved.mode === "cloud"

                      ? tr
                        ? "ROOMA hesabına kayıt"
                        : "ROOMA account storage"

                      : tr
                        ? "Bu tarayıcıya kayıt"
                        : "Browser storage"}
                </p>

                {/* Misafir kullanıcı bilgisi */}

                {saved.mode === "guest" &&
                  !saved.loading && (
                    <div className="rounded-[10px] bg-[var(--rooma-raised)] p-3">
                      <p>
                        {tr
                          ? "Misafir olarak kaydettiğin aramalar bu tarayıcıda saklanır. Hesabına giriş yaptığında eski kayıtlarını güvenli şekilde aktarabilirsin."
                          : "Guest searches are saved in this browser. Sign in to securely import your existing data."}
                      </p>

                      <Link
                        href="/login"
                        className="eld-link"
                      >
                        {tr
                          ? "Giriş yap"
                          : "Sign in"}
                      </Link>
                    </div>
                  )}

                {/* Yeni arama kaydetme */}

                <button
                  type="button"
                  className="eld-secondary"
                  disabled={
                    invalid ||

                    !marketId ||

                    planningBusy ||

                    limitReached
                  }
                  onClick={() => {
                    void handleSaveSearch();
                  }}
                >
                  {saved.busy &&
                  !saved.migrating

                    ? tr
                      ? "İşleniyor..."
                      : "Processing..."

                    : pc.saveSearch}
                </button>

                {/* Kayıt sınırı */}

                {!saved.loading && (
                  <p className="text-xs">
                    {pc.savedSearches}

                    {": "}

                    <bdi>
                      {localizedNumber(
                        locale,

                        saved.searches.length
                      )}

                      {" / "}

                      {PLANNING_SEARCH_LIMIT}
                    </bdi>
                  </p>
                )}

                {limitReached && (
                  <p role="status">
                    {tr
                      ? "Arama kayıt sınırına ulaştın. Mevcut kayıtların korunuyor. Yeni arama eklemek için bir aramayı kaldırabilirsin."
                      : "The saved search limit has been reached. Existing records are retained. Remove a search to add another."}
                  </p>
                )}

                {/* Supabase bağlantı hatası */}

                {saved.error && (
                  <div
                    role="alert"
                    className="rounded-[10px] border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                  >
                    <p>
                      {saved.error}
                    </p>

                    <button
                      type="button"
                      disabled={
                        planningBusy
                      }
                      className="eld-secondary mt-2"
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

                {/* Kayıtlı arama listesi */}

                {!saved.loading &&
                  !saved.error &&
                  savedSearches.length === 0 && (
                    <p>
                      {pc.empty}
                    </p>
                  )}

                {savedSearches.map((search) => (
                  <div
                    key={searchKey(search)}
                    style={{
                      display: "flex",

                      alignItems: "center",

                      flexWrap: "wrap",

                      gap: 8,

                      paddingBlock: 8,

                      borderBottom:
                        "1px solid var(--rooma-line)",
                    }}
                  >
                    <span
                      style={{
                        flex: "1 1 200px",
                      }}
                    >
                      {[
                        locationList(
                          search.filters.location
                        ).join(", ") ||
                          t("allRooms"),

                        search.filters.minPrice

                          ? `${t("minimum")} ${money(
                              Number(
                                search.filters.minPrice
                              )
                            )}`

                          : null,

                        search.filters.maxPrice

                          ? `${t("maximum")} ${money(
                              Number(
                                search.filters.maxPrice
                              )
                            )}`

                          : t("anyBudget"),

                        t(
                          search.filters.budgetMode === "total"

                            ? "monthlyTotal"

                            : "rentExcluding"
                        ),

                        search.filters.furnished !== "all"

                          ? t(
                              search.filters.furnished === "yes"

                                ? "furnished"

                                : "unfurnished"
                            )

                          : null,

                        search.filters.minSize

                          ? `${search.filters.minSize} m²`

                          : null,

                        sorts.find(
                          (option) =>
                            option.value ===
                            search.filters.sort
                        )?.label,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>

                    {/* Kayıtlı aramayı aç */}

                    <button
                      type="button"
                      className="eld-secondary"
                      disabled={
                        planningBusy
                      }
                      onClick={() =>
                        openSavedSearch(
                          search
                        )
                      }
                    >
                      {pc.openSearch}
                    </button>

                    {/* Yalnızca seçili kaydı kaldır */}

                    <button
                      type="button"
                      className="eld-secondary"
                      disabled={
                        planningBusy
                      }
                      onClick={() => {
                        void handleRemoveSearch(
                          search
                        );
                      }}
                    >
                      {pc.remove}
                    </button>
                  </div>
                ))}

                <p role="status">
                  {!saved.busy &&
                  saveStatus

                    ? pc[saveStatus]

                    : ""}
                </p>
              </div>
            </details>

            {/* Aktif filtre etiketleri */}

            {active.length > 0 && (
              <div
                className="eld-chips"
                aria-label={
                  t("activeFilters")
                }
              >
                {active.map((key) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() =>
                      update(
                        key,

                        defaultFilters[key]
                      )
                    }
                    aria-label={
                      t("removeFilter", {
                        filter: tag(key),
                      })
                    }
                  >
                    {tag(key)}

                    <RoomaIcon
                      name="x"
                      size={16}
                    />
                  </button>
                ))}

                <button
                  type="button"
                  onClick={reset}
                >
                  {t("clearFilters")}
                </button>
              </div>
            )}

            {/* İlan sonuçları */}

            <div className="eld-result-head">
              <p
                role="status"
                aria-atomic="true"
              >
                {invalid

                  ? t("checkFilters")

                  : t(
                      results.length === 1

                        ? "foundRoom"

                        : "foundRooms",

                      {
                        count: localizedNumber(
                          locale,

                          results.length
                        ),
                      }
                    )}
              </p>

              <Link
                className="eld-link"
                href="/compare"
              >
                <RoomaIcon
                  name="compare"
                  size={18}
                />

                {t("compare")}
              </Link>
            </div>

            {/* Geçersiz filtre durumu */}

            {invalid ? (
              <div
                className="eld-empty"
                role="alert"
              >
                <h2>
                  {t("checkFilterTitle")}
                </h2>

                <p>
                  {t("invalidRent")}
                </p>

                <button
                  className="eld-secondary"
                  type="button"
                  onClick={reset}
                >
                  {t("resetFilters")}
                </button>
              </div>

            ) : !available ? (

              /* Seçilen şehirde ilan bulunmuyor */

              <div className="eld-empty">
                <h2>
                  {t("noCityListings", {
                    city:
                      region.city ||
                      t("yourRegion"),
                  })}
                </h2>

                <p>
                  {tr
                    ? "Bu şehir için arama filtrelerini yine de kaydedebilirsin."
                    : "You can still save your search filters for this city."}
                </p>

                <Link
                  className="eld-primary"
                  href="/cities"
                >
                  {t("browseCities")}
                </Link>
              </div>

            ) : results.length > 0 ? (

              /* Gerçek Supabase ilan kartları */

              <div className="eld-grid">
                {results.map((room) => (
                  <RoomCard
                    key={room.id}

                    room={room}
                  />
                ))}
              </div>

            ) : (

              /* Filtrelere uygun ilan yok */

              <div className="eld-empty">
                <RoomaIcon
                  name="search"
                  size={30}
                />

                <h2>
                  {t("noRoomMatch")}
                </h2>

                <p>
                  {t("tryOtherFilters")}
                </p>

                <div>
                  <button
                    className="eld-primary"
                    type="button"
                    onClick={reset}
                  >
                    {t("resetFilters")}
                  </button>

                  <Link
                    className="eld-secondary"
                    href="/cities"
                  >
                    {t("browseCities")}
                  </Link>
                </div>
              </div>
            )}

            <p className="eld-note">
              {tr
                ? "İlan bilgileri ve fotoğrafları ROOMA veritabanından alınmaktadır."
                : "Listing information and photos are loaded from the ROOMA database."}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
