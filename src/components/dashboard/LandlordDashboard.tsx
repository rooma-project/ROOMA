
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";

import { supabase } from "@/lib/supabase/client";
import type { RoomCoordinates } from "@/lib/supabase/roomListings";
import { useLanguage } from "@/lib/useLanguage";
import { listingCopy } from "@/lib/listingCopy";
import { toast } from "@/lib/toast";
import ListingIcon from "@/components/ui/ListingIcon";

const ListingLocationMap = dynamic(
  () => import("@/components/rooms/ListingLocationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-2xl bg-[#FAF7F2] p-5 text-sm text-[#666E61]">
        Harita yükleniyor...
      </div>
    ),
  }
);

type Status = "draft" | "published" | "archived";

type RoomImage = {
  storage_path: string;
  position: number;
};

type MyRoom = {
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
  available_from: string | null;
  available_until: string | null;
  status: Status;
  approximate_lat: number | null;
  approximate_lng: number | null;
  room_images: RoomImage[] | null;
};

type EditDraft = {
  id: string;
  title: string;
  description: string;
  city: string;
  country: string;
  neighbourhood: string;
  currency: string;
  rent: string;
  utilities: string;
  deposit: string;
  size: string;
  furnished: boolean;
  roomType: string;
  startDate: string;
  endDate: string;
  coordinates: RoomCoordinates | null;
};

const action =
  "rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[#D5D8CB] px-4 py-2 text-sm font-semibold hover:border-[#527118] disabled:opacity-50";

