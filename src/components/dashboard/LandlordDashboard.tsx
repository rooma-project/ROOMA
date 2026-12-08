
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
  () =>
    import(
      "@/components/rooms/ListingLocationMap"
    ),
  {
    ssr: false,

    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-2xl bg-[var(--rooma-raised)] p-5 text-sm text-[var(--rooma-muted)]">
        ...
      </div>
    ),
  }
);

type Status =
  | "draft"
  | "published"
  | "archived";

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
  "rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-4 py-2 text-sm font-semibold hover:border-[var(--rooma-focus)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const primary =
  "rooma-motion-press inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--rooma-lime)] px-6 py-3 font-bold text-[var(--rooma-on-accent)] hover:bg-[var(--rooma-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const field =
  "mt-2 block min-h-12 w-full rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-3 text-sm text-[var(--rooma-ink)] focus-visible:outline-2 focus-visible:outline-[var(--rooma-focus)]";

const panel =
  "rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)]";

function getPhoto(room: MyRoom) {
  const path = [
    ...(room.room_images ?? []),
  ]
    .sort(
      (a, b) => a.position - b.position
    )[0]?.storage_path;

  return path
    ? supabase.storage
        .from("room-images")
        .getPublicUrl(path).data.publicUrl
    : "/images/main3.webp";
}

function makeDraft(
  room: MyRoom
): EditDraft {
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

    startDate:
      room.available_from ?? "",

    endDate:
      room.available_until ?? "",

    coordinates: hasLocation
      ? {
          latitude: Number(
            room.approximate_lat
          ),

          longitude: Number(
            room.approximate_lng
          ),
        }
      : null,
  };
}

function errorText(
  reason: unknown,
  fallback: string
) {
  if (reason instanceof Error) {
    return reason.message;
  }

  if (
    reason &&
    typeof reason === "object" &&
    "message" in reason
  ) {
    return String(reason.message);
  }

  return fallback;
}

