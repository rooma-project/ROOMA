
"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";

import type { Room } from "@/data/rooms";
import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import { sampleMarket } from "@/lib/markets";
import { formatPrice } from "@/lib/formatPrice";
import { listingCopy } from "@/lib/listingCopy";
import { accountCopy } from "@/lib/accountCopy";

import {
  currencies,
  listingTotals,
  validateListingStep,
  type ListingDraft,
} from "@/lib/listingDraft";

import {
  createRoomListing,
  type RoomCoordinates,
} from "@/lib/supabase/roomListings";

import { toast } from "@/lib/toast";
import FormStyles from "@/components/ui/FormStyles";
import ListingIcon, {
  type ListingIconName,
} from "@/components/ui/ListingIcon";

type Photo = {
  name: string;
  url: string;
  file?: File;
};

const keys = [
  "details",
  "pricing",
  "availability",
  "photos",
  "review",
] as const;

const icons: ListingIconName[] = [
  "home",
  "wallet",
  "calendar",
  "photo",
  "check",
];

const colors = [
  "#DCD6FA",
  "#D4F65A",
  "#CFE5F5",
  "#F5B39B",
  "#EAF3CF",
];

const secondary =
  "rooma-motion-press inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#A9AFA2] bg-white px-5 py-3 text-sm font-bold hover:border-[#527118] focus-visible:outline-2 focus-visible:outline-offset-2";

// Leaflet yalnızca tarayıcıda çalışmalı.
const ListingLocationMap = dynamic(
  () => import("./ListingLocationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-2xl bg-[#FAF7F2] text-sm text-[#666E61]">
        Harita yükleniyor...
      </div>
    ),
  }
);

function Field({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold"
      >
        {label}
      </label>

      {children}
    </div>
  );
}