const primary =
  "rooma-motion-press inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[#D4F65A] px-6 py-3 font-bold text-[#202820] hover:bg-[#EAF3CF] disabled:opacity-50";

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-[#D5D8CB] bg-[#FAF7F2] px-3 py-2 text-sm outline-offset-2";

function getPhoto(room: MyRoom) {
  const path = [...(room.room_images ?? [])]
    .sort((a, b) => a.position - b.position)[0]
    ?.storage_path;

  return path
    ? supabase.storage
        .from("room-images")
        .getPublicUrl(path).data.publicUrl
    : "/images/main3.webp";
}

function makeDraft(room: MyRoom): EditDraft {
  const hasLocation =
    room.approximate_lat !== null &&
    room.approximate_lng !== null;

  return {
    id: room.id,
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
    furnished: room.furnished,
    roomType: room.room_type,
    startDate: room.available_from ?? "",
    endDate: room.available_until ?? "",
    coordinates: hasLocation
      ? {
          latitude: Number(room.approximate_lat),
          longitude: Number(room.approximate_lng),
        }
      : null,
  };
}

export default function LandlordDashboard() {
  const { locale, dir, t } = useLanguage();
  const c = listingCopy[locale];
  const tr = locale === "tr";

  const [listings, setListings] = useState<MyRoom[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const [editing, setEditing] = useState<EditDraft | null>(
    null
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: auth,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!auth.user) {
        setUserId(null);
        setListings([]);
        return;
      }

      setUserId(auth.user.id);

      const { data, error: fetchError } =
        await supabase
          .from("rooms")
          .select(
            "id,title,description,city,country,neighbourhood,currency,rent,utilities,deposit,size_sqm,furnished,room_type,available_from,available_until,status,approximate_lat,approximate_lng,room_images(storage_path,position)"
          )
          .eq("owner_id", auth.user.id)
          .eq("is_demo", false)
          .order("created_at", {
            ascending: false,
          });

      if (fetchError) throw fetchError;

      setListings(
        (data ?? []) as unknown as MyRoom[]
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "İlanlar yüklenemedi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => {
        void load();
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, [load]);

  function price(value: number, currency = "TRY") {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
      }).format(value);
    } catch {
      return `${currency} ${value}`;
    }
  }

  const visible = listings.filter((room) =>
    `${room.title} ${room.neighbourhood} ${room.city}`
      .toLocaleLowerCase(locale)
      .includes(
        query.trim().toLocaleLowerCase(locale)
      )
  );

  const published = listings.filter(
    (room) => room.status === "published"
  );

  const sameCurrency = published.every(
    (room) =>
      room.currency === published[0]?.currency
  );

  const combinedRent = published.reduce(
    (sum, room) => sum + room.rent,
    0
  );

  async function changeStatus(room: MyRoom) {
    if (!userId || busyId) return;

    const next: Status =
      room.status === "published"
        ? "archived"
        : "published";

    setBusyId(room.id);
    setError("");

    try {
      const { data: auth } =
        await supabase.auth.getUser();

      if (auth.user?.id !== userId) {
        throw new Error(
          "Oturum değişti. Tekrar giriş yap."
        );
      }

      const {
        data,
        error: updateError,
      } = await supabase
        .from("rooms")
        .update({ status: next })
        .eq("id", room.id)
        .eq("owner_id", userId)
        .select("id")
        .single();

      if (updateError) throw updateError;

      if (!data) {
        throw new Error(
          "İlan güncellenemedi."
        );
      }

      setListings((old) =>
        old.map((item) =>
          item.id === room.id
            ? {
                ...item,
                status: next,
              }
            : item
        )
      );

      toast.success(
        tr
          ? "İlan durumu güncellendi."
          : "Listing status updated."
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "İşlem başarısız."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function saveEdit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!editing || !userId || busyId) {
      return;
    }

    const d = editing;

    const amounts = [
      d.rent,
      d.utilities,
      d.deposit,
      d.size,
    ].map(Number);

    if (
      d.title.trim().length < 3 ||
      d.description.trim().length < 20 ||
      !d.city.trim() ||
      !d.country.trim() ||
      !/^[A-Z]{3}$/.test(d.currency) ||
      amounts.some(
        (value) =>
          !Number.isFinite(value) ||
          value < 0
      ) ||
      amounts[3] <= 0 ||
      (d.endDate !== "" &&
        d.startDate !== "" &&
        d.endDate < d.startDate)
    ) {
      setError(
        tr
          ? "İlan alanlarını kontrol et. Açıklama en az 20 karakter olmalı."
          : "Check the listing fields. Description must have at least 20 characters."
      );
      return;
    }

    // Harita konumu seçildiyse geçerli olmalı.
    if (
      d.coordinates &&
      (
        !Number.isFinite(d.coordinates.latitude) ||
        !Number.isFinite(d.coordinates.longitude) ||
        d.coordinates.latitude < -90 ||
        d.coordinates.latitude > 90 ||
        d.coordinates.longitude < -180 ||
        d.coordinates.longitude > 180
      )
    ) {
      setError(
        tr
          ? "Geçerli bir harita konumu seç."
          : "Choose a valid map location."
      );
      return;
    }

    setBusyId(d.id);
    setError("");

    try {
      const { data: auth } =
        await supabase.auth.getUser();

      if (auth.user?.id !== userId) {
        throw new Error(
          "Oturum değişti. Tekrar giriş yap."
        );
      }

      const values = {
        title: d.title.trim(),
        description: d.description.trim(),
        city: d.city.trim(),
        country: d.country.trim(),
        neighbourhood: d.neighbourhood.trim(),
        currency: d.currency,
        rent: amounts[0],
        utilities: amounts[1],
        deposit: amounts[2],
        size_sqm: amounts[3],
        furnished: d.furnished,
        room_type: d.roomType,
        available_from: d.startDate || null,
        available_until: d.endDate || null,

        // Seçilen harita koordinatları
        approximate_lat:
          d.coordinates?.latitude ?? null,
        approximate_lng:
          d.coordinates?.longitude ?? null,
      };

      const {
        data,
        error: updateError,
      } = await supabase
        .from("rooms")
        .update(values)
        .eq("id", d.id)
        .eq("owner_id", userId)
        .select("id")
        .single();

      if (updateError) throw updateError;

      if (!data) {
        throw new Error(
          "İlan kaydedilemedi."
        );
      }

      setListings((old) =>
        old.map((item) =>
          item.id === d.id
            ? {
                ...item,
                ...values,
              }
            : item
        )
      );

      setEditing(null);

      toast.success(
        tr
          ? "İlan ve konumu kaydedildi."
          : "Listing and location updated."
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Değişiklikler kaydedilemedi."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRoom(room: MyRoom) {
    if (!userId || busyId) return;

    const confirmed = window.confirm(
      tr
        ? `"${room.title}" kalıcı olarak silinsin mi? Favori, koleksiyon ve karşılaştırma kayıtları da etkilenebilir. Bu işlem geri alınamaz.`
        : `Permanently delete "${room.title}"? Related favorites and collections may also be deleted. This cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(room.id);
    setError("");

    try {
      const { data: auth } =
        await supabase.auth.getUser();

      if (auth.user?.id !== userId) {
        throw new Error(
          "Oturum değişti. Tekrar giriş yap."
        );
      }

      const {
        data,
        error: deleteError,
      } = await supabase
        .from("rooms")
        .delete()
        .eq("id", room.id)
        .eq("owner_id", userId)
        .select("id")
        .single();

      if (deleteError) throw deleteError;

      if (!data) {
        throw new Error(
          "İlan silinemedi."
        );
      }

      setListings((old) =>
        old.filter(
          (item) => item.id !== room.id
        )
      );

      setEditing((old) =>
        old?.id === room.id ? null : old
      );

      const paths = (
        room.room_images ?? []
      )
        .map((image) =>
          image.storage_path
        )
        .filter((path) =>
          path.startsWith(
            `${userId}/${room.id}/`
          )
        );

      if (paths.length > 0) {
        const { error: storageError } =
          await supabase.storage
            .from("room-images")
            .remove(paths);

        if (storageError) {
          setError(
            tr
              ? "İlan silindi; ancak bazı fotoğraflar Storage'da kaldı."
              : "Listing deleted, but some photos could not be removed."
          );
        }
      }

      toast.success(
        tr
          ? "İlan kalıcı olarak silindi."
          : "Listing deleted."
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "İlan silinemedi."
      );
    } finally {
      setBusyId(null);
    }
  }

  function textField(
    key: keyof EditDraft,
    label: string,
    multiline = false
  ) {
    if (!editing) return null;

    const value = editing[key];

    if (typeof value !== "string") {
      return null;
    }

    return (
      <label className="block text-sm font-semibold">
        {label}

        {multiline ? (
          <textarea
            className={`${field} min-h-28`}
            value={value}
            rows={4}
            onChange={(event) =>
              setEditing((old) =>
                old
                  ? {
                      ...old,
                      [key]: event.target.value,
                    }
                  : old
              )
            }
          />
        ) : (
          <input
            className={field}
            value={value}
            onChange={(event) =>
              setEditing((old) =>
                old
                  ? {
                      ...old,
                      [key]: event.target.value,
                    }
                  : old
              )
            }
          />
        )}
      </label>
    );
  }

  return (
    <section
      lang={locale}
      dir={dir}
      className="mx-auto max-w-[1200px] px-4 py-8 text-[#202820] sm:px-8 sm:py-14"
    >
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rooma-line)] pb-5">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">
            {t("dashboard")}
          </h1>

          <p className="mt-2 max-w-xl text-sm text-[color:var(--rooma-muted)]">
            {tr
              ? "Kendi ilanlarını düzenle, yayından kaldır veya yeniden yayınla."
              : "Edit, unpublish or republish your own listings."}
          </p>
        </div>

        <Link
          className={primary}
          href="/rooms/create"
        >
          <ListingIcon name="plus" />
          {t("listRoom")}
        </Link>
      </header>

      {!loading && !userId ? (
        <div className="rounded-[16px] border border-[#D5D8CB] bg-white p-8">
          <p className="font-semibold">
            {tr
              ? "İlanlarını yönetmek için giriş yapmalısın."
              : "Sign in to manage your listings."}
          </p>

          <Link
            href="/login"
            className={`${primary} mt-4`}
          >
            {tr
              ? "Giriş yap"
              : "Sign in"}
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <article className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4">
              <ListingIcon
                name="home"
                size={20}
              />

              <h2 className="mt-2 text-sm font-semibold">
                {tr
                  ? "Benim ilanlarım"
                  : "My listings"}
              </h2>

              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {listings.length}
              </p>

              <p className="mt-2 text-sm">
                {tr
                  ? `Yayında: ${published.length}`
                  : `Published: ${published.length}`}
              </p>
            </article>

            <article className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4">
              <ListingIcon
                name="wallet"
                size={20}
              />

              <h2 className="mt-2 text-sm font-semibold">
                {c.totalRent}
              </h2>

              <p className="mt-2 break-words text-2xl font-semibold">
                {sameCurrency
                  ? price(
                      combinedRent,
                      published[0]?.currency
                    )
                  : "—"}
              </p>

              <p className="mt-2 text-sm">
                {tr
                  ? "Yayındaki ilanların toplam aylık kira bedeli (gelir değil)."
                  : "Combined asking rent for published listings (not revenue)."}
              </p>
            </article>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">
              {t("listings")}{" "}

              <bdi className="text-base text-[#666E61]">
                {visible.length}/
                {listings.length}
              </bdi>
            </h2>

            <label className="flex min-h-12 items-center gap-2 rounded-[10px] border border-[#D5D8CB] bg-white px-4">
              <ListingIcon name="search" />

              <input
                aria-label={t("search")}
                placeholder={t("search")}
                value={query}
                onChange={(event) =>
                  setQuery(
                    event.target.value
                  )
                }
                className="min-w-0 bg-transparent text-sm outline-none"
              />
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}

          {loading && (
            <p
              role="status"
              className="rounded-xl bg-white p-5"
            >
              {tr
                ? "İlanlar yükleniyor..."
                : "Loading listings..."}
            </p>
          )}

          <div className="space-y-4">
            {visible.map((room) => (
              <article
                key={room.id}
                className="rounded-[16px] border border-[#D5D8CB] bg-white p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[14px] bg-[#FAF7F2] sm:w-36">
                    <Image
                      src={getPhoto(room)}
                      alt={room.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 144px"
                      unoptimized={getPhoto(room).startsWith(
                        "https://"
                      )}
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                        room.status === "published"
                          ? "bg-[#EAF3CF]"
                          : "bg-[#DCD6FA]"
                      }`}
                    >
                      {room.status === "published"
                        ? tr
                          ? "Yayında"
                          : "Published"
                        : room.status === "archived"
                          ? tr
                            ? "Yayından kaldırıldı"
                            : "Archived"
                          : tr
                            ? "Taslak"
                            : "Draft"}
                    </span>

                    <h3
                      dir="auto"
                      className="mt-2 break-words text-xl font-bold"
                    >
                      {room.title}
                    </h3>

                    <p className="mt-2 text-sm text-[#666E61]">
                      {room.neighbourhood},{" "}
                      {room.city} ·{" "}
                      {room.size_sqm} m²
                    </p>

                    <p className="mt-3 text-xl font-semibold">
                      {price(
                        room.rent,
                        room.currency
                      )}{" "}

                      <span className="text-xs font-normal text-[#666E61]">
                        {t("monthRent")}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:max-w-[280px] lg:justify-end">
                    {room.status === "published" && (
                      <Link
                        href={`/rooms/${room.id}`}
                        className={action}
                      >
                        <ListingIcon
                          name="view"
                          size={17}
                        />
                        {c.view}
                      </Link>
                    )}

                    <button
                      type="button"
                      disabled={busyId !== null}
                      className={action}
                      onClick={() => {
                        setEditing(
                          makeDraft(room)
                        );
                        setError("");
                      }}
                    >
                      <ListingIcon
                        name="edit"
                        size={17}
                      />
                      {c.edit}
                    </button>

                    <button
                      type="button"
                      disabled={busyId !== null}
                      className={action}
                      onClick={() =>
                        void changeStatus(
                          room
                        )
                      }
                    >
                      {room.status === "published"
                        ? tr
                          ? "Yayından kaldır"
                          : "Unpublish"
                        : tr
                          ? "Yayınla"
                          : "Publish"}
                    </button>

                    <button
                      type="button"
                      disabled={busyId !== null}
                      className={`${action} text-red-700`}
                      onClick={() =>
                        void deleteRoom(
                          room
                        )
                      }
                    >
                      <ListingIcon
                        name="trash"
                        size={17}
                      />
                      {tr
                        ? "Kalıcı sil"
                        : "Delete"}
                    </button>
                  </div>
                </div>

                {editing?.id === room.id && (
                  <form
                    onSubmit={saveEdit}
                    className="mt-5 space-y-4 rounded-[16px] border border-[#D5D8CB] bg-[#FAF7F2] p-5"
                  >
                    <h4 className="text-lg font-bold">
                      {tr
                        ? "İlanı düzenle"
                        : "Edit listing"}
                    </h4>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {textField(
                        "title",
                        c.title
                      )}

                      {textField(
                        "neighbourhood",
                        c.neighbourhood
                      )}

                      {textField(
                        "city",
                        c.city
                      )}

                      {textField(
                        "country",
                        c.country
                      )}

                      {textField(
                        "currency",
                        tr
                          ? "Para birimi (TRY, EUR...)"
                          : "Currency (TRY, EUR...)"
                      )}

                      {textField(
                        "rent",
                        c.rent
                      )}

                      {textField(
                        "utilities",
                        c.utilities
                      )}

                      {textField(
                        "deposit",
                        c.deposit
                      )}

                      {textField(
                        "size",
                        c.size
                      )}

                      <label className="block text-sm font-semibold">
                        {c.roomType}

                        <select
                          className={field}
                          value={editing.roomType}
                          onChange={(event) =>
                            setEditing((old) =>
                              old
                                ? {
                                    ...old,
                                    roomType:
                                      event.target.value,
                                  }
                                : old
                            )
                          }
                        >
                          <option value="private">
                            {c.private}
                          </option>

                          <option value="shared">
                            {c.shared}
                          </option>

                          <option value="studio">
                            {c.studio}
                          </option>

                          <option value="entire">
                            {tr
                              ? "Tüm ev"
                              : "Entire home"}
                          </option>
                        </select>
                      </label>

                      <label className="flex items-center gap-3 text-sm font-semibold">
                        <input
                          type="checkbox"
                          className="size-5 accent-[#527118]"
                          checked={editing.furnished}
                          onChange={(event) =>
                            setEditing((old) =>
                              old
                                ? {
                                    ...old,
                                    furnished:
                                      event.target.checked,
                                  }
                                : old
                            )
                          }
                        />

                        {t("furnished")}
                      </label>

                      <label className="block text-sm font-semibold">
                        {c.start}

                        <input
                          type="date"
                          className={field}
                          value={editing.startDate}
                          onChange={(event) =>
                            setEditing((old) =>
                              old
                                ? {
                                    ...old,
                                    startDate:
                                      event.target.value,
                                  }
                                : old
                            )
                          }
                        />
                      </label>

                      <label className="block text-sm font-semibold">
                        {c.end}

                        <input
                          type="date"
                          className={field}
                          value={editing.endDate}
                          onChange={(event) =>
                            setEditing((old) =>
                              old
                                ? {
                                    ...old,
                                    endDate:
                                      event.target.value,
                                  }
                                : old
                            )
                          }
                        />
                      </label>
                    </div>

                    {/* Yeni konum düzenleme bölümü */}
                    <div className="space-y-3 rounded-2xl border border-[#D5D8CB] bg-white p-4">
                      <h5 className="font-bold">
                        {tr
                          ? "Haritada yaklaşık konum"
                          : "Approximate map location"}
                      </h5>

                      <p className="text-sm text-[#666E61]">
                        {tr
                          ? "İlanı haritada göstermek için bölgeye tıkla. Tam adresi değil, yaklaşık konumu seç."
                          : "Click a nearby area to show the listing on the map; do not select the exact address."}
                      </p>

                      <ListingLocationMap
                        key={editing.id}
                        value={editing.coordinates}
                        onChange={(point) =>
                          setEditing((old) =>
                            old
                              ? {
                                  ...old,
                                  coordinates: point,
                                }
                              : old
                          )
                        }
                      />

                      <p className="text-sm font-semibold text-[#527118]">
                        {editing.coordinates
                          ? tr
                            ? "Konum seçildi ✓"
                            : "Location selected ✓"
                          : tr
                            ? "Konum seçilmedi"
                            : "No location selected"}
                      </p>
                    </div>

                    {textField(
                      "description",
                      c.description,
                      true
                    )}

                    <p className="text-xs text-[#666E61]">
                      {tr
                        ? "Fotoğraflar mevcut haliyle korunur. Fotoğraf düzenleme bu aşamada değiştirilmedi."
                        : "Existing photos are preserved. Photo editing is not changed in this step."}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <button
                        className={primary}
                        type="submit"
                        disabled={busyId !== null}
                      >
                        {busyId === room.id
                          ? "..."
                          : tr
                            ? "Değişiklikleri kaydet"
                            : "Save changes"}
                      </button>

                      <button
                        className={action}
                        type="button"
                        onClick={() =>
                          setEditing(null)
                        }
                      >
                        {c.cancel}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>

          {!loading &&
            userId &&
            visible.length === 0 && (
              <div className="rounded-[16px] border border-[#D5D8CB] bg-white p-8 text-center">
                <p className="text-lg font-bold">
                  {listings.length
                    ? t("noRoomMatch")
                    : c.empty}
                </p>

                {listings.length ? (
                  <button
                    type="button"
                    className={`${action} mt-4`}
                    onClick={() =>
                      setQuery("")
                    }
                  >
                    {t("clearFilters")}
                  </button>
                ) : (
                  <Link
                    href="/rooms/create"
                    className={`${primary} mt-4`}
                  >
                    {t("listRoom")}
                  </Link>
                )}
              </div>
            )}
        </>
      )}
    </section>
  );
}