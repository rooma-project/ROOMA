import type { Room } from "@/data/rooms";

// Room coordinates and listing data are fetched from Supabase.
export type MapRoom = Omit<Room, "id"> & {
  id: number | string;
  latitude: number;
  longitude: number;
  currency?: string;
  isDemo?: boolean;
};
