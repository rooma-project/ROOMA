
import { supabase } from "@/lib/supabase/client";
import type { ListingDraft } from "@/lib/listingDraft";

export type RoomCoordinates = {
  latitude: number;
  longitude: number;
};

const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function createRoomListing(
  draft: ListingDraft,
  files: File[],
  coordinates: RoomCoordinates
): Promise<string> {
  const { data: auth, error: authError } =
    await supabase.auth.getUser();

  if (authError || !auth.user) {
    throw new Error("İlan eklemek için giriş yapmalısın.");
  }

  // Haritadan seçilen konumu doğrula.
  if (
    !coordinates ||
    !Number.isFinite(coordinates.latitude) ||
    !Number.isFinite(coordinates.longitude) ||
    coordinates.latitude < -90 ||
    coordinates.latitude > 90 ||
    coordinates.longitude < -180 ||
    coordinates.longitude > 180
  ) {
    throw new Error(
      "İlan için geçerli bir harita konumu seçmelisin."
    );
  }

  // Fotoğraf sayısını doğrula.
  if (files.length < 1 || files.length > 5) {
    throw new Error(
      "1 ile 5 arasında fotoğraf seçmelisin."
    );
  }

  // Fotoğraf formatını ve boyutunu kontrol et.
  for (const file of files) {
    if (
      !imageTypes[file.type] ||
      file.size > 5 * 1024 * 1024
    ) {
      throw new Error(
        "Fotoğraflar JPG, PNG veya WebP olmalı ve 5 MB'ı aşmamalı."
      );
    }
  }

  // İlanı önce taslak olarak oluştur.
  const { data: room, error: roomError } =
    await supabase
      .from("rooms")
      .insert({
        owner_id: auth.user.id,

        title: draft.title.trim(),
        description: draft.description.trim(),

        city: draft.city.trim(),
        country: draft.country.trim(),
        neighbourhood: draft.neighbourhood.trim(),

        currency: draft.currency,

        rent: Number(draft.rent),
        utilities: Number(draft.utilities),
        deposit: Number(draft.deposit),
        size_sqm: Number(draft.size),

        furnished: draft.furnished === "yes",
        room_type: draft.roomType,

        available_from: draft.startDate,
        available_until: draft.endDate || null,

        amenities: [],
        status: "draft",
        is_demo: false,

        // Haritadan seçilen yaklaşık konum.
        approximate_lat: Number(
          coordinates.latitude.toFixed(3)
        ),
        approximate_lng: Number(
          coordinates.longitude.toFixed(3)
        ),
      })
      .select("id")
      .single();

  if (roomError) {
    throw roomError;
  }

  const uploadedPaths: string[] = [];

  try {
    // Fotoğrafları Supabase Storage'a yükle.
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const extension = imageTypes[file.type];

      const path =
        `${auth.user.id}/${room.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from("room-images")
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

      if (uploadError) {
        throw uploadError;
      }

      uploadedPaths.push(path);

      // Fotoğrafı ilan kaydıyla ilişkilendir.
      const { error: imageError } =
        await supabase
          .from("room_images")
          .insert({
            room_id: room.id,
            storage_path: path,
            position: i,
          });

      if (imageError) {
        throw imageError;
      }
    }

    // Fotoğraflar yüklenince ilanı yayımla.
    const {
      data: published,
      error: publishError,
    } = await supabase
      .from("rooms")
      .update({
        status: "published",
      })
      .eq("id", room.id)
      .eq("owner_id", auth.user.id)
      .select("id")
      .single();

    if (publishError) {
      throw publishError;
    }

    return published.id;
  } catch (error) {
    // Kayıt sırasında hata olursa yüklenen
    // fotoğrafları ve taslağı temizlemeyi dene.
    if (uploadedPaths.length > 0) {
      await supabase.storage
        .from("room-images")
        .remove(uploadedPaths);
    }

    await supabase
      .from("room_images")
      .delete()
      .eq("room_id", room.id);

    await supabase
      .from("rooms")
      .delete()
      .eq("id", room.id);

    throw error;
  }
}
