
import { supabase } from "@/lib/supabase/client";

export type PublishedRoom = {
  id: string;
  title: string;
  description: string;
  location: string;
  city: string;
  country: string;
  neighbourhood: string;
  currency: string;
  rent: number;
  utilities: number;
  deposit: number;
  size: number;
  furnished: boolean;
  roomType: string;
  amenities: string[];
  imageUrl: string | null;
  isDemo: boolean;
};

type RoomImageRow = {
  storage_path: string;
  position: number;
};

type RoomRow = {
  id: string;
  title: string;
  description: string;
  city: string;
  country: string;
  neighbourhood: string;
  currency: string;
  rent: number;
  utilities: number;
  deposit: number;
  size_sqm: number;
  furnished: boolean;
  room_type: string;
  amenities: string[];
  is_demo: boolean;
  room_images: RoomImageRow[];
};

// Supabase'de yayımlanmış bütün ilanları getirir.
export async function getPublishedRooms(): Promise<PublishedRoom[]> {
  const { data, error } = await supabase
    .from("rooms")
    .select("id, title, description, city, country, neighbourhood, currency, rent, utilities, deposit, size_sqm, furnished, room_type, amenities, is_demo, room_images(storage_path, position)")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`İlanlar yüklenemedi: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as RoomRow[];

  return rows.map((room) => {
    const photos = [...(room.room_images ?? [])].sort(
      (a, b) => a.position - b.position
    );

    const firstPhoto = photos[0]?.storage_path;

    const imageUrl = firstPhoto
      ? supabase.storage
          .from("room-images")
          .getPublicUrl(firstPhoto).data.publicUrl
      : null;

    return {
      id: room.id,
      title: room.title,
      description: room.description,
      location: [room.neighbourhood, room.city]
        .filter(Boolean)
        .join(", "),
      city: room.city,
      country: room.country,
      neighbourhood: room.neighbourhood,
      currency: room.currency,
      rent: Number(room.rent),
      utilities: Number(room.utilities),
      deposit: Number(room.deposit),
      size: Number(room.size_sqm),
      furnished: room.furnished,
      roomType: room.room_type,
      amenities: room.amenities ?? [],
      imageUrl,
      isDemo: room.is_demo,
    };
  });
}
