"use client";
import { useMemo, useState, useId, useRef } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { rooms } from "@/data/rooms";
import { mapRooms } from "@/data/mapRooms";
import { useLanguage } from "@/lib/useLanguage";
import { exploreCopy } from "@/lib/exploreCopy";
import { mapCopy } from "@/lib/mapCopy";
import { mobileCopy } from "@/lib/mobileNav";
import { localizeRoomTitle, localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";
import { getPulsePoints, pulseCategories, straightLineKm, pulseIconPaths, type PulseIconName, type PulseCategory } from "@/lib/cityPulse";
import { sampleMarket } from "@/lib/markets";
import { defaultFilters, discoverRooms, invalidDiscovery, type DiscoveryFilters } from "@/lib/roomDiscovery";
import { RegionGate } from "@/components/ui/RegionSelector";
import DesignSelect from "@/components/ui/DesignSelect";
import FavoriteButton from "@/components/rooms/FavoriteButton";
import CompareButton from "@/components/rooms/CompareButton";
import { discoveryStyles } from "@/components/home/room-discovery-styles";
import type { ViewportBounds } from "./RoomMap";

const RoomMap = dynamic(() => import("./RoomMap"), { ssr: false, loading: MapLoading });
function MapLoading() { const { locale } = useLanguage(); return <div className="elm-loading" role="status">{exploreCopy[locale].loadingMap}</div>; }
function PulseIcon({name}: {name:PulseIconName}) {return <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={pulseIconPaths[name]}/></svg>;}

// Coordinates come from the existing map data; content and photos come from the canonical room records.
const locatedRooms = mapRooms.flatMap(p => { const room = rooms.find(r => r.id === p.id); return room ? [{...p,...room}] : []; });
const areas = [...new Set(locatedRooms.map(r => r.location.split(",")[0].trim()))];
const points = getPulsePoints(sampleMarket.id);
function inBounds(p:{latitude:number;longitude:number}, b:ViewportBounds) {return p.latitude>=b.south && p.latitude<=b.north && p.longitude>=b.west && p.longitude<=b.east;}
const gestureCopy = {
  "en": [
    "Move the map",
    "Scroll the page"
  ],
  "tr": [
    "Haritayı hareket ettir",
    "Sayfayı kaydır"
  ],
  "de": [
    "Karte verschieben",
    "Seite scrollen"
  ],
  "es": [
    "Mover el mapa",
    "Desplazar la página"
  ],
  "fr": [
    "Déplacer la carte",
    "Faire défiler la page"
  ],
  "it": [
    "Sposta la mappa",
    "Scorri la pagina"
  ],
  "ru": [
    "Перемещать карту",
    "Прокручивать страницу"
  ],
  "nb": [
    "Flytt kartet",
    "Rull siden"
  ],
  "ar": [
    "حرّك الخريطة",
    "مرّر الصفحة"
  ],
  "pt": [
    "Mover o mapa",
    "Deslocar a página"
  ],
  "pl": [
    "Przesuwaj mapę",
    "Przewijaj stronę"
  ],
  "nl": [
    "Kaart bewegen",
    "Pagina scrollen"
  ],
  "uk": [
    "Переміщати карту",
    "Прокручувати сторінку"
  ],
  "ko": [
    "지도 이동",
    "페이지 스크롤"
  ],
  "hr": [
    "Pomiči kartu",
    "Pomiči stranicu"
  ],
  "ja": [
    "地図を動かす",
    "ページをスクロール"
  ],
  "zh": [
    "移动地图",
    "滚动页面"
  ],
  "el": [
    "Μετακίνηση χάρτη",
    "Κύλιση σελίδας"
  ],
  "bg": [
    "Местене на картата",
    "Превъртане на страницата"
  ]
} as const;


export default function MapExplorer() { return <RegionGate><MapExplorerContent/></RegionGate>; }

function MapExplorerContent() {
  const {locale,dir,t} = useLanguage();
  const c = exploreCopy[locale]; const mc = mapCopy[locale];
  const id = useId();
  const mapRef = useRef<HTMLDivElement>(null);
  const [filters,setFilters] = useState<DiscoveryFilters>(defaultFilters);
  const [layers,setLayers] = useState<PulseCategory[]>([]);
  const [showRooms,setShowRooms] = useState(true);
  const [mobileInteractive,setMobileInteractive] = useState(false);
  const [selectedRoomId,setSelectedRoomId] = useState<number|null>(null);
  const [selectedPointId,setSelectedPointId] = useState<string|null>(null);
  const [campusId,setCampusId] = useState("");
  const [viewport,setViewport] = useState<ViewportBounds|null>(null);
  const [area,setArea] = useState<ViewportBounds|null>(null);
  const invalid = invalidDiscovery(filters);
  const filteredRooms = useMemo(() => discoverRooms(locatedRooms,filters).flatMap(r=>{const item=locatedRooms.find(p=>p.id===r.id);return item && (!area || inBounds(item,area)) ? [item] : [];}),[filters,area]);
  const visiblePoints = useMemo(()=>points.filter(p=>layers.includes(p.category)),[layers]);
  const campus = points.find(p=>p.id===campusId && p.category==="campus");
  const selected = filteredRooms.find(r=>r.id===selectedRoomId);
  const label = (category:PulseCategory) => category==="social" ? c.socialSpace : c[category];
  const pointName = (p:{category:PulseCategory;id:string}) => `${c.example} · ${label(p.category)} ${p.id.endsWith("1")?"A":"B"}`;
  function clearSelection(){setSelectedRoomId(null);setSelectedPointId(null);}
  function update(key:keyof DiscoveryFilters,value:string){setFilters(prev=>({...prev,[key]:value}));clearSelection();}
  function reset(){setFilters({...defaultFilters});setArea(null);clearSelection();}
  function selectRoom(roomId:number){setSelectedPointId(null);setSelectedRoomId(roomId);setShowRooms(true);}
  function selectPoint(pointId:string){setSelectedRoomId(null);setSelectedPointId(pointId);}
  function markerSelected(roomId:number){selectRoom(roomId);if(window.matchMedia("(min-width:1024px)").matches)document.getElementById(`${id}-room-${roomId}`)?.scrollIntoView({block:"nearest",inline:"nearest"});}
  function focusMap(roomId:number){selectRoom(roomId);if(window.matchMedia("(max-width:1023px)").matches)mapRef.current?.scrollIntoView({block:"start"});}
  function toggleLayer(category:PulseCategory){setLayers(old=>old.includes(category)?old.filter(x=>x!==category):[...old,category]);setSelectedPointId(null);if(category==="campus" && layers.includes(category))setCampusId("");}
  const budgetLabel = filters.budgetMode==="total"?t("monthlyTotal"):t("rentExcluding");
  return <section lang={locale} dir={dir} className="eld elm">
    <style>{discoveryStyles + mapStyles}</style>
    <div className="elm-shell">
      <header className="eld-head"><div><h1>{t("map")}</h1><p>{sampleMarket.city} · {t("demoListings")}</p></div><Link className="eld-secondary" href="/rooms"><PulseIcon name="list"/>{c.listView}</Link></header>
      <div className="eld-toolbar">
        <DesignSelect label={t("location")} icon="location" value={filters.location} options={[{value:"",label:t("allRooms")},...areas.map(a=>({value:a,label:a}))]} onChange={v=>update("location",v)}/>
        <DesignSelect label={t("sortBy")} icon="wallet" value={filters.sort} options={[{value:"default",label:t("sortRecommended")},{value:"price-asc",label:t("sortCheap")},{value:"price-desc",label:t("sortExpensive")},{value:"size-desc",label:t("sortLargest")},{value:"size-asc",label:t("sortSmallest")}]} onChange={v=>update("sort",v)}/>
        <button type="button" className="eld-secondary" onClick={reset}>{t("resetFilters")}</button>
      </div>
      <details className="eld-panel"><summary><span>{mobileCopy[locale][4]}</span><span aria-hidden="true" className="elm-chevron"/></summary><div className="eld-fields">
        <DesignSelect label={t("quickBudget")} icon="wallet" value={filters.budgetMode} options={[{value:"rent",label:t("rentExcluding")},{value:"total",label:t("monthlyTotal")}]} onChange={v=>update("budgetMode",v)}/>
        <DesignSelect label={t("furnishing")} icon="location" value={filters.furnished} options={[{value:"all",label:t("allRooms")},{value:"yes",label:t("furnished")},{value:"no",label:t("unfurnished")}]} onChange={v=>update("furnished",v)}/>
        {(["minPrice","maxPrice","minSize"] as const).map((key,i)=><label key={key} className="eld-field" htmlFor={`${id}-${key}`}>{i===2?t("minSize"):`${i===0?t("minimum"):t("maximum")} · ${budgetLabel}`}<input id={`${id}-${key}`} type="number" min="0" step="any" inputMode="decimal" value={filters[key]} onChange={e=>update(key,e.target.value)} aria-invalid={invalid || undefined}/></label>)}
      </div></details>
      {invalid && <p role="alert" className="eld-note">{t("checkFilters")}</p>}
      <div className="elm-split">
        <div className="elm-list">
          <div className="eld-result-head"><h2 aria-live="polite">{t(filteredRooms.length===1?"foundRoom":"foundRooms",{count:filteredRooms.length})}</h2>{area && <button className="eld-secondary" type="button" onClick={()=>{setArea(null);clearSelection();}}>{mc[1]}</button>}</div>
          {filteredRooms.map(room=><article key={room.id} id={`${id}-room-${room.id}`} className="elm-card" data-selected={selectedRoomId===room.id}>
            <div className="elm-photo"><Link href={`/rooms/${room.id}`} aria-label={t("viewRoom",{title:localizeRoomTitle(locale,room)})}><Image src={room.image} alt={localizeRoomTitle(locale,room)} fill sizes="(max-width: 599px) 40vw, 180px" className="object-cover"/></Link><FavoriteButton roomId={room.id} compact className="elm-favorite"/></div>
            <div className="elm-card-body"><p className="elm-muted">{room.location} · <bdi>{localizedNumber(locale,room.size)} m²</bdi></p><h3><Link href={`/rooms/${room.id}`}>{localizeRoomTitle(locale,room)}</Link></h3><p className="elm-muted">{t(room.furnished?"furnished":"unfurnished")}</p><p><strong><bdi>{localizedPrice(locale,room.price)}</bdi></strong> <span className="elm-muted">{t("monthRent")}</span></p><p className="elm-muted">{t("estimatedTotal")}: <bdi>{localizedPrice(locale,room.price+room.utilities)}</bdi></p>
              {campus && <p className="elm-distance"><PulseIcon name="campus"/><span><bdi>{straightLineKm(room,campus).toLocaleString(locale,{maximumFractionDigits:1})} km</bdi> · {pointName(campus)}<br/>{c.distance}</span></p>}
              <div className="elm-card-actions"><button type="button" className="eld-secondary" aria-pressed={selectedRoomId===room.id} onClick={()=>focusMap(room.id)}><PulseIcon name={selectedRoomId===room.id?"check":"pin"}/>{selectedRoomId===room.id?c.selectedMap:c.showMap}</button><CompareButton roomId={room.id} className="elm-compare"/></div>
            </div></article>)}
          {filteredRooms.length===0 && <div className="eld-empty"><h2>{invalid?t("checkFilterTitle"):t("noRoomMatch")}</h2><p>{t("tryOtherFilters")}</p><button className="eld-primary" type="button" onClick={reset}>{t("resetFilters")}</button></div>}
        </div>
        <div className="elm-map-side" ref={mapRef}>
          <div className="elm-map-toolbar"><button type="button" className="eld-secondary" disabled={!viewport} onClick={()=>{if(viewport){setArea(viewport);clearSelection();}}}><PulseIcon name="pin"/>{mc[0]}</button><button className="eld-secondary elm-mobile-gesture" type="button" aria-pressed={mobileInteractive} onClick={()=>setMobileInteractive(v=>!v)}>{gestureCopy[locale][mobileInteractive?1:0]}</button></div>
          <div className="elm-map-frame"><RoomMap rooms={filteredRooms} selectedRoomId={selectedRoomId} onSelectRoom={markerSelected} market={sampleMarket} points={visiblePoints} selectedPointId={selectedPointId} onSelectPoint={selectPoint} showRooms={showRooms} mobileInteractive={mobileInteractive} fitResults={!area} onViewportChange={setViewport}/></div>
          {selected && <div className="elm-selection" aria-live="polite"><Link href={`/rooms/${selected.id}`}>{localizeRoomTitle(locale,selected)}</Link><strong><bdi>{localizedPrice(locale,selected.price)}</bdi></strong><a className="eld-link" href={`#${id}-room-${selected.id}`}>{c.listView}</a></div>}
          <details className="eld-panel elm-layers"><summary><PulseIcon name="layers"/><span>{c.layers}</span><span aria-hidden="true" className="elm-chevron"/></summary><div className="elm-layer-body">
            <div className="elm-layer-buttons"><button type="button" className="eld-secondary" aria-pressed={showRooms} onClick={()=>{setShowRooms(v=>!v);setSelectedRoomId(null);}}><PulseIcon name="room"/>{t("rooms")}</button>{pulseCategories.map(cat=><button key={cat.id} className="eld-secondary" type="button" aria-pressed={layers.includes(cat.id)} onClick={()=>toggleLayer(cat.id)}><PulseIcon name={cat.id}/>{label(cat.id)}</button>)}</div>
            <p className="elm-muted">{c.fictional}</p>
            {visiblePoints.length>0 && <div className="elm-layer-buttons">{visiblePoints.map(p=><button key={p.id} className="eld-secondary" type="button" aria-pressed={selectedPointId===p.id} onClick={()=>selectPoint(p.id)}>{pointName(p)} · {p.area}</button>)}</div>}
            <h3>{c.radar}</h3><DesignSelect label={c.campus} icon="location" value={campusId} options={[{value:"",label:c.off},...points.filter(p=>p.category==="campus").map(p=>({value:p.id,label:pointName(p)}))]} onChange={v=>{setCampusId(v);if(v){setLayers(old=>old.includes("campus")?old:[...old,"campus"]);selectPoint(v);}else setSelectedPointId(null);}}/><p className="elm-muted">{c.distance}</p>
          </div></details>
          <p className="elm-muted">{mc[4]} · {c.fictional}</p>
        </div>
      </div>
    </div>
  </section>;
}

const mapStyles = `
.elm-shell{max-width:1560px;margin:auto;padding:24px clamp(14px,3vw,40px) 44px;min-width:0}
.elm-split{display:grid;grid-template-columns:minmax(0,0.9fr) minmax(0,1.1fr);align-items:start;gap:24px;margin-top:16px;min-width:0}
.elm-list,.elm-map-side{min-width:0}.elm-list{display:grid;gap:12px}.elm-list .eld-result-head{margin:0;min-height:44px}.elm-list h2{font-weight:650;font-size:1.1rem}
.elm-card{display:grid;grid-template-columns:minmax(110px,0.8fr) minmax(0,1.2fr);gap:14px;border:1px solid var(--rooma-line);background:var(--rooma-surface);border-radius:14px;padding:12px;min-width:0;scroll-margin-block-start:110px}
.elm-card[data-selected=true]{border-color:var(--rooma-link);box-shadow:inset 0 0 0 1px var(--rooma-link)}
.elm-photo{position:relative;align-self:start;aspect-ratio:4/3;min-width:0;border-radius:10px;background:var(--rooma-raised);isolation:isolate}.elm-photo>a{position:absolute;inset:0;overflow:hidden;border-radius:10px}.elm-favorite{position:absolute;inset-block-start:5px;inset-inline-end:5px;z-index:1}.elm-favorite button{width:44px!important;min-width:44px;padding:0!important;border-radius:50%!important}
.elm-card-body{display:grid;align-content:start;gap:6px;min-width:0;overflow-wrap:anywhere}.elm-card-body p{margin:0}.elm-card-body h3{font-size:1rem;font-weight:650;line-height:1.4;margin:0}.elm-card-body h3 a:hover{text-decoration:underline}.elm-muted{color:var(--rooma-muted);font-size:.8rem;line-height:1.5;margin:4px 0}.elm-card-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:start;margin-top:4px}.elm-card-actions .eld-secondary{font-size:.8rem;padding:8px 10px}.elm-compare button{border-radius:10px!important;min-height:44px;font-size:.8rem}.elm-compare{max-width:100%}.elm-distance{display:flex;gap:6px;font-size:.78rem;color:var(--rooma-muted);line-height:1.45}.elm-distance svg{flex:none}
.elm-map-side{position:sticky;top:96px;display:grid;gap:10px;scroll-margin-block-start:100px}.elm-map-toolbar{display:flex;flex-wrap:wrap;gap:8px}.elm-map-toolbar button:disabled{opacity:.55;cursor:not-allowed}.elm-mobile-gesture{display:none!important}.elm-map-frame{height:clamp(360px,58dvh,650px);position:relative;isolation:isolate;overflow:hidden;border:1px solid var(--rooma-line);border-radius:14px;background:var(--rooma-raised)}.elm-map-frame .leaflet-container{height:100%;width:100%;background:var(--rooma-raised);font-family:inherit}.elm-loading{height:100%;display:grid;place-items:center;font-size:.875rem;color:var(--rooma-muted)}
.elm-selection{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-surface);font-size:.875rem}.elm-selection>a:first-child{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}.elm-selection>a:hover{text-decoration:underline}.elm-layers{margin:0!important}.elm-layer-body{display:grid;gap:10px;border-top:1px solid var(--rooma-line);padding:12px}.elm-layer-body h3{font-weight:650;margin:0}.elm-layer-buttons{display:flex;gap:6px;flex-wrap:wrap}.elm-layer-buttons .eld-secondary{font-size:.8rem;padding:8px 10px}.elm [aria-pressed=true].eld-secondary{border-color:var(--rooma-link);background:var(--rooma-soft);color:var(--rooma-ink)}.elm-chevron{flex:none!important;width:8px;height:8px;border-inline-end:1.5px solid currentColor;border-block-end:1.5px solid currentColor;transform:rotate(45deg);margin-inline:6px}.elm details[open] .elm-chevron{transform:rotate(225deg)}
.elm-map-frame .elm-price-pin{box-sizing:border-box;display:grid;place-items:center;width:100%;height:100%;background:#fff;color:#242424;border:1px solid #777;border-radius:18px;font-size:13px;font-weight:700;box-shadow:0 2px 7px #0003;white-space:nowrap}.elm-map-frame .elm-price-pin[data-selected=true]{background:#242424;color:#fff;border-color:#242424;box-shadow:0 0 0 2px #C8E66B,0 2px 7px #0003}
.elm-map-frame .leaflet-popup-content-wrapper,.elm-map-frame .leaflet-popup-tip{background:var(--rooma-surface);color:var(--rooma-ink)}.elm-map-frame .leaflet-popup-content{color:var(--rooma-ink);overflow-wrap:anywhere}.elm-map-frame .leaflet-popup-content a.elm-popup-link{display:block;background:var(--rooma-lime);color:var(--rooma-on-accent);padding:10px;text-align:center;border-radius:8px;font-weight:650;text-decoration:none}.elm-map-frame .leaflet-popup-close-button{color:var(--rooma-ink)}
.elm-map-warning{position:absolute;z-index:500;inset-inline:8px;bottom:26px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-surface);color:var(--rooma-ink);font-size:.8rem}.elm-map-warning button{min-height:44px}
@media(max-width:1023px){.elm-split{grid-template-columns:minmax(0,1fr)}.elm-map-side{position:static;grid-row:1;scroll-margin-block-start:85px}.elm-mobile-gesture{display:inline-flex!important}.elm-map-frame{height:clamp(300px,46dvh,460px)}.elm-map-frame .rooma-map-passive.leaflet-container{touch-action:pan-y pinch-zoom!important}.elm-card{scroll-margin-block-start:85px}}
@media(max-width:420px){.elm-card{grid-template-columns:minmax(94px,.75fr) minmax(0,1.25fr);gap:10px;padding:10px}.elm-card-actions{display:grid;justify-items:start}.elm-map-frame{height:320px}}
`;