export default function LandlordDashboard() {
  const { locale, dir, t } =
    useLanguage();

  const c = listingCopy[locale];
  const tr = locale === "tr";

  const [listings, setListings] =
    useState<MyRoom[]>([]);

  const [userId, setUserId] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [busyId, setBusyId] =
    useState<string | null>(null);

  const [deleteId, setDeleteId] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [query, setQuery] =
    useState("");

  const [editing, setEditing] =
    useState<EditDraft | null>(null);

  // Giriş yapan kullanıcının gerçek
  // Supabase ilanlarını yükle.

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: sessionData,
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) {
        throw sessionError;
      }

      if (!sessionData.session) {
        setUserId(null);
        setListings([]);
        setEditing(null);
        setDeleteId(null);
        return;
      }

      const {
        data: auth,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!auth.user) {
        setUserId(null);
        setListings([]);
        setEditing(null);
        setDeleteId(null);
        return;
      }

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

      if (fetchError) {
        throw fetchError;
      }

      setUserId(auth.user.id);

      setListings(
        (data ?? []) as unknown as MyRoom[]
      );
    } catch (reason) {
      setUserId(null);
      setListings([]);
      setEditing(null);
      setDeleteId(null);

      setError(
        errorText(
          reason,
          tr
            ? "İlanlar yüklenemedi."
            : "Unable to load listings."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [tr]);

  useEffect(() => {
    void load();

    let timer: ReturnType<
      typeof setTimeout
    > | undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "SIGNED_OUT") {
          setUserId(null);
          setListings([]);
          setEditing(null);
          setDeleteId(null);
          setNotice("");
        }

        if (
          event === "SIGNED_IN" ||
          event === "SIGNED_OUT"
        ) {
          clearTimeout(timer);

          timer = setTimeout(() => {
            void load();
          }, 0);
        }
      }
    );

    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [load]);

  function price(
    value: number,
    currency = "TRY"
  ) {
    try {
      return new Intl.NumberFormat(
        locale,
        {
          style: "currency",
          currency,
        }
      ).format(value);
    } catch {
      return `${currency} ${value}`;
    }
  }

  function number(value: number) {
    return new Intl.NumberFormat(
      locale
    ).format(value);
  }

  function statusLabel(
    status: Status
  ) {
    switch (status) {
      case "published":
        return tr
          ? "Yayında"
          : "Published";

      case "archived":
        return tr
          ? "Yayından kaldırıldı"
          : "Archived";

      default:
        return tr
          ? "Taslak"
          : "Draft";
    }
  }

  const visible = listings.filter(
    (room) =>
      `${room.title} ${room.neighbourhood} ${room.city} ${room.country}`
        .toLocaleLowerCase(locale)
        .includes(
          query
            .trim()
            .toLocaleLowerCase(locale)
        )
  );

  const published = listings.filter(
    (room) =>
      room.status === "published"
  );

  const draftCount = listings.filter(
    (room) =>
      room.status === "draft"
  ).length;

  const archivedCount = listings.filter(
    (room) =>
      room.status === "archived"
  ).length;

  const sameCurrency = published.every(
    (room) =>
      room.currency ===
      published[0]?.currency
  );

  const combinedRent = published.reduce(
    (sum, room) =>
      sum + Number(room.rent),
    0
  );

  // İşlem öncesinde mevcut oturumu
  // ve ilan sahibini doğrula.

  async function verifyOwner() {
    const {
      data: auth,
      error: authError,
    } = await supabase.auth.getUser();

    if (
      authError ||
      !userId ||
      auth.user?.id !== userId
    ) {
      throw new Error(
        tr
          ? "Oturum değişti. Tekrar giriş yap."
          : "Session changed. Please sign in again."
      );
    }

    return userId;
  }

  // İlanı yayınla veya yayından kaldır.

  async function changeStatus(
    room: MyRoom
  ) {
    if (!userId || busyId) {
      return;
    }

    const next: Status =
      room.status === "published"
        ? "archived"
        : "published";

    if (
      next === "published" &&
      (
        room.approximate_lat === null ||
        room.approximate_lng === null
      )
    ) {
      setEditing(makeDraft(room));

      setError(
        tr
          ? "İlanı yayımlamadan önce haritadan konum seçmelisin."
          : "Choose a map location before publishing."
      );

      return;
    }

    setBusyId(room.id);
    setError("");
    setNotice("");

    try {
      const ownerId =
        await verifyOwner();

      const {
        data,
        error: updateError,
      } = await supabase
        .from("rooms")
        .update({
          status: next,
        })
        .eq("id", room.id)
        .eq("owner_id", ownerId)
        .eq("is_demo", false)
        .select("id")
        .single();

      if (updateError) {
        throw updateError;
      }

      if (!data) {
        throw new Error(
          tr
            ? "İlan güncellenemedi."
            : "Unable to update listing."
        );
      }

      setListings((previous) =>
        previous.map((item) =>
          item.id === room.id
            ? {
                ...item,
                status: next,
              }
            : item
        )
      );

      const message = tr
        ? "İlan durumu güncellendi."
        : "Listing status updated.";

      setNotice(message);
      toast.success(message);
    } catch (reason) {
      setError(
        errorText(
          reason,
          tr
            ? "İşlem başarısız."
            : "Operation failed."
        )
      );
    } finally {
      setBusyId(null);
    }
  }

  // İlan düzenleme alanlarını güncelle.

  function updateDraft<
    K extends keyof EditDraft
  >(
    key: K,
    value: EditDraft[K]
  ) {
    setEditing((previous) =>
      previous
        ? {
            ...previous,
            [key]: value,
          }
        : previous
    );

    setNotice("");
  }

  // İlan bilgilerini ve harita
  // koordinatlarını Supabase'e kaydet.

  async function saveEdit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !editing ||
      !userId ||
      busyId
    ) {
      return;
    }

    const d = editing;

    const numericFields = [
      d.rent,
      d.utilities,
      d.deposit,
      d.size,
    ];

    const amounts =
      numericFields.map(Number);

    const currency =
      d.currency.trim().toUpperCase();

    if (
      d.title.trim().length < 3 ||
      d.description.trim().length < 20 ||
      !d.city.trim() ||
      !d.country.trim() ||
      !/^[A-Z]{3}$/.test(currency) ||

      numericFields.some(
        (value) => !value.trim()
      ) ||

      amounts.some(
        (value) =>
          !Number.isFinite(value) ||
          value < 0
      ) ||

      amounts[3] <= 0 ||

      (
        d.endDate !== "" &&
        d.startDate !== "" &&
        d.endDate < d.startDate
      )
    ) {
      setError(
        tr
          ? "İlan alanlarını kontrol et. Açıklama en az 20 karakter olmalı."
          : "Check the listing fields. Description must contain at least 20 characters."
      );

      return;
    }

    if (
      d.coordinates &&
      (
        !Number.isFinite(
          d.coordinates.latitude
        ) ||

        !Number.isFinite(
          d.coordinates.longitude
        ) ||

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

    const currentRoom = listings.find(
      (room) => room.id === d.id
    );

    if (
      currentRoom?.status ===
        "published" &&
      !d.coordinates
    ) {
      setError(
        tr
          ? "Yayındaki ilan için harita konumu zorunludur."
          : "Published listings require a map location."
      );

      return;
    }

    setBusyId(d.id);
    setError("");
    setNotice("");

    try {
      const ownerId =
        await verifyOwner();

      const values = {
        title: d.title.trim(),

        description:
          d.description.trim(),

        city: d.city.trim(),

        country: d.country.trim(),

        neighbourhood:
          d.neighbourhood.trim(),

        currency,

        rent: amounts[0],

        utilities: amounts[1],

        deposit: amounts[2],

        size_sqm: amounts[3],

        furnished: d.furnished,

        room_type: d.roomType,

        available_from:
          d.startDate || null,

        available_until:
          d.endDate || null,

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
        .eq("owner_id", ownerId)
        .eq("is_demo", false)
        .select("id")
        .single();

      if (updateError) {
        throw updateError;
      }

      if (!data) {
        throw new Error(
          tr
            ? "İlan kaydedilemedi."
            : "Unable to save listing."
        );
      }

      setListings((previous) =>
        previous.map((item) =>
          item.id === d.id
            ? {
                ...item,
                ...values,
              }
            : item
        )
      );

      setEditing(null);

      const message = tr
        ? "İlan bilgileri ve konumu kaydedildi."
        : "Listing information and location saved.";

      setNotice(message);
      toast.success(message);
    } catch (reason) {
      setError(
        errorText(
          reason,
          tr
            ? "Değişiklikler kaydedilemedi."
            : "Unable to save changes."
        )
      );
    } finally {
      setBusyId(null);
    }
  }

  // Onaylanan ilanı veritabanından sil.
  // İlan sahibine ait fotoğrafları da temizle.

  async function deleteRoom(
    room: MyRoom
  ) {
    if (
      !userId ||
      busyId ||
      deleteId !== room.id
    ) {
      return;
    }

    setBusyId(room.id);
    setError("");
    setNotice("");

    try {
      const ownerId =
        await verifyOwner();

      const {
        data,
        error: deleteError,
      } = await supabase
        .from("rooms")
        .delete()
        .eq("id", room.id)
        .eq("owner_id", ownerId)
        .eq("is_demo", false)
        .select("id")
        .single();

      if (deleteError) {
        throw deleteError;
      }

      if (!data) {
        throw new Error(
          tr
            ? "İlan silinemedi."
            : "Unable to delete listing."
        );
      }

      setListings((previous) =>
        previous.filter(
          (item) => item.id !== room.id
        )
      );

      setEditing((previous) =>
        previous?.id === room.id
          ? null
          : previous
      );

      setDeleteId(null);

      const paths = (
        room.room_images ?? []
      )
        .map(
          (image) => image.storage_path
        )
        .filter((path) =>
          path.startsWith(
            `${ownerId}/${room.id}/`
          )
        );

      if (paths.length > 0) {
        const {
          error: storageError,
        } = await supabase.storage
          .from("room-images")
          .remove(paths);

        if (storageError) {
          setError(
            tr
              ? "İlan silindi ancak bazı fotoğraflar Storage'da kaldı."
              : "Listing deleted, but some photos could not be removed."
          );
        }
      }

      setNotice(c.removed);
      toast.info(c.removed);
    } catch (reason) {
      setError(
        errorText(
          reason,
          tr
            ? "İlan silinemedi."
            : "Unable to delete listing."
        )
      );
    } finally {
      setBusyId(null);
    }
  }

  type TextKey = {
    [K in keyof EditDraft]:
      EditDraft[K] extends string
        ? K
        : never;
  }[keyof EditDraft];

  function textField(
    key: TextKey,
    label: string,
    multiline = false
  ) {
    if (!editing) {
      return null;
    }

    const numeric = [
      "rent",
      "utilities",
      "deposit",
      "size",
    ].includes(key);

    const date = [
      "startDate",
      "endDate",
    ].includes(key);

    const required = [
      "title",
      "description",
      "city",
      "country",
      "currency",
      "rent",
      "utilities",
      "deposit",
      "size",
    ].includes(key);

    return (
      <label className="block min-w-0 text-sm font-semibold">
        {label}

        {multiline ? (
          <textarea
            rows={5}
            dir="auto"
            required={required}
            minLength={20}
            className={field}
            value={editing[key]}
            onChange={(event) =>
              updateDraft(
                key,
                event.target.value
              )
            }
          />
        ) : (
          <input
            type={
              numeric
                ? "number"
                : date
                  ? "date"
                  : "text"
            }
            min={
              numeric
                ? key === "size"
                  ? "0.1"
                  : "0"
                : undefined
            }
            step={
              numeric
                ? "any"
                : undefined
            }
            maxLength={
              key === "currency"
                ? 3
                : undefined
            }
            required={required}
            value={editing[key]}
            onChange={(event) =>
              updateDraft(
                key,
                key === "currency"
                  ? event.target.value.toUpperCase()
                  : event.target.value
              )
            }
            className={field}
          />
        )}
      </label>
    );
  }

  return (
    <section
      lang={locale}
      dir={dir}
      className="mx-auto max-w-[1200px] px-4 py-8 text-[var(--rooma-ink)] sm:px-8 sm:py-14"
    >

      {/* Frontend v2.2 başlık tasarımı */}

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rooma-line)] pb-5">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold sm:text-4xl">
            {t("dashboard")}
          </h1>

          <p className="mt-2 max-w-xl text-sm text-[color:var(--rooma-muted)]">
            {tr
              ? "İlanlarını yönet, güncelle ve yayımla."
              : "Manage, update and publish your listings."}
          </p>
        </div>

        <Link
          className={primary}
          href={
            userId
              ? "/rooms/create"
              : "/login"
          }
        >
          <ListingIcon name="plus" />

          {t("listRoom")}
        </Link>
      </header>

      {/* Genel işlem bildirimleri */}

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-[12px] border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {notice && (
        <p
          role="status"
          className="mb-5 rounded-[12px] bg-[var(--rooma-soft)] p-4 text-sm"
        >
          {notice}
        </p>
      )}

      {loading ? (
        <div
          role="status"
          className={`${panel} flex items-center gap-3 p-6`}
        >
          <span
            aria-hidden="true"
            className="size-5 animate-spin rounded-full border-2 border-[var(--rooma-line)] border-t-[var(--rooma-focus)]"
          />

          <p className="text-sm">
            {tr
              ? "İlanların yükleniyor..."
              : "Loading your listings..."}
          </p>
        </div>
      ) : !userId ? (
        <div
          className={`${panel} p-8 text-center`}
        >
          <h2 className="text-xl font-bold">
            {tr
              ? "Ev sahibi paneli"
              : "Landlord dashboard"}
          </h2>

          <p className="mt-3 text-sm text-[var(--rooma-muted)]">
            {error
              ? tr
                ? "Oturum veya ilan bilgileri yüklenemedi."
                : "Unable to load your session or listings."
              : tr
                ? "İlanlarını yönetmek için giriş yapmalısın."
                : "Sign in to manage your listings."}
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/login"
              className={primary}
            >
              {t("signin")}
            </Link>

            {error && (
              <button
                type="button"
                className={action}
                onClick={() => {
                  void load();
                }}
              >
                {tr
                  ? "Tekrar dene"
                  : "Try again"}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>

          {/* Gerçek ilan istatistikleri */}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article
              className={`${panel} p-4`}
            >
              <ListingIcon
                name="home"
                size={20}
              />

              <h2 className="mt-2 text-sm font-semibold">
                {t("listings")}
              </h2>

              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {number(listings.length)}
              </p>
            </article>

            <article
              className={`${panel} p-4`}
            >
              <ListingIcon
                name="view"
                size={20}
              />

              <h2 className="mt-2 text-sm font-semibold">
                {tr
                  ? "Yayındaki ilanlar"
                  : "Published listings"}
              </h2>

              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {number(published.length)}
              </p>
            </article>

            <article
              className={`${panel} p-4`}
            >
              <ListingIcon
                name="edit"
                size={20}
              />

              <h2 className="mt-2 text-sm font-semibold">
                {tr
                  ? "Taslak / Arşiv"
                  : "Draft / Archived"}
              </h2>

              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {number(draftCount)}
                {" / "}
                {number(archivedCount)}
              </p>
            </article>

            <article
              className={`${panel} p-4`}
            >
              <ListingIcon
                name="wallet"
                size={20}
              />

              <h2 className="mt-2 text-sm font-semibold">
                {c.totalRent}
              </h2>

              <p className="mt-2 break-words text-2xl font-semibold">
                <bdi>
                  {published.length === 0
                    ? "—"
                    : sameCurrency
                      ? price(
                          combinedRent,
                          published[0].currency
                        )
                      : tr
                        ? "Farklı para birimleri"
                        : "Mixed currencies"}
                </bdi>
              </p>

              <p className="mt-2 text-xs text-[var(--rooma-muted)]">
                {tr
                  ? "Yayındaki ilanların kira toplamı; gerçekleşmiş gelir değildir."
                  : "Total asking rent of published listings, not actual income."}
              </p>
            </article>
          </div>

          {/* İlan arama */}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">
              {t("listings")}{" "}

              <bdi className="text-base text-[var(--rooma-muted)]">
                {number(visible.length)}
                /
                {number(listings.length)}
              </bdi>
            </h2>

            <label className="flex min-h-12 max-w-full items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4">
              <ListingIcon name="search" />

              <input
                aria-label={t("search")}
                placeholder={t("search")}
                value={query}
                onChange={(event) => {
                  setQuery(
                    event.target.value
                  );

                  setDeleteId(null);
                }}
                className="min-w-0 bg-transparent text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--rooma-focus)]"
              />
            </label>
          </div>

          {/* Gerçek ilan kartları */}

          <div className="space-y-4">
            {visible.map((room) => (
              <article
                key={room.id}
                className={`${panel} p-4 sm:p-5`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">

                  {/* Supabase Storage fotoğrafı */}

                  <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[14px] bg-[var(--rooma-raised)] sm:w-36">
                    <Image
                      src={getPhoto(room)}
                      alt={room.title}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, 144px"
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                        room.status ===
                        "published"
                          ? "bg-[var(--rooma-soft)]"
                          : "bg-[var(--rooma-raised)] text-[var(--rooma-muted)]"
                      }`}
                    >
                      {statusLabel(
                        room.status
                      )}
                    </span>

                    <h3
                      dir="auto"
                      className="mt-2 break-words text-xl font-bold"
                    >
                      {room.title}
                    </h3>

                    <p className="mt-2 flex flex-wrap items-center gap-1 text-sm text-[var(--rooma-muted)]">
                      <ListingIcon
                        name="pin"
                        size={16}
                      />

                      <bdi>
                        {[
                          room.neighbourhood,
                          room.city,
                          room.country,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </bdi>

                      {" · "}

                      <bdi>
                        {number(
                          room.size_sqm
                        )}{" "}
                        m²
                      </bdi>

                      {" · "}

                      {t(
                        room.furnished
                          ? "furnished"
                          : "unfurnished"
                      )}
                    </p>

                    <p className="mt-3 text-xl font-semibold">
                      <bdi>
                        {price(
                          room.rent,
                          room.currency
                        )}
                      </bdi>

                      {" "}

                      <span className="text-xs font-normal text-[var(--rooma-muted)]">
                        {t("monthRent")}
                      </span>
                    </p>

                    <p className="mt-2 text-xs text-[var(--rooma-muted)]">
                      {room.approximate_lat !== null &&
                      room.approximate_lng !== null
                        ? tr
                          ? "Harita konumu mevcut"
                          : "Map location available"
                        : tr
                          ? "Harita konumu seçilmemiş"
                          : "Map location not selected"}
                    </p>
                  </div>

                  {/* İlan yönetim butonları */}

                  <div className="flex flex-wrap gap-2 lg:max-w-[320px] lg:justify-end">
                    {room.status ===
                      "published" && (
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
                      className={action}
                      disabled={
                        busyId !== null
                      }
                      aria-expanded={
                        editing?.id ===
                        room.id
                      }
                      onClick={() => {
                        setEditing(
                          editing?.id === room.id
                            ? null
                            : makeDraft(room)
                        );

                        setDeleteId(null);
                        setNotice("");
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
                      className={action}
                      disabled={
                        busyId !== null
                      }
                      onClick={() => {
                        void changeStatus(
                          room
                        );
                      }}
                    >
                      {busyId === room.id
                        ? "..."
                        : room.status ===
                            "published"
                          ? tr
                            ? "Yayından kaldır"
                            : "Unpublish"
                          : tr
                            ? "Yayımla"
                            : "Publish"}
                    </button>

                    <button
                      type="button"
                      aria-expanded={
                        deleteId === room.id
                      }
                      disabled={
                        busyId !== null
                      }
                      onClick={() => {
                        setDeleteId(
                          room.id
                        );

                        setEditing(null);
                        setNotice("");
                        setError("");
                      }}
                      className={`${action} text-red-700`}
                    >
                      <ListingIcon
                        name="trash"
                        size={17}
                      />

                      {c.remove}
                    </button>
                  </div>
                </div>

                {/* Yeni frontend silme onay paneli */}

                {deleteId === room.id && (
                  <div className="mt-4 rounded-[12px] border border-red-200 bg-red-50 p-4 text-red-900">
                    <p className="font-semibold">
                      {c.confirm}
                    </p>

                    <p className="mt-2 text-sm">
                      {tr
                        ? "Bu ilan kalıcı olarak silinecek. İlgili favori, koleksiyon ve karşılaştırma kayıtları da etkilenebilir. Bu işlem geri alınamaz."
                        : "This listing will be permanently deleted. Related favorites, collections and comparisons may also be affected. This action cannot be undone."}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={
                          busyId !== null
                        }
                        className={`${action} bg-red-700 text-white`}
                        onClick={() => {
                          void deleteRoom(
                            room
                          );
                        }}
                      >
                        {busyId === room.id
                          ? "..."
                          : c.remove}
                      </button>

                      <button
                        type="button"
                        disabled={
                          busyId !== null
                        }
                        className={action}
                        onClick={() =>
                          setDeleteId(null)
                        }
                      >
                        {c.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {/* Gerçek ilan düzenleme formu */}

                {editing?.id === room.id && (
                  <form
                    onSubmit={saveEdit}
                    aria-busy={
                      busyId === room.id
                    }
                    className="mt-5 space-y-5 rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-raised)] p-5"
                  >
                    <h4 className="text-xl font-bold">
                      {c.edit}
                    </h4>

                    <fieldset
                      disabled={
                        busyId !== null
                      }
                      className="grid min-w-0 gap-4 sm:grid-cols-2 disabled:opacity-60"
                    >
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
                          value={
                            editing.roomType
                          }
                          onChange={(event) =>
                            updateDraft(
                              "roomType",
                              event.target.value
                            )
                          }
                          className={field}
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

                      {textField(
                        "startDate",
                        c.start
                      )}

                      {textField(
                        "endDate",
                        c.end
                      )}

                      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
                        <input
                          type="checkbox"
                          className="size-5 accent-[var(--rooma-focus)]"
                          checked={
                            editing.furnished
                          }
                          onChange={(event) =>
                            updateDraft(
                              "furnished",
                              event.target.checked
                            )
                          }
                        />

                        {t("furnished")}
                      </label>

                      <div className="sm:col-span-2">
                        {textField(
                          "description",
                          c.description,
                          true
                        )}
                      </div>
                    </fieldset>

                    {/* Supabase harita konumu */}

                    <div className={`${panel} space-y-3 p-4`}>
                      <h5 className="font-bold">
                        {tr
                          ? "Haritada yaklaşık konum"
                          : "Approximate map location"}
                      </h5>

                      <p className="text-sm text-[var(--rooma-muted)]">
                        {tr
                          ? "İlanın bulunduğu bölgeye tıkla. Gizlilik için tam adres yerine yaklaşık konumu seç."
                          : "Click the listing area. Choose an approximate location instead of the exact address for privacy."}
                      </p>

                      <div
                        className={
                          busyId !== null
                            ? "pointer-events-none opacity-60"
                            : ""
                        }
                      >
                        <ListingLocationMap
                          key={editing.id}
                          value={
                            editing.coordinates
                          }
                          onChange={(point) => {
                            if (!busyId) {
                              updateDraft(
                                "coordinates",
                                point
                              );
                            }
                          }}
                        />
                      </div>

                      <p className="text-sm font-semibold text-[var(--rooma-link)]">
                        {editing.coordinates
                          ? tr
                            ? "Konum seçildi ✓"
                            : "Location selected ✓"
                          : tr
                            ? "Konum seçilmedi"
                            : "No location selected"}
                      </p>
                    </div>

                    <p className="text-xs text-[var(--rooma-muted)]">
                      {tr
                        ? "Mevcut ilan fotoğrafları korunacaktır."
                        : "Existing listing photos will be preserved."}
                    </p>

                    {error && (
                      <p
                        role="alert"
                        className="rounded-[10px] bg-red-50 p-3 text-sm text-red-800"
                      >
                        {error}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        className={primary}
                        disabled={
                          busyId !== null
                        }
                      >
                        {busyId === room.id
                          ? "..."
                          : tr
                            ? "Değişiklikleri kaydet"
                            : "Save changes"}
                      </button>

                      <button
                        type="button"
                        className={action}
                        disabled={
                          busyId !== null
                        }
                        onClick={() => {
                          setEditing(null);
                          setError("");
                        }}
                      >
                        {c.cancel}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>

          {/* İlan bulunamadığında */}

          {visible.length === 0 && (
            <div className={`${panel} p-8 text-center`}>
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
                  <ListingIcon name="plus" />

                  {t("listRoom")}
                </Link>
              )}
            </div>
          )}

          {/* Yeni v2.2 kiralama özellikleri
              gerçek veritabanı entegrasyonu
              yapılana kadar ayrı tutulur. */}

          <section
            id="viewing-requests"
            className={`${panel} mt-6 p-5 sm:p-7`}
          >
            <h2 className="text-xl font-bold">
              {tr
                ? "Oda görüntüleme ve kiralama talepleri"
                : "Viewing and rental requests"}
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-[var(--rooma-muted)]">
              {tr
                ? "Gerçek kullanıcıların görüntüleme randevuları ve kiralama talepleri için veritabanı entegrasyonu henüz tamamlanmadı."
                : "Database integration for real viewing appointments and rental requests is not yet available."}
            </p>
          </section>

          <p className="mt-5 flex items-start gap-2 text-sm text-[var(--rooma-muted)]">
            <ListingIcon
              name="info"
              size={18}
            />

            {tr
              ? "Bu panelde yalnızca hesabına ait gerçek ilanlar gösterilir. Değişiklikler Supabase veritabanına kaydedilir."
              : "Only real listings belonging to your account are displayed. Changes are saved to the Supabase database."}
          </p>
        </>
      )}
    </section>
  );
}
