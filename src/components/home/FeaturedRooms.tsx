"use client";
import { useId, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { rooms } from "@/data/rooms";
import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import { SAMPLE_MARKET_ID } from "@/lib/markets";
import { exploreCopy } from "@/lib/exploreCopy";
import { mobileCopy } from "@/lib/mobileNav";
import { localizedNumber, localizedPrice } from "@/lib/sampleContentCopy";
import { parseSmartSearch, type SearchIntent } from "@/lib/smartSearch";
import { defaultFilters, discoverRooms, invalidDiscovery, filtersFromIntent, type DiscoveryFilters } from "@/lib/roomDiscovery";
import { planningCopy } from "@/lib/planningCopy";
import { usePlanning, saveSearch, removeSearch, searchKey } from "@/lib/planningStore";
import RoomCard from "@/components/rooms/RoomCard";
import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";
import { discoveryStyles } from "./room-discovery-styles";

const areas = [...new Set(rooms.map(r => r.location.split(",")[0].trim()))];
export default function FeaturedRooms() {
  const {locale, dir, t} = useLanguage();
  const region = useRegion();
  const copy = exploreCopy[locale];
  const pc = planningCopy[locale];
  const saved = usePlanning();
  const [saveStatus,setSaveStatus] = useState<"saved"|"error"|null>(null);
  const id = useId();
  const [filters,setFilters] = useState<DiscoveryFilters>(defaultFilters);
  const [query,setQuery] = useState("");
  const [intent,setIntent] = useState<SearchIntent | null>(null);
  const invalid = invalidDiscovery(filters);
  const available = region.ready && region.market?.id === SAMPLE_MARKET_ID;
  const results = available ? discoverRooms(rooms, filters) : [];
  const budgetLabel = filters.budgetMode === "total" ? t("monthlyTotal") : t("rentExcluding");
  const furniture = [{value:"all",label:t("allRooms")},{value:"yes",label:t("furnished")},{value:"no",label:t("unfurnished")}];
  const sorts = [{value:"default",label:t("sortRecommended")},{value:"price-asc",label:t("sortCheap")},{value:"price-desc",label:t("sortExpensive")},{value:"size-desc",label:t("sortLargest")},{value:"size-asc",label:t("sortSmallest")}];
  const update = (key: keyof DiscoveryFilters, value: string) => {setFilters(prev=>({...prev,[key]:value}));setIntent(null);};
  const reset = () => {setFilters({...defaultFilters});setQuery("");setIntent(null);};
  const active = (Object.keys(defaultFilters) as (keyof DiscoveryFilters)[]).filter(key=>filters[key]!==defaultFilters[key] && key!=="sort");
  function tag(key: keyof DiscoveryFilters) {
    switch(key) {
      case "location": return filters.location;
      case "minPrice": return `${budgetLabel} · ${t("minimum")}: ${localizedPrice(locale,Number(filters.minPrice))}`;
      case "maxPrice": return `${budgetLabel} · ${t("maximum")}: ${localizedPrice(locale,Number(filters.maxPrice))}`;
      case "minSize": return t("minSizeTag",{size:localizedNumber(locale,Number(filters.minSize))});
      case "furnished": return furniture.find(o=>o.value===filters.furnished)?.label ?? "";
      case "budgetMode": return budgetLabel;
      default: return "";
    }
  }
  function submit(e: SubmitEvent<HTMLFormElement>) {e.preventDefault();if(query.trim()) setIntent(parseSmartSearch(query));}
  function applyIntent() {if(intent?.hasFilters && !intent.issues.length){setFilters(filtersFromIntent(intent.filters));setIntent(null);setQuery("");}}
  return <section lang={locale} dir={dir} id="rooms" className="eld">
    <style>{discoveryStyles}</style>
    <div className="eld-shell">
      <header className="eld-head"><div><h1>{t("rooms")}</h1><p>{t("demoListings")} · <bdi>{region.ready ? region.city || t("yourRegion") : t("checkingRegion")}</bdi></p></div><Link className="eld-link" href="/cities"><RoomaIcon name="globe" size={18}/>{t("region")}</Link></header>
      {!region.ready ? <><p role="status">{t("checkingRegion")}</p><div className="eld-grid" aria-hidden="true">{[1,2,3].map(n=><div className="eld-skeleton" key={n}><div/><span/><span/></div>)}</div></> : !available ? <div className="eld-empty"><h2>{t("noCityListings",{city:region.city || t("yourRegion")})}</h2><Link className="eld-primary" href="/cities">{t("browseCities")}</Link></div> : <>
        <div className="eld-toolbar">
          <DesignSelect label={t("location")} value={filters.location} options={[{value:"",label:t("allRooms")},...areas.map(a=>({value:a,label:a})),...(filters.location && !areas.includes(filters.location)?[{value:filters.location,label:filters.location}]:[])]} onChange={v=>update("location",v)} icon="location"/>
          <DesignSelect label={t("sortBy")} value={filters.sort} options={sorts} onChange={v=>update("sort",v)} icon="wallet"/>
          <Link className="eld-secondary" href="/map"><RoomaIcon name="map"/>{t("map")}</Link>
        </div>
        <details className="eld-panel"><summary><RoomaIcon name="settings"/><span>{mobileCopy[locale][4]}{active.length>0 ? ` (${localizedNumber(locale,active.length)})` : ""}</span><RoomaIcon name="chevron" size={18}/></summary>
          <div className="eld-fields">
            <DesignSelect label={t("furnishing")} value={filters.furnished} options={furniture} onChange={v=>update("furnished",v)} icon="location"/>
            <DesignSelect label={t("quickBudget")} value={filters.budgetMode} options={[{value:"rent",label:t("rentExcluding")},{value:"total",label:t("monthlyTotal")}]} onChange={v=>update("budgetMode",v)} icon="wallet"/>
            <label className="eld-field" htmlFor={`${id}-min`}>{t("minimum")} · {budgetLabel}<input id={`${id}-min`} type="number" min="0" step="any" inputMode="decimal" value={filters.minPrice} onChange={e=>update("minPrice",e.target.value)} placeholder="0" aria-invalid={invalid || undefined}/></label>
            <label className="eld-field" htmlFor={`${id}-max`}>{t("maximum")} · {budgetLabel}<input id={`${id}-max`} type="number" min="0" step="any" inputMode="decimal" value={filters.maxPrice} onChange={e=>update("maxPrice",e.target.value)} placeholder={t("noRentLimit")} aria-invalid={invalid || undefined}/></label>
            <label className="eld-field" htmlFor={`${id}-size`}>{t("minSize")}<input id={`${id}-size`} type="number" min="0" step="any" inputMode="decimal" value={filters.minSize} onChange={e=>update("minSize",e.target.value)} placeholder={t("anySize")} aria-invalid={invalid || undefined}/></label>
            <button className="eld-secondary" type="button" onClick={reset}>{t("resetFilters")}</button>
          </div>
        </details>
        <details className="eld-panel"><summary><RoomaIcon name="search"/><span>{t("smartSearch")}</span><RoomaIcon name="chevron" size={18}/></summary>
          <form onSubmit={submit} className="eld-query"><label htmlFor={`${id}-query`}>{copy.describe}</label><div><input id={`${id}-query`} value={query} onChange={e=>{setQuery(e.target.value);setIntent(null);}} maxLength={400} required placeholder={locale === "tr" ? "Kadıköy eşyalı en fazla 18000 TL" : "Furnished room in Kadikoy under 18000 TRY"}/><button type="submit" className="eld-primary">{t("search")}</button></div><p>{copy.queryNote}</p></form>
          {intent && <div className="eld-review" aria-live="polite"><strong>{intent.hasFilters ? copy.recognized : copy.none}</strong>{intent.hasFilters && <p>{[intent.filters.area,intent.filters.maxBudget!==null?`${intent.filters.budgetMode === "total" ? t("monthlyTotal") : t("rentExcluding")}: ${localizedPrice(locale,intent.filters.maxBudget)}`:null,intent.filters.furnished!==null?t(intent.filters.furnished?"furnished":"unfurnished"):null,intent.filters.minSize!==null?t("minSizeTag",{size:localizedNumber(locale,intent.filters.minSize)}):null].filter(Boolean).join(" · ")}</p>}{(intent.remaining || intent.issues.length>0) && <><p>{copy.review}</p>{intent.remaining && <p>{copy.unknown}: <bdi>{intent.remaining}</bdi></p>}{intent.issues.length>0 && <p>{copy.queryHelp}</p>}</>}{intent.hasFilters && !intent.issues.length && <button className="eld-primary" type="button" onClick={applyIntent}>{copy.recognizedOnly}</button>}</div>}
        </details>
        <details className="eld-panel"><summary><RoomaIcon name="note"/><span>{pc.savedSearches}</span><RoomaIcon name="chevron" size={18}/></summary>
          <div className="eld-review"><button type="button" className="eld-secondary" disabled={invalid} onClick={()=>setSaveStatus(saveSearch(SAMPLE_MARKET_ID,filters)?"saved":"error")}>{pc.saveSearch}</button>
          {saved.searches.filter(s=>s.market===SAMPLE_MARKET_ID).length===0 && <p>{pc.empty}</p>}
          {saved.searches.filter(s=>s.market===SAMPLE_MARKET_ID).map(s=><div key={searchKey(s)} style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,paddingBlock:8}}><span style={{flex:"1 1 200px"}}>{[s.filters.location||t("allRooms"),s.filters.minPrice?`${t("minimum")} ${localizedPrice(locale,Number(s.filters.minPrice))}`:null,s.filters.maxPrice?`${t("maximum")} ${localizedPrice(locale,Number(s.filters.maxPrice))}`:t("anyBudget"),t(s.filters.budgetMode==="total"?"monthlyTotal":"rentExcluding"),s.filters.furnished!=="all"?t(s.filters.furnished==="yes"?"furnished":"unfurnished"):null,s.filters.minSize?`${s.filters.minSize} m²`:null,sorts.find(o=>o.value===s.filters.sort)?.label].filter(Boolean).join(" · ")}</span><button type="button" className="eld-secondary" onClick={()=>{setFilters({...s.filters});setIntent(null);setQuery("");}}>{pc.openSearch}</button><button type="button" className="eld-secondary" onClick={()=>setSaveStatus(removeSearch(s)?"saved":"error")}>{pc.remove}</button></div>)}<p role="status">{saveStatus?pc[saveStatus]:""}</p></div>
        </details>
        {active.length>0 && <div className="eld-chips" aria-label={t("activeFilters")}>{active.map(key=><button type="button" key={key} onClick={()=>update(key,defaultFilters[key])} aria-label={t("removeFilter",{filter:tag(key)})}>{tag(key)}<RoomaIcon name="x" size={16}/></button>)}<button type="button" onClick={reset}>{t("clearFilters")}</button></div>}
        <div className="eld-result-head"><p role="status" aria-atomic="true">{invalid ? t("checkFilters") : t(results.length===1?"foundRoom":"foundRooms",{count:localizedNumber(locale,results.length)})}</p><Link className="eld-link" href="/compare"><RoomaIcon name="compare" size={18}/>{t("compare")}</Link></div>
        {invalid ? <div className="eld-empty" role="alert"><h2>{t("checkFilterTitle")}</h2><p>{t("invalidRent")}</p><button className="eld-secondary" type="button" onClick={reset}>{t("resetFilters")}</button></div> : results.length ? <div className="eld-grid">{results.map(room=><RoomCard key={room.id} room={room}/>)}</div> : <div className="eld-empty"><RoomaIcon name="search" size={30}/><h2>{t("noRoomMatch")}</h2><p>{t("tryOtherFilters")}</p><div><button className="eld-primary" type="button" onClick={reset}>{t("resetFilters")}</button><Link className="eld-secondary" href="/cities">{t("browseCities")}</Link></div></div>}
        <p className="eld-note">{t("roomIntro")}</p>
      </>}
    </div>
  </section>;
}
