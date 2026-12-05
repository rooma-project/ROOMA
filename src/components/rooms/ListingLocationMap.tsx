
"use client";

import { divIcon } from "leaflet";

import {
  MapContainer,
  Marker,
  TileLayer,
  useMapEvents,
} from "react-leaflet";

import type {
  RoomCoordinates,
} from "@/lib/supabase/roomListings";

type Props = {
  value: RoomCoordinates | null;
  onChange: (value: RoomCoordinates) => void;
};

// Harita başlangıç noktası: İstanbul
const start: [number, number] = [41.03, 29.015];

// ROOMA renkleriyle konum işareti
const pin = divIcon({
  className: "",
  iconSize: [32, 32],
  iconAnchor: [16, 30],
  html: `
    <div
      style="
        width:30px;
        height:30px;
        display:grid;
        place-items:center;
        border:3px solid #202820;
        border-radius:50% 50% 50% 0;
        background:#D4F65A;
        transform:rotate(-45deg);
        box-shadow:0 3px 8px #0004;
      "
    >
      <span
        style="
          transform:rotate(45deg);
          font-size:18px;
        "
      >
        ✓
      </span>
    </div>
  `,
});

function PickOnClick({
  onChange,
}: {
  onChange: Props["onChange"];
}) {
  useMapEvents({
    click(event) {
      // Koordinatları yaklaşık 100 metre
      // hassasiyetle kaydet.
      onChange({
        latitude: Number(
          event.latlng.lat.toFixed(3)
        ),
        longitude: Number(
          event.latlng.lng.toFixed(3)
        ),
      });
    },
  });

  return null;
}

export default function ListingLocationMap({
  value,
  onChange,
}: Props) {
  return (
    <div className="relative h-72 overflow-hidden rounded-2xl border border-[#D5D8CB] sm:h-80">
      <MapContainer
        center={
          value
            ? [
                value.latitude,
                value.longitude,
              ]
            : start
        }
        zoom={value ? 14 : 11}
        scrollWheelZoom
        className="z-0 h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <PickOnClick
          onChange={onChange}
        />

        {value && (
          <Marker
            position={[
              value.latitude,
              value.longitude,
            ]}
            icon={pin}
          />
        )}
      </MapContainer>
    </div>
  );
}
