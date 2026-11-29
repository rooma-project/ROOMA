"use client";

import { useEffect, useRef, useState } from "react";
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
import { localizeRoomTitle, localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";
import { pulseCategories, pulseIconPaths, type PulsePoint } from "@/lib/cityPulse";
import { sampleMarket, mapCenter, type Market } from "@/lib/markets";

export type ViewportBounds = { north: number; south: number; west: number; east: number };

interface RoomMapProps {
  rooms: MapRoom[];
  selectedRoomId: number | null;
  onSelectRoom: (id: number) => void;
  market?: Market;
  points?: readonly PulsePoint[];
  selectedPointId?: string | null;
  onSelectPoint?: (id: string) => void;
  showRooms?: boolean;
  mobileInteractive?: boolean;
  fitResults?: boolean;
  onViewportChange?: (bounds: ViewportBounds) => void;
}

const EMPTY_POINTS: readonly PulsePoint[] = [];

function priceIcon(price: string, selected: boolean) {
  const node = document.createElement("div");
  node.className = "elm-price-pin";
  node.dataset.selected = String(selected);
  node.textContent = price;
  return divIcon({ className: "", html: node, iconSize: [106, 34], iconAnchor: [53, 17], popupAnchor: [0, -18] });
}

function pointIcon(point: PulsePoint, selected: boolean) {
  const category = pulseCategories.find(item => item.id === point.category)!;
  const node = document.createElement("div");
  Object.assign(node.style, {
    boxSizing: "border-box", width: "40px", height: "40px", display: "grid",
    placeItems: "center", borderRadius: "50%", border: `${selected ? 3 : 1.5}px solid #242424`,
    background: category.color, color: "#242424", boxShadow: "0 3px 12px #24242433",
  });
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, value] of Object.entries({ width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(name, value);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pulseIconPaths[point.category]);
  svg.append(path);
  node.append(svg);
  return divIcon({ className: "", html: node, iconSize: [40, 40], iconAnchor: [20, 20], popupAnchor: [0, -20] });
}

function addText(parent: HTMLElement, tag: string, text: string, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  parent.append(node);
  return node;
}

/** Leaflet owns a fresh DOM child and all of its layers for each effect lifetime.
 * React never reuses a removed Leaflet instance after a route hide or remount. */
export default function RoomMap({
  rooms, selectedRoomId, onSelectRoom, market = sampleMarket,
  points = EMPTY_POINTS, selectedPointId = null, onSelectPoint,
  showRooms = true, mobileInteractive = false, fitResults = true, onViewportChange,
}: RoomMapProps) {
  const { locale, t, arrow } = useLanguage();
  const c = exploreCopy[locale];
  const mc = mapCopy[locale];
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileRef = useRef<LeafletTileLayer | null>(null);
  const roomMarkers = useRef(new Map<number, LeafletMarker>());
  const pointMarkers = useRef(new Map<string, LeafletMarker>());
  const callbacks = useRef({ onSelectRoom, onSelectPoint, onViewportChange });
  const [tileFailed, setTileFailed] = useState(false);
  const listingLabel = t("sampleListing");
  const rentLabel = t("monthRent");
  const linkLabel = `${t("exploreSpace")} ${arrow}`;

  useEffect(() => {
    callbacks.current = { onSelectRoom, onSelectPoint, onViewportChange };
  }, [onSelectRoom, onSelectPoint, onViewportChange]);

  // Setup and disposal are paired in the same effect, including Strict Mode replay.
  useEffect(() => {
    if (!host.current) return;
    const node = document.createElement("div");
    node.className = "z-0 h-full w-full";
    node.style.width = "100%";
    node.style.height = "100%";
    host.current.append(node);
    const map = createMap(node, { center: mapCenter(market), zoom: market.map.zoom, scrollWheelZoom: false });
    mapRef.current = map;
    let active = true;
    let frame = 0;
    let failed = false;
    const tiles = tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });
    const loading = () => { failed = false; };
    const error = () => { failed = true; if (active) setTileFailed(true); };
    const loaded = () => { if (active && !failed) setTileFailed(false); };
    tiles.on("loading", loading).on("tileerror", error).on("load", loaded);
    tiles.addTo(map);
    tileRef.current = tiles;
    function publish() {
      if (!active) return;
      const b = map.getBounds();
      callbacks.current.onViewportChange?.({ north: b.getNorth(), south: b.getSouth(), west: b.getWest(), east: b.getEast() });
    }
    map.on("moveend resize", publish);
    publish();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { if (active) map.invalidateSize({ pan: false, animate: false }); });
    });
    observer?.observe(node);
    return () => {
      active = false;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      map.off("moveend resize", publish);
      tiles.off("loading", loading).off("tileerror", error).off("load", loaded);
      if (mapRef.current === map) {
        mapRef.current = null;
        tileRef.current = null;
        roomMarkers.current.clear();
        pointMarkers.current.clear();
      }
      map.remove();
      node.remove();
    };
  }, [market]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const media = window.matchMedia("(max-width: 1023px)");
    const sync = () => {
      if (mapRef.current !== map) return;
      const passive = media.matches && !mobileInteractive;
      map.getContainer().classList.toggle("rooma-map-passive", !mobileInteractive);
      if (passive) { map.dragging.disable(); map.touchZoom.disable(); }
      else { map.dragging.enable(); map.touchZoom.enable(); }
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [market, mobileInteractive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !showRooms) return;
    const group = layerGroup().addTo(map);
    const markers = new Map<number, LeafletMarker>();
    for (const room of rooms) {
      const title = localizeRoomTitle(locale, room);
      const price = localizedPrice(locale, room.price);
      const pin = marker([room.latitude, room.longitude], {
        icon: priceIcon(price, false), title: `${title} - ${price}`, alt: `${title} - ${price}`,
      });
      const popup = document.createElement("div");
      popup.className = "min-w-[180px] py-2";
      addText(popup, "p", listingLabel, "text-xs text-muted");
      addText(popup, "h3", title, "text-lg font-bold");
      addText(popup, "p", `${room.location} · ${localizedNumber(locale, room.size)} m²`, "text-sm text-muted");
      addText(popup, "p", `${price} ${rentLabel}`, "text-base font-semibold");
      const link = document.createElement("a");
      link.href = `/rooms/${room.id}`;
      link.className = "elm-popup-link";
      link.textContent = linkLabel;
      link.addEventListener("click", event => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.defaultPrevented) {
          event.preventDefault();
          router.push(`/rooms/${room.id}`);
        }
      });
      popup.append(link);
      pin.bindPopup(popup);
      pin.on("click", () => callbacks.current.onSelectRoom(room.id));
      pin.addTo(group);
      markers.set(room.id, pin);
    }
    roomMarkers.current = markers;
    return () => {
      if (mapRef.current === map) group.remove();
      if (roomMarkers.current === markers) roomMarkers.current = new Map();
    };
  }, [market, rooms, showRooms, locale, listingLabel, rentLabel, linkLabel, router]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const group = layerGroup().addTo(map);
    const markers = new Map<string, LeafletMarker>();
    for (const point of points) {
      const category = point.category === "social" ? c.socialSpace : c[point.category];
      const name = `${c.example} · ${category} ${point.id.endsWith("1") ? "A" : "B"}`;
      const pin = marker([point.latitude, point.longitude], { icon: pointIcon(point, false), title: `${name} — ${c.fictional}`, alt: `${name} — ${c.fictional}` });
      const popup = document.createElement("div");
      addText(popup, "strong", name);
      addText(popup, "p", `${point.area} · ${category}`);
      addText(popup, "p", c.fictional);
      pin.bindPopup(popup);
      pin.on("click", () => callbacks.current.onSelectPoint?.(point.id));
      pin.addTo(group);
      markers.set(point.id, pin);
    }
    pointMarkers.current = markers;
    return () => {
      if (mapRef.current === map) group.remove();
      if (pointMarkers.current === markers) pointMarkers.current = new Map();
    };
  }, [market, points, c]);

  // Selection updates styles in place instead of remounting layers or popups.
  useEffect(() => {
    for (const room of rooms) {
      roomMarkers.current.get(room.id)?.setIcon(priceIcon(localizedPrice(locale, room.price), room.id === selectedRoomId));
    }
  }, [market, rooms, showRooms, locale, selectedRoomId, listingLabel, rentLabel, linkLabel, router]);
  useEffect(() => {
    for (const point of points) pointMarkers.current.get(point.id)?.setIcon(pointIcon(point, point.id === selectedPointId));
  }, [market, points, c, selectedPointId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const target = points.find(p => p.id === selectedPointId) ?? (showRooms ? rooms.find(r => r.id === selectedRoomId) : undefined);
    if (target) {
      map.setView([target.latitude, target.longitude], Math.max(map.getZoom(), 14), { animate: false });
    } else if (fitResults) {
      if (rooms.length) map.fitBounds(latLngBounds(rooms.map(r => [r.latitude, r.longitude])), { padding: [55, 35], maxZoom: 14, animate: false });
      else map.setView(mapCenter(market), market.map.zoom, { animate: false });
    }
  }, [market, rooms, points, selectedRoomId, selectedPointId, showRooms, fitResults]);

  return <>
    <div ref={host} className="h-full w-full" />
    {tileFailed && <div className="elm-map-warning" role="status"><span>{mc[2]}</span><button type="button" className="eld-secondary" onClick={() => { setTileFailed(false); tileRef.current?.redraw(); }}>{mc[3]}</button></div>}
  </>;
}
