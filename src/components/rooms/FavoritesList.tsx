
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";

import RoomCard, {
  type CardRoom,
} from "@/components/rooms/RoomCard";
import ListingIcon from "@/components/ui/ListingIcon";
import { rooms } from "@/data/rooms";

import {
  useFavorites,
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";
import { useCompare } from "@/lib/useCompare";
import { useLanguage } from "@/lib/useLanguage";
import { useRoomCollections } from "@/lib/useRoomCollections";
import { COLLECTION_LIMIT } from "@/lib/roomCollections";
import { collectionCopy } from "@/lib/collectionCopy";

import {
  getPublishedRooms,
  type PublishedRoom,
} from "@/lib/supabase/rooms";

const pill =
  "rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#D5D8CB] px-4 py-2 text-sm font-semibold hover:border-[#527118] focus-visible:outline-2 focus-visible:outline-offset-2";

function toCardRoom(room: PublishedRoom): CardRoom {
  const id = room.isDemo
    ? favoriteRoomDisplayId(room.id)
    : room.id;

  const legacyId =
    typeof id === "number" ? id : null;

  return {
    id,
    title: room.title.replace(/^ÖRNEK\s*-\s*/i, ""),
    description: room.description,
    location: room.location,
    price: room.rent,
    utilities: room.utilities,
    deposit: room.deposit,
    size: room.size,
    furnished: room.furnished,
    amenities: room.amenities,
    image:
      room.imageUrl ??
      (legacyId
        ? `/images/room-${legacyId}.jpeg`
        : "/images/main3.webp"),
    isDemo: room.isDemo,
    currency: room.currency,
  };
}

export default function FavoritesList() {
  const { locale, dir, t } = useLanguage();
  const c = collectionCopy(locale);

  const {
    favoriteIds,
    loading: favoritesLoading,
    error: favoritesError,
  } = useFavorites();

  const { compareIds } = useCompare();

  const {
    collections,
    loading: collectionsLoading,
    error: collectionsError,
    create,
    remove,
    toggle,
  } = useRoomCollections();

  const [active, setActive] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [actionError, setActionError] = useState(false);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState(false);

  const [changingItem, setChangingItem] =
    useState<string | null>(null);

  const [databaseRooms, setDatabaseRooms] =
    useState<CardRoom[]>([]);

  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");

  useEffect(() => {
    let alive = true;

    getPublishedRooms()
      .then((listings) => {
        if (alive) {
          setDatabaseRooms(listings.map(toCardRoom));
        }
      })
      .catch((reason: unknown) => {
        if (alive) {
          setRoomsError(
            reason instanceof Error
              ? reason.message
              : "İlanlar yüklenemedi."
          );
        }
      })
      .finally(() => {
        if (alive) setRoomsLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const saved: CardRoom[] = [...favoriteIds]
    .reverse()
    .flatMap<CardRoom>((id) => {
      const remote = databaseRooms.find(
        (room) => room.id === id
      );

      if (remote) return [remote];

      if (typeof id === "number") {
        const original = rooms.find(
          (room) => room.id === id
        );
        return original ? [original] : [];
      }

      return [];
    });

  const current = collections.find(
    (item) => item.id === active
  );

  const filtered = current
    ? saved.filter((room) =>
        current.roomIds.includes(room.id)
      )
    : saved;

  const count = (number: number) =>
    new Intl.NumberFormat(locale).format(number);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    setCreating(true);
    setActionError(false);

    try {
      const id = await create(name);
      setActionError(!id);

      if (id) {
        setActive(id);
        setName("");
      }
    } finally {
      setCreating(false);
    }
  }

  async function deleteCurrent() {
    if (
      !current ||
      removing ||
      !window.confirm(c.deleteConfirm)
    ) {
      return;
    }

    setRemoving(true);
    setActionError(false);

    try {
      const ok = await remove(current.id);
      setActionError(!ok);

      if (ok) setActive(null);
    } finally {
      setRemoving(false);
    }
  }

  async function changeAssignment(
    collectionId: string,
    roomId: number | string
  ) {
    if (changingItem !== null) return;

    const key = `${collectionId}:${roomId}`;

    setChangingItem(key);
    setActionError(false);

    try {
      const ok = await toggle(collectionId, roomId);
      setActionError(!ok);
    } finally {
      setChangingItem(null);
    }
  }

  function collectionAssignments(room: CardRoom) {
    if (collections.length === 0) return null;

    return (
      <fieldset className="rounded-2xl border border-[#D5D8CB] bg-white p-4">
        <legend className="px-2 text-sm font-semibold">
          {c.assign}
        </legend>

        <div className="flex flex-wrap gap-2">
          {collections.map((item) => {
            const key = `${item.id}:${room.id}`;

            return (
              <label
                key={item.id}
                className="flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-[#527118]"
                  checked={item.roomIds.includes(room.id)}
                  disabled={
                    changingItem !== null ||
                    collectionsLoading
                  }
                  onChange={() => {
                    void changeAssignment(
                      item.id,
                      room.id
                    );
                  }}
                />

                <bdi className="break-all">
                  {item.name}
                </bdi>

                {changingItem === key && (
                  <span aria-hidden="true">…</span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  return (
    <section
      dir={dir}
      lang={locale}
      className="space-y-6 text-[#202820]"
    >
      <header className="rounded-[30px] bg-[#202820] p-6 text-[#FAF7F2] sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="grid size-14 place-items-center rounded-2xl bg-[#D4F65A] text-[#202820]">
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M20.8 8.6c0 4.2-8.8 10.4-8.8 10.4S3.2 12.8 3.2 8.6A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.8 2.1Z" />
            </svg>
          </span>

          <span className="text-xs font-bold text-[#D4F65A]">
            ROOMA
          </span>
        </div>

        <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-6xl">
          {t("saved")}
        </h1>

        <p className="mt-3 max-w-xl text-[#D9E0D5]">
          {c.intro}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            className={`${pill} border-[#D4F65A] bg-[#D4F65A] text-[#202820]`}
            href="/rooms"
          >
            {t("backToExplore")}
            <ListingIcon name="arrow" />
          </Link>

          <Link
            className={`${pill} border-[#899584] text-white`}
            href="/compare"
          >
            {t("compare")}
            <bdi>{count(compareIds.length)}/3</bdi>
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[24px] bg-[#DCD6FA] p-5">
          <p className="text-sm font-semibold">
            {t("saved")}
          </p>
          <p className="mt-2 text-4xl font-black">
            {count(saved.length)}
          </p>
        </div>

        <div className="rounded-[24px] bg-[#F5B39B] p-5">
          <p className="text-sm font-semibold">
            {c.collections}
          </p>
          <p className="mt-2 text-4xl font-black">
            {count(collections.length)}
          </p>
        </div>
      </div>

      <section className="rounded-[26px] border border-[#D5D8CB] bg-white p-5 sm:p-7">
        <h2 className="text-xl font-bold">
          {c.collections}
        </h2>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!current}
            onClick={() => setActive(null)}
            className={`${pill} ${
              !current
                ? "bg-[#D4F65A]"
                : "bg-[#FAF7F2]"
            }`}
          >
            {t("allRooms")}
            <bdi>{count(saved.length)}</bdi>
          </button>

          {collections.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={current?.id === item.id}
              onClick={() => setActive(item.id)}
              className={`${pill} max-w-full ${
                current?.id === item.id
                  ? "bg-[#D4F65A]"
                  : "bg-[#FAF7F2]"
              }`}
            >
              <bdi className="break-all">
                {item.name}
              </bdi>

              <bdi>
                {count(
                  saved.filter((room) =>
                    item.roomIds.includes(room.id)
                  ).length
                )}
              </bdi>
            </button>
          ))}
        </div>

        {current && (
          <button
            type="button"
            disabled={removing}
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-red-800 disabled:opacity-60"
            onClick={() => {
              void deleteCurrent();
            }}
          >
            <ListingIcon name="trash" />
            {c.deleteCollection}
          </button>
        )}

        <form
          onSubmit={add}
          className="mt-5 border-t border-[#D5D8CB] pt-5"
        >
          <label
            htmlFor="collection-name"
            className="block text-sm font-semibold"
          >
            {c.newCollection}
          </label>

          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id="collection-name"
              dir="auto"
              required
              maxLength={60}
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder={c.name}
              className="min-h-12 min-w-0 flex-1 rounded-2xl border border-[#D5D8CB] bg-[#FAF7F2] px-4"
            />

            <button
              type="submit"
              disabled={
                creating ||
                collectionsLoading ||
                !name.trim() ||
                collections.length >= COLLECTION_LIMIT
              }
              className={`${pill} bg-[#202820] text-white disabled:opacity-50`}
            >
              <ListingIcon name="plus" />
              {creating ? "..." : c.create}
            </button>
          </div>

          <p className="mt-2 text-xs text-[#666E61]">
            <bdi>
              {count(collections.length)}/{COLLECTION_LIMIT}
            </bdi>
          </p>
        </form>

        {(actionError || collectionsError) && (
          <p
            role="alert"
            className="mt-3 text-sm text-red-800"
          >
            {collectionsError ?? t("storageError")}
          </p>
        )}
      </section>

      {favoritesError && (
        <p
          role="alert"
          className="rounded-2xl bg-red-50 p-4 text-red-800"
        >
          {favoritesError}
        </p>
      )}

      {roomsError && (
        <p
          role="alert"
          className="rounded-2xl bg-red-50 p-4 text-red-800"
        >
          {roomsError}
        </p>
      )}

      <p
        aria-live="polite"
        className="text-sm font-semibold text-[#666E61]"
      >
        {current ? current.name : t("saved")}
        {" · "}
        {count(filtered.length)}
      </p>

      {favoritesLoading ||
      roomsLoading ||
      collectionsLoading ? (
        <p
          role="status"
          className="rounded-[26px] bg-white p-6"
        >
          {locale === "tr"
            ? "Koleksiyonlar yükleniyor..."
            : "Loading collections..."}
        </p>
      ) : filtered.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((room) => (
            <div
              className="flex min-w-0 flex-col gap-3"
              key={room.id}
            >
              <RoomCard room={room} />
              {collectionAssignments(room)}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-[28px] border border-[#D5D8CB] bg-white p-10 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#DCD6FA]">
            <ListingIcon
              name="home"
              size={30}
            />
          </span>

          <h2 className="mt-4 text-2xl font-bold">
            {current
              ? c.collectionEmpty
              : c.empty}
          </h2>

          {current ? (
            <button
              type="button"
              className={`${pill} mt-5 bg-[#D4F65A]`}
              onClick={() => setActive(null)}
            >
              {t("allRooms")}
            </button>
          ) : (
            <Link
              className={`${pill} mt-5 bg-[#D4F65A]`}
              href="/rooms"
            >
              {t("backToExplore")}
            </Link>
          )}
        </div>
      )}

      <p className="text-xs text-[#666E61]">
        {locale === "tr"
          ? "Koleksiyonların hesabına kaydedilir."
          : "Your collections are saved to your account."}
      </p>
    </section>
  );
}