export default function CreateRoomForm({
  initialRoom,
}: {
  initialRoom?: Room;
}) {
  const { locale, dir, t } = useLanguage();
  const c = listingCopy[locale];
  const a = accountCopy[locale];
  const region = useRegion();

  const [d, setD] = useState<ListingDraft>(() => ({
    title: initialRoom?.title ?? "",
    city: initialRoom ? sampleMarket.city : "",
    country: initialRoom ? sampleMarket.country : "",
    neighbourhood:
      initialRoom?.location.split(",")[0].trim() ?? "",
    description: initialRoom?.description ?? "",
    currency: initialRoom ? sampleMarket.currency : "",
    rent: initialRoom ? String(initialRoom.price) : "",
    utilities: initialRoom
      ? String(initialRoom.utilities)
      : "",
    deposit: initialRoom
      ? String(initialRoom.deposit)
      : "",
    size: initialRoom ? String(initialRoom.size) : "",
    furnished: initialRoom
      ? initialRoom.furnished
        ? "yes"
        : "no"
      : "yes",
    roomType: initialRoom ? "" : "private",
    startDate: "",
    endDate: "",
  }));

  const [photos, setPhotos] = useState<Photo[]>(
    initialRoom
      ? [
          {
            name: initialRoom.title,
            url: initialRoom.image,
          },
        ]
      : []
  );

  const urls = useRef(new Set<string>());
  const heading = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState(0);

  const [error, setError] = useState<
    | null
    | "invalidForm"
    | "photoRequired"
    | "dateInvalid"
    | "photoLimit"
  >(null);

  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [savedRoomId, setSavedRoomId] = useState<
    string | null
  >(null);

  // Haritadan seçilen konum burada saklanır.
  const [coordinates, setCoordinates] =
    useState<RoomCoordinates | null>(null);

  useEffect(() => {
    const owned = urls.current;

    return () => {
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);

  function update<K extends keyof ListingDraft>(
    key: K,
    value: ListingDraft[K]
  ) {
    setD((old) => ({
      ...old,
      [key]: value,
    }));

    setError(null);
    setDone(false);
  }

  function changeCurrency(currency: string) {
    setD((old) =>
      old.currency === currency
        ? old
        : {
            ...old,
            currency,
            rent: "",
            utilities: "",
            deposit: "",
          }
    );

    setDone(false);
    setError(null);
  }

  function suggest() {
    setD((old) => ({
      ...old,
      city: region.city,
      country:
        region.market?.country ?? old.country,
      currency:
        old.currency ||
        region.market?.currency ||
        "",
    }));

    setDone(false);
    setError(null);
  }

  function addPhotos(
    e: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(
      e.currentTarget.files ?? []
    );

    e.currentTarget.value = "";

    if (!files.length) return;

    setDone(false);

    if (
      photos.length + files.length > 5 ||
      files.some(
        (file) =>
          ![
            "image/jpeg",
            "image/png",
            "image/webp",
          ].includes(file.type) ||
          file.size > 5 * 1024 * 1024
      )
    ) {
      setError("photoLimit");
      return;
    }

    const added = files.map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);

      return {
        name: file.name,
        url,
        file,
      };
    });

    setPhotos((old) => [...old, ...added]);
    setError(null);
  }

  function removePhoto(url: string) {
    if (urls.current.delete(url)) {
      URL.revokeObjectURL(url);
    }

    setPhotos((old) =>
      old.filter((photo) => photo.url !== url)
    );

    setError(null);
    setDone(false);
  }

  function go(nextStep: number) {
    setStep(nextStep);
    setError(null);
    setDone(false);

    requestAnimationFrame(() =>
      heading.current?.focus()
    );
  }

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (saving || savedRoomId) return;

    setSaveError("");

    // İlk aşamada haritadan konum seçilmiş olmalı.
    if (
      step === 0 &&
      !initialRoom &&
      !coordinates
    ) {
      setSaveError(
        locale === "tr"
          ? "Devam etmek için haritada yaklaşık konumu işaretlemelisin."
          : "Select an approximate location on the map before continuing."
      );
      return;
    }

    // Son aşamaya kadar form doğrulaması.
    if (step < 4) {
      const problem = validateListingStep(
        d,
        step,
        photos.length
      );

      if (problem) {
        setError(problem);
        return;
      }

      go(step + 1);
      return;
    }

    // Kaydetmeden önce bütün aşamaları kontrol et.
    for (let i = 0; i < 4; i++) {
      const problem = validateListingStep(
        d,
        i,
        photos.length
      );

      if (problem) {
        go(i);
        setError(problem);
        return;
      }
    }

    if (initialRoom) {
      setSaveError(
        "Mevcut örnek ilan düzenleme bu form üzerinden Supabase'e bağlı değil."
      );
      return;
    }

    if (!coordinates) {
      setSaveError(
        locale === "tr"
          ? "İlanı kaydetmeden önce haritada konum seçmelisin."
          : "Choose a map location before saving."
      );
      return;
    }

    const files = photos.flatMap((photo) =>
      photo.file ? [photo.file] : []
    );

    if (files.length !== photos.length) {
      setSaveError(
        "Fotoğrafları yeniden seçmelisin."
      );
      return;
    }

    setSaving(true);

    try {
      // İlan, fotoğraflar ve koordinatlar
      // birlikte Supabase'e kaydedilir.
      const id = await createRoomListing(
        d,
        files,
        coordinates
      );

      setSavedRoomId(id);
      setDone(true);

      toast.info(
        "İlan ve harita konumu Supabase'e kaydedildi."
      );
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "İlan kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  }

  const totals = listingTotals(d);

  const price = (amount: number) =>
    d.currency
      ? formatPrice(amount, {
          currency: d.currency,
          locale,
        })
      : "—";

  function text(
    key: keyof ListingDraft,
    label: string,
    max = 120
  ) {
    return (
      <Field
        label={label}
        id={`listing-${key}`}
      >
        <input
          id={`listing-${key}`}
          name={key}
          className="rf-field"
          dir="auto"
          maxLength={max}
          required
          value={d[key]}
          onChange={(e) =>
            update(key, e.target.value)
          }
        />
      </Field>
    );
  }

  function number(
    key: "rent" | "utilities" | "deposit" | "size",
    label: string,
    min: number
  ) {
    return (
      <Field
        label={label}
        id={`listing-${key}`}
      >
        <input
          id={`listing-${key}`}
          name={key}
          className="rf-field"
          type="number"
          min={min}
          step="any"
          required
          value={d[key]}
          onChange={(e) =>
            update(key, e.target.value)
          }
        />
      </Field>
    );
  }

  function choices(
    key: "furnished" | "roomType",
    label: string,
    options: readonly {
      value: string;
      label: string;
    }[]
  ) {
    return (
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">
          {label}
        </legend>

        <div className="rf-options">
          {options.map((option) => (
            <label
              key={option.value}
              className="rf-choice"
            >
              <input
                type="radio"
                name={key}
                value={option.value}
                checked={
                  d[key] === option.value
                }
                onChange={() =>
                  update(key, option.value)
                }
                required
              />

              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <form
      lang={locale}
      dir={dir}
      className="rf-form mx-auto max-w-[1160px] space-y-5"
      method="post"
      onSubmit={submit}
      noValidate
    >
      <FormStyles />

      <header className="rounded-[28px] bg-[#202820] p-6 text-[#FAF7F2] sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D4F65A] text-[#202820]">
            <ListingIcon
              name={initialRoom ? "edit" : "home"}
              size={26}
            />
          </span>

          <div>
            <p className="text-xs font-bold text-[#D4F65A]">
              ROOMA / {t("listRoom")}
            </p>

            <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
              {initialRoom
                ? c.edit
                : t("listRoom")}
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#D9E0D5]">
          {locale === "tr"
            ? "İlan bilgileri, konumu ve fotoğrafları Supabase'e kaydedilir."
            : "Listing details, location and photos are saved to Supabase."}
        </p>
      </header>

      <div className="rf-panel p-4 sm:p-5">
        <ol className="grid grid-cols-5 gap-1 sm:gap-3">
          {keys.map((key, i) => (
            <li
              key={key}
              className="min-w-0"
            >
              <button
                type="button"
                disabled={i > step}
                aria-current={
                  i === step ? "step" : undefined
                }
                onClick={() => go(i)}
                className={`flex min-h-[68px] w-full flex-col items-center gap-2 rounded-2xl p-2 text-center text-[11px] font-semibold sm:text-sm ${
                  i === step
                    ? "ring-2 ring-[#527118]"
                    : i > step
                      ? "opacity-55"
                      : ""
                }`}
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{
                    background: colors[i],
                    color: "#202820",
                  }}
                >
                  <ListingIcon
                    name={
                      i < step
                        ? "check"
                        : icons[i]
                    }
                  />
                </span>

                <span className="w-full break-words [overflow-wrap:anywhere]">
                  {c[key]}
                </span>
              </button>
            </li>
          ))}
        </ol>

        <progress
          className="rf-progress mt-4"
          max={5}
          value={step + 1}
          aria-label={`${step + 1}/5`}
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_.75fr]">
        <section className="rf-panel min-w-0 p-5 sm:p-8">
          <h2
            ref={heading}
            tabIndex={-1}
            className="mb-6 flex items-center gap-3 text-2xl font-bold outline-none"
          >
            <ListingIcon
              name={icons[step]}
              size={26}
            />

            {c[keys[step]]}
          </h2>

          <div
            className="grid gap-5"
            key={step}
          >
            {step === 0 && (
              <>
                {text("title", c.title, 100)}

                <div className="grid gap-4 sm:grid-cols-2">
                  {text("city", c.city)}
                  {text("country", c.country)}
                </div>

                {!initialRoom &&
                  region.ready &&
                  region.city && (
                    <button
                      type="button"
                      className={`${secondary} justify-self-start`}
                      onClick={suggest}
                    >
                      <ListingIcon name="pin" />
                      {c.useRegion}:{" "}
                      <bdi>{region.city}</bdi>
                    </button>
                  )}

                {text(
                  "neighbourhood",
                  c.neighbourhood
                )}

                {/* Yeni harita konum alanı */}
                {!initialRoom && (
                  <div className="space-y-3 rounded-2xl border border-[#D5D8CB] bg-white p-4">
                    <h3 className="text-base font-bold text-[#202820]">
                      {locale === "tr"
                        ? "Haritada yaklaşık konum seç"
                        : "Select approximate map location"}
                    </h3>

                    <p className="text-sm text-[#666E61]">
                      {locale === "tr"
                        ? "Haritayı sürükleyip yakınlaştır, ilanın bulunduğu bölgeye tıkla. Harita İstanbul'dan başlar. Tam bina adresini işaretleme."
                        : "Move and zoom the map, then click near the listing area. The map starts in Istanbul. Do not mark the exact building."}
                    </p>

                    <ListingLocationMap
                      value={coordinates}
                      onChange={(point) => {
                        setCoordinates(point);
                        setSaveError("");
                        setDone(false);
                      }}
                    />

                    <p
                      role="status"
                      className="text-sm font-semibold text-[#527118]"
                    >
                      {coordinates
                        ? locale === "tr"
                          ? "Konum seçildi ✓"
                          : "Location selected ✓"
                        : locale === "tr"
                          ? "Henüz konum seçilmedi"
                          : "No location selected"}
                    </p>
                  </div>
                )}

                <Field
                  label={c.description}
                  id="listing-description"
                >
                  <textarea
                    id="listing-description"
                    name="description"
                    className="rf-field"
                    dir="auto"
                    rows={5}
                    minLength={20}
                    maxLength={2000}
                    required
                    value={d.description}
                    onChange={(e) =>
                      update(
                        "description",
                        e.target.value
                      )
                    }
                  />

                  <p className="mt-2 text-end text-xs text-[#666E61]">
                    <bdi>
                      {d.description.length}/2000 · min 20
                    </bdi>
                  </p>
                </Field>
              </>
            )}

            {step === 1 && (
              <>
                <Field
                  label={t("currencyTitle")}
                  id="listing-currency"
                >
                  <select
                    id="listing-currency"
                    name="currency"
                    className="rf-field"
                    value={d.currency}
                    onChange={(e) =>
                      changeCurrency(e.target.value)
                    }
                    required
                    dir="ltr"
                  >
                    <option value="">—</option>

                    {currencies.map((code) => (
                      <option
                        key={code}
                        value={code}
                      >
                        {code}
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-xs text-[#666E61]">
                    {c.currencyHint}
                  </p>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  {number(
                    "rent",
                    `${c.rent} (${d.currency || "—"})`,
                    1
                  )}

                  {number(
                    "utilities",
                    `${c.utilities} (${d.currency || "—"})`,
                    0
                  )}

                  {number(
                    "deposit",
                    `${c.deposit} (${d.currency || "—"})`,
                    0
                  )}

                  {number(
                    "size",
                    c.size,
                    1
                  )}
                </div>

                {choices(
                  "furnished",
                  t("furnishing"),
                  [
                    {
                      value: "yes",
                      label: t("furnished"),
                    },
                    {
                      value: "no",
                      label: t("unfurnished"),
                    },
                  ]
                )}

                {choices(
                  "roomType",
                  c.roomType,
                  [
                    {
                      value: "private",
                      label: c.private,
                    },
                    {
                      value: "shared",
                      label: c.shared,
                    },
                    {
                      value: "studio",
                      label: c.studio,
                    },
                  ]
                )}
              </>
            )}

            {step === 2 && (
              <>
                <Field
                  label={c.start}
                  id="listing-start"
                >
                  <input
                    className="rf-field"
                    id="listing-start"
                    name="startDate"
                    type="date"
                    value={d.startDate}
                    onChange={(e) =>
                      update(
                        "startDate",
                        e.target.value
                      )
                    }
                    required
                  />
                </Field>

                <Field
                  label={c.end}
                  id="listing-end"
                >
                  <input
                    className="rf-field"
                    id="listing-end"
                    name="endDate"
                    type="date"
                    min={
                      d.startDate || undefined
                    }
                    value={d.endDate}
                    onChange={(e) =>
                      update(
                        "endDate",
                        e.target.value
                      )
                    }
                  />
                </Field>
              </>
            )}

            {step === 3 && (
              <>
                <label
                  htmlFor="photos"
                  className="rf-upload flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed p-5 text-center focus-within:ring-2"
                >
                  <ListingIcon
                    name="photo"
                    size={32}
                  />

                  <span className="font-bold">
                    {c.choosePhotos}
                  </span>

                  <span className="text-xs text-[#666E61]">
                    {c.photoLimit}
                  </span>

                  <bdi>{photos.length}/5</bdi>
                </label>

                <input
                  id="photos"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={addPhotos}
                  className="sr-only"
                />

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((photo, i) => (
                    <div
                      key={photo.url}
                      className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#FAF7F2]"
                    >
                      <Image
                        src={photo.url}
                        alt={photo.name}
                        fill
                        unoptimized
                        sizes="(max-width:640px) 50vw, 200px"
                        className="object-cover"
                      />

                      {i === 0 && (
                        <span className="absolute start-2 top-2 rounded-full bg-[#D4F65A] px-2 py-1 text-[10px] font-bold">
                          {c.cover}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          removePhoto(photo.url)
                        }
                        aria-label={`${c.remove}: ${photo.name}`}
                        className="absolute end-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#202820] text-white"
                      >
                        <ListingIcon name="x" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-[#FAF7F2]">
                  {photos[0] && (
                    <Image
                      src={photos[0].url}
                      alt={photos[0].name}
                      fill
                      unoptimized
                      sizes="(max-width:1024px) 100vw, 680px"
                      className="object-cover"
                    />
                  )}
                </div>

                <div>
                  {coordinates && (
                    <p className="mb-2 text-xs font-semibold text-[#527118]">
                      {locale === "tr"
                        ? "Harita konumu seçildi ✓"
                        : "Map location selected ✓"}
                    </p>
                  )}

                  <h3
                    className="break-words text-2xl font-bold"
                    dir="auto"
                  >
                    {d.title}
                  </h3>

                  <p
                    className="mt-2 break-words text-sm text-[#666E61]"
                    dir="auto"
                  >
                    {d.neighbourhood},{" "}
                    {d.city}, {d.country}
                  </p>

                  <p
                    className="mt-3 whitespace-pre-wrap break-words text-sm"
                    dir="auto"
                  >
                    {d.description}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-[#FAF7F2] p-4 text-sm">
                  {[
                    [
                      c.roomType,
                      d.roomType === "private"
                        ? c.private
                        : d.roomType === "shared"
                          ? c.shared
                          : c.studio,
                    ],
                    [
                      t("furnishing"),
                      t(
                        d.furnished === "yes"
                          ? "furnished"
                          : "unfurnished"
                      ),
                    ],
                    [c.size, `${d.size} m²`],
                    [
                      c.rent,
                      price(Number(d.rent)),
                    ],
                    [
                      c.utilities,
                      price(Number(d.utilities)),
                    ],
                    [
                      c.deposit,
                      price(Number(d.deposit)),
                    ],
                    [c.start, d.startDate],
                    [
                      c.end,
                      d.endDate || "—",
                    ],
                  ].map(([label, val]) => (
                    <div key={label}>
                      <dt className="text-[#666E61]">
                        {label}
                      </dt>

                      <dd className="mt-1 break-words font-bold">
                        <bdi>{val}</bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800"
            >
              {c[error]}
            </p>
          )}

          {done && (
            <div
              role="status"
              className="mt-5 rounded-2xl bg-[#EAF3CF] p-4 text-sm font-semibold"
            >
              <p>
                {locale === "tr"
                  ? "İlan Supabase'e başarıyla kaydedildi!"
                  : "Listing saved to Supabase!"}
              </p>

              <Link
                href="/map"
                className="mt-2 inline-block underline underline-offset-4"
              >
                {locale === "tr"
                  ? "Haritada görüntüle"
                  : "View on map"}
              </Link>
            </div>
          )}

          {saveError && (
            <p
              role="alert"
              className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800"
            >
              {saveError}
            </p>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            {step > 0 && (
              <button
                type="button"
                className={secondary}
                onClick={() =>
                  go(step - 1)
                }
              >
                <ListingIcon name="back" />
                {a.back}
              </button>
            )}

            <button
              type="submit"
              disabled={
                saving ||
                Boolean(savedRoomId)
              }
              className="rf-submit flex-1 gap-2 disabled:opacity-60"
            >
              {saving
                ? locale === "tr"
                  ? "Kaydediliyor..."
                  : "Saving..."
                : step === 4
                  ? a.save
                  : a.next}

              <ListingIcon
                name={
                  step === 4
                    ? "check"
                    : "arrow"
                }
              />
            </button>
          </div>
        </section>

        <aside className="min-w-0 space-y-4">
          <div className="rounded-[26px] bg-[#D4F65A] p-5">
            <ListingIcon
              name="wallet"
              size={26}
            />

            <h3 className="mt-3 text-sm font-semibold">
              {t("estimatedTotal")}
            </h3>

            <p className="mt-2 break-words text-3xl font-black">
              <bdi>
                {price(totals.monthly)}
              </bdi>
            </p>

            <p className="mt-2 text-xs">
              {c.rent} + {c.utilities}
            </p>

            <div className="mt-5 border-t border-[#202820]/20 pt-4">
              <h3 className="text-sm font-semibold">
                {c.moveIn}
              </h3>

              <p className="mt-2 break-words text-2xl font-black">
                <bdi>
                  {price(totals.moveIn)}
                </bdi>
              </p>

              <p className="mt-2 text-xs">
                {c.rent} + {c.utilities} +{" "}
                {c.deposit}
              </p>
            </div>
          </div>

          <div className="rounded-[26px] bg-[#DCD6FA] p-5">
            <ListingIcon name="info" />

            <p className="mt-3 text-sm leading-relaxed">
              {locale === "tr"
                ? "İlan bilgileri, fotoğrafları ve yaklaşık harita konumu Supabase'e kaydedilir."
                : "Listing details, photos and approximate map location are saved to Supabase."}
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}
