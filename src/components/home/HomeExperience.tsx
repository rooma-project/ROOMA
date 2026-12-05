"use client";
import { localizeRoomTitle, localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";

import { useLanguage } from "@/lib/useLanguage";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { getPublishedRooms } from "@/lib/supabase/rooms";
import { favoriteRoomDisplayId } from "@/lib/useFavorites";
import type { CardRoom } from "@/components/rooms/RoomCard";
import { sampleMarket } from "@/lib/markets";
import { RegionGate } from "@/components/ui/RegionSelector";
import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";
import DesignButton from "@/components/ui/DesignButton";
import DesignSelect from "@/components/ui/DesignSelect";
import { roomaV2Styles } from "@/components/ui/rooma-v2-styles";
import { homeStyles } from "./rooma-home-styles";

const budgets = [12000, 15000, 18000, 20000, 25000];
const emptyFilters = { location: "", budget: "" };

export default function HomeExperience() {
  const { locale, t, arrow } = useLanguage();
  const [rooms, setRooms] = useState<CardRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");
  useEffect(() => {
    let active = true;
    getPublishedRooms().then((data) => {
      if (!active) return;
      setRooms(data.map((room): CardRoom => ({
        id: room.isDemo ? favoriteRoomDisplayId(room.id) : room.id,
        title: room.title.replace(/^ÖRNEK\s*-\s*/i, ""),
        location: room.location, price: room.rent,
        size: room.size, furnished: room.furnished,
        image: room.imageUrl ?? "/images/main3.webp",
        description: room.description, deposit: room.deposit,
        utilities: room.utilities, amenities: room.amenities,
        isDemo: room.isDemo, currency: room.currency,
      })));
    }).catch((error:unknown) => {
      if (active) setRoomsError(error instanceof Error ? error.message : "İlanlar yüklenemedi.");
    }).finally(() => { if (active) setRoomsLoading(false); });
    return () => { active = false; };
  }, []);
  const locations = Array.from(new Set(rooms.map((room) => room.location)));
  const roomTitle = (room: CardRoom) => localizeRoomTitle(locale, {
    id: typeof room.id === "number" ? room.id : -1, title: room.title,
  });
  const money = (amount: number, currency = "TRY") => {
    try { return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount); }
    catch { return `${currency} ${amount}`; }
  };
  const locationOptions = [{ value: "", label: t("allCity", {city: sampleMarket.city}), detail: t("everyArea") }, ...locations.map(location => ({ value: location, label: location }))];
  const budgetOptions = [{ value: "", label: t("anyBudget"), detail: t("noLimit") }, ...budgets.map(budget => ({ value: String(budget), label: t("maxAmount", {amount: localizedPrice(locale, budget)}), detail: t("rentUtilities") }))];
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const bento = useRef<HTMLDivElement>(null);
  const [bentoVisible, setBentoVisible] = useState(false);
  useEffect(() => {
    const node = bento.current;
    if (!node || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setBentoVisible(true); observer.disconnect(); }
    }, { threshold: 0.1 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const filteredRooms = rooms.filter((room) =>
    (!filters.location || room.location === filters.location) &&
    (!filters.budget || room.price + room.utilities <= Number(filters.budget))
  );
  const isFiltered = Boolean(filters.location || filters.budget);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters({ ...draft });
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function reset() {
    setDraft({ ...emptyFilters });
    setFilters({ ...emptyFilters });
  }

  return (
    <main lang={locale} className="rv-theme rh-home" id="main-content">
      <style>{roomaV2Styles + homeStyles}</style>
      <div className="rh-shell">
        <section className="rh-hero" aria-labelledby="hero-title">
          <div className="rh-intro">
            <p className="rh-kicker"><span aria-hidden="true">✳</span> {t("homeKicker")}</p>
            <h1 id="hero-title" className="rh-headline">{t("heroLine1")}<span>{t("heroLine2")}</span></h1>
            <p className="rh-lead">{t("heroLead")}</p>
            <RegionGate compact><form className="rh-search" onSubmit={search} aria-label={t("searchSample")}>
              <DesignSelect label={t("whereTo")} icon="location" value={draft.location} options={locationOptions} onChange={location => setDraft(previous => ({ ...previous, location }))}/>
              <DesignSelect label={t("monthlyTotal")} icon="wallet" value={draft.budget} options={budgetOptions} onChange={budget => setDraft(previous => ({ ...previous, budget }))}/>
              <DesignButton type="submit"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg> {t("search")}</DesignButton>
            </form></RegionGate>
            <div className="rh-quick"><span>{t("startWith")}</span><Link href="/smart-search">{t("smartSearch")} ✳</Link><Link href="/roommates">{t("findRoommate")} {arrow}</Link><Link href="/map">{t("map")} {arrow}</Link><Link href="/cities">{t("exploreCities")} {arrow}</Link></div>
          </div>
          <div className="rh-heroArt">
            <div className="rh-heroPhoto"><Image src="/images/main3.webp" alt={t("heroImageAlt")} width={1199} height={1312} sizes="(max-width: 900px) 90vw, (max-width: 1440px) 38vw, 540px" loading="eager" fetchPriority="high" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
            <span className="rh-photoLabel">{t("photoLabel")}</span>
            <div className="rh-float"><span className="rh-spark" aria-hidden="true">✳</span><div><strong>{t("tagline1")}<br/>{t("tagline2")}</strong><p>{t("nextChapter")}</p></div></div>
          </div>
        </section>
        <div className="rh-strip"><span>{t("stripSpace")}</span><span aria-hidden="true">✳</span><span>{t("stripPeople")}</span><span aria-hidden="true">✳</span><span>{t("stripCity")}</span></div>
        <section className="rh-section" id="featured-rooms" aria-labelledby="rooms-title">
          <div className="rh-sectionHead"><div><p className="rv-eyebrow">{t("roomEdit")}</p><h2 id="rooms-title" tabIndex={-1} ref={resultsHeading} className="rh-title">{t("spacesLove")}</h2><p className="rh-sub">{t("roomIntro")}</p></div><DesignButton href="/rooms" variant="outline">{t("backToExplore")} {arrow}</DesignButton></div>
          <RegionGate><div className="rh-results"><p role="status">{isFiltered ? t(filteredRooms.length === 1 ? "matchingRoom" : "matchingRooms", {count: filteredRooms.length}) : t("foundRooms", {count: filteredRooms.length})}</p>{isFiltered && <button type="button" className="rh-textButton" onClick={reset}>{t("clearFilters")}</button>}</div>
          {roomsLoading&&<p role="status" className="rh-sub">{locale==="tr"?"İlanlar yükleniyor...":"Loading listings..."}</p>}
          {roomsError&&<p role="alert" className="rh-sub">{roomsError}</p>}
          {!roomsLoading&&!roomsError&&filteredRooms.length === 0 ? <div className="rh-empty"><h3>{t("noRoomMatch")}</h3><p>{t("tryBudget")}</p><DesignButton type="button" onClick={reset}>{t("resetFilters")}</DesignButton></div> : <div className="rh-roomGrid">{filteredRooms.map((room) => <article className="rh-room" key={room.id}>
            <Link className="rh-roomPhoto" href={`/rooms/${room.id}`} aria-label={t("viewRoom", {title:roomTitle(room)})}><Image src={room.image} alt={roomTitle(room)} width={640} height={440} sizes="(max-width: 600px) 95vw, (max-width: 950px) 48vw, 31vw" unoptimized={room.image.startsWith("https://")} style={{ width: "100%", height: "100%", objectFit: "cover" }}/>{room.isDemo&&<span className="rh-tag">{t("sampleListing")}</span>}</Link>
            <div className="rh-roomBody"><p className="rv-eyebrow">{room.location}</p><h3><Link href={`/rooms/${room.id}`}>{roomTitle(room)}</Link></h3><div className="rh-chips"><span>{localizedNumber(locale, room.size)} m²</span><span>{t(room.furnished ? "furnished" : "unfurnished")}</span></div><div className="rh-roomPrice"><strong>{money(room.price, room.currency)}</strong><span>{t("monthRent")}</span></div><p className="rh-total">{t("estimatedTotal")} <strong>{money(room.price + room.utilities, room.currency)}</strong></p><DesignButton href={`/rooms/${room.id}`}>{t("exploreSpace")} {arrow}</DesignButton><FavoriteButton roomId={room.id} className="rh-favorite" /><CompareButton roomId={room.id} className="mt-2"/></div>
          </article>)}</div>}</RegionGate>
        </section>
        <section className="rh-section" aria-labelledby="experience-title">
          <div className="rh-sectionHead"><div><p className="rv-eyebrow">{t("socialSide")}</p><h2 id="experience-title" className="rh-title">{t("lifeBetter")} <em>{t("together")}</em></h2><p className="rh-sub">{t("socialIntro")}</p></div></div>
          <div ref={bento} className={`rh-bento${bentoVisible ? " rh-inView" : ""}`}>
            <article className="rh-feature rh-dna"><span className="rh-featureLabel">✳ / ROOMA DNA</span><svg className="rh-orbit" aria-hidden="true" viewBox="0 0 200 200" fill="none">{Array.from({ length: 9 }, (_, i) => <ellipse key={i} cx="100" cy="100" rx={80 - i * 3} ry={33 + i * 2} transform={`rotate(${i * 20} 100 100)`} stroke="currentColor" strokeWidth="1.3" />)}<circle cx="100" cy="100" r="19" fill="currentColor"/></svg><div><h3>{t("livingDna")}</h3><p>{t("dnaIntro")}</p><DesignButton href="/dna" variant="dark">{t("discoverDna")} {arrow}</DesignButton></div></article>
            <article className="rh-feature rh-chem"><span className="rh-featureLabel">02 / MATCH CHEMISTRY</span><div className="rh-score"><strong>92%</strong><span>{t("exampleCompatibility")}</span><div className="rh-scoreTrack"><i/></div></div><div><h3>{t("kindPeople")}</h3><p>{t("chemIntro")}</p><DesignButton href="/roommates">{t("meetRoommates")} {arrow}</DesignButton></div></article>
            <article className="rh-feature rh-vibe"><span className="rh-featureLabel">03 / FIND MY VIBE</span><div className="rh-vibeTags"><span>☕ {t("cafeCulture")}</span><span>✳ {t("quietFocused")}</span><span>{arrow} {t("easyCommute")}</span></div><div><h3>{t("makeCityYours")}</h3><p>{t("vibeIntro")}</p><DesignButton href="/vibe" variant="outline">{t("findVibe")} {arrow}</DesignButton></div></article>
          </div>
        </section>
        <section id="how-it-works" className="rh-section rh-how" aria-labelledby="how-title"><p className="rv-eyebrow">{t("smallSteps")}</p><h2 id="how-title" className="rh-title">{t("homeStarts")} <em>{t("here")}</em></h2><div className="rh-steps">{[["01", t("findASpace"), t("stepRoom"), "/rooms"], ["02", t("findPeople"), t("stepMatch"), "/preferences"], ["03", t("startConversation"), t("stepMessage"), "/messages"]].map(([number, title, description, href]) => <article key={number}><span>{number} /</span><h3>{title}</h3><p>{description}</p><Link href={href}>{t("explore")} {arrow}</Link></article>)}</div></section>
        <section className="rh-cta"><div><p>✳ / {t("nextChapterLabel")}</p><h2>{t("findSpace")}<br/><em>{t("findPeople")}</em></h2></div><DesignButton href="/register">{t("join")} {arrow}</DesignButton></section>
      </div>
    </main>
  );
}
