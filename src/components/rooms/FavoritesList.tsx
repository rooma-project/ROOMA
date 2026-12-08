
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import Image from "next/image";

import RoomCard, {
  type CardRoom,
} from "@/components/rooms/RoomCard";

import ListingIcon from "@/components/ui/ListingIcon";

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
  "rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[#D5D8CB] px-4 py-2 text-sm font-semibold hover:border-[#527118] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

function toCardRoom(
  room: PublishedRoom
): CardRoom {
  const id = room.isDemo
    ? favoriteRoomDisplayId(room.id)
    : room.id;

  const legacyId =
    typeof id === "number" ? id : null;

  return {
    id,

    title: room.isDemo
      ? room.title.replace(
          /^ÖRNEK\s*-\s*/i,
          ""
        )
      : room.title,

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
      (
        legacyId
          ? `/images/room-${legacyId}.jpeg`
          : "/images/main3.webp"
      ),

    isDemo: room.isDemo,
    currency: room.currency,
  };
}

export default function FavoritesList() {
  const { locale, dir, t } = useLanguage();

  const c = collectionCopy(locale);
  const tr = locale === "tr";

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

  const [active, setActive] =
    useState<string | null>(null);

  const [name, setName] =
    useState("");

  const [actionError, setActionError] =
    useState(false);

  const [confirmId, setConfirmId] =
    useState<string | null>(null);

  const [creating, setCreating] =
    useState(false);

  const [removing, setRemoving] =
    useState(false);

  const [changingItem, setChangingItem] =
    useState<string | null>(null);

  const [databaseRooms, setDatabaseRooms] =
    useState<CardRoom[]>([]);

  const [roomsLoading, setRoomsLoading] =
    useState(true);

  const [roomsError, setRoomsError] =
    useState("");

  // Supabase üzerinden yayımlanmış
  // gerçek ilanları getir.

  useEffect(() => {
    let alive = true;

    getPublishedRooms()
      .then((listings) => {
        if (alive) {
          setDatabaseRooms(
            listings.map(toCardRoom)
          );
        }
      })
      .catch((reason: unknown) => {
        if (alive) {
          setRoomsError(
            reason instanceof Error
              ? reason.message
              : "Unable to load listings."
          );
        }
      })
      .finally(() => {
        if (alive) {
          setRoomsLoading(false);
        }
      });

    return () => {
      alive = false;
    };
  }, []);

  // Yalnızca kullanıcının favorilerine
  // eklediği yayımlanmış ilanları göster.

  const saved: CardRoom[] =
    [...favoriteIds]
      .reverse()
      .flatMap<CardRoom>((id) => {
        const room = databaseRooms.find(
          (item) => item.id === id
        );

        return room ? [room] : [];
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
    new Intl.NumberFormat(locale).format(
      number
    );

  const loading =
    favoritesLoading ||
    roomsLoading ||
    collectionsLoading;

  // Supabase koleksiyon oluşturma.

  async function add(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      creating ||
      collectionsLoading ||
      !name.trim() ||
      collections.length >= COLLECTION_LIMIT
    ) {
      return;
    }

    setCreating(true);
    setActionError(false);

    try {
      const id = await create(
        name.trim()
      );

      setActionError(!id);

      if (id) {
        setActive(id);
        setName("");
        setConfirmId(null);
      }
    } catch {
      setActionError(true);
    } finally {
      setCreating(false);
    }
  }

  // Frontend v2.2 silme onay paneli
  // üzerinden gerçek koleksiyonu sil.

  async function deleteCurrent() {
    if (
      !current ||
      removing ||
      confirmId !== current.id
    ) {
      return;
    }

    setRemoving(true);
    setActionError(false);

    try {
      const ok = await remove(
        current.id
      );

      setActionError(!ok);

      if (ok) {
        setActive(null);
        setConfirmId(null);
      }
    } catch {
      setActionError(true);
    } finally {
      setRemoving(false);
    }
  }

  // İlanı koleksiyona ekle veya çıkar.

  async function changeAssignment(
    collectionId: string,
    roomId: CardRoom["id"]
  ) {
    if (
      changingItem !== null ||
      collectionsLoading
    ) {
      return;
    }

    const key =
      `${collectionId}:${roomId}`;

    setChangingItem(key);
    setActionError(false);

    try {
      const ok = await toggle(
        collectionId,
        roomId
      );

      setActionError(!ok);
    } catch {
      setActionError(true);
    } finally {
      setChangingItem(null);
    }
  }

  function collectionAssignments(
    room: CardRoom
  ) {
    if (collections.length === 0) {
      return null;
    }

    return (
      <fieldset className="rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4">
        <legend className="px-2 text-sm font-semibold">
          {c.assign}
        </legend>

        <div className="flex flex-wrap gap-2">
          {collections.map((item) => {
            const key =
              `${item.id}:${room.id}`;

            return (
              <label
                key={item.id}
                className="flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-xl bg-[var(--rooma-raised)] px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-[#527118]"
                  checked={
                    item.roomIds.includes(
                      room.id
                    )
                  }
                  disabled={
                    changingItem !== null ||
                    collectionsLoading ||
                    removing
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
                  <span aria-hidden="true">
                    …
                  </span>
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
      className="space-y-6 text-[color:var(--rooma-ink)]"
    >

      {/* Frontend v2.2 sayfa başlığı */}

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rooma-line)] pb-5">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">
            {t("saved")}
          </h1>

          <p className="mt-2 max-w-xl text-sm text-[color:var(--rooma-muted)]">
            {c.intro}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            className={`${pill} bg-[#D4F65A] text-[#202820]`}
            href="/rooms"
          >
            {t("backToExplore")}

            <ListingIcon name="arrow" />
          </Link>

          <Link
            className={pill}
            href="/compare"
          >
            {t("compare")}

            <bdi>
              {count(compareIds.length)}/3
            </bdi>
          </Link>
        </div>
      </header>

      {/* Favori ve koleksiyon sayıları */}

      <div className="flex flex-wrap gap-4 text-sm text-[color:var(--rooma-muted)]">
        <span>
          {t("saved")}{" "}

          <bdi className="font-semibold">
            {loading
              ? "…"
              : count(saved.length)}
          </bdi>
        </span>

        <span>
          {c.collections}{" "}

          <bdi className="font-semibold">
            {collectionsLoading
              ? "…"
              : count(collections.length)}
          </bdi>
        </span>
      </div>

      {/* Koleksiyon yönetimi */}

      <section className="rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 sm:p-7">
        <h2 className="text-xl font-bold">
          {c.collections}
        </h2>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!current}
            onClick={() => {
              setActive(null);
              setConfirmId(null);
            }}
            className={`${pill} ${
              !current
                ? "bg-[#D4F65A] text-[#202820]"
                : "bg-[var(--rooma-raised)]"
            }`}
          >
            {t("allRooms")}

            <bdi>
              {count(saved.length)}
            </bdi>
          </button>

          {/* Yeni koleksiyon kapak fotoğrafları */}

          {collections.map((item) => {
            const covers = saved.filter(
              (room) =>
                item.roomIds.includes(
                  room.id
                )
            );

            return (
              <button
                type="button"
                key={item.id}
                aria-pressed={
                  current?.id === item.id
                }
                disabled={removing}
                onClick={() => {
                  setActive(item.id);
                  setConfirmId(null);
                  setActionError(false);
                }}
                className={`w-[min(100%,180px)] overflow-hidden rounded-[14px] border p-2 text-start focus-visible:outline-2 disabled:opacity-50 ${
                  current?.id === item.id
                    ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                    : "border-[var(--rooma-line)] bg-[var(--rooma-surface)]"
                }`}
              >
                <span className="relative grid h-20 grid-cols-2 overflow-hidden rounded-[8px] bg-[var(--rooma-raised)]">
                  {covers.length ? (
                    covers
                      .slice(0, 2)
                      .map((room) => (
                        <span
                          key={room.id}
                          className={`relative ${
                            covers.length === 1
                              ? "col-span-2"
                              : ""
                          }`}
                        >
                          <Image
                            src={
                              room.image ||
                              "/images/main3.webp"
                            }
                            alt=""
                            fill
                            unoptimized={
                              room.image.startsWith(
                                "https://"
                              ) ||
                              room.image.startsWith(
                                "http://"
                              )
                            }
                            sizes="180px"
                            className="object-cover"
                          />
                        </span>
                      ))
                  ) : (
                    <span className="col-span-2 grid place-items-center">
                      <ListingIcon name="home" />
                    </span>
                  )}
                </span>

                <bdi className="mt-2 block break-words font-medium">
                  {item.name}
                </bdi>

                <bdi className="text-xs text-[color:var(--rooma-muted)]">
                  {count(covers.length)}
                </bdi>
              </button>
            );
          })}
        </div>

        {/* Koleksiyon silme */}

        {current && (
          <button
            type="button"
            disabled={removing}
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-red-700 disabled:opacity-50"
            onClick={() => {
              setConfirmId(current.id);
              setActionError(false);
            }}
          >
            <ListingIcon name="trash" />

            {c.deleteCollection}
          </button>
        )}

        {/* Frontend v2.2 silme onay paneli */}

        {current &&
          confirmId === current.id && (
            <div
              role="group"
              className="mt-3 rounded-[10px] border border-red-200 p-3"
            >
              <p className="text-sm">
                {c.deleteConfirm}
              </p>

              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={removing}
                  className={`${pill} text-red-700`}
                  onClick={() => {
                    void deleteCurrent();
                  }}
                >
                  {removing
                    ? tr
                      ? "Siliniyor..."
                      : "Deleting..."
                    : c.deleteCollection}
                </button>

                <button
                  type="button"
                  disabled={removing}
                  className={pill}
                  onClick={() =>
                    setConfirmId(null)
                  }
                >
                  {t("close")}
                </button>
              </div>
            </div>
          )}

        {/* Yeni koleksiyon oluşturma */}

        <form
          onSubmit={add}
          aria-busy={creating}
          className="mt-5 border-t border-[var(--rooma-line)] pt-5"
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
              disabled={creating}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setActionError(false);
              }}
              placeholder={c.name}
              className="min-h-12 min-w-0 flex-1 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-raised)] px-4 text-[color:var(--rooma-ink)] placeholder:text-[color:var(--rooma-muted)]"
            />

            <button
              type="submit"
              disabled={
                creating ||
                collectionsLoading ||
                removing ||
                !name.trim() ||
                collections.length >=
                  COLLECTION_LIMIT
              }
              className={`${pill} bg-[#202820] text-white`}
            >
              <ListingIcon name="plus" />

              {creating
                ? tr
                  ? "Oluşturuluyor..."
                  : "Creating..."
                : c.create}
            </button>
          </div>

          <p className="mt-2 text-xs text-[color:var(--rooma-muted)]">
            <bdi>
              {count(collections.length)}
              /{COLLECTION_LIMIT}
            </bdi>
          </p>
        </form>

        {(actionError ||
          collectionsError) && (
          <p
            role="alert"
            className="mt-3 text-sm text-red-700"
          >
            {collectionsError ??
              t("storageError")}
          </p>
        )}
      </section>

      {/* Supabase hata mesajları */}

      {favoritesError && (
        <p
          role="alert"
          className="rounded-[12px] bg-red-50 p-4 text-sm text-red-800"
        >
          {favoritesError}
        </p>
      )}

      {roomsError && (
        <div
          role="alert"
          className="rounded-[12px] bg-red-50 p-4 text-sm text-red-800"
        >
          <p>
            {tr
              ? "İlanlar yüklenemedi."
              : "Unable to load listings."}
          </p>

          <p className="mt-1">
            {roomsError}
          </p>

          <button
            type="button"
            className={`${pill} mt-3`}
            onClick={() =>
              window.location.reload()
            }
          >
            {tr
              ? "Tekrar dene"
              : "Try again"}
          </button>
        </div>
      )}

      {/* Seçili koleksiyon bilgisi */}

      <p
        aria-live="polite"
        className="text-sm font-semibold text-[color:var(--rooma-muted)]"
      >
        {current
          ? current.name
          : t("saved")}

        {" · "}

        {loading
          ? "…"
          : count(filtered.length)}
      </p>

      {/* Yüklenme durumu */}

      {loading ? (
        <div
          role="status"
          className="rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-6"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="size-5 animate-spin rounded-full border-2 border-[var(--rooma-line)] border-t-[var(--rooma-focus)]"
            />

            <p>
              {tr
                ? "Favoriler ve koleksiyonlar yükleniyor..."
                : "Loading favorites and collections..."}
            </p>
          </div>
        </div>
      ) : roomsError ||
        favoritesError ? null : filtered.length ? (

        /* Gerçek favori ilan kartları */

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

        /* Favori veya koleksiyon boşsa */

        <div className="rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-10 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#DCD6FA] text-[#202820]">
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
              className={`${pill} mt-5 bg-[#D4F65A] text-[#202820]`}
              onClick={() => {
                setActive(null);
                setConfirmId(null);
              }}
            >
              {t("allRooms")}
            </button>
          ) : (
            <Link
              className={`${pill} mt-5 bg-[#D4F65A] text-[#202820]`}
              href="/rooms"
            >
              {t("backToExplore")}
            </Link>
          )}
        </div>
      )}

      <p className="text-xs text-[color:var(--rooma-muted)]">
        {tr
          ? "Favorilerin ve koleksiyonların ROOMA hesabına kaydedilir."
          : "Your favorites and collections are saved to your ROOMA account."}
      </p>
    </section>
  );
}
