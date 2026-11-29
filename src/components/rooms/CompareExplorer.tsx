
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { rooms } from "@/data/rooms";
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

import { favoriteRoomDisplayId } from "@/lib/useFavorites";

import {
  comparisonCosts,
  monthlyCostGap,
  MAX_COMPARE_ROOMS,
} from "@/lib/roomComparison";

import { getPublishedRooms } from "@/lib/supabase/rooms";
import { toast } from "@/lib/toast";

const pill =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-[#D5D8CB] bg-white px-4 py-2.5 text-sm font-semibold text-[#202820] transition-colors hover:bg-[#EAF3CF] motion-reduce:transition-none";

const solid =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-[#202820] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#527118] motion-reduce:transition-none";

export default function CompareExplorer() {
  const { locale, t, arrow } = useLanguage();
  const c = exploreCopy[locale];
  const l = listingCopy[locale];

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

  const [loadError, setLoadError] = useState("");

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
              title: room.title.replace(
                /^ÖRNEK\s*-\s*/i,
                ""
              ),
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
              : "İlanlar yüklenemedi."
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

  const allRooms: CardRoom[] = [
    ...rooms.map(
      (demo) =>
        publishedRooms.find(
          (room) => room.id === demo.id
        ) ?? demo
    ),
    ...publishedRooms.filter(
      (room) => typeof room.id === "string"
    ),
  ];

  const selected: CardRoom[] =
    compareIds.flatMap<CardRoom>((id) => {
      const room = allRooms.find(
        (candidate) => candidate.id === id
      );

      return room ? [room] : [];
    });

  const available = allRooms.filter(
    (room) => !compareIds.includes(room.id)
  );

  function title(room: CardRoom) {
    return typeof room.id === "number"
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
      return localizedPrice(locale, amount);
    }

    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
      }).format(amount);
    } catch {
      return `${currency} ${localizedNumber(locale, amount)}`;
    }
  }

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
    (room) => comparisonCosts(room).monthly
  );

  const minimum =
    sameCurrency && totals.length
      ? Math.min(...totals)
      : null;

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
        money(room.price, room.currency),
    },
    {
      label: l.utilities,
      value: (room) =>
        money(room.utilities, room.currency),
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
        money(room.deposit, room.currency),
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
        `${localizedNumber(locale, room.size)} m²`,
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

  async function change(roomId: CompareRoomId) {
    if (busy || selectionsLoading) return;

    const result = await toggle(roomId);

    if (result === "added") {
      toast.success(
        t("compareAdded"),
        t("compareAddedDesc")
      );
    } else if (result === "removed") {
      toast.info(t("compareRemoved"));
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
  }

  async function reset() {
    if (busy || selectionsLoading) return;

    const success = await clear();

    if (!success) {
      toast.error(
        t("compareError"),
        t("storageError")
      );
    }
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-12 text-[#202820] sm:px-8 md:py-20 lg:px-12">
      <style>{`
        @keyframes compare-enter {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .compare-enter {
          animation: compare-enter .4s cubic-bezier(.2,.8,.2,1) both;
        }

        @media (prefers-reduced-motion: reduce) {
          .compare-enter {
            animation: none;
          }
        }
      `}</style>

      <header className="compare-enter grid items-end gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#666E61]">
            ✳ ROOMA / {t("compare")}
          </p>

          <h1 className="text-5xl font-bold leading-[1.04] tracking-tighter sm:text-6xl lg:text-7xl">
            {t("compare")}

            <em className="block font-serif font-normal">
              {t("makeItYours")}
            </em>
          </h1>

          <p className="mt-5 max-w-xl text-lg text-[#666E61]">
            {c.compareIntro}
          </p>
        </div>

        <aside className="rounded-[28px] bg-[#DCD6FA] p-6 sm:p-8">
          <p className="text-xs font-bold tracking-widest">
            {t("viewCompare")}
          </p>

          <p className="mt-3 flex items-baseline gap-2">
            <strong
              className="text-5xl tracking-tighter"
              aria-live="polite"
            >
              {compareIds.length}
            </strong>

            <span className="text-lg">
              / {MAX_COMPARE_ROOMS}
            </span>
          </p>

          <div
            className="mt-4 flex gap-2"
            aria-hidden="true"
          >
            {Array.from(
              { length: MAX_COMPARE_ROOMS },
              (_, index) => (
                <span
                  key={index}
                  className={`h-2 flex-1 rounded-full transition-colors ${
                    index < compareIds.length
                      ? "bg-[#202820]"
                      : "bg-[#B7AFD5]"
                  }`}
                />
              )
            )}
          </div>

          <p className="mt-3 text-sm text-[#51476C]">
            {t("compare")} · {MAX_COMPARE_ROOMS}
          </p>
        </aside>
      </header>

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
            selectionsLoading ||
            busy ||
            !compareIds.length
          }
          onClick={() => {
            void reset();
          }}
          className={`${pill} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {c.clearCompare}
        </button>
      </div>

      {(roomsLoading || selectionsLoading) && (
        <p
          role="status"
          className="mt-5 text-sm text-[#666E61]"
        >
          {locale === "tr"
            ? "Karşılaştırmalar yükleniyor..."
            : "Loading comparisons..."}
        </p>
      )}

      {compareError && (
        <p
          role="alert"
          className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800"
        >
          {compareError}
        </p>
      )}

      {loadError && (
        <p
          role="alert"
          className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800"
        >
          {loadError}
        </p>
      )}

      {!roomsLoading &&
        !selectionsLoading &&
        selected.length < compareIds.length && (
          <p
            role="status"
            className="mt-5 rounded-2xl bg-[#FAF7F2] p-4 text-sm text-[#666E61]"
          >
            {locale === "tr"
              ? "Seçilen ilanlardan bazıları artık yayında değil. Listeyi temizleyip tekrar seçim yapabilirsin."
              : "Some selected listings are no longer available. Clear the list to select again."}
          </p>
        )}

      {selected.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {selected.map((room) => (
            <article
              key={room.id}
              className="compare-enter overflow-hidden rounded-[26px] border border-[#D5D8CB] bg-white shadow-sm"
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
                  unoptimized={room.image.startsWith("https://")}
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                />
              </Link>

              <div className="p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#666E61]">
                  {room.location}
                </p>

                <h2 className="mt-2 text-xl font-bold">
                  <Link href={`/rooms/${room.id}`}>
                    {title(room)}
                  </Link>
                </h2>

                <p className="mt-4 text-sm text-[#666E61]">
                  {t("estimatedTotal")}
                </p>

                <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
                  {money(
                    comparisonCosts(room).monthly,
                    room.currency
                  )}
                </p>

                {selected.length >= 2 &&
                  minimum !== null &&
                  comparisonCosts(room).monthly === minimum && (
                    <p className="mt-2 inline-flex rounded-full bg-[#EAF3CF] px-3 py-1.5 text-xs font-semibold">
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
                    disabled={busy || selectionsLoading}
                    aria-label={`${l.remove}: ${title(room)}`}
                    className={`${pill} disabled:opacity-60`}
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

      {compareIds.length < MAX_COMPARE_ROOMS && (
        <section
          className="mt-6 rounded-[28px] border border-[#D5D8CB] bg-white p-5 sm:p-7"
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
            {locale === "tr"
              ? "Örnek ve gerçek ilanlar"
              : "Sample and published listings"}
          </p>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((room) => (
              <button
                key={room.id}
                type="button"
                disabled={busy || selectionsLoading}
                onClick={() => {
                  void change(room.id);
                }}
                className="flex min-h-14 items-center gap-3 rounded-2xl border border-[#D5D8CB] bg-[#FAF7F2] p-3 text-start transition-colors hover:bg-[#EAF3CF] disabled:opacity-60"
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-[#D4F65A] text-xl font-bold"
                  aria-hidden="true"
                >
                  +
                </span>

                <span className="min-w-0">
                  <span className="block text-sm font-bold">
                    {title(room)}
                  </span>

                  <span className="block text-xs text-[#666E61]">
                    {money(
                      comparisonCosts(room).monthly,
                      room.currency
                    )}{" "}
                    · {t("estimatedTotal")}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {selected.length >= 2 && !sameCurrency && (
        <p
          role="status"
          className="mt-8 rounded-[20px] border border-[#D5D8CB] bg-white p-5 text-sm text-[#666E61]"
        >
          {locale === "tr"
            ? "İlanların para birimleri farklı olduğu için tutar farkı ve en ucuz ilan hesaplanmıyor. Tutarları kendi para birimleriyle görebilirsin."
            : "These listings use different currencies, so the price gap and lowest-cost label are not calculated."}
        </p>
      )}

      {gap !== null && (
        <section
          className="compare-enter mt-8 grid gap-4 md:grid-cols-2"
          aria-label={c.monthlyGap}
        >
          <div className="rounded-[28px] bg-[#D4F65A] p-6 sm:p-8">
            <p className="text-xs font-bold tracking-widest">
              {c.monthlyGap}
            </p>

            <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
              {money(gap, currency)}
            </p>

            <p className="mt-3 text-sm">
              {t("estimatedTotal")} · {t("minimum")} /{" "}
              {t("maximum")}
            </p>
          </div>

          <div className="rounded-[28px] bg-[#202820] p-6 text-white sm:p-8">
            <p className="text-xs font-bold tracking-widest text-[#DCD6FA]">
              {c.yearlyGap}
            </p>

            <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums text-[#D4F65A]">
              {money(gap * 12, currency)}
            </p>

            <p className="mt-3 text-sm text-[#D9E0D5]">
              {c.yearlyNote}
            </p>
          </div>
        </section>
      )}

      {selected.length >= 2 && (
        <section
          className="compare-enter mt-8"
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
            className="mt-5 overflow-x-auto rounded-[26px] border border-[#D5D8CB] bg-white"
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
                      scope="col"
                      key={room.id}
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
                        {row.value(room)}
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
