
"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import {
  map as createMap,
  tileLayer,
  marker,
  layerGroup,
  divIcon,
  latLngBounds,
  type Map as LeafletMap,
  type Marker as LeafletMarker,
  type TileLayer as LeafletTileLayer,
} from "leaflet";

import type { MapRoom } from "@/data/mapRooms";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";
import { mapCopy } from "@/lib/mapCopy";

import {
  localizeRoomTitle,
  localizedNumber,
  localizedPrice,
} from "@/lib/sampleContentCopy";

import {
  pulseCategories,
  pulseIconPaths,
  type PulsePoint,
} from "@/lib/cityPulse";

import {
  sampleMarket,
  mapCenter,
  type Market,
} from "@/lib/markets";

export type ViewportBounds = {
  north: number;
  south: number;
  west: number;
  east: number;
};

type RoomId = number | string;

interface RoomMapProps {
  rooms: MapRoom[];

  selectedRoomId: RoomId | null;

  onSelectRoom: (id: RoomId) => void;

  market?: Market;

  points?: readonly PulsePoint[];

  selectedPointId?: string | null;

  onSelectPoint?: (id: string) => void;

  showRooms?: boolean;

  mobileInteractive?: boolean;

  fitResults?: boolean;

  onViewportChange?: (
    bounds: ViewportBounds
  ) => void;
}

const EMPTY_POINTS: readonly PulsePoint[] =
  [];

// Örnek ilan başlıklarını yerelleştir.
// Gerçek ilanların başlıklarını değiştirme.

function roomTitle(
  locale: Parameters<
    typeof localizeRoomTitle
  >[0],

  room: MapRoom
) {
  if (
    room.isDemo &&
    typeof room.id === "number"
  ) {
    return localizeRoomTitle(locale, {
      id: room.id,
      title: room.title,
    });
  }

  return room.title;
}

// Gerçek ilan para birimini kullan.

function roomPrice(
  locale: Parameters<
    typeof localizedPrice
  >[0],

  room: MapRoom
) {
  const currency =
    room.currency ?? "TRY";

  if (currency === "TRY") {
    return localizedPrice(
      locale,
      room.price
    );
  }

  try {
    return new Intl.NumberFormat(
      locale,
      {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }
    ).format(room.price);
  } catch {
    return `${currency} ${localizedNumber(
      locale,
      room.price
    )}`;
  }
}

// Frontend v2.2 fiyat işaretçisi.

function priceIcon(
  price: string,
  selected: boolean
) {
  const node =
    document.createElement("div");

  node.className =
    "elm-price-pin";

  node.dataset.selected =
    String(selected);

  node.textContent = price;

  const width = Math.max(
    106,
    Math.min(
      190,
      price.length * 8 + 20
    )
  );

  return divIcon({
    className: "",
    html: node,

    iconSize: [width, 34],

    iconAnchor: [
      width / 2,
      17,
    ],

    popupAnchor: [0, -18],
  });
}

// City Pulse örnek konum işaretçileri.

function pointIcon(
  point: PulsePoint,
  selected: boolean
) {
  const category =
    pulseCategories.find(
      (item) =>
        item.id === point.category
    );

  const node =
    document.createElement("div");

  Object.assign(node.style, {
    boxSizing: "border-box",

    width: "40px",

    height: "40px",

    display: "grid",

    placeItems: "center",

    borderRadius: "50%",

    border: `${
      selected ? 3 : 1.5
    }px solid #242424`,

    background:
      category?.color ?? "#C8E66B",

    color: "#242424",

    boxShadow:
      "0 3px 12px #24242433",
  });

  const svg =
    document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg"
    );

  const attributes = {
    width: "20",
    height: "20",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.8",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  };

  for (
    const [name, value]
    of Object.entries(attributes)
  ) {
    svg.setAttribute(
      name,
      value
    );
  }

  const path =
    document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path"
    );

  path.setAttribute(
    "d",
    pulseIconPaths[point.category]
  );

  svg.append(path);
  node.append(svg);

  return divIcon({
    className: "",

    html: node,

    iconSize: [40, 40],

    iconAnchor: [20, 20],

    popupAnchor: [0, -20],
  });
}

// Kullanıcı tarafından oluşturulan ilan
// metinlerini güvenli şekilde göster.

function addText(
  parent: HTMLElement,
  tag: string,
  text: string,
  className = ""
) {
  const node =
    document.createElement(tag);

  node.textContent = text;

  node.className = className;

  parent.append(node);

  return node;
}

