
export type CollectionRoomId = number | string;

export type RoomCollection = {
  id: string;
  name: string;
  roomIds: CollectionRoomId[];
};

export const COLLECTION_KEY = "rooma:room-collections:v1";
export const COLLECTION_LIMIT = 20;
export const COLLECTION_ROOM_LIMIT = 500;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validRoomId(
  value: unknown
): value is CollectionRoomId {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0;
  }

  if (typeof value === "string") {
    return uuidPattern.test(value);
  }

  return false;
}

export function parseCollections(
  raw: string
): RoomCollection[] {
  try {
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const seen = new Set<string>();
    const result: RoomCollection[] = [];

    for (const candidate of parsed as unknown[]) {
      if (
        typeof candidate !== "object" ||
        candidate === null ||
        Array.isArray(candidate)
      ) {
        continue;
      }

      const item = candidate as Record<string, unknown>;

      if (
        typeof item.id !== "string" ||
        !item.id ||
        seen.has(item.id) ||
        typeof item.name !== "string" ||
        !item.name.trim() ||
        !Array.isArray(item.roomIds)
      ) {
        continue;
      }

      // Gelen listeyi önce güvenli şekilde doğrula.
      const rawIds: unknown[] = item.roomIds;

      const validIds: CollectionRoomId[] = rawIds
        .filter(validRoomId)
        .map((id) =>
          typeof id === "string"
            ? id.toLowerCase()
            : id
        );

      // Tekrarlanan ilanları kaldır.
      const uniqueIds: CollectionRoomId[] = [
        ...new Set<CollectionRoomId>(validIds),
      ].slice(0, COLLECTION_ROOM_LIMIT);

      seen.add(item.id);

      result.push({
        id: item.id,
        name: item.name.trim().slice(0, 60),
        roomIds: uniqueIds,
      });

      if (result.length >= COLLECTION_LIMIT) {
        break;
      }
    }

    return result;
  } catch {
    return [];
  }
}

export function toggleCollectionRoom(
  items: RoomCollection[],
  collectionId: string,
  roomId: CollectionRoomId
): RoomCollection[] {
  return items.map((item) => {
    if (item.id !== collectionId) {
      return item;
    }

    const alreadySaved =
      item.roomIds.includes(roomId);

    const roomIds: CollectionRoomId[] = alreadySaved
      ? item.roomIds.filter((id) => id !== roomId)
      : [...item.roomIds, roomId].slice(
          0,
          COLLECTION_ROOM_LIMIT
        );

    return {
      ...item,
      roomIds,
    };
  });
}
