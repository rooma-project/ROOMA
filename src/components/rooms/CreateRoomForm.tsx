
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
  updateRoomListing,
  type EditableRoomListing,
  type ListingEditPhoto,
  type RoomCoordinates,
} from "@/lib/supabase/roomListings";

import { toast } from "@/lib/toast";

import DesignDateRange from "@/components/ui/DesignDateRange";
import DesignSelect from "@/components/ui/DesignSelect";
import FormStyles from "@/components/ui/FormStyles";

import ListingIcon, {
  type ListingIconName,
} from "@/components/ui/ListingIcon";

type Photo = {
  name: string;
  url: string;
  file?: File;
  storagePath?: string;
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
  "var(--rooma-soft)",
  "var(--rooma-soft)",
  "var(--rooma-soft)",
  "var(--rooma-soft)",
  "var(--rooma-soft)",
];

const secondary =
  "rooma-motion-press inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-5 py-3 text-sm font-bold hover:border-[var(--rooma-focus)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const ListingLocationMap = dynamic(
  () => import("./ListingLocationMap"),
  {
    ssr: false,

    loading: () => (
      <div
        role="status"
        className="flex h-72 items-center justify-center rounded-[14px] bg-[var(--rooma-raised)] text-sm text-[var(--rooma-muted)]"
      >
        ...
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

function getErrorMessage(
  error: unknown,
  fallback: string
) {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error
  ) {
    return String(error.message);
  }

  return fallback;
}

export default function CreateRoomForm({
  initialRoom,
  editableListing,
}: {
  initialRoom?: Room;
  editableListing?: EditableRoomListing;
}) {
  const { locale, dir, t } =
    useLanguage();

  const c = listingCopy[locale];
  const a = accountCopy[locale];
  const region = useRegion();

  const tr = locale === "tr";

  const [d, setD] =
    useState<ListingDraft>(() => editableListing ? { ...editableListing.draft } : ({
      title:
        initialRoom?.title ?? "",

      city:
        initialRoom
          ? sampleMarket.city
          : "",

      country:
        initialRoom
          ? sampleMarket.country
          : "",

      neighbourhood:
        initialRoom?.location
          .split(",")[0]
          .trim() ?? "",

      description:
        initialRoom?.description ?? "",

      currency:
        initialRoom
          ? sampleMarket.currency
          : "",

      rent:
        initialRoom
          ? String(initialRoom.price)
          : "",

      utilities:
        initialRoom
          ? String(initialRoom.utilities)
          : "",

      deposit:
        initialRoom
          ? String(initialRoom.deposit)
          : "",

      size:
        initialRoom
          ? String(initialRoom.size)
          : "",

      furnished:
        initialRoom
          ? initialRoom.furnished
            ? "yes"
            : "no"
          : "yes",

      roomType:
        initialRoom ? "" : "private",

      startDate: "",
      endDate: "",
    }));

  const [photos, setPhotos] =
    useState<Photo[]>(
      editableListing ? editableListing.photos.map((photo) => ({
        name: photo.storagePath.split("/").pop() ?? editableListing.draft.title,
        url: photo.url,
        storagePath: photo.storagePath,
      })) : initialRoom
        ? [
            {
              name: initialRoom.title,
              url: initialRoom.image,
            },
          ]
        : []
    );

  const urls =
    useRef(new Set<string>());

  const heading =
    useRef<HTMLHeadingElement>(null);

  const previewHeading =
    useRef<HTMLHeadingElement>(null);

  const [step, setStep] =
    useState(0);

  const [error, setError] =
    useState<
      | null
      | "invalidForm"
      | "photoRequired"
      | "dateInvalid"
      | "photoLimit"
    >(null);

  const [done, setDone] =
    useState(false);

  const [viewing, setViewing] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const savingRef = useRef(false);

  const [saveError, setSaveError] =
    useState("");

  const [savedRoomId, setSavedRoomId] =
    useState<string | null>(null);

  const [coordinates, setCoordinates] =
    useState<RoomCoordinates | null>(editableListing?.coordinates ?? null);

  // Fotoğraf önizleme URL'lerini
  // bileşen kapandığında temizle.

  useEffect(() => {
    const owned = urls.current;

    return () => {
      owned.forEach((url) =>
        URL.revokeObjectURL(url)
      );

      owned.clear();
    };
  }, []);

  const locked =
    saving || Boolean(savedRoomId);

  function update<
    K extends keyof ListingDraft
  >(
    key: K,
    value: ListingDraft[K]
  ) {
    if (locked) return;

    setD((old) => ({
      ...old,
      [key]: value,
    }));

    setError(null);
    setSaveError("");
    setDone(false);
  }

  function changeCurrency(
    currency: string
  ) {
    if (locked) return;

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
    setSaveError("");
  }

  // Kullanıcının seçtiği bölgeyi
  // ilan formuna aktar.

  function suggest() {
    if (locked) return;

    setD((old) => ({
      ...old,

      city: region.city,

      country:
        region.market?.country ??
        old.country,

      currency:
        old.currency ||
        region.market?.currency ||
        "",
    }));

    setDone(false);
    setError(null);
    setSaveError("");
  }

  // Gerçek File nesnelerini sakla.
  // Storage yüklemesinde kullanılacak.

  function addPhotos(
    e: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(
      e.currentTarget.files ?? []
    );

    e.currentTarget.value = "";

    if (
      !files.length ||
      locked
    ) {
      return;
    }

    setDone(false);
    setSaveError("");

    if (
      photos.length + files.length > 5 ||

      files.some(
        (file) =>
          ![
            "image/jpeg",
            "image/png",
            "image/webp",
          ].includes(file.type) ||

          file.size >
            5 * 1024 * 1024 ||

          file.size === 0
      )
    ) {
      setError("photoLimit");
      return;
    }

    const added = files.map(
      (file): Photo => {
        const url =
          URL.createObjectURL(file);

        urls.current.add(url);

        return {
          name: file.name,
          url,
          file,
        };
      }
    );

    setPhotos((old) => [
      ...old,
      ...added,
    ]);

    setError(null);
  }

  function removePhoto(
    url: string
  ) {
    if (locked) return;

    if (urls.current.delete(url)) {
      URL.revokeObjectURL(url);
    }

    setPhotos((old) =>
      old.filter(
        (photo) =>
          photo.url !== url
      )
    );

    setError(null);
    setSaveError("");
    setDone(false);
  }

  function go(
    nextStep: number
  ) {
    if (locked) return;

    setStep(nextStep);
    setError(null);
    setSaveError("");
    setDone(false);

    requestAnimationFrame(() =>
      heading.current?.focus()
    );
  }

  // Beş aşamalı formun
  // doğrulama ve kayıt işlemleri.

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (
      savingRef.current ||
      savedRoomId
    ) {
      return;
    }

    setSaveError("");

    // Harita konumu zorunlu.

    if (
      step === 0 &&
      (!initialRoom || Boolean(editableListing)) &&
      !coordinates
    ) {
      setSaveError(
        tr
          ? "Devam etmek için haritadan yaklaşık konum seçmelisin."
          : "Select an approximate map location before continuing."
      );

      return;
    }

    // İlk dört aşamayı doğrula.

    if (step < 4) {
      const problem =
        validateListingStep(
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

    // Son aşamada bütün alanları
    // yeniden doğrula.

    for (
      let i = 0;
      i < 4;
      i++
    ) {
      const problem =
        validateListingStep(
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

    // Eski örnek ilan düzenleme rotası
    // gerçek veritabanı kaydı oluşturmaz.

    if (initialRoom && !editableListing) {
      setSaveError(
        tr
          ? "Bu örnek ilan önizlemesidir. Gerçek ilanlarını ev sahibi panelinden düzenleyebilirsin."
          : "This is a sample listing preview. Edit your real listings from the landlord dashboard."
      );

      setDone(true);
      return;
    }

    if (!coordinates) {
      go(0);

      setSaveError(
        tr
          ? "Harita konumu seçilmelidir."
          : "A map location is required."
      );

      return;
    }

    const files = photos
      .map((photo) => photo.file)
      .filter(
        (file): file is File =>
          Boolean(file)
      );

    if (
      !editableListing && (files.length < 1 ||
      files.length > 5)
    ) {
      go(3);
      setError("photoRequired");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(null);
    setDone(false);

    try {
      // Supabase:
      // 1. İlanı taslak oluştur.
      // 2. Fotoğrafları Storage'a yükle.
      // 3. Fotoğraf kayıtlarını oluştur.
      // 4. İlanı yayımla.

      const id =
        editableListing
          ? await updateRoomListing(
              editableListing,
              d,
              photos.map((photo): ListingEditPhoto => {
                if (photo.file) return { file: photo.file };
                if (photo.storagePath) return { storagePath: photo.storagePath };
                throw new Error("Invalid listing photo.");
              }),
              coordinates
            )
          : await createRoomListing(d, files, coordinates);

      setSavedRoomId(id);
      setDone(true);

      toast.success(
        editableListing
          ? (tr ? "İlanın başarıyla güncellendi." : "Your listing has been updated.")
          : tr
          ? "İlanın başarıyla yayımlandı."
          : "Your listing has been published."
      );
    } catch (reason) {
      const message =
        getErrorMessage(
          reason,
          tr
            ? "İlan kaydedilemedi. Tekrar dene."
            : "Unable to save the listing. Please try again."
        );

      setSaveError(message);

      toast.error(
        tr
          ? "İlan kaydedilemedi."
          : "Unable to save listing.",
        message
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const totals =
    listingTotals(d);

  const price = (
    amount: number
  ) =>
    d.currency
      ? formatPrice(amount, {
          currency: d.currency,
          locale,
        })
      : "—";

  const displayDate = (
    date: string
  ) =>
    date
      ? new Intl.DateTimeFormat(
          locale,
          {
            dateStyle: "medium",
            timeZone: "UTC",
            calendar: "gregory",
          }
        ).format(
          new Date(
            `${date}T00:00:00Z`
          )
        )
      : "—";

  const viewLabel =
    tr
      ? "İlanı görüntüle"
      : locale === "en"
        ? "View listing"
        : c.view;

  const formNote =
    editableListing
      ? (tr ? "Mevcut ilan bilgilerini düzenleyip değişiklikleri kaydedebilirsin." : "Edit your existing listing and save your changes.")
      : initialRoom
      ? c.demoNote
      : tr
        ? "İlan bilgilerin ve fotoğrafların ROOMA hesabına kaydedilir. Son aşamada ilanını yayımlayabilirsin."
        : "Your listing information and photos are saved to your ROOMA account. You can publish your listing in the final step.";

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
          disabled={locked}
          value={d[key]}
          onChange={(e) =>
            update(
              key,
              e.target.value
            )
          }
        />
      </Field>
    );
  }

  function number(
    key:
      | "rent"
      | "utilities"
      | "deposit"
      | "size",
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
          disabled={locked}
          value={d[key]}
          onChange={(e) =>
            update(
              key,
              e.target.value
            )
          }
        />
      </Field>
    );
  }

  function choices(
    key:
      | "furnished"
      | "roomType",

    label: string,

    options: readonly {
      value: string;
      label: string;
    }[]
  ) {
    return (
      <fieldset
        disabled={locked}
        className="min-w-0"
      >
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
                  d[key] ===
                  option.value
                }
                onChange={() =>
                  update(
                    key,
                    option.value
                  )
                }
                required
              />

              <span>
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  // Frontend v2.2 ilan önizlemesi.

  if (viewing) {
    return (
      <section
        lang={locale}
        dir={dir}
        className="rf-form mx-auto max-w-[1160px] space-y-5"
      >
        <FormStyles />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={secondary}
            onClick={() =>
              setViewing(false)
            }
          >
            <ListingIcon name="back" />

            {a.back}
          </button>

          <span className="rounded-[10px] bg-[var(--rooma-raised)] px-3 py-2 text-sm">
            {c.review}
          </span>

          {savedRoomId && (
            <Link
              href={`/rooms/${savedRoomId}`}
              className={secondary}
            >
              <ListingIcon name="view" />

              {viewLabel}
            </Link>
          )}
        </div>

        <header className="space-y-2">
          <h2
            ref={previewHeading}
            tabIndex={-1}
            dir="auto"
            className="break-words text-3xl font-semibold tracking-tight outline-none sm:text-4xl"
          >
            {d.title}
          </h2>

          <p
            dir="auto"
            className="break-words text-sm text-[color:var(--rooma-muted)]"
          >
            {d.neighbourhood},{" "}
            {d.city},{" "}
            {d.country}
          </p>

          <p className="rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-raised)] p-3 text-sm">
            {savedRoomId
              ? editableListing
                ? (tr ? "İlan başarıyla güncellendi." : "Listing updated successfully.")
                : tr
                ? "İlan başarıyla yayımlandı."
                : "Listing published successfully."
              : tr
                ? "İlan önizlemesi"
                : "Listing preview"}
          </p>
        </header>

        <div className="space-y-3">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] bg-[var(--rooma-raised)] sm:aspect-[16/8]">
            {photos[0] && (
              <Image
                src={photos[0].url}
                alt={photos[0].name}
                fill
                unoptimized
                sizes="(max-width:1160px) 100vw, 1160px"
                className="object-contain"
              />
            )}
          </div>

          {photos.length > 1 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos
                .slice(1)
                .map((photo) => (
                  <div
                    key={photo.url}
                    className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[var(--rooma-raised)]"
                  >
                    <Image
                      src={photo.url}
                      alt={photo.name}
                      fill
                      unoptimized
                      sizes="(max-width:640px) 50vw, 290px"
                      className="object-contain"
                    />
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_.75fr]">
          <article className="rf-panel min-w-0 space-y-5 p-5 sm:p-8">
            <h3 className="text-xl font-semibold">
              {c.details}
            </h3>

            <p
              dir="auto"
              className="whitespace-pre-wrap break-words leading-relaxed [overflow-wrap:anywhere]"
            >
              {d.description}
            </p>

            <dl className="grid grid-cols-2 gap-4 border-t border-[var(--rooma-line)] pt-5 text-sm">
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
                [
                  c.size,
                  `${d.size} m²`,
                ],
                [
                  c.start,
                  displayDate(d.startDate),
                ],
                [
                  c.end,
                  displayDate(d.endDate),
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0"
                >
                  <dt className="text-[color:var(--rooma-muted)]">
                    {label}
                  </dt>

                  <dd className="mt-1 break-words font-semibold">
                    <bdi>{value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </article>

          <aside className="rf-panel min-w-0 space-y-4 p-5">
            <p className="text-sm text-[color:var(--rooma-muted)]">
              {c.rent}
            </p>

            <p className="break-words text-3xl font-semibold">
              <bdi>
                {price(Number(d.rent))}
              </bdi>
            </p>

            <dl className="space-y-3 border-t border-[var(--rooma-line)] pt-4 text-sm">
              {[
                [
                  c.utilities,
                  Number(d.utilities),
                ],
                [
                  c.deposit,
                  Number(d.deposit),
                ],
                [
                  t("estimatedTotal"),
                  totals.monthly,
                ],
                [
                  c.moveIn,
                  totals.moveIn,
                ],
              ].map(([label, amount]) => (
                <div
                  key={label}
                  className="flex flex-wrap justify-between gap-2"
                >
                  <dt>{label}</dt>

                  <dd className="font-semibold">
                    <bdi>
                      {price(Number(amount))}
                    </bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>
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
      aria-busy={saving}
    >
      <FormStyles />

      {/* Frontend v2.2 form başlığı */}

      <header className="border-b border-[var(--rooma-line)] pb-4">
        <h2 className="text-2xl font-semibold">
          {initialRoom || editableListing
            ? c.edit
            : t("listRoom")}
        </h2>

        <p className="mt-2 text-sm text-[color:var(--rooma-muted)]">
          {formNote}
        </p>
      </header>

      {/* Beş aşamalı ilerleme paneli */}

      <div className="rf-panel p-4 sm:p-5">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {keys.map((key, i) => (
            <li
              key={key}
              className="min-w-0"
            >
              <button
                type="button"
                disabled={
                  i > step ||
                  locked
                }
                aria-current={
                  i === step
                    ? "step"
                    : undefined
                }
                onClick={() => go(i)}
                className={`flex min-h-[68px] w-full flex-col items-center gap-2 rounded-[12px] p-2 text-center text-[11px] font-semibold sm:text-sm ${
                  i === step
                    ? "ring-2 ring-[var(--rooma-focus)]"
                    : i > step
                      ? "opacity-55"
                      : ""
                }`}
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{
                    background: colors[i],
                    color:
                      "var(--rooma-ink)",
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

        {/* Form içerikleri */}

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

          <fieldset
            disabled={locked}
            className="min-w-0 border-0 p-0"
          >
            <div
              className="grid gap-5"
              key={step}
            >

              {/* AŞAMA 1: İlan bilgileri */}

              {step === 0 && (
                <>
                  {text(
                    "title",
                    c.title,
                    100
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    {text(
                      "city",
                      c.city
                    )}

                    {text(
                      "country",
                      c.country
                    )}
                  </div>

                  {(!initialRoom || Boolean(editableListing)) &&
                    region.ready &&
                    region.city && (
                      <button
                        type="button"
                        className={`${secondary} justify-self-start`}
                        onClick={suggest}
                      >
                        <ListingIcon name="pin" />

                        {c.useRegion}:{" "}

                        <bdi>
                          {region.city}
                        </bdi>
                      </button>
                    )}

                  {text(
                    "neighbourhood",
                    c.neighbourhood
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

                    <p className="mt-2 text-end text-xs text-[var(--rooma-muted)]">
                      <bdi>
                        {d.description.length}
                        /2000 · min 20
                      </bdi>
                    </p>
                  </Field>

                  {/* Gerçek harita konumu */}

                  {(!initialRoom || Boolean(editableListing)) && (
                    <div className="space-y-3 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4">
                      <h3 className="flex items-center gap-2 font-bold">
                        <ListingIcon name="pin" />

                        {tr
                          ? "Haritada konum seç"
                          : "Choose map location"}
                      </h3>

                      <p className="text-sm leading-relaxed text-[var(--rooma-muted)]">
                        {tr
                          ? "İlanın bulunduğu bölgeyi haritada işaretle. Gizliliğini korumak için tam adres yerine yaklaşık konum seç."
                          : "Mark the listing area on the map. Choose an approximate location rather than an exact address to protect your privacy."}
                      </p>

                      <ListingLocationMap
                        value={coordinates}
                        onChange={(point) => {
                          if (locked) return;

                          setCoordinates(point);
                          setSaveError("");
                          setError(null);
                        }}
                      />

                      {coordinates ? (
                        <>
                          <p className="text-sm font-semibold text-[var(--rooma-link)]">
                            {tr
                              ? "Konum seçildi ✓"
                              : "Location selected ✓"}
                          </p>

                          <p className="text-xs text-[var(--rooma-muted)]">
                            <bdi>
                              {coordinates.latitude.toFixed(3)}
                              {", "}
                              {coordinates.longitude.toFixed(3)}
                            </bdi>
                          </p>

                          <button
                            type="button"
                            className={secondary}
                            onClick={() => {
                              setCoordinates(null);
                              setSaveError("");
                            }}
                          >
                            {tr
                              ? "Konumu temizle"
                              : "Clear location"}
                          </button>
                        </>
                      ) : (
                        <p className="text-sm text-[var(--rooma-muted)]">
                          {tr
                            ? "Henüz konum seçilmedi."
                            : "No location selected yet."}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* AŞAMA 2: Fiyatlandırma */}

              {step === 1 && (
                <>
                  <div>
                    <DesignSelect
                      label={t("currencyTitle")}
                      value={d.currency}
                      options={[
                        {
                          value: "",
                          label: "—",
                        },
                        ...currencies.map(
                          (code) => ({
                            value: code,
                            label: code,
                          })
                        ),
                      ]}
                      onChange={
                        changeCurrency
                      }
                      icon="wallet"
                    />

                    <p className="mt-2 text-xs text-[color:var(--rooma-muted)]">
                      {c.currencyHint}
                    </p>
                  </div>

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

              {/* AŞAMA 3: Yeni tarih seçici */}

              {step === 2 && (
                <DesignDateRange
                  startLabel={c.start}
                  endLabel={c.end}
                  startName="startDate"
                  endName="endDate"
                  value={{
                    start: d.startDate,
                    end: d.endDate,
                  }}
                  optionalEnd
                  onChange={({
                    start,
                    end,
                  }) => {
                    if (locked) return;

                    setD((old) => ({
                      ...old,
                      startDate: start,
                      endDate: end,
                    }));

                    setError(null);
                    setSaveError("");
                    setDone(false);
                  }}
                />
              )}

              {/* AŞAMA 4: Fotoğraf yükleme */}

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

                    <span className="text-xs text-[var(--rooma-muted)]">
                      {c.photoLimit}
                    </span>

                    <bdi>
                      {photos.length}/5
                    </bdi>
                  </label>

                  <input
                    id="photos"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={addPhotos}
                    disabled={locked}
                    className="sr-only"
                  />

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {photos.map(
                      (photo, i) => (
                        <div
                          key={photo.url}
                          className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[var(--rooma-raised)]"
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
                            <span className="absolute start-2 top-2 rounded-[10px] bg-[var(--rooma-lime)] px-2 py-1 text-[10px] font-bold text-[var(--rooma-on-accent)]">
                              {c.cover}
                            </span>
                          )}

                          <button
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              removePhoto(
                                photo.url
                              )
                            }
                            aria-label={`${c.remove}: ${photo.name}`}
                            className="absolute end-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#242424] text-white disabled:opacity-50"
                          >
                            <ListingIcon name="x" />
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </>
              )}

              {/* AŞAMA 5: İlanı incele */}

              {step === 4 && (
                <>
                  <div className="relative aspect-[16/9] overflow-hidden rounded-[12px] bg-[var(--rooma-raised)]">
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
                    <h3
                      dir="auto"
                      className="break-words text-2xl font-bold"
                    >
                      {d.title}
                    </h3>

                    <p
                      dir="auto"
                      className="mt-2 break-words text-sm text-[var(--rooma-muted)]"
                    >
                      {d.neighbourhood},{" "}
                      {d.city},{" "}
                      {d.country}
                    </p>

                    <p
                      dir="auto"
                      className="mt-3 whitespace-pre-wrap break-words text-sm"
                    >
                      {d.description}
                    </p>
                  </div>

                  <dl className="grid grid-cols-2 gap-4 rounded-[12px] bg-[var(--rooma-raised)] p-4 text-sm">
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
                      [
                        c.size,
                        `${d.size} m²`,
                      ],
                      [
                        c.rent,
                        price(
                          Number(d.rent)
                        ),
                      ],
                      [
                        c.utilities,
                        price(
                          Number(d.utilities)
                        ),
                      ],
                      [
                        c.deposit,
                        price(
                          Number(d.deposit)
                        ),
                      ],
                      [
                        c.start,
                        displayDate(
                          d.startDate
                        ),
                      ],
                      [
                        c.end,
                        displayDate(
                          d.endDate
                        ),
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-[var(--rooma-muted)]">
                          {label}
                        </dt>

                        <dd className="mt-1 break-words font-bold">
                          <bdi>
                            {value}
                          </bdi>
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {(!initialRoom || Boolean(editableListing)) && (
                    <div className="rounded-[12px] border border-[var(--rooma-line)] p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <ListingIcon name="pin" />

                        {coordinates
                          ? tr
                            ? "Harita konumu hazır ✓"
                            : "Map location ready ✓"
                          : tr
                            ? "Harita konumu eksik"
                            : "Map location missing"}
                      </p>

                      <p className="mt-2 text-sm text-[var(--rooma-muted)]">
                        {tr
                          ? `${photos.length} fotoğraf ${editableListing ? "kaydedilecek" : "yayımlanacak"}.`
                          : `${photos.length} photos will be ${editableListing ? "saved" : "published"}.`}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </fieldset>

          {/* Form doğrulama hataları */}

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-[12px] bg-red-50 p-4 text-sm text-red-800"
            >
              {c[error]}
            </p>
          )}

          {/* Supabase kayıt hataları */}

          {saveError && (
            <div
              role="alert"
              className="mt-5 rounded-[12px] border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              {saveError}

              {initialRoom && (
                <Link
                  href="/dashboard"
                  className="mt-3 block font-bold underline"
                >
                  {t("dashboard")}
                </Link>
              )}
            </div>
          )}

          {/* Gerçek yükleme durumu */}

          {saving && (
            <div
              role="status"
              className="mt-5 flex items-start gap-3 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-raised)] p-4"
            >
              <span
                aria-hidden="true"
                className="mt-1 size-5 shrink-0 animate-spin rounded-full border-2 border-[var(--rooma-line)] border-t-[var(--rooma-focus)]"
              />

              <div>
                <p className="text-sm font-semibold">
                  {tr
                    ? "İlanın kaydediliyor..."
                    : "Saving your listing..."}
                </p>

                <p className="mt-1 text-xs text-[var(--rooma-muted)]">
                  {editableListing
                    ? (tr ? "Değişiklikler kaydediliyor. Bu işlem sırasında sayfayı kapatma." : "Saving changes. Keep this page open.")
                    : tr
                    ? "Fotoğraflar yükleniyor ve ilan yayımlanıyor. Bu işlem sırasında sayfayı kapatma."
                    : "Uploading photos and publishing your listing. Keep this page open."}
                </p>
              </div>
            </div>
          )}

          {/* Başarılı ilan kaydı */}

          {done && (
            <div className="mt-5 space-y-3 rounded-[12px] border border-[var(--rooma-line)] bg-[var(--rooma-soft)] p-4">
              <p
                role="status"
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <ListingIcon name="check" />

                {savedRoomId
                  ? editableListing
                    ? (tr ? "İlanın başarıyla güncellendi." : "Your listing has been updated.")
                    : tr
                    ? "İlanın başarıyla yayımlandı."
                    : "Your listing has been published."
                  : c.validated}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={secondary}
                  onClick={() => {
                    setViewing(true);

                    requestAnimationFrame(
                      () =>
                        previewHeading.current?.focus()
                    );
                  }}
                >
                  <ListingIcon name="view" />

                  {c.review}
                </button>

                {savedRoomId && (
                  <>
                    <Link
                      href={`/rooms/${savedRoomId}`}
                      className={secondary}
                    >
                      <ListingIcon name="view" />

                      {viewLabel}
                    </Link>

                    <Link
                      href="/dashboard"
                      className={secondary}
                    >
                      {t("dashboard")}
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}

          {/* İleri, geri ve yayımlama */}

          {!savedRoomId && (
            <div className="mt-7 flex flex-wrap gap-3">
              {step > 0 && (
                <button
                  type="button"
                  className={secondary}
                  disabled={saving}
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
                disabled={saving}
                className="rf-submit flex-1 gap-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? editableListing
                    ? (tr ? "Kaydediliyor..." : "Saving...")
                    : tr
                    ? "Yayımlanıyor..."
                    : "Publishing..."
                  : step === 4
                    ? editableListing
                      ? (tr ? "Değişiklikleri kaydet" : "Save changes")
                      : initialRoom
                      ? c.review
                      : tr
                        ? "İlanı yayımla"
                        : "Publish listing"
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
          )}
        </section>

        {/* Frontend v2.2 maliyet özeti */}

        <aside className="min-w-0 space-y-4">
          <div className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5">
            <ListingIcon
              name="wallet"
              size={26}
            />

            <h3 className="mt-3 text-sm font-semibold">
              {t("estimatedTotal")}
            </h3>

            <p className="mt-2 break-words text-3xl font-semibold">
              <bdi>
                {price(
                  totals.monthly
                )}
              </bdi>
            </p>

            <p className="mt-2 text-xs">
              {c.rent} + {c.utilities}
            </p>

            <div className="mt-5 border-t border-[var(--rooma-line)] pt-4">
              <h3 className="text-sm font-semibold">
                {c.moveIn}
              </h3>

              <p className="mt-2 break-words text-2xl font-semibold">
                <bdi>
                  {price(
                    totals.moveIn
                  )}
                </bdi>
              </p>

              <p className="mt-2 text-xs">
                {c.rent}
                {" + "}
                {c.utilities}
                {" + "}
                {c.deposit}
              </p>
            </div>
          </div>

          <div className="rounded-[14px] bg-[var(--rooma-raised)] p-4">
            <ListingIcon name="info" />

            <p className="mt-3 text-sm leading-relaxed">
              {formNote}
            </p>
          </div>

          {(!initialRoom || Boolean(editableListing)) && (
            <div className="rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4">
              <h3 className="text-sm font-semibold">
                {tr
                  ? "İlan kontrolü"
                  : "Listing checklist"}
              </h3>

              <div className="mt-3 space-y-3 text-sm">
                <p>
                  {d.title.trim() &&
                  d.description.trim().length >= 20
                    ? "✓"
                    : "○"}

                  {" "}

                  {c.details}
                </p>

                <p>
                  {coordinates
                    ? "✓"
                    : "○"}

                  {" "}

                  {tr
                    ? "Harita konumu"
                    : "Map location"}
                </p>

                <p>
                  {!validateListingStep(
                    d,
                    1,
                    photos.length
                  )
                    ? "✓"
                    : "○"}

                  {" "}

                  {c.pricing}
                </p>

                <p>
                  {!validateListingStep(
                    d,
                    2,
                    photos.length
                  )
                    ? "✓"
                    : "○"}

                  {" "}

                  {c.availability}
                </p>

                <p>
                  {photos.length > 0
                    ? "✓"
                    : "○"}

                  {" "}

                  {c.photos}

                  {" ("}

                  {photos.length}/5

                  {")"}
                </p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}