function validLocation(
  point: {
    latitude: number;
    longitude: number;
  }
) {
  return (
    Number.isFinite(
      point.latitude
    ) &&

    Number.isFinite(
      point.longitude
    ) &&

    point.latitude >= -90 &&

    point.latitude <= 90 &&

    point.longitude >= -180 &&

    point.longitude <= 180
  );
}

export default function RoomMap({
  rooms,

  selectedRoomId,

  onSelectRoom,

  market = sampleMarket,

  points = EMPTY_POINTS,

  selectedPointId = null,

  onSelectPoint,

  showRooms = true,

  mobileInteractive = false,

  fitResults = true,

  onViewportChange,
}: RoomMapProps) {
  const { locale, t, arrow } =
    useLanguage();

  const c = exploreCopy[locale];

  const mc = mapCopy[locale];

  const router = useRouter();

  const host =
    useRef<HTMLDivElement>(null);

  const mapRef =
    useRef<LeafletMap | null>(
      null
    );

  const tileRef =
    useRef<LeafletTileLayer | null>(
      null
    );

  // Hem sayısal örnek ilan ID'lerini
  // hem de Supabase UUID'lerini destekle.

  const roomMarkers = useRef(
    new Map<
      RoomId,
      LeafletMarker
    >()
  );

  const pointMarkers = useRef(
    new Map<
      string,
      LeafletMarker
    >()
  );

  const callbacks = useRef({
    onSelectRoom,
    onSelectPoint,
    onViewportChange,
  });

  const [tileFailed, setTileFailed] =
    useState(false);

  const sampleListingLabel =
    t("sampleListing");

  const realListingLabel =
    t("rooms");

  const rentLabel =
    t("monthRent");

  const linkLabel =
    `${t("exploreSpace")} ${arrow}`;

  // En güncel olay fonksiyonlarını
  // Leaflet haritasına aktar.

  useEffect(() => {
    callbacks.current = {
      onSelectRoom,
      onSelectPoint,
      onViewportChange,
    };
  }, [
    onSelectRoom,
    onSelectPoint,
    onViewportChange,
  ]);

  // Frontend v2.2 Leaflet yaşam döngüsü.
  // React Strict Mode ile uyumlu kurulum
  // ve temizleme işlemleri.

  useEffect(() => {
    if (!host.current) {
      return;
    }

    const node =
      document.createElement("div");

    node.className =
      "z-0 h-full w-full";

    node.style.width = "100%";

    node.style.height = "100%";

    host.current.append(node);

    const map = createMap(
      node,
      {
        center: mapCenter(market),

        zoom: market.map.zoom,

        scrollWheelZoom: false,
      }
    );

    mapRef.current = map;

    let active = true;

    let frame = 0;

    let failed = false;

    const tiles = tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',

        maxZoom: 19,
      }
    );

    const loading = () => {
      failed = false;
    };

    const error = () => {
      failed = true;

      if (active) {
        setTileFailed(true);
      }
    };

    const loaded = () => {
      if (
        active &&
        !failed
      ) {
        setTileFailed(false);
      }
    };

    tiles
      .on("loading", loading)
      .on("tileerror", error)
      .on("load", loaded);

    tiles.addTo(map);

    tileRef.current = tiles;

    // Haritada görünen alanın
    // sınırlarını MapExplorer'a gönder.

    function publish() {
      if (!active) {
        return;
      }

      const bounds =
        map.getBounds();

      callbacks.current
        .onViewportChange?.({
          north:
            bounds.getNorth(),

          south:
            bounds.getSouth(),

          west:
            bounds.getWest(),

          east:
            bounds.getEast(),
        });
    }

    map.on(
      "moveend resize",
      publish
    );

    publish();

    const observer =
      typeof ResizeObserver ===
      "undefined"
        ? null
        : new ResizeObserver(
            () => {
              if (!active) {
                return;
              }

              cancelAnimationFrame(
                frame
              );

              frame =
                requestAnimationFrame(
                  () => {
                    if (active) {
                      map.invalidateSize({
                        pan: false,

                        animate: false,
                      });
                    }
                  }
                );
            }
          );

    observer?.observe(node);

    // Harita kapatıldığında bütün
    // Leaflet kaynaklarını temizle.

    return () => {
      active = false;

      observer?.disconnect();

      cancelAnimationFrame(
        frame
      );

      map.off(
        "moveend resize",
        publish
      );

      tiles
        .off("loading", loading)
        .off("tileerror", error)
        .off("load", loaded);

      if (
        mapRef.current === map
      ) {
        mapRef.current = null;

        tileRef.current = null;

        roomMarkers.current.clear();

        pointMarkers.current.clear();
      }

      map.remove();

      node.remove();
    };
  }, [market]);

  // Mobil cihazlarda harita hareketleri.

  useEffect(() => {
    const map =
      mapRef.current;

    if (!map) {
      return;
    }

    const media =
      window.matchMedia(
        "(max-width: 1023px)"
      );

    const sync = () => {
      if (
        mapRef.current !== map
      ) {
        return;
      }

      const passive =
        media.matches &&
        !mobileInteractive;

      map
        .getContainer()
        .classList.toggle(
          "rooma-map-passive",
          !mobileInteractive
        );

      if (passive) {
        map.dragging.disable();

        map.touchZoom.disable();
      } else {
        map.dragging.enable();

        map.touchZoom.enable();
      }
    };

    sync();

    media.addEventListener(
      "change",
      sync
    );

    return () => {
      media.removeEventListener(
        "change",
        sync
      );
    };
  }, [
    market,
    mobileInteractive,
  ]);

  // Supabase ilanlarının gerçek
  // koordinatlarından fiyat işaretçileri üret.

  useEffect(() => {
    const map =
      mapRef.current;

    if (
      !map ||
      !showRooms
    ) {
      return;
    }

    const group =
      layerGroup().addTo(map);

    const markers =
      new Map<
        RoomId,
        LeafletMarker
      >();

    for (const room of rooms) {
      if (
        !validLocation(room)
      ) {
        continue;
      }

      const title =
        roomTitle(locale, room);

      const price =
        roomPrice(locale, room);

      const pin = marker(
        [
          room.latitude,

          room.longitude,
        ],

        {
          icon: priceIcon(
            price,
            false
          ),

          title:
            `${title} - ${price}`,

          alt:
            `${title} - ${price}`,
        }
      );

      // İlan bilgi penceresi.

      const popup =
        document.createElement(
          "div"
        );

      popup.className =
        "min-w-[180px] py-2";

      addText(
        popup,

        "p",

        room.isDemo
          ? sampleListingLabel
          : realListingLabel,

        "text-xs text-muted"
      );

      addText(
        popup,

        "h3",

        title,

        "text-lg font-bold"
      );

      addText(
        popup,

        "p",

        `${room.location} · ${localizedNumber(
          locale,
          room.size
        )} m²`,

        "text-sm text-muted"
      );

      addText(
        popup,

        "p",

        `${price} ${rentLabel}`,

        "text-base font-semibold"
      );

      // Gerçek UUID ile ilan
      // detay sayfasına yönlendir.

      const href =
        `/rooms/${encodeURIComponent(
          String(room.id)
        )}`;

      const link =
        document.createElement(
          "a"
        );

      link.href = href;

      link.className =
        "elm-popup-link";

      link.textContent =
        linkLabel;

      link.addEventListener(
        "click",

        (event) => {
          if (
            event.button === 0 &&

            !event.metaKey &&

            !event.ctrlKey &&

            !event.shiftKey &&

            !event.altKey &&

            !event.defaultPrevented
          ) {
            event.preventDefault();

            router.push(href);
          }
        }
      );

      popup.append(link);

      pin.bindPopup(popup);

      pin.on(
        "click",

        () =>
          callbacks.current
            .onSelectRoom(room.id)
      );

      pin.addTo(group);

      markers.set(
        room.id,
        pin
      );
    }

    roomMarkers.current =
      markers;

    return () => {
      if (
        mapRef.current === map
      ) {
        group.remove();
      }

      if (
        roomMarkers.current ===
        markers
      ) {
        roomMarkers.current =
          new Map();
      }
    };
  }, [
    market,
    rooms,
    showRooms,
    locale,
    sampleListingLabel,
    realListingLabel,
    rentLabel,
    linkLabel,
    router,
  ]);

  // Frontend v2.2 City Pulse katmanları.

  useEffect(() => {
    const map =
      mapRef.current;

    if (!map) {
      return;
    }

    const group =
      layerGroup().addTo(map);

    const markers =
      new Map<
        string,
        LeafletMarker
      >();

    for (const point of points) {
      if (
        !validLocation(point)
      ) {
        continue;
      }

      const category =
        point.category === "social"
          ? c.socialSpace
          : c[point.category];

      const name =
        `${c.example} · ${category} ${
          point.id.endsWith("1")
            ? "A"
            : "B"
        }`;

      const pin = marker(
        [
          point.latitude,
          point.longitude,
        ],

        {
          icon: pointIcon(
            point,
            false
          ),

          title:
            `${name} — ${c.fictional}`,

          alt:
            `${name} — ${c.fictional}`,
        }
      );

      const popup =
        document.createElement(
          "div"
        );

      addText(
        popup,
        "strong",
        name
      );

      addText(
        popup,
        "p",
        `${point.area} · ${category}`
      );

      addText(
        popup,
        "p",
        c.fictional
      );

      pin.bindPopup(popup);

      pin.on(
        "click",

        () =>
          callbacks.current
            .onSelectPoint?.(
              point.id
            )
      );

      pin.addTo(group);

      markers.set(
        point.id,
        pin
      );
    }

    pointMarkers.current =
      markers;

    return () => {
      if (
        mapRef.current === map
      ) {
        group.remove();
      }

      if (
        pointMarkers.current ===
        markers
      ) {
        pointMarkers.current =
          new Map();
      }
    };
  }, [
    market,
    points,
    c,
  ]);

  // Seçilen ilan işaretçisinin
  // görünümünü haritayı yeniden
  // oluşturmadan güncelle.

  useEffect(() => {
    for (const room of rooms) {
      const pin =
        roomMarkers.current.get(
          room.id
        );

      pin?.setIcon(
        priceIcon(
          roomPrice(
            locale,
            room
          ),

          room.id ===
            selectedRoomId
        )
      );

      pin?.setZIndexOffset(
        room.id ===
          selectedRoomId
          ? 1000
          : 0
      );
    }
  }, [
    market,
    rooms,
    showRooms,
    locale,
    selectedRoomId,
    sampleListingLabel,
    realListingLabel,
    rentLabel,
    linkLabel,
    router,
  ]);

  // Seçilen City Pulse
  // işaretçisini güncelle.

  useEffect(() => {
    for (const point of points) {
      pointMarkers.current
        .get(point.id)
        ?.setIcon(
          pointIcon(
            point,

            point.id ===
              selectedPointId
          )
        );
    }
  }, [
    market,
    points,
    c,
    selectedPointId,
  ]);

  // Seçili ilana veya konuma odaklan.
  // Filtre sonuçlarına göre harita
  // sınırlarını otomatik ayarla.

  useEffect(() => {
    const map =
      mapRef.current;

    if (!map) {
      return;
    }

    const target =
      points.find(
        (point) =>
          point.id ===
          selectedPointId
      ) ??

      (
        showRooms

          ? rooms.find(
              (room) =>
                room.id ===
                selectedRoomId
            )

          : undefined
      );

    if (
      target &&
      validLocation(target)
    ) {
      map.setView(
        [
          target.latitude,

          target.longitude,
        ],

        Math.max(
          map.getZoom(),
          14
        ),

        {
          animate: false,
        }
      );

      return;
    }

    // Kullanıcı "bu alanı ara"
    // işlemini yaptıysa mevcut
    // harita konumunu koru.

    if (!fitResults) {
      return;
    }

    const validRooms =
      rooms.filter(
        validLocation
      );

    if (validRooms.length) {
      map.fitBounds(
        latLngBounds(
          validRooms.map(
            (room): [
              number,
              number,
            ] => [
              room.latitude,

              room.longitude,
            ]
          )
        ),

        {
          padding: [55, 35],

          maxZoom: 14,

          animate: false,
        }
      );
    } else {
      map.setView(
        mapCenter(market),

        market.map.zoom,

        {
          animate: false,
        }
      );
    }
  }, [
    market,
    rooms,
    points,
    selectedRoomId,
    selectedPointId,
    showRooms,
    fitResults,
  ]);

  return (
    <>
      <div
        ref={host}
        className="h-full w-full"
      />

      {/* Harita görselleri yüklenemezse
          yeniden yükleme seçeneği göster. */}

      {tileFailed && (
        <div
          className="elm-map-warning"
          role="status"
        >
          <span>
            {mc[2]}
          </span>

          <button
            type="button"

            className="eld-secondary"

            onClick={() => {
              setTileFailed(false);

              tileRef.current
                ?.redraw();
            }}
          >
            {mc[3]}
          </button>
        </div>
      )}
    </>
  );
}
