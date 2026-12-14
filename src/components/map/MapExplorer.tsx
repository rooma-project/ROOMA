
"use client";

import {
  useEffect,
  useMemo,
  useState,
  useId,
  useRef,
} from "react";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";

import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import { exploreCopy } from "@/lib/exploreCopy";
import { mapCopy } from "@/lib/mapCopy";
import { mobileCopy } from "@/lib/mobileNav";

import {
  localizeRoomTitle,
  localizedNumber,
} from "@/lib/sampleContentCopy";

import {
  getPulsePoints,
  pulseCategories,
  straightLineKm,
  pulseIconPaths,
  type PulseIconName,
  type PulseCategory,
} from "@/lib/cityPulse";

import {
  sampleMarket,
  foldCity,
  roomInRegion,
  type Market,
} from "@/lib/markets";

import {
  defaultFilters,
  invalidDiscovery,
  locationList,
  matchesLocation,
  toggleLocation,
  type DiscoveryFilters,
} from "@/lib/roomDiscovery";

import {
  getPublishedRooms,
} from "@/lib/supabase/rooms";

import {
  getRoomMapPositions,
} from "@/lib/supabase/demoData";

import {
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import type { MapRoom } from "@/data/mapRooms";

import DesignSelect from "@/components/ui/DesignSelect";
import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";

import {
  discoveryStyles,
} from "@/components/home/room-discovery-styles";

import type { ViewportBounds } from "./RoomMap";

type LocatedRoom = MapRoom & {
  city: string;
  country: string;
};

const RoomMap = dynamic(
  () => import("./RoomMap"),
  {
    ssr: false,
    loading: MapLoading,
  }
);

function MapLoading() {
  const { locale } = useLanguage();

  return (
    <div
      className="elm-loading"
      role="status"
    >
      {exploreCopy[locale].loadingMap}
    </div>
  );
}

function PulseIcon({
  name,
}: {
  name: PulseIconName;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={pulseIconPaths[name]} />
    </svg>
  );
}

function inBounds(
  point: {
    latitude: number;
    longitude: number;
  },
  bounds: ViewportBounds
) {
  const longitudeInside =
    bounds.west <= bounds.east
      ? point.longitude >= bounds.west &&
        point.longitude <= bounds.east
      : point.longitude >= bounds.west ||
        point.longitude <= bounds.east;

  return (
    point.latitude >= bounds.south &&
    point.latitude <= bounds.north &&
    longitudeInside
  );
}

const gestureCopy = {
  en: [
    "Move the map",
    "Scroll the page",
  ],

  tr: [
    "Haritayı hareket ettir",
    "Sayfayı kaydır",
  ],

  de: [
    "Karte verschieben",
    "Seite scrollen",
  ],

  es: [
    "Mover el mapa",
    "Desplazar la página",
  ],

  fr: [
    "Déplacer la carte",
    "Faire défiler la page",
  ],

  it: [
    "Sposta la mappa",
    "Scorri la pagina",
  ],

  ru: [
    "Перемещать карту",
    "Прокручивать страницу",
  ],

  nb: [
    "Flytt kartet",
    "Rull siden",
  ],

  ar: [
    "حرّك الخريطة",
    "مرّر الصفحة",
  ],

  pt: [
    "Mover o mapa",
    "Deslocar a página",
  ],

  pl: [
    "Przesuwaj mapę",
    "Przewijaj stronę",
  ],

  nl: [
    "Kaart bewegen",
    "Pagina scrollen",
  ],

  uk: [
    "Переміщати карту",
    "Прокручувати сторінку",
  ],

  ko: [
    "지도 이동",
    "페이지 스크롤",
  ],

  hr: [
    "Pomiči kartu",
    "Pomiči stranicu",
  ],

  ja: [
    "地図を動かす",
    "ページをスクロール",
  ],

  zh: [
    "移动地图",
    "滚动页面",
  ],

  el: [
    "Μετακίνηση χάρτη",
    "Κύλιση σελίδας",
  ],

  bg: [
    "Местене на картата",
    "Превъртане на страницата",
  ],
} as const;

export default function MapExplorer() {
  const { locale, t } = useLanguage();
  const region = useRegion();

  if (!region.ready) {
    return (
      <div
        role="status"
        className="mx-auto max-w-[1280px] p-5 text-sm text-[var(--rooma-muted)]"
      >
        {t("checkingRegion")}
      </div>
    );
  }

  if (!region.city) {
    return (
      <section className="mx-auto max-w-[1280px] space-y-4 p-6">
        <h1 className="text-3xl font-bold">
          {t("map")}
        </h1>

        <p>
          {locale === "tr"
            ? "Haritadaki ilanları görmek için bir şehir seç."
            : "Choose a city to view listings on the map."}
        </p>

        <Link
          href="/cities"
          className="inline-flex min-h-11 items-center rounded-[10px] bg-[var(--rooma-lime)] px-5 py-3 font-semibold text-[var(--rooma-on-accent)]"
        >
          {t("chooseCity")}
        </Link>
      </section>
    );
  }

  return (
    <MapExplorerContent
      key={region.city}
    />
  );
}

function MapExplorerContent() {
  const { locale, dir, t } =
    useLanguage();

  const region = useRegion();

  const c = exploreCopy[locale];
  const mc = mapCopy[locale];

  const tr = locale === "tr";

  const id = useId();

  const mapRef =
    useRef<HTMLDivElement>(null);

  const [filters, setFilters] =
    useState<DiscoveryFilters>({
      ...defaultFilters,
    });

  const [layers, setLayers] =
    useState<PulseCategory[]>([]);

  const [showRooms, setShowRooms] =
    useState(true);

  const [
    mobileInteractive,
    setMobileInteractive,
  ] = useState(false);

  const [
    selectedRoomId,
    setSelectedRoomId,
  ] = useState<number | string | null>(
    null
  );

  const [
    selectedPointId,
    setSelectedPointId,
  ] = useState<string | null>(null);

  const [campusId, setCampusId] =
    useState("");

  const [viewport, setViewport] =
    useState<ViewportBounds | null>(
      null
    );

  const [area, setArea] =
    useState<ViewportBounds | null>(
      null
    );

  const [locatedRooms, setLocatedRooms] =
    useState<LocatedRoom[]>([]);

  const [roomsLoading, setRoomsLoading] =
    useState(true);

  const [roomsError, setRoomsError] =
    useState("");

  // Supabase ilan bilgileri ve gerçek
  // harita koordinatlarını birlikte getir.

  useEffect(() => {
    let active = true;

    Promise.all([
      getPublishedRooms(),
      getRoomMapPositions(),
    ])
      .then(([published, positions]) => {
        if (!active) return;

        const locations = new Map(
          positions.map((point) => [
            point.roomId,
            point,
          ])
        );

        const mapped =
          published.flatMap<LocatedRoom>(
            (room) => {
              const point =
                locations.get(room.id);

              if (
                !point ||
                !Number.isFinite(
                  point.latitude
                ) ||
                !Number.isFinite(
                  point.longitude
                ) ||
                point.latitude < -90 ||
                point.latitude > 90 ||
                point.longitude < -180 ||
                point.longitude > 180
              ) {
                return [];
              }

              return [
                {
                  id: room.isDemo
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

                  city: room.city,
                  country: room.country,

                  location: room.location,

                  price: room.rent,
                  size: room.size,

                  furnished:
                    room.furnished,

                  image:
                    room.imageUrl ??
                    "/images/main3.webp",

                  description:
                    room.description,

                  deposit: room.deposit,

                  utilities:
                    room.utilities,

                  amenities:
                    room.amenities,

                  currency: room.currency,

                  isDemo: room.isDemo,

                  latitude:
                    point.latitude,

                  longitude:
                    point.longitude,
                },
              ];
            }
          );

        setLocatedRooms(mapped);
      })
      .catch((reason: unknown) => {
        if (!active) return;

        setRoomsError(
          reason instanceof Error
            ? reason.message
            : "Unable to load map listings."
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
  }, []);

  // Seçilen şehirdeki gerçek ilanları
  // Supabase sonuçlarından ayır.

  // Büyük/küçük harf, aksan ve alternatif
  // şehir/ülke adları eşleşmeyi bozmaz.
  const cityRooms = useMemo(() => {
    return locatedRooms.filter(
      (room) =>
        roomInRegion(
          region.city,
          region.market,
          room
        )
    );
  }, [
    locatedRooms,
    region.city,
    region.market,
  ]);

  // Tanımlı olmayan şehirlerde de
  // gerçek ilan koordinatlarıyla haritayı aç.

  const activeMarket =
    useMemo<Market>(() => {
      if (region.market) {
        return region.market;
      }

      const first = cityRooms[0];

      return {
        ...sampleMarket,

        id: `custom-${foldCity(
          region.city
        )}`,

        city: region.city,

        country:
          first?.country ?? "",

        countryCode: "",

        currency:
          first?.currency ?? "TRY",

        currencyTokens: [],

        areas: [],

        status: "active",

        map: first
          ? {
              latitude:
                first.latitude,

              longitude:
                first.longitude,

              zoom: 12,
            }
          : {
              latitude: 20,
              longitude: 0,
              zoom: 2,
            },
      };
    }, [
      region.market,
      region.city,
      cityRooms,
    ]);

  const points = useMemo(
    () =>
      region.market
        ? getPulsePoints(
            region.market.id
          )
        : [],
    [region.market]
  );

  const areas = useMemo(
    () =>
      [
        ...new Set(
          cityRooms.map((room) =>
            room.location
              .split(",")[0]
              .trim()
          )
        ),
      ].filter(Boolean),
    [cityRooms]
  );

  const invalid =
    invalidDiscovery(filters);

  const currency =
    activeMarket.currency;

  const filteredRooms =
    useMemo(() => {
      if (invalid) {
        return [];
      }

      const cost = (
        room: LocatedRoom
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

      return cityRooms
        .filter(
          (room) =>
            matchesLocation(
              room.location,
              filters.location
            ) &&

            (
              !hasBudget ||
              (
                room.currency ?? "TRY"
              ) === currency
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
            ) &&

            (
              !area ||
              inBounds(room, area)
            )
        )
        .sort((a, b) => {
          switch (filters.sort) {
            case "price-asc":
              return (
                (a.currency ?? "TRY")
                  .localeCompare(
                    b.currency ?? "TRY"
                  ) ||
                cost(a) - cost(b)
              );

            case "price-desc":
              return (
                (a.currency ?? "TRY")
                  .localeCompare(
                    b.currency ?? "TRY"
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
    }, [
      cityRooms,
      filters,
      invalid,
      area,
      currency,
    ]);

  const visiblePoints = useMemo(
    () =>
      points.filter((point) =>
        layers.includes(point.category)
      ),
    [points, layers]
  );

  const campus = points.find(
    (point) =>
      point.id === campusId &&
      point.category === "campus"
  );

  const selected =
    filteredRooms.find(
      (room) =>
        room.id === selectedRoomId
    );

  function roomTitle(
    room: MapRoom
  ) {
    return room.isDemo &&
      typeof room.id === "number"
      ? localizeRoomTitle(
          locale,
          {
            id: room.id,
            title: room.title,
          }
        )
      : room.title;
  }

  function money(
    amount: number,
    code = "TRY"
  ) {
    try {
      return new Intl.NumberFormat(
        locale,
        {
          style: "currency",
          currency: code,
          maximumFractionDigits: 2,
        }
      ).format(amount);
    } catch {
      return `${code} ${amount}`;
    }
  }

  const label = (
    category: PulseCategory
  ) =>
    category === "social"
      ? c.socialSpace
      : c[category];

  const pointName = (
    point: {
      category: PulseCategory;
      id: string;
    }
  ) =>
    `${c.example} · ${label(
      point.category
    )} ${
      point.id.endsWith("1")
        ? "A"
        : "B"
    }`;

  function clearSelection() {
    setSelectedRoomId(null);
    setSelectedPointId(null);
  }

  function update(
    key: keyof DiscoveryFilters,
    value: string
  ) {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));

    clearSelection();
  }

  function reset() {
    setFilters({
      ...defaultFilters,
    });

    setArea(null);

    clearSelection();
  }

  function selectRoom(
    roomId: number | string
  ) {
    setSelectedPointId(null);
    setSelectedRoomId(roomId);
    setShowRooms(true);
  }

  function selectPoint(
    pointId: string
  ) {
    setSelectedRoomId(null);
    setSelectedPointId(pointId);
  }

  // Haritadaki ilan işaretçisine
  // basıldığında ilan kartını seç.

  function markerSelected(
    roomId: number | string
  ) {
    selectRoom(roomId);

    if (
      window.matchMedia(
        "(min-width:1024px)"
      ).matches
    ) {
      document
        .getElementById(
          `${id}-room-${roomId}`
        )
        ?.scrollIntoView({
          block: "nearest",
          inline: "nearest",
        });
    }
  }

  function focusMap(
    roomId: number | string
  ) {
    selectRoom(roomId);

    if (
      window.matchMedia(
        "(max-width:1023px)"
      ).matches
    ) {
      mapRef.current?.scrollIntoView({
        block: "start",
      });
    }
  }

  function toggleLayer(
    category: PulseCategory
  ) {
    setLayers((old) =>
      old.includes(category)
        ? old.filter(
            (item) =>
              item !== category
          )
        : [...old, category]
    );

    setSelectedPointId(null);

    if (
      category === "campus" &&
      layers.includes(category)
    ) {
      setCampusId("");
    }
  }

  const budgetLabel =
    filters.budgetMode === "total"
      ? t("monthlyTotal")
      : t("rentExcluding");

  return (
    <section
      lang={locale}
      dir={dir}
      className="eld elm"
    >
      <style>
        {discoveryStyles + mapStyles}
      </style>

      <div className="elm-shell">

        {/* Yeni frontend başlık alanı */}

        <header className="eld-head">
          <div>
            <h1>{t("map")}</h1>

            <p>
              {activeMarket.city}

              {" · "}

              {tr
                ? "Yayımlanmış ilanlar"
                : "Published listings"}
            </p>
          </div>

          <div className="elm-map-toolbar">
            <Link
              className="eld-secondary"
              href="/cities"
            >
              {t("region")}
            </Link>

            <Link
              className="eld-secondary"
              href="/rooms"
            >
              <PulseIcon name="list" />

              {c.listView}
            </Link>
          </div>
        </header>

        {/* Bölge ve sıralama filtreleri */}

        <div className="eld-toolbar">
          <DesignSelect
            label={t("location")}
            icon="location"
            value={filters.location}
            // Çoklu seçim: tekrar basınca
            // konum seçimden çıkar.
            multiple
            selectedValues={locationList(
              filters.location
            )}
            placeholder={
              tr
                ? "Tüm konumlar"
                : "All locations"
            }
            options={areas.map((area) => ({
              value: area,
              label: area,
            }))}
            onChange={(value) =>
              update(
                "location",
                toggleLocation(
                  filters.location,
                  value
                )
              )
            }
          />

          <DesignSelect
            label={t("sortBy")}
            icon="wallet"
            value={filters.sort}
            options={[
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
            ]}
            onChange={(value) =>
              update("sort", value)
            }
          />

          <button
            type="button"
            className="eld-secondary"
            onClick={reset}
          >
            {t("resetFilters")}
          </button>
        </div>

        {/* Gelişmiş harita filtreleri */}

        <details className="eld-panel">
          <summary>
            <span>
              {mobileCopy[locale][4]}
            </span>

            <span
              aria-hidden="true"
              className="elm-chevron"
            />
          </summary>

          <div className="eld-fields">
            <DesignSelect
              label={t("quickBudget")}
              icon="wallet"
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
            />

            <DesignSelect
              label={t("furnishing")}
              icon="location"
              value={filters.furnished}
              // Seçili duruma tekrar basmak
              // filtreyi kaldırır.
              placeholder={t("allRooms")}
              options={[
                {
                  value: "yes",
                  label: t("furnished"),
                },
                {
                  value: "no",
                  label: t("unfurnished"),
                },
              ]}
              onChange={(value) =>
                update(
                  "furnished",
                  value ===
                    filters.furnished
                    ? "all"
                    : value
                )
              }
            />

            {(
              [
                "minPrice",
                "maxPrice",
                "minSize",
              ] as const
            ).map((key, i) => (
              <label
                key={key}
                className="eld-field"
                htmlFor={`${id}-${key}`}
              >
                {i === 2
                  ? t("minSize")
                  : `${
                      i === 0
                        ? t("minimum")
                        : t("maximum")
                    } · ${budgetLabel} (${currency})`}

                <input
                  id={`${id}-${key}`}
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={filters[key]}
                  onChange={(event) =>
                    update(
                      key,
                      event.target.value
                    )
                  }
                  aria-invalid={
                    invalid || undefined
                  }
                />
              </label>
            ))}
          </div>
        </details>

        {invalid && (
          <p
            role="alert"
            className="eld-note"
          >
            {t("checkFilters")}
          </p>
        )}

        {roomsLoading && (
          <p
            role="status"
            className="eld-note"
          >
            {tr
              ? "Haritadaki ilanlar yükleniyor..."
              : "Loading map listings..."}
          </p>
        )}

        {roomsError && (
          <div
            role="alert"
            className="eld-empty"
          >
            <h2>
              {tr
                ? "Harita ilanları yüklenemedi."
                : "Unable to load map listings."}
            </h2>

            <p>{roomsError}</p>

            <button
              type="button"
              className="eld-secondary"
              onClick={() =>
                window.location.reload()
              }
            >
              {tr
                ? "Tekrar dene"
                : "Try again"}
            </button>
          </div>
        )}

        {/* İlanlar ve harita */}

        <div className="elm-split">

          {/* Gerçek Supabase ilan kartları */}

          <div className="elm-list">
            <div className="eld-result-head">
              <h2 aria-live="polite">
                {roomsLoading
                  ? "…"
                  : t(
                      filteredRooms.length === 1
                        ? "foundRoom"
                        : "foundRooms",
                      {
                        count:
                          filteredRooms.length,
                      }
                    )}
              </h2>

              {area && (
                <button
                  className="eld-secondary"
                  type="button"
                  onClick={() => {
                    setArea(null);
                    clearSelection();
                  }}
                >
                  {mc[1]}
                </button>
              )}
            </div>

            {filteredRooms.map(
              (room) => (
                <article
                  key={room.id}
                  id={`${id}-room-${room.id}`}
                  className="elm-card"
                  data-selected={
                    selectedRoomId ===
                    room.id
                  }
                >
                  <div className="elm-photo">
                    <Link
                      href={`/rooms/${room.id}`}
                      aria-label={t(
                        "viewRoom",
                        {
                          title:
                            roomTitle(room),
                        }
                      )}
                    >
                      <Image
                        src={room.image}
                        alt={roomTitle(room)}
                        fill
                        unoptimized={
                          room.image.startsWith(
                            "https://"
                          ) ||
                          room.image.startsWith(
                            "http://"
                          )
                        }
                        sizes="(max-width:599px) 40vw,180px"
                        className="object-cover"
                      />
                    </Link>

                    <FavoriteButton
                      roomId={room.id}
                      compact
                      className="elm-favorite"
                    />
                  </div>

                  <div className="elm-card-body">
                    <p className="elm-muted">
                      {room.location}

                      {" · "}

                      <bdi>
                        {localizedNumber(
                          locale,
                          room.size
                        )}{" "}
                        m²
                      </bdi>
                    </p>

                    {room.isDemo && (
                      <p className="elm-muted">
                        {t("sampleListings")}
                      </p>
                    )}

                    <h3>
                      <Link
                        href={`/rooms/${room.id}`}
                      >
                        {roomTitle(room)}
                      </Link>
                    </h3>

                    <p className="elm-muted">
                      {t(
                        room.furnished
                          ? "furnished"
                          : "unfurnished"
                      )}
                    </p>

                    <p>
                      <strong>
                        <bdi>
                          {money(
                            room.price,
                            room.currency
                          )}
                        </bdi>
                      </strong>

                      {" "}

                      <span className="elm-muted">
                        {t("monthRent")}
                      </span>
                    </p>

                    <p className="elm-muted">
                      {t("estimatedTotal")}:

                      {" "}

                      <bdi>
                        {money(
                          room.price +
                            room.utilities,
                          room.currency
                        )}
                      </bdi>
                    </p>

                    {/* Örnek kampüs
                        mesafe hesaplaması */}

                    {campus && (
                      <p className="elm-distance">
                        <PulseIcon name="campus" />

                        <span>
                          <bdi>
                            {straightLineKm(
                              room,
                              campus
                            ).toLocaleString(
                              locale,
                              {
                                maximumFractionDigits: 1,
                              }
                            )}{" "}
                            km
                          </bdi>

                          {" · "}

                          {pointName(campus)}

                          <br />

                          {c.distance}
                        </span>
                      </p>
                    )}

                    <div className="elm-card-actions">
                      <button
                        type="button"
                        className="eld-secondary"
                        aria-pressed={
                          selectedRoomId ===
                          room.id
                        }
                        onClick={() =>
                          focusMap(room.id)
                        }
                      >
                        <PulseIcon
                          name={
                            selectedRoomId === room.id
                              ? "check"
                              : "pin"
                          }
                        />

                        {selectedRoomId ===
                        room.id
                          ? c.selectedMap
                          : c.showMap}
                      </button>

                      <CompareButton
                        roomId={room.id}
                        className="elm-compare"
                      />
                    </div>
                  </div>
                </article>
              )
            )}

            {!roomsLoading &&
              !roomsError &&
              filteredRooms.length === 0 && (
                <div className="eld-empty">
                  <h2>
                    {invalid
                      ? t("checkFilterTitle")
                      : t("noRoomMatch")}
                  </h2>

                  <p>
                    {t("tryOtherFilters")}
                  </p>

                  <button
                    className="eld-primary"
                    type="button"
                    onClick={reset}
                  >
                    {t("resetFilters")}
                  </button>

                  <Link
                    href="/cities"
                    className="eld-secondary"
                  >
                    {t("browseCities")}
                  </Link>
                </div>
              )}
          </div>

          {/* Frontend v2.2 harita paneli */}

          <div
            className="elm-map-side"
            ref={mapRef}
          >
            <div className="elm-map-toolbar">

              {/* Haritada görünen alanı ara */}

              <button
                type="button"
                className="eld-secondary"
                disabled={
                  !viewport ||
                  roomsLoading
                }
                onClick={() => {
                  if (viewport) {
                    setArea(viewport);
                    clearSelection();
                  }
                }}
              >
                <PulseIcon name="pin" />

                {mc[0]}
              </button>

              {/* Mobil harita hareket kontrolü */}

              <button
                className="eld-secondary elm-mobile-gesture"
                type="button"
                aria-pressed={
                  mobileInteractive
                }
                onClick={() =>
                  setMobileInteractive(
                    (value) => !value
                  )
                }
              >
                {
                  gestureCopy[locale][
                    mobileInteractive
                      ? 1
                      : 0
                  ]
                }
              </button>
            </div>

            <div className="elm-map-frame">
              <RoomMap
                rooms={filteredRooms}
                selectedRoomId={
                  selectedRoomId
                }
                onSelectRoom={
                  markerSelected
                }
                market={activeMarket}
                points={visiblePoints}
                selectedPointId={
                  selectedPointId
                }
                onSelectPoint={
                  selectPoint
                }
                showRooms={showRooms}
                mobileInteractive={
                  mobileInteractive
                }
                fitResults={!area}
                onViewportChange={
                  setViewport
                }
              />
            </div>

            {/* Haritada seçili ilan */}

            {selected && (
              <div
                className="elm-selection"
                aria-live="polite"
              >
                <Link
                  href={`/rooms/${selected.id}`}
                >
                  {roomTitle(selected)}
                </Link>

                <strong>
                  <bdi>
                    {money(
                      selected.price,
                      selected.currency
                    )}
                  </bdi>
                </strong>

                <a
                  className="eld-link"
                  href={`#${id}-room-${selected.id}`}
                >
                  {c.listView}
                </a>
              </div>
            )}

            {/* City Pulse katmanları */}

            <details className="eld-panel elm-layers">
              <summary>
                <PulseIcon name="layers" />

                <span>{c.layers}</span>

                <span
                  aria-hidden="true"
                  className="elm-chevron"
                />
              </summary>

              <div className="elm-layer-body">
                <div className="elm-layer-buttons">
                  <button
                    type="button"
                    className="eld-secondary"
                    aria-pressed={showRooms}
                    onClick={() => {
                      setShowRooms(
                        (value) => !value
                      );

                      setSelectedRoomId(null);
                    }}
                  >
                    <PulseIcon name="room" />

                    {t("rooms")}
                  </button>

                  {points.length > 0 &&
                    pulseCategories.map(
                      (category) => (
                        <button
                          key={category.id}
                          className="eld-secondary"
                          type="button"
                          aria-pressed={
                            layers.includes(
                              category.id
                            )
                          }
                          onClick={() =>
                            toggleLayer(
                              category.id
                            )
                          }
                        >
                          <PulseIcon
                            name={category.id}
                          />

                          {label(category.id)}
                        </button>
                      )
                    )}
                </div>

                {points.length > 0 ? (
                  <p className="elm-muted">
                    {c.fictional}
                  </p>
                ) : (
                  <p className="elm-muted">
                    {tr
                      ? "Bu şehir için City Pulse katmanları henüz mevcut değil."
                      : "City Pulse layers are not available for this city yet."}
                  </p>
                )}

                {visiblePoints.length > 0 && (
                  <div className="elm-layer-buttons">
                    {visiblePoints.map(
                      (point) => (
                        <button
                          key={point.id}
                          className="eld-secondary"
                          type="button"
                          aria-pressed={
                            selectedPointId ===
                            point.id
                          }
                          onClick={() =>
                            selectPoint(
                              point.id
                            )
                          }
                        >
                          {pointName(point)}

                          {" · "}

                          {point.area}
                        </button>
                      )
                    )}
                  </div>
                )}

                {/* Kampüs radarı */}

                {points.some(
                  (point) =>
                    point.category === "campus"
                ) && (
                  <>
                    <h3>{c.radar}</h3>

                    <DesignSelect
                      label={c.campus}
                      icon="location"
                      value={campusId}
                      options={[
                        {
                          value: "",
                          label: c.off,
                        },

                        ...points
                          .filter(
                            (point) =>
                              point.category === "campus"
                          )
                          .map(
                            (point) => ({
                              value:
                                point.id,

                              label:
                                pointName(
                                  point
                                ),
                            })
                          ),
                      ]}
                      onChange={(value) => {
                        setCampusId(value);

                        if (value) {
                          setLayers(
                            (old) =>
                              old.includes(
                                "campus"
                              )
                                ? old
                                : [
                                    ...old,
                                    "campus",
                                  ]
                          );

                          selectPoint(value);
                        } else {
                          setSelectedPointId(
                            null
                          );
                        }
                      }}
                    />

                    <p className="elm-muted">
                      {c.distance}
                    </p>
                  </>
                )}
              </div>
            </details>

            <p className="elm-muted">
              {mc[4]}
            </p>

            <p className="elm-muted">
              {tr
                ? "İlan konumları Supabase'den alınır. Gizlilik nedeniyle yaklaşık konumlar gösterilir."
                : "Listing locations are loaded from Supabase. Approximate locations are displayed for privacy."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const mapStyles = `
.elm-shell{
  max-width:1560px;
  margin:auto;
  padding:24px clamp(14px,3vw,40px) 44px;
  min-width:0;
}

.elm-split{
  display:grid;
  grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);
  align-items:start;
  gap:24px;
  margin-top:16px;
  min-width:0;
}

.elm-list,
.elm-map-side{
  min-width:0;
}

.elm-list{
  display:grid;
  gap:12px;
}

.elm-list .eld-result-head{
  margin:0;
  min-height:44px;
}

.elm-list h2{
  font-weight:650;
  font-size:1.1rem;
}

.elm-card{
  display:grid;
  grid-template-columns:minmax(110px,.8fr) minmax(0,1.2fr);
  gap:14px;
  border:1px solid var(--rooma-line);
  background:var(--rooma-surface);
  border-radius:14px;
  padding:12px;
  min-width:0;
  scroll-margin-block-start:110px;
}

.elm-card[data-selected=true]{
  border-color:var(--rooma-link);
  box-shadow:inset 0 0 0 1px var(--rooma-link);
}

.elm-photo{
  position:relative;
  align-self:start;
  aspect-ratio:4/3;
  min-width:0;
  border-radius:10px;
  background:var(--rooma-raised);
  isolation:isolate;
}

.elm-photo>a{
  position:absolute;
  inset:0;
  overflow:hidden;
  border-radius:10px;
}

.elm-favorite{
  position:absolute;
  inset-block-start:5px;
  inset-inline-end:5px;
  z-index:1;
}

.elm-favorite button{
  width:44px!important;
  min-width:44px;
  padding:0!important;
  border-radius:50%!important;
}

.elm-card-body{
  display:grid;
  align-content:start;
  gap:6px;
  min-width:0;
  overflow-wrap:anywhere;
}

.elm-card-body p{
  margin:0;
}

.elm-card-body h3{
  font-size:1rem;
  font-weight:650;
  line-height:1.4;
  margin:0;
}

.elm-card-body h3 a:hover{
  text-decoration:underline;
}

.elm-muted{
  color:var(--rooma-muted);
  font-size:.8rem;
  line-height:1.5;
  margin:4px 0;
}

.elm-card-actions{
  display:flex;
  flex-wrap:wrap;
  gap:6px;
  align-items:start;
  margin-top:4px;
}

.elm-card-actions .eld-secondary{
  font-size:.8rem;
  padding:8px 10px;
}

.elm-compare button{
  border-radius:10px!important;
  min-height:44px;
  font-size:.8rem;
}

.elm-compare{
  max-width:100%;
}

.elm-distance{
  display:flex;
  gap:6px;
  font-size:.78rem;
  color:var(--rooma-muted);
  line-height:1.45;
}

.elm-distance svg{
  flex:none;
}

.elm-map-side{
  position:sticky;
  top:96px;
  display:grid;
  gap:10px;
  scroll-margin-block-start:100px;
}

.elm-map-toolbar{
  display:flex;
  flex-wrap:wrap;
  gap:8px;
}

.elm-map-toolbar button:disabled{
  opacity:.55;
  cursor:not-allowed;
}

.elm-mobile-gesture{
  display:none!important;
}

.elm-map-frame{
  height:clamp(360px,58dvh,650px);
  position:relative;
  isolation:isolate;
  overflow:hidden;
  border:1px solid var(--rooma-line);
  border-radius:14px;
  background:var(--rooma-raised);
}

.elm-map-frame .leaflet-container{
  height:100%;
  width:100%;
  background:var(--rooma-raised);
  font-family:inherit;
}

.elm-loading{
  height:100%;
  display:grid;
  place-items:center;
  font-size:.875rem;
  color:var(--rooma-muted);
}

.elm-selection{
  display:flex;
  gap:8px;
  align-items:center;
  flex-wrap:wrap;
  padding:10px 12px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-surface);
  font-size:.875rem;
}

.elm-selection>a:first-child{
  flex:1;
  min-width:0;
  font-weight:600;
  overflow-wrap:anywhere;
}

.elm-selection>a:hover{
  text-decoration:underline;
}

.elm-layers{
  margin:0!important;
}

.elm-layer-body{
  display:grid;
  gap:10px;
  border-top:1px solid var(--rooma-line);
  padding:12px;
}

.elm-layer-body h3{
  font-weight:650;
  margin:0;
}

.elm-layer-buttons{
  display:flex;
  gap:6px;
  flex-wrap:wrap;
}

.elm-layer-buttons .eld-secondary{
  font-size:.8rem;
  padding:8px 10px;
}

.elm [aria-pressed=true].eld-secondary{
  border-color:var(--rooma-link);
  background:var(--rooma-soft);
  color:var(--rooma-ink);
}

.elm-chevron{
  flex:none!important;
  width:8px;
  height:8px;
  border-inline-end:1.5px solid currentColor;
  border-block-end:1.5px solid currentColor;
  transform:rotate(45deg);
  margin-inline:6px;
}

.elm details[open] .elm-chevron{
  transform:rotate(225deg);
}

.elm-map-frame .elm-price-pin{
  box-sizing:border-box;
  display:grid;
  place-items:center;
  width:100%;
  height:100%;
  background:#fff;
  color:#242424;
  border:1px solid #777;
  border-radius:18px;
  font-size:13px;
  font-weight:700;
  box-shadow:0 2px 7px #0003;
  white-space:nowrap;
}

.elm-map-frame .elm-price-pin[data-selected=true]{
  background:#242424;
  color:#fff;
  border-color:#242424;
  box-shadow:0 0 0 2px #C8E66B,0 2px 7px #0003;
}

.elm-map-frame .leaflet-popup-content-wrapper,
.elm-map-frame .leaflet-popup-tip{
  background:var(--rooma-surface);
  color:var(--rooma-ink);
}

.elm-map-frame .leaflet-popup-content{
  color:var(--rooma-ink);
  overflow-wrap:anywhere;
}

.elm-map-frame .leaflet-popup-content a.elm-popup-link{
  display:block;
  background:var(--rooma-lime);
  color:var(--rooma-on-accent);
  padding:10px;
  text-align:center;
  border-radius:8px;
  font-weight:650;
  text-decoration:none;
}

.elm-map-frame .leaflet-popup-close-button{
  color:var(--rooma-ink);
}

.elm-map-warning{
  position:absolute;
  z-index:500;
  inset-inline:8px;
  bottom:26px;
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:6px;
  padding:8px 10px;
  border:1px solid var(--rooma-line);
  border-radius:10px;
  background:var(--rooma-surface);
  color:var(--rooma-ink);
  font-size:.8rem;
}

.elm-map-warning button{
  min-height:44px;
}

@media(max-width:1023px){
  .elm-split{
    grid-template-columns:minmax(0,1fr);
  }

  .elm-map-side{
    position:static;
    grid-row:1;
    scroll-margin-block-start:85px;
  }

  .elm-mobile-gesture{
    display:inline-flex!important;
  }

  .elm-map-frame{
    height:clamp(300px,46dvh,460px);
  }

  .elm-map-frame .rooma-map-passive.leaflet-container{
    touch-action:pan-y pinch-zoom!important;
  }

  .elm-card{
    scroll-margin-block-start:85px;
  }
}

@media(max-width:420px){
  .elm-card{
    grid-template-columns:minmax(94px,.75fr) minmax(0,1.25fr);
    gap:10px;
    padding:10px;
  }

  .elm-card-actions{
    display:grid;
    justify-items:start;
  }

  .elm-map-frame{
    height:320px;
  }
}
`;
