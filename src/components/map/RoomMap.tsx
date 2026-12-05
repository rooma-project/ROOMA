"use client";
import { localizeRoomTitle, localizedNumber } from "@/lib/sampleContentCopy";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";

import { useEffect } from "react";
import Link from "next/link";
import { divIcon, latLngBounds } from "leaflet";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";

import type { MapRoom } from "@/data/mapRooms";
import { formatPrice } from "@/lib/formatPrice";
import { pulseCategories, pulseIconPaths, type PulsePoint } from "@/lib/cityPulse";
import { sampleMarket, mapCenter, type Market } from "@/lib/markets";

interface RoomMapProps {
  rooms: MapRoom[];
  selectedRoomId: number | string | null;
  onSelectRoom: (id: number | string) => void;
  market?: Market;
  points?: readonly PulsePoint[];
  selectedPointId?: string | null;
  onSelectPoint?: (id: string) => void;
  showRooms?: boolean;
  mobileInteractive?: boolean;
}

function MapFocus({
  room,
  rooms,
  point,
  market,
}: {
  point?: PulsePoint;
  market: Market;
  room: MapRoom | undefined;
  rooms: MapRoom[];
}) {
  const map = useMap();

  useEffect(() => {
    map.stop();

    const target = point ?? room;
    if (target) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        map.setView([target.latitude, target.longitude], Math.max(map.getZoom(), 14), { animate: false });
      } else {
        map.flyTo([target.latitude, target.longitude], Math.max(map.getZoom(), 14), { duration: 0.8 });
      }
      return;
    }

    if (rooms.length > 0) {
      const bounds = latLngBounds(rooms.map((item) => [item.latitude, item.longitude]));
      map.fitBounds(bounds, { padding: [55, 35], maxZoom: 14, animate: false });
    } else {
      map.setView(mapCenter(market), market.map.zoom, { animate: false });
    }
  }, [map, room, rooms, point, market]);

  return null;
}

function MapGestures({ enabled }: { enabled: boolean }) {
  const map = useMap();
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1023px)");
    const sync = () => {
      if (mobile.matches && !enabled) { map.dragging.disable(); map.touchZoom.disable(); }
      else { map.dragging.enable(); map.touchZoom.enable(); }
    };
    sync();
    mobile.addEventListener("change", sync);
    return () => mobile.removeEventListener("change", sync);
  }, [map, enabled]);
  return null;
}

function markerSvg(name: "room" | PulsePoint["category"], size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="${pulseIconPaths[name]}"/></svg>`;
}

function createPriceIcon(
  price: number,
  selected: boolean,
  currency = "TRY"
) {
  return divIcon({
    className: "",
    html: `
      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        box-sizing: border-box;
        width: 116px;
        height: 36px;
        border-radius: 24px;
        background: ${selected ? "#202820" : "#D4F65A"};
        color: ${selected ? "#FFFFFF" : "#202820"};
        border: 2px solid #202820;
        font-size: 14px;
        font-weight: 800;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(0,0,0,0.18);
      ">
        ${markerSvg("room", 15)} ${currency === "TRY" ? formatPrice(price) : `${currency} ${price}` }
      </div>
    `,
    iconSize: [116, 36],
    iconAnchor: [58, 18],
    popupAnchor: [0, -20],
  });
}

export default function RoomMap({
  rooms,
  selectedRoomId,
  onSelectRoom,
  market = sampleMarket,
  points = [],
  selectedPointId = null,
  onSelectPoint,
  showRooms = true,
  mobileInteractive = false,
}: RoomMapProps) {
  const { locale, t, arrow } = useLanguage();
  const c = exploreCopy[locale];
  const pointName = (p: PulsePoint) => `${c.example} · ${p.category === "social" ? c.socialSpace : c[p.category]} ${p.id.endsWith("1") ? "A" : "B"}`;
  const roomTitle = (room: MapRoom) => localizeRoomTitle(locale, {
    id: typeof room.id === "number" ? room.id : -1, title: room.title,
  });
  const roomPrice = (room: MapRoom) =>
    room.currency && room.currency !== "TRY"
      ? `${room.currency} ${room.price}`
      : formatPrice(room.price);
  const selectedRoom = rooms.find(
    (room) => room.id === selectedRoomId
  );

  const selectedPoint = points.find(point => point.id === selectedPointId);

  return (
    <MapContainer
      center={mapCenter(market)}
      zoom={market.map.zoom}
      scrollWheelZoom={false}
      className={`z-0 h-full w-full ${mobileInteractive ? "" : "rooma-map-passive"}`}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />

      <MapGestures enabled={mobileInteractive}/>
      <MapFocus room={showRooms ? selectedRoom : undefined} rooms={rooms} point={selectedPoint} market={market} />

      {showRooms && rooms.map((room) => (
        <Marker
          key={room.id}
          position={[room.latitude, room.longitude]}
          icon={createPriceIcon(
            room.price,
            selectedRoomId === room.id,
            room.currency
          )}
          title={`${roomTitle(room)} - ${roomPrice(room)}`} alt={`${roomTitle(room)} - ${roomPrice(room)}`}
          eventHandlers={{
            click: () => onSelectRoom(room.id),
          }}
        >
          <Popup>
            <div className="min-w-[180px] py-2">
              <p className="text-xs text-muted">
                {room.isDemo ? t("sampleListing") : t("rooms")}
              </p>

              <h3 className="text-lg font-bold">
                {roomTitle(room)}
              </h3>

              <p className="text-sm text-muted">
                {room.location} · {localizedNumber(locale, room.size)} m²
              </p>

              <p className="text-xl font-black">
                {roomPrice(room)} {t("monthRent")}
              </p>

              <Link
                href={`/rooms/${room.id}`}
                className="block rounded-full bg-[#D4F65A] px-4 py-3 text-center font-bold"
                style={{ color: "#202820" }}
              >
                {t("exploreSpace")} {arrow}
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
      {points.map(point => {
        const category = pulseCategories.find(item => item.id === point.category)!;
        return <Marker key={point.id} position={[point.latitude, point.longitude]}
          title={`${pointName(point)} — ${c.fictional}`} alt={`${pointName(point)} — ${c.fictional}`}
          icon={divIcon({ className: "", iconSize: [40,40], iconAnchor: [20,20], popupAnchor: [0,-20], html: `<div style="box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;border:${selectedPointId === point.id ? "3" : "1.5"}px solid #202820;background:${category.color};color:#202820;font-weight:800;box-shadow:0 3px 12px #20282033;">${markerSvg(point.category, 20)}</div>` })}
          eventHandlers={{click: () => onSelectPoint?.(point.id)}}>
          <Popup><strong>{pointName(point)}</strong><p>{point.area} · {category.id === "social" ? c.socialSpace : c[category.id]}</p><p>{c.fictional}</p></Popup>
        </Marker>;
      })}
    </MapContainer>
  );
}
