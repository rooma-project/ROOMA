
"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import Image from "next/image";
import Link from "next/link";

import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import {
  SAMPLE_MARKET_ID,
  foldCity,
} from "@/lib/markets";

import { discoveryCopy } from "@/lib/discoveryCopy";

import {
  localizeRoomTitle,
  localizedNumber,
  localizedPrice,
  localizeDepartment,
} from "@/lib/sampleContentCopy";

import {
  getPublishedRooms,
  type PublishedRoom,
} from "@/lib/supabase/rooms";

import {
  getDemoRoommates,
  type DemoRoommate,
} from "@/lib/supabase/demoData";

import {
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";
import RoomaIcon from "@/components/ui/RoomaIcon";
import DesignSelect from "@/components/ui/DesignSelect";

import { homeStyles } from "./rooma-home-styles";

const budgets = [
  12000,
  15000,
  18000,
  20000,
  25000,
];

const initial = {
  area: "",
  budget: "",
};

export default function HomeExperience() {
  const { locale, dir, t } = useLanguage();

  const region = useRegion();
  const copy = discoveryCopy(locale);
  const tr = locale === "tr";

  const [draft, setDraft] = useState(initial);
  const [filters, setFilters] = useState(initial);

  const resultsHeading =
    useRef<HTMLHeadingElement>(null);

  // Gerçek Supabase ilanları.
  const [rooms, setRooms] =
    useState<PublishedRoom[]>([]);

  // Supabase'de saklanan örnek ev arkadaşları.
  const [roommates, setRoommates] =
    useState<DemoRoommate[]>([]);

  const [roomsLoading, setRoomsLoading] =
    useState(true);

  const [peopleLoading, setPeopleLoading] =
    useState(true);

  const [roomsError, setRoomsError] =
    useState("");

  const [peopleError, setPeopleError] =
    useState("");

  useEffect(() => {
    let active = true;

    getPublishedRooms()
      .then((data) => {
        if (active) {
          setRooms(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setRoomsError(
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

    getDemoRoommates()
      .then((data) => {
        if (active) {
          setRoommates(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPeopleError(
            error instanceof Error
              ? error.message
              : "Unable to load roommate profiles."
          );
        }
      })
      .finally(() => {
        if (active) {
          setPeopleLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedCity = foldCity(region.city);

  // Kullanıcının seçtiği şehirdeki ilanlar.
  const cityRooms = region.ready
    ? rooms.filter((room) => {
        const cityMatches =
          foldCity(room.city) === selectedCity ||
          foldCity(
            `${room.city}, ${room.country}`
          ) === selectedCity;

        const countryMatches =
          !region.market ||
          foldCity(room.country) ===
            foldCity(region.market.country);

        return cityMatches && countryMatches;
      })
    : [];

  const available =
    region.ready &&
    Boolean(region.city);

  const sampleAvailable =
    region.ready &&
    region.market?.id === SAMPLE_MARKET_ID;

  const areas = Array.from(
    new Set(
      cityRooms.map((room) => room.location)
    )
  );

  const budgetCurrency =
    region.market?.currency ??
    (
      cityRooms.length > 0 &&
      cityRooms.every(
        (room) =>
          room.currency === cityRooms[0].currency
      )
        ? cityRooms[0].currency
        : ""
    );

  const results = available
    ? cityRooms.filter(
        (room) =>
          (
            !filters.area ||
            room.location === filters.area
          ) &&
          (
            !filters.budget ||
            !budgetCurrency ||
            (
              room.currency === budgetCurrency &&
              room.rent + room.utilities <=
                Number(filters.budget)
            )
          )
      )
    : [];

  const filtered = Boolean(
    filters.area ||
    (filters.budget && budgetCurrency)
  );

  function money(
    amount: number,
    currency: string
  ) {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
      }).format(amount);
    } catch {
      return `${currency} ${amount}`;
    }
  }

  function displayRoomId(room: PublishedRoom) {
    return room.isDemo
      ? favoriteRoomDisplayId(room.id)
      : room.id;
  }

  function roomTitle(room: PublishedRoom) {
    const id = displayRoomId(room);

    const title = room.isDemo
      ? room.title.replace(
          /^ÖRNEK\s*-\s*/i,
          ""
        )
      : room.title;

    return localizeRoomTitle(locale, {
      id: typeof id === "number" ? id : -1,
      title,
    });
  }

  function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setFilters({ ...draft });

    resultsHeading.current?.focus({
      preventScroll: true,
    });

    resultsHeading.current?.scrollIntoView({
      block: "start",
      behavior: "auto",
    });
  }

  function chooseArea(area: string) {
    setDraft((previous) => ({
      ...previous,
      area,
    }));

    setFilters((previous) => ({
      ...previous,
      area,
    }));
  }

  function reset() {
    setDraft(initial);
    setFilters(initial);
  }

  return (
    <main
      lang={locale}
      dir={dir}
      id="main-content"
      className="el-home"
    >
      <style>{homeStyles}</style>

      <div className="elh-shell">

        {/* Frontend v2.2 ana sayfa başlığı */}

        <section
          className="elh-intro"
          aria-labelledby="hero-title"
        >
          <div className="elh-heading">
            <h1 id="hero-title">
              {t("heroLine1")}{" "}
              <span>
                {t("heroLine2")}
              </span>
            </h1>

            <p>
              {t("heroLead")}
            </p>
          </div>

          <div className="elh-region">
            <div>
              <RoomaIcon name="pin" />

              <span>
                <bdi>
                  {region.ready
                    ? region.city ||
                      t("chooseCity")
                    : t("checkingRegion")}
                </bdi>

                {region.ready && (
                  <small>
                    {t(
                      region.automatic
                        ? "timeZoneSuggestion"
                        : "selectedCity"
                    )}
                  </small>
                )}
              </span>
            </div>

            <Link
              href="/cities"
              className="elh-link"
            >
              {t("region")}
              <RoomaIcon
                name="arrow"
                size={16}
              />
            </Link>
          </div>

          {/* Supabase ilanlarına göre arama */}

          {available && (
            <form
              className="elh-search"
              onSubmit={submit}
              aria-label={t("search")}
            >
              <DesignSelect
                label={t("location")}
                value={draft.area}
                options={[
                  {
                    value: "",
                    label: t("allCity", {
                      city: region.city,
                    }),
                  },
                  ...areas.map((area) => ({
                    value: area,
                    label: area.split(",")[0],
                    detail: area
                      .split(",")
                      .slice(1)
                      .join(",")
                      .trim(),
                  })),
                ]}
                onChange={(area) =>
                  setDraft((previous) => ({
                    ...previous,
                    area,
                  }))
                }
                icon="location"
              />

              <DesignSelect
                label={t("monthlyTotal")}
                value={draft.budget}
                options={[
                  {
                    value: "",
                    label: t("anyBudget"),
                  },
                  ...(budgetCurrency
                    ? budgets.map((budget) => ({
                        value: String(budget),
                        label: t("maxAmount", {
                          amount: money(
                            budget,
                            budgetCurrency
                          ),
                        }),
                      }))
                    : []),
                ]}
                onChange={(budget) =>
                  setDraft((previous) => ({
                    ...previous,
                    budget,
                  }))
                }
                icon="wallet"
              />

              <button
                className="elh-primary"
                type="submit"
              >
                <RoomaIcon name="search" />
                {t("search")}
              </button>
            </form>
          )}

          {available && (
            <p className="elh-note">
              {t("rentUtilities")}
            </p>
          )}

          <nav
            className="elh-shortcuts"
            aria-label={t("discover")}
          >
            <Link href="/rooms">
              <RoomaIcon
                name="home"
                size={18}
              />
              {t("rooms")}
            </Link>

            <Link href="/roommates">
              <RoomaIcon
                name="people"
                size={18}
              />
              {t("roommates")}
            </Link>

            <Link href="/map">
              <RoomaIcon
                name="map"
                size={18}
              />
              {t("map")}
            </Link>

            <Link href="/smart-search">
              <RoomaIcon
                name="search"
                size={18}
              />
              {t("smartSearch")}
            </Link>
          </nav>
        </section>

        {/* Supabase ilan kartları */}

        <section
          id="featured-rooms"
          className="elh-section"
          aria-labelledby="rooms-title"
        >
          <div className="elh-section-head">
            <h2
              id="rooms-title"
              ref={resultsHeading}
              tabIndex={-1}
            >
              {t("rooms")}
            </h2>

            <Link
              className="elh-link"
              href="/rooms"
            >
              {t("backToExplore")}

              <RoomaIcon
                name="arrow"
                size={16}
              />
            </Link>
          </div>

          {!region.ready ? (
            <p
              role="status"
              className="elh-empty"
            >
              {t("checkingRegion")}
            </p>
          ) : roomsLoading ? (
            <p
              role="status"
              className="elh-empty"
            >
              {tr
                ? "İlanlar yükleniyor..."
                : "Loading listings..."}
            </p>
          ) : roomsError ? (
            <div
              role="alert"
              className="elh-empty"
            >
              <h3>
                {tr
                  ? "İlanlar yüklenemedi."
                  : "Unable to load listings."}
              </h3>

              <p>{roomsError}</p>
            </div>
          ) : !available ||
            cityRooms.length === 0 ? (
            <div className="elh-empty">
              <h3>
                {t("noCityListings", {
                  city:
                    region.city ||
                    t("yourRegion"),
                })}
              </h3>

              <Link
                href="/cities"
                className="elh-link"
              >
                {t("browseCities")}

                <RoomaIcon
                  name="arrow"
                  size={16}
                />
              </Link>
            </div>
          ) : (
            <>
              <div
                className="elh-categories"
                aria-label={t("quickLocations")}
                role="group"
              >
                {["", ...areas].map((area) => (
                  <button
                    type="button"
                    key={area}
                    aria-pressed={
                      filters.area === area
                    }
                    onClick={() =>
                      chooseArea(area)
                    }
                  >
                    {area
                      ? area.split(",")[0]
                      : t("allRooms")}
                  </button>
                ))}
              </div>

              <div className="elh-results">
                <p role="status">
                  {filtered
                    ? t(
                        results.length === 1
                          ? "matchingRoom"
                          : "matchingRooms",
                        {
                          count: localizedNumber(
                            locale,
                            results.length
                          ),
                        }
                      )
                    : t("foundRooms", {
                        count: results.length,
                      })}
                </p>

                {filtered && (
                  <button
                    className="elh-text-button"
                    type="button"
                    onClick={reset}
                  >
                    {t("clearFilters")}
                  </button>
                )}
              </div>

              {results.length ? (
                <div className="elh-grid">
                  {results.map((room, index) => {
                    const title = roomTitle(room);

                    const id =
                      displayRoomId(room);

                    const image =
                      room.imageUrl ??
                      "/images/main3.webp";

                    return (
                      <article
                        key={room.id}
                        className="elh-card"
                      >
                        <div className="elh-photo">
                          <Link
                            href={`/rooms/${id}`}
                            aria-label={t(
                              "viewRoom",
                              { title }
                            )}
                          >
                            <Image
                              src={image}
                              alt={title}
                              fill
                              unoptimized={image.startsWith(
                                "https://"
                              )}
                              sizes="(max-width: 599px) 92vw, (max-width: 899px) 46vw, (max-width: 1320px) 30vw, 410px"
                              loading={
                                index === 0
                                  ? "eager"
                                  : "lazy"
                              }
                              fetchPriority={
                                index === 0
                                  ? "high"
                                  : "auto"
                              }
                            />
                          </Link>

                          <FavoriteButton
                            roomId={id}
                            compact
                            className="elh-save"
                          />
                        </div>

                        <div className="elh-card-copy">
                          <p className="elh-location">
                            <bdi>
                              {room.location}
                            </bdi>
                          </p>

                          {room.isDemo && (
                            <p className="elh-muted">
                              {t("sampleListing")}
                            </p>
                          )}

                          <h3>
                            <Link
                              href={`/rooms/${id}`}
                            >
                              {title}
                            </Link>
                          </h3>

                          <p className="elh-muted">
                            {t(
                              room.furnished
                                ? "furnished"
                                : "unfurnished"
                            )}{" "}
                            ·{" "}

                            <bdi>
                              {localizedNumber(
                                locale,
                                room.size
                              )}{" "}
                              m²
                            </bdi>
                          </p>

                          <p className="elh-price">
                            <strong>
                              <bdi>
                                {money(
                                  room.rent,
                                  room.currency
                                )}
                              </bdi>
                            </strong>{" "}

                            <span>
                              {t("monthRent")}
                            </span>
                          </p>

                          <p className="elh-muted">
                            {t("estimatedTotal")}{" "}

                            <bdi>
                              {money(
                                room.rent +
                                  room.utilities,
                                room.currency
                              )}
                            </bdi>
                          </p>

                          <CompareButton
                            roomId={id}
                            className="elh-compare"
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="elh-empty">
                  <h3>
                    {t("noRoomMatch")}
                  </h3>

                  <p>
                    {t("tryBudget")}
                  </p>

                  <button
                    type="button"
                    className="elh-primary"
                    onClick={reset}
                  >
                    {t("resetFilters")}
                  </button>
                </div>
              )}

              <p className="elh-note">
                {t("roomIntro")}
              </p>
            </>
          )}
        </section>

        {/* Supabase ev arkadaşı profilleri */}

        {sampleAvailable && (
          <section
            className="elh-section"
            aria-labelledby="people-title"
          >
            <div className="elh-section-head">
              <h2 id="people-title">
                {t("roommates")}
              </h2>

              <Link
                className="elh-link"
                href="/roommates"
              >
                {t("findRoommate")}

                <RoomaIcon
                  name="arrow"
                  size={16}
                />
              </Link>
            </div>

            <p className="elh-note">
              {copy.sampleProfile}
            </p>

            {peopleLoading ? (
              <p
                role="status"
                className="elh-note"
              >
                {tr
                  ? "Profiller yükleniyor..."
                  : "Loading profiles..."}
              </p>
            ) : peopleError ? (
              <p
                role="alert"
                className="elh-note"
              >
                {peopleError}
              </p>
            ) : (
              <div className="elh-grid">
                {roommates
                  .slice(0, 3)
                  .map((person) => (
                    <article
                      key={person.id}
                      className="elh-person"
                    >
                      <Link
                        href={`/roommates/${person.id}`}
                        className="elh-person-link"
                      >
                        <span
                          className="elh-avatar"
                          aria-hidden="true"
                        >
                          {person.name
                            .split(" ")
                            .map(
                              (part) => part[0]
                            )
                            .slice(0, 2)
                            .join("")}
                        </span>

                        <div>
                          <h3>
                            <bdi>
                              {person.name}
                            </bdi>
                          </h3>

                          <p className="elh-muted">
                            <bdi>
                              {person.university}
                            </bdi>
                          </p>

                          <p className="elh-muted">
                            {localizeDepartment(
                              locale,
                              person
                            )}
                          </p>

                          <p className="elh-person-budget">
                            <bdi>
                              {localizedPrice(
                                locale,
                                person.budget
                              )}
                            </bdi>{" "}

                            ·{" "}

                            <bdi>
                              {person.location}
                            </bdi>
                          </p>
                        </div>

                        <RoomaIcon
                          name="arrow"
                          size={17}
                        />
                      </Link>
                    </article>
                  ))}
              </div>
            )}
          </section>
        )}

        {/* Frontend v2.2 keşif bağlantıları */}

        <section
          className="elh-section"
          aria-labelledby="discover-title"
        >
          <div className="elh-section-head">
            <h2 id="discover-title">
              {t("discover")}
            </h2>
          </div>

          <div className="elh-discover">
            <Link href="/cities">
              <RoomaIcon name="globe" />

              <span>
                {t("exploreCities")}
              </span>

              <RoomaIcon
                name="arrow"
                size={16}
              />
            </Link>

            <Link href="/vibe">
              <RoomaIcon name="compass" />

              <span>
                {t("vibe")}
              </span>

              <RoomaIcon
                name="arrow"
                size={16}
              />
            </Link>

            <Link href="/dna">
              <RoomaIcon name="dna" />

              <span>
                {t("dna")}
              </span>

              <RoomaIcon
                name="arrow"
                size={16}
              />
            </Link>

            <Link href="/compare">
              <RoomaIcon name="compare" />

              <span>
                {t("compare")}
              </span>

              <RoomaIcon
                name="arrow"
                size={16}
              />
            </Link>
          </div>
        </section>

        {/* Nasıl çalışır bölümü */}

        <section
          className="elh-section elh-how"
          id="how-it-works"
          aria-labelledby="how-title"
        >
          <h2 id="how-title">
            {t("how")}
          </h2>

          <div className="elh-grid">
            {[
              [
                "home",
                t("rooms"),
                t("stepRoom"),
                "/rooms",
              ],
              [
                "people",
                t("preferences"),
                t("stepMatch"),
                "/preferences",
              ],
              [
                "chat",
                t("messages"),
                t("stepMessage"),
                "/messages",
              ],
            ].map(
              (
                [
                  icon,
                  title,
                  description,
                  href,
                ],
                index
              ) => (
                <article key={href}>
                  <span className="elh-step-number">
                    {localizedNumber(
                      locale,
                      index + 1
                    )}
                  </span>

                  <h3>
                    <Link href={href}>
                      {title}
                    </Link>
                  </h3>

                  <p>{description}</p>

                  <RoomaIcon
                    name={
                      icon === "home"
                        ? "home"
                        : icon === "people"
                          ? "people"
                          : "chat"
                    }
                  />
                </article>
              )
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
