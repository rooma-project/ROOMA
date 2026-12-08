
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type { CardRoom } from "@/components/rooms/RoomCard";

import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";
import { listingCopy } from "@/lib/listingCopy";

import {
  localizeAmenity,
  localizeRoomTitle,
  localizedNumber,
  localizedPrice,
} from "@/lib/sampleContentCopy";

import {
  useCompare,
  type CompareRoomId,
} from "@/lib/useCompare";

import {
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import {
  comparisonCosts,
  monthlyCostGap,
  MAX_COMPARE_ROOMS,
} from "@/lib/roomComparison";

import {
  getPublishedRooms,
} from "@/lib/supabase/rooms";

import { toast } from "@/lib/toast";

const pill =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#D5D8CB] bg-white px-4 py-2.5 text-sm font-semibold text-[#202820] transition-colors hover:bg-[#EAF3CF] motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50";

const solid =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#202820] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#527118] motion-reduce:transition-none";

export default function CompareExplorer() {
  const { locale, t, arrow } =
    useLanguage();

  const c = exploreCopy[locale];
  const l = listingCopy[locale];

  const tr = locale === "tr";

  const {
    compareIds,
    toggle,
    clear,
    loading: selectionsLoading,
    busy,
    error: compareError,
  } = useCompare();

  const [publishedRooms, setPublishedRooms] =
    useState<CardRoom[]>([]);

  const [roomsLoading, setRoomsLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  // Supabase'deki yayımlanmış ilanları getir.

  useEffect(() => {
    let active = true;

    getPublishedRooms()
      .then((listings) => {
        if (!active) return;

        setPublishedRooms(
          listings.map(
            (room): CardRoom => ({
              id: room.isDemo
                ? favoriteRoomDisplayId(room.id)
                : room.id,

              title: room.isDemo
                ? room.title.replace(
                    /^ÖRNEK\s*-\s*/i,
                    ""
                  )
                : room.title,

              location: room.location,
              price: room.rent,
              utilities: room.utilities,
              deposit: room.deposit,
              size: room.size,
              furnished: room.furnished,

              image:
                room.imageUrl ??
                "/images/main3.webp",

              description: room.description,
              amenities: room.amenities,
              isDemo: room.isDemo,
              currency: room.currency,
            })
          )
        );
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load listings."
          );
        }
      })
      .finally(() => {
        if (active) {
          setRoomsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Kullanıcının karşılaştırmaya eklediği
  // gerçek Supabase ilanları.

  const selected: CardRoom[] =
    compareIds.flatMap<CardRoom>((id) => {
      const room = publishedRooms.find(
        (candidate) =>
          candidate.id === id
      );

      return room ? [room] : [];
    });

  const available = publishedRooms.filter(
    (room) =>
      !compareIds.includes(room.id)
  );

  const loading =
    roomsLoading ||
    selectionsLoading;

  function title(room: CardRoom) {
    return typeof room.id === "number" &&
      room.isDemo
      ? localizeRoomTitle(locale, {
          id: room.id,
          title: room.title,
        })
      : room.title;
  }

  function money(
    amount: number,
    currency = "TRY"
  ) {
    if (currency === "TRY") {
      return localizedPrice(
        locale,
        amount
      );
    }

    try {
      return new Intl.NumberFormat(
        locale,
        {
          style: "currency",
          currency,
        }
      ).format(amount);
    } catch {
      return `${currency} ${localizedNumber(
        locale,
        amount
      )}`;
    }
  }

  // Farklı para birimleri arasında
  // yanlış fiyat karşılaştırmasını engelle.

  const sameCurrency =
    selected.length > 0 &&
    selected.every(
      (room) =>
        (room.currency ?? "TRY") ===
        (selected[0].currency ?? "TRY")
    );

  const currency =
    selected[0]?.currency ?? "TRY";

  const gap = sameCurrency
    ? monthlyCostGap(selected)
    : null;

  const totals = selected.map(
    (room) =>
      comparisonCosts(room).monthly
  );

  const minimum =
    sameCurrency && totals.length
      ? Math.min(...totals)
      : null;

  // Seçilen ilanların bütün özelliklerini
  // karşılaştırma tablosuna dahil et.

  const features = [
    ...new Set(
      selected.flatMap(
        (room) => room.amenities
      )
    ),
  ].sort((a, b) =>
    a.localeCompare(b)
  );

  const rows: {
    label: string;
    value: (room: CardRoom) => string;
    cost?: boolean;
  }[] = [
    {
      label: l.rent,

      value: (room) =>
        money(
          room.price,
          room.currency
        ),
    },

    {
      label: l.utilities,

      value: (room) =>
        money(
          room.utilities,
          room.currency
        ),
    },

    {
      label: t("estimatedTotal"),

      value: (room) =>
        money(
          comparisonCosts(room).monthly,
          room.currency
        ),

      cost: true,
    },

    {
      label: l.deposit,

      value: (room) =>
        money(
          room.deposit,
          room.currency
        ),
    },

    {
      label: l.moveIn,

      value: (room) =>
        money(
          comparisonCosts(room).moveIn,
          room.currency
        ),
    },

    {
      label: c.yearlyCost,

      value: (room) =>
        money(
          comparisonCosts(room).yearly,
          room.currency
        ),
    },

    {
      label: l.size,

      value: (room) =>
        `${localizedNumber(
          locale,
          room.size
        )} m²`,
    },

    {
      label: t("furnishing"),

      value: (room) =>
        room.furnished
          ? t("furnished")
          : t("unfurnished"),
    },

    ...features.map((feature) => ({
      label: localizeAmenity(
        locale,
        feature
      ),

      value: (room: CardRoom) =>
        room.amenities.includes(feature)
          ? `${c.listed} ✓`
          : c.unlisted,
    })),
  ];

  // İlanı Supabase karşılaştırma
  // listesine ekle veya çıkar.

  async function change(
    roomId: CompareRoomId
  ) {
    if (busy || loading) return;

    try {
      const result =
        await toggle(roomId);

      if (result === "added") {
        toast.success(
          t("compareAdded"),
          t("compareAddedDesc")
        );
      } else if (result === "removed") {
        toast.info(
          t("compareRemoved")
        );
      } else if (result === "limit") {
        toast.info(
          t("compareFull"),
          t("compareFullDesc")
        );
      } else {
        toast.error(
          t("compareError"),
          t("storageError")
        );
      }
    } catch {
      toast.error(
        t("compareError"),
        t("storageError")
      );
    }
  }

  // Karşılaştırma listesini temizle.

  async function reset() {
    if (busy || loading) return;

    try {
      const success = await clear();

      if (!success) {
        toast.error(
          t("compareError"),
          t("storageError")
        );
      }
    } catch {
      toast.error(
        t("compareError"),
        t("storageError")
      );
    }
  }

  return (
    <section
      lang={locale}
      className="mx-auto max-w-[1440px] px-4 py-12 text-[#202820] sm:px-8 md:py-10 lg:px-12"
    >

      {/* Frontend v2.2 sayfa başlığı */}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("compare")}
          </h1>

          <p className="mt-2 text-sm text-[#666E61]">
            {c.compareIntro}

            {" · "}

            {tr
              ? "Yayımlanmış ilanlar"
              : "Published listings"}
          </p>
        </div>

        <p
          className="text-sm font-semibold"
          aria-live="polite"
        >
          {loading
            ? "…"
            : localizedNumber(
                locale,
                compareIds.length
              )}

          {" / "}

          {MAX_COMPARE_ROOMS}
        </p>
      </header>

      {/* Sayfa işlem butonları */}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/rooms"
          className={pill}
        >
          {arrow} {t("backToExplore")}
        </Link>

        <button
          type="button"
          disabled={
            !compareIds.length ||
            busy ||
            loading
          }
          onClick={() => {
            void reset();
          }}
          className={pill}
        >
          {c.clearCompare}
        </button>
      </div>

      {/* Yüklenme durumu */}

      {loading && (
        <div
          role="status"
          className="mt-6 flex items-center gap-3 rounded-[16px] border border-[#D5D8CB] bg-white p-5"
        >
          <span
            aria-hidden="true"
            className="size-5 animate-spin rounded-full border-2 border-[#D5D8CB] border-t-[#527118]"
          />

          <p className="text-sm">
            {tr
              ? "Karşılaştırma listesi yükleniyor..."
              : "Loading comparison list..."}
          </p>
        </div>
      )}

      {/* Supabase hata mesajları */}

      {loadError && (
        <div
          role="alert"
          className="mt-6 rounded-[14px] border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          <p>
            {tr
              ? "İlanlar yüklenemedi."
              : "Unable to load listings."}
          </p>

          <p className="mt-2">
            {loadError}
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

      {compareError && (
        <p
          role="alert"
          className="mt-6 rounded-[14px] border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {compareError}
        </p>
      )}

      {/* Artık yayında olmayan ilanlar */}

      {!loading &&
        !loadError &&
        selected.length <
          compareIds.length && (
          <p
            role="status"
            className="mt-5 rounded-[14px] bg-[#FAF7F2] p-4 text-sm text-[#666E61]"
          >
            {tr
              ? "Seçilen ilanlardan bazıları artık yayında değil. Listeyi temizleyip tekrar seçim yapabilirsin."
              : "Some selected listings are no longer available. Clear the list to select again."}
          </p>
        )}

      {/* Seçili ilan kartları */}

      {!loading &&
        !loadError &&
        selected.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {selected.map((room) => (
              <article
                key={room.id}
                className="overflow-hidden rounded-[14px] border border-[#D5D8CB] bg-white"
              >
                <Link
                  href={`/rooms/${room.id}`}
                  className="block overflow-hidden"
                >
                  <Image
                    src={room.image}
                    alt={title(room)}
                    width={640}
                    height={480}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    unoptimized={
                      room.image.startsWith(
                        "https://"
                      ) ||
                      room.image.startsWith(
                        "http://"
                      )
                    }
                    className="aspect-[4/3] w-full object-cover motion-reduce:transition-none"
                  />
                </Link>

                <div className="p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">
                    {room.location}
                  </p>

                  {room.isDemo && (
                    <p className="mt-1 text-xs text-[#666E61]">
                      {t("sampleListings")}
                    </p>
                  )}

                  <h2 className="mt-2 text-xl font-bold">
                    <Link
                      href={`/rooms/${room.id}`}
                    >
                      {title(room)}
                    </Link>
                  </h2>

                  <p className="mt-4 text-sm text-[#666E61]">
                    {t("estimatedTotal")}
                  </p>

                  <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
                    <bdi>
                      {money(
                        comparisonCosts(room)
                          .monthly,
                        room.currency
                      )}
                    </bdi>
                  </p>

                  {selected.length >= 2 &&
                    minimum !== null &&
                    comparisonCosts(room)
                      .monthly ===
                      minimum && (
                      <p className="mt-2 inline-flex rounded-[10px] bg-[#EAF3CF] px-3 py-1.5 text-xs font-semibold">
                        {c.lowest}
                      </p>
                    )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/rooms/${room.id}`}
                      className={solid}
                    >
                      {l.view} {arrow}
                    </Link>

                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`${l.remove}: ${title(
                        room
                      )}`}
                      className={pill}
                      onClick={() => {
                        void change(room.id);
                      }}
                    >
                      {l.remove} ×
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

      {/* Karşılaştırmaya yeni ilan ekleme */}

      {!loading &&
        !loadError &&
        compareIds.length <
          MAX_COMPARE_ROOMS && (
          <section
            className="mt-6 rounded-[16px] border border-[#D5D8CB] bg-white p-5 sm:p-7"
            aria-labelledby="compare-add"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">
              {c.addRoom}
            </p>

            <h2
              id="compare-add"
              className="mt-2 text-2xl font-bold"
            >
              {c.compareIntro}
            </h2>

            <p className="mt-2 text-sm text-[#666E61]">
              {tr
                ? "Örnek ve gerçek yayımlanmış ilanlar"
                : "Sample and published listings"}
            </p>

            {available.length === 0 && (
              <p className="mt-4 text-sm text-[#666E61]">
                {tr
                  ? "Eklenebilecek başka ilan bulunamadı."
                  : "No additional listings available."}
              </p>
            )}

            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {available.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void change(room.id);
                  }}
                  className="flex min-h-14 items-center gap-3 rounded-2xl border border-[#D5D8CB] bg-[#FAF7F2] p-3 text-start transition-colors hover:bg-[#EAF3CF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#C8E66B] text-xl font-bold"
                    aria-hidden="true"
                  >
                    +
                  </span>

                  <span className="min-w-0">
                    <span className="block break-words text-sm font-bold">
                      {title(room)}
                    </span>

                    <span className="block text-xs text-[#666E61]">
                      <bdi>
                        {money(
                          comparisonCosts(room)
                            .monthly,
                          room.currency
                        )}
                      </bdi>

                      {" · "}

                      {t("estimatedTotal")}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

      {/* Farklı para birimi uyarısı */}

      {!loading &&
        !loadError &&
        selected.length >= 2 &&
        !sameCurrency && (
          <p
            role="status"
            className="mt-8 rounded-[14px] border border-[#D5D8CB] bg-white p-5 text-sm text-[#666E61]"
          >
            {tr
              ? "İlanların para birimleri farklı olduğu için fiyat farkı ve en ucuz ilan hesaplanmıyor. Tutarlar kendi para birimleriyle gösterilmektedir."
              : "These listings use different currencies, so the price gap and lowest-cost listing are not calculated. Prices are displayed in their original currencies."}
          </p>
        )}

      {/* Aylık ve yıllık maliyet farkı */}

      {!loading &&
        !loadError &&
        gap !== null && (
          <section
            className="mt-8 grid gap-4 md:grid-cols-2"
            aria-label={c.monthlyGap}
          >
            <div className="rounded-[16px] bg-[#C8E66B] p-6 sm:p-8">
              <p className="text-xs font-bold tracking-widest">
                {c.monthlyGap}
              </p>

              <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
                <bdi>
                  {money(gap, currency)}
                </bdi>
              </p>

              <p className="mt-3 text-sm">
                {t("estimatedTotal")}

                {" · "}

                {t("minimum")} /{" "}

                {t("maximum")}
              </p>
            </div>

            <div className="rounded-[16px] bg-[#202820] p-6 text-white sm:p-8">
              <p className="text-xs font-bold tracking-widest text-[#DCD6FA]">
                {c.yearlyGap}
              </p>

              <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums text-[#D4F65A]">
                <bdi>
                  {money(
                    gap * 12,
                    currency
                  )}
                </bdi>
              </p>

              <p className="mt-3 text-sm text-[#D9E0D5]">
                {c.yearlyNote}
              </p>
            </div>
          </section>
        )}

      {/* Detaylı ilan karşılaştırma tablosu */}

      {!loading &&
        !loadError &&
        selected.length >= 2 && (
          <section
            className="mt-8"
            aria-labelledby="compare-table-title"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">
              {c.details}
            </p>

            <h2
              id="compare-table-title"
              className="mt-2 text-3xl font-bold tracking-tight"
            >
              {t("compare")}
            </h2>

            <p className="mt-2 text-sm text-[#666E61]">
              {c.scroll}
            </p>

            <div
              className="mt-5 overflow-x-auto rounded-[14px] border border-[#D5D8CB] bg-white"
              tabIndex={0}
              role="region"
              aria-label={c.details}
            >
              <table className="w-full min-w-[620px] border-collapse text-start text-sm">
                <caption className="sr-only">
                  {t("compare")}
                </caption>

                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="p-4 text-start text-[#666E61]"
                    >
                      {t("compare")}
                    </th>

                    {selected.map((room) => (
                      <th
                        key={room.id}
                        scope="col"
                        className="min-w-[155px] p-4 text-start"
                      >
                        {title(room)}

                        <span className="mt-1 block text-xs font-normal text-[#666E61]">
                          {room.location}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={`${index}-${row.label}`}
                      className={
                        row.cost
                          ? "bg-[#EAF3CF]"
                          : "border-t border-[#E5E6DF]"
                      }
                    >
                      <th
                        scope="row"
                        className="p-4 text-start font-semibold"
                      >
                        {row.label}
                      </th>

                      {selected.map((room) => (
                        <td
                          key={room.id}
                          className="p-4 tabular-nums"
                        >
                          <bdi>
                            {row.value(room)}
                          </bdi>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#666E61]">
              {c.costNote}
            </p>
          </section>
        )}
    </section>
  );
}
