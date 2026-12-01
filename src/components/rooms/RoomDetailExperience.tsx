"use client";

import Link from "next/link";
import type { Room } from "@/data/rooms";
import RoomCard from "@/components/rooms/RoomCard";
import RoomMedia from "@/components/rooms/RoomMedia";
import {RoomReviews,ReportPanel,VerificationPanel} from "@/components/ui/TrustPanels";
import RentalPanel from "@/components/rooms/RentalPanel";
import BudgetSimulator from "@/components/rooms/BudgetSimulator";
import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";
import RoomaIcon from "@/components/ui/RoomaIcon";
import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { listingCopy } from "@/lib/listingCopy";
import { localizeRoomDescription, localizeAmenity, localizeRoomTitle, localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";

const styles = `
.r21-detail {background:var(--rooma-canvas);color:var(--rooma-ink);min-width:0;}
.r21-shell {max-width:1280px;margin-inline:auto;padding:24px clamp(16px,4vw,52px) 48px;}
.r21-back {display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:.875rem;color:var(--rooma-muted);}
.r21-head {display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;margin:12px 0 22px;}
.r21-head h1 {font-size:clamp(1.75rem,3vw,2.625rem);font-weight:650;line-height:1.18;margin:7px 0;overflow-wrap:anywhere;}
.r21-meta {display:flex;align-items:center;flex-wrap:wrap;gap:8px;color:var(--rooma-muted);font-size:.9rem;}
.r21-label {font-size:.78rem;color:var(--rooma-muted);}
.r21-grid {display:grid;grid-template-columns:minmax(0,1.65fr) minmax(300px,1fr);gap:clamp(24px,4vw,48px);align-items:start;}
.r21-content,.r21-side {min-width:0;}
.r21-section {padding-block:24px;border-block-end:1px solid var(--rooma-line);min-width:0;}
.r21-section h2,.r21-related h2 {font-size:1.35rem;font-weight:650;line-height:1.3;margin:0 0 14px;}
.r21-section p {line-height:1.65;overflow-wrap:anywhere;}
.r21-facts {display:flex;gap:16px;flex-wrap:wrap;margin-top:14px;font-size:.9rem;color:var(--rooma-muted);}
.r21-amenities {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 18px;}
.r21-amenity {display:flex;gap:10px;align-items:center;font-size:.94rem;overflow-wrap:anywhere;}
.r21-side {position:sticky;top:20px;align-self:start;}
.r21-price {background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:16px;padding:22px;}
.r21-price strong {font-size:1.75rem;font-weight:650;line-height:1.2;}
.r21-price dl {margin:18px 0;display:grid;gap:12px;font-size:.9rem;}
.r21-price dl>div {display:flex;align-items:baseline;justify-content:space-between;gap:12px;}
.r21-price dd {text-align:end;margin:0;font-variant-numeric:tabular-nums;flex-shrink:0;}
.r21-price dt {min-width:0;overflow-wrap:anywhere;}
.r21-total {border-block-start:1px solid var(--rooma-line);padding-block-start:12px;font-weight:650;}
.r21-contact {display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:12px;border-radius:10px;background:var(--rooma-lime);color:var(--rooma-on-accent);font-weight:650;text-align:center;line-height:1.35;text-decoration:none;overflow-wrap:anywhere;}
.r21-contact:hover {background:var(--rooma-accent-hover);}
.r21-actions {display:grid;gap:8px;margin-top:10px;}
.r21-detail :is(a,button):focus-visible {outline:2px solid var(--rooma-focus);outline-offset:3px;}
.r21-map-link {display:inline-flex;gap:8px;align-items:center;min-height:44px;color:var(--rooma-link);font-size:.9rem;text-decoration:underline;text-underline-offset:4px;}
.r21-related {margin-top:40px;}
.r21-related-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;max-width:900px;}
.r21-mobile-contact {display:none;}
@media(max-width:1023px){.r21-grid{grid-template-columns:minmax(0,1fr);gap:24px}.r21-side{position:static;grid-row:2}.r21-price{padding:18px}.r21-shell{padding-block-start:16px}}
@media(max-width:767px){.r21-mobile-contact{position:sticky;bottom:var(--rooma-dock-space,80px);z-index:30;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;background:var(--rooma-surface);border-block:1px solid var(--rooma-line);box-shadow:0 -4px 16px #0000000a}.r21-mobile-contact .r21-contact{max-width:58%;flex:1}.r21-mobile-contact .r21-mobile-price{min-width:0;overflow-wrap:anywhere}.r21-shell{padding-block-end:32px}.r21-related-grid{gap:16px}.r21-price strong{font-size:1.5rem}}
@media(max-width:479px){.r21-related-grid,.r21-amenities{grid-template-columns:minmax(0,1fr)}}
`;

export default function RoomDetailExperience({ room, allRooms }: { room: Room; allRooms: Room[] }) {
  const { locale, t, dir } = useLanguage();
  const c = discoveryCopy(locale);
  const l = listingCopy[locale];
  const related = allRooms.filter(item => item.id !== room.id).slice(0, 2);
  const title = localizeRoomTitle(locale, room);
  const price = (value: number) => localizedPrice(locale, value);
  const contactHref = `/messages/room-${room.id}`;

  return (
    <main id="main-content" className="r21-detail" lang={locale} dir={dir}>
      <style>{styles}</style>
      <div className="r21-shell">
        <Link href="/rooms" className="r21-back"><RoomaIcon name="back" size={18}/>{t("rooms")}</Link>
        <header className="r21-head">
          <div className="min-w-0">
            <p className="r21-label">{t("sampleListing")}</p>
            <h1 dir="auto">{title}</h1>
            <p className="r21-meta"><RoomaIcon name="pin" size={18}/><bdi>{room.location}</bdi></p>
          </div>
        </header>
        <div className="r21-grid">
          <div className="r21-content">
            <RoomMedia room={room} allRooms={allRooms}/>
            <section className="r21-section">
              <h2>{l.description}</h2>
              <p dir="auto" className="whitespace-pre-wrap">{localizeRoomDescription(locale, room)}</p>
              <div className="r21-facts"><span><bdi>{localizedNumber(locale, room.size)} m²</bdi></span><span>{t(room.furnished ? "furnished" : "unfurnished")}</span></div>
            </section>
            <section className="r21-section">
              <h2>{c.amenities}</h2>
              <ul className="r21-amenities">
                {room.amenities.map(item => <li key={item} className="r21-amenity"><RoomaIcon name="check" size={18}/><bdi>{localizeAmenity(locale, item)}</bdi></li>)}
              </ul>
            </section>
            <section className="r21-section">
              <h2>{t("location")}</h2>
              <p dir="auto">{room.location}</p>
              <Link href="/map" className="r21-map-link"><RoomaIcon name="map" size={18}/>{t("map")}</Link>
              <p className="r21-label">{t("sampleListings")} · {t("yourRegion")}</p>
            </section>
            <RentalPanel key={room.id} room={room}/>
            <section className="r21-section grid gap-4"><RoomReviews key={room.id} id={room.id}/><VerificationPanel kinds={["listing","stay"]}/><ReportPanel key={room.id} target={`/rooms/${room.id}`}/></section>
            <section className="r21-section">
              <BudgetSimulator key={room.id} rent={room.price} deposit={room.deposit} estimatedUtilities={room.utilities}/>
            </section>
          </div>
          <aside className="r21-side">
            <section className="r21-price" aria-label={l.pricing}>
              <p className="r21-label">{l.rent}</p>
              <p className="mt-1"><strong><bdi>{price(room.price)}</bdi></strong> <span className="r21-label">{t("monthRent")}</span></p>
              <dl>
                <div><dt>{l.rent}</dt><dd><bdi>{price(room.price)}</bdi></dd></div>
                <div><dt>{l.utilities}</dt><dd><bdi>{price(room.utilities)}</bdi></dd></div>
                <div className="r21-total"><dt>{t("estimatedTotal")}</dt><dd><bdi>{price(room.price + room.utilities)}</bdi></dd></div>
                <div><dt>{l.deposit}</dt><dd><bdi>{price(room.deposit)}</bdi></dd></div>
                <div className="r21-total"><dt>{l.moveIn}</dt><dd><bdi>{price(room.price + room.utilities + room.deposit)}</bdi></dd></div>
              </dl>
              <Link href={contactHref} className="r21-contact"><RoomaIcon name="chat"/>{c.contact}</Link>
              <p className="r21-label mt-3">{t("stepMessage")}</p>
              <div className="r21-actions"><FavoriteButton roomId={room.id}/><CompareButton roomId={room.id}/></div>
            </section>
          </aside>
        </div>
        {related.length > 0 && <section className="r21-related"><h2>{c.related}</h2><div className="r21-related-grid">{related.map(item => <RoomCard key={item.id} room={item}/>)}</div></section>}
      </div>
      <div className="r21-mobile-contact">
        <div className="r21-mobile-price"><strong><bdi>{price(room.price)}</bdi></strong><p className="r21-label">{t("monthRent")}</p></div>
        <Link href={contactHref} className="r21-contact"><RoomaIcon name="chat" size={18}/>{c.contact}</Link>
      </div>
    </main>
  );
}
