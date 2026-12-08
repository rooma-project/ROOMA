
import { supabase } from "@/lib/supabase/client";
import { validateListingStep, type ListingDraft } from "@/lib/listingDraft";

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

export type EditableRoomPhoto = {
  storagePath: string;
  url: string;
  position: number;
};

export type EditableRoomListing = {
  id: string;
  ownerId: string;
  updatedAt: string;
  status: string;
  draft: ListingDraft;
  coordinates: RoomCoordinates | null;
  photos: EditableRoomPhoto[];
  amenities: string[];
};

// Existing photos retain their Storage paths. New photos carry a File.
export type ListingEditPhoto =
  | { storagePath: string; file?: never }
  | { file: File; storagePath?: never };

const listingUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireListingOwner(expectedUserId?: string): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("İlan düzenlemek için giriş yapmalısın.");
  }
  if (expectedUserId && data.user.id !== expectedUserId) {
    throw new Error("Kullanıcı oturumu değişti. Sayfayı yeniden aç.");
  }
  return data.user.id;
}

export async function getEditableRoomListing(
  roomId: string,
  expectedUserId?: string
): Promise<EditableRoomListing> {
  if (!listingUuid.test(roomId)) throw new Error("Geçersiz ilan kimliği.");
  const ownerId = await requireListingOwner(expectedUserId);
  const { data: room, error } = await supabase
    .from("rooms")
    .select("id,owner_id,updated_at,status,title,description,city,country,neighbourhood,currency,rent,utilities,deposit,size_sqm,furnished,room_type,available_from,available_until,approximate_lat,approximate_lng,amenities,room_images(storage_path,position)")
    .eq("id", roomId)
    .eq("owner_id", ownerId)
    .eq("is_demo", false)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!room) throw new Error("İlan bulunamadı veya düzenleme yetkin yok.");
  await requireListingOwner(ownerId);

  const latitude = room.approximate_lat;
  const longitude = room.approximate_lng;
  const coordinates = typeof latitude === "number" && typeof longitude === "number"
    && Number.isFinite(latitude) && Number.isFinite(longitude)
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;

  const photos = [...(room.room_images ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((photo) => ({
      storagePath: photo.storage_path,
      position: photo.position,
      url: supabase.storage.from("room-images").getPublicUrl(photo.storage_path).data.publicUrl,
    }));

  return {
    id: room.id,
    ownerId,
    updatedAt: room.updated_at,
    status: room.status,
    coordinates,
    photos,
    amenities: room.amenities ?? [],
    draft: {
      title: room.title,
      description: room.description,
      city: room.city,
      country: room.country,
      neighbourhood: room.neighbourhood,
      currency: room.currency,
      rent: String(room.rent),
      utilities: String(room.utilities),
      deposit: String(room.deposit),
      size: String(room.size_sqm),
      furnished: room.furnished ? "yes" : "no",
      roomType: room.room_type,
      startDate: room.available_from ?? "",
      endDate: room.available_until ?? "",
    },
  };
}

export async function updateRoomListing(
  original: EditableRoomListing,
  draft: ListingDraft,
  photos: readonly ListingEditPhoto[],
  coordinates: RoomCoordinates
): Promise<string> {
  const ownerId = await requireListingOwner(original.ownerId);
  const current = await getEditableRoomListing(original.id, ownerId);
  if (current.updatedAt !== original.updatedAt) {
    throw new Error("İlan değişmiş. Düzenleme sayfasını yeniden aç.");
  }
  for (let step = 0; step < 4; step++) {
    if (validateListingStep(draft, step, photos.length)) {
      throw new Error("İlan bilgilerini, tarihleri ve fotoğrafları kontrol et.");
    }
  }
  if (draft.title.trim().length < 3) throw new Error("İlan başlığı en az 3 karakter olmalı.");
  if (!coordinates || !Number.isFinite(coordinates.latitude) || !Number.isFinite(coordinates.longitude)
      || Math.abs(coordinates.latitude) > 90 || Math.abs(coordinates.longitude) > 180) {
    throw new Error("Geçerli bir harita konumu seçmelisin.");
  }
  if (photos.length < 1 || photos.length > 5) throw new Error("1 ile 5 arasında fotoğraf seçmelisin.");

  const existing = new Set(current.photos.map((photo) => photo.storagePath));
  const retained = new Set<string>();
  for (const photo of photos) {
    if (photo.file) {
      if (!imageTypes[photo.file.type] || photo.file.size === 0 || photo.file.size > 5 * 1024 * 1024) {
        throw new Error("Fotoğraflar JPG, PNG veya WebP olmalı ve 5 MB'ı aşmamalı.");
      }
    } else {
      if (!photo.storagePath || !existing.has(photo.storagePath) || retained.has(photo.storagePath)) {
        throw new Error("Geçersiz veya tekrar eden mevcut fotoğraf.");
      }
      retained.add(photo.storagePath);
    }
  }

  const uploadedPaths: string[] = [];
  const finalPaths: string[] = [];
  let rpcStarted = false;
  try {
    for (const photo of photos) {
      if (!photo.file) {
        finalPaths.push(photo.storagePath);
        continue;
      }
      await requireListingOwner(ownerId);
      const path = `${ownerId}/${current.id}/${crypto.randomUUID()}.${imageTypes[photo.file.type]}`;
      const { error } = await supabase.storage.from("room-images").upload(path, photo.file, {
        contentType: photo.file.type,
        upsert: false,
      });
      if (error) throw new Error(error.message);
      uploadedPaths.push(path);
      finalPaths.push(path);
    }
    await requireListingOwner(ownerId);
    // After dispatch, a network error may hide a successful commit.
    // Never remove uploaded files in that ambiguous state.
    rpcStarted = true;
    const { data, error } = await supabase.rpc("rooma_update_room_listing", {
      p_room_id: current.id,
      p_expected_updated_at: original.updatedAt,
      p_draft: draft,
      p_latitude: coordinates.latitude,
      p_longitude: coordinates.longitude,
      p_photo_paths: finalPaths,
    });
    if (error) throw new Error(error.message);
    if (data !== current.id) throw new Error("İlan güncellemesi doğrulanamadı. Sayfayı yeniden aç.");
    await requireListingOwner(ownerId);
    // Old unreferenced Storage objects are deliberately not deleted here.
    // Cleanup needs a separate verified, concurrency-safe server process.
    return current.id;
  } catch (error) {
    if (!rpcStarted && uploadedPaths.length) {
      try {
        await requireListingOwner(ownerId);
        await supabase.storage.from("room-images").remove(uploadedPaths);
      } catch {
        // Best effort only; keep the original error.
      }
    }
    throw error;
  }
}
