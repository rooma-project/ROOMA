"use client";

import { useLanguage } from "@/lib/useLanguage";
import { sampleMarket } from "@/lib/markets";
import { useId, type CSSProperties } from "react";
import DesignSelect from "@/components/ui/DesignSelect";
import { formatPrice } from "@/lib/formatPrice";

export interface RoomFilters {
  location: string;
  minPrice: string;
  maxPrice: string;
  minSize: string;
  furnished: string;
  sort: string;
}
interface SearchBarProps {
  filters: RoomFilters;
  onChange: (filters: RoomFilters) => void;
  onReset: () => void;
}
const defaults: RoomFilters = { location: "", minPrice: "", maxPrice: "", minSize: "", furnished: "all", sort: "default" };
const areas = ["", ...sampleMarket.areas.map(area => area.name)];

const styles = `
.rs-panel{--rv-ink:#202820;--rv-muted:#666e61;--rv-lime:#d4f65a;--rv-surface:#fff;--rv-border:#d5d8cb;--rv-ease:cubic-bezier(.2,.8,.2,1);background:#fff;border:1px solid #d5d8cb;border-radius:28px;padding:clamp(16px,3vw,32px);box-shadow:0 14px 40px #2028200a;color:#202820;min-width:0;color-scheme:light}
.rs-panel .rs-label{display:block;color:#666e61;font-size:.72rem;letter-spacing:.055em;font-weight:700;margin-bottom:8px;text-transform:uppercase}
.rs-panel .rs-input{width:100%;min-width:0;min-height:50px;border:1px solid #b9bfb1;border-radius:16px;background:#faf7f2;padding:12px 14px;font:inherit;color:#202820;transition:background .18s,border-color .18s,box-shadow .18s}
.rs-panel .rs-input::placeholder{color:#666e61;opacity:1}.rs-panel .rs-input:focus{background:white;border-color:#527118;box-shadow:0 0 0 4px #d4f65a44;outline:2px solid #527118;outline-offset:2px}
.rs-panel .rs-pill,.rs-panel .rs-reset,.rs-panel .rs-tag{min-height:40px;border:1px solid #b9bfb1;border-radius:999px;background:#faf7f2;padding:9px 14px;color:#202820;font-size:.83rem;font-weight:600;transition:background .18s,color .18s,transform .18s,border-color .18s}
.rs-panel .rs-pill[aria-pressed=true]{background:#202820;color:#fff;border-color:#202820}.rs-panel .rs-reset{background:#fff}.rs-panel .rs-tag{background:#eaf3cf;border-color:#aab99a;display:inline-flex;align-items:center;gap:8px;overflow-wrap:anywhere;max-width:100%;animation:rs-in .2s both}.rs-panel button:active{transform:scale(.98)}
.rs-panel .rs-range{appearance:none;display:block;width:100%;height:44px;background:transparent;cursor:pointer;margin:0}.rs-panel .rs-range::-webkit-slider-runnable-track{height:8px;border-radius:99px;background:linear-gradient(to right,#527118 0%,#527118 var(--rs-fill),#e2e5db var(--rs-fill),#e2e5db 100%)}.rs-panel .rs-range::-moz-range-track{height:8px;border-radius:99px;background:#e2e5db}.rs-panel .rs-range::-moz-range-progress{height:8px;border-radius:99px;background:#527118}.rs-panel .rs-range::-webkit-slider-thumb{appearance:none;width:24px;height:24px;margin-top:-8px;background:#d4f65a;border:2px solid #202820;border-radius:50%;box-shadow:0 2px 8px #20282022}.rs-panel .rs-range::-moz-range-thumb{width:22px;height:22px;background:#d4f65a;border:2px solid #202820;border-radius:50%}
.rs-panel .rh-select{position:relative;display:grid;gap:8px;min-width:0;padding:0}.rs-panel .rh-select[data-open=true]{z-index:10}.rs-panel .rh-selectLabel{font-size:.72rem;letter-spacing:.055em;font-weight:700;text-transform:uppercase;color:#666e61}.rs-panel .rh-selectTrigger{display:flex;align-items:center;gap:10px;width:100%;min-width:0;min-height:50px;padding:12px 14px;border:1px solid #b9bfb1;border-radius:16px;background:#faf7f2;color:#202820;text-align:left;font:inherit;font-size:.9rem;transition:background .18s,border-color .18s}.rs-panel .rh-selectIcon{display:none}.rs-panel .rh-selectValue{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rs-panel .rh-selectChevron{flex:none;transition:transform .22s}.rs-panel .rh-select[data-open=true] .rh-selectTrigger{background:#eaf3cf;border-color:#527118}.rs-panel .rh-select[data-open=true] .rh-selectChevron{transform:rotate(180deg)}
.rs-panel .rh-selectMenu{position:absolute;top:calc(100% + 8px);left:0;width:100%;max-height:min(300px,45dvh);overflow:auto;z-index:11;padding:6px;background:white;border:1px solid #d5d8cb;border-radius:20px;box-shadow:0 16px 38px #20282026;animation:rs-in .18s both;overscroll-behavior:contain}.rs-panel .rh-selectMenu[hidden]{display:none}.rs-panel .rh-selectOption{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:10px 12px;border-radius:12px;cursor:pointer;transition:background .15s}.rs-panel .rh-selectOption[aria-selected=true]{background:#f0f4e4}.rs-panel .rh-selectOption[data-active=true]{background:#eaf3cf;outline:1px solid #527118;outline-offset:-1px}.rs-panel .rh-optionCopy{display:grid;gap:3px;min-width:0}.rs-panel .rh-optionCopy strong{font-size:.85rem;overflow-wrap:anywhere}.rs-panel .rh-optionCopy small{font-size:.72rem;color:#666e61}.rs-panel .rh-optionCheck{width:26px;height:26px;display:grid;place-items:center;flex:none;border-radius:50%}.rs-panel .rh-selectOption[aria-selected=true] .rh-optionCheck{background:#d4f65a}
.rs-panel :is(button,input):focus-visible{outline:2px solid #527118;outline-offset:3px}.rs-panel .rs-pill:hover:not([aria-pressed=true]),.rs-panel .rs-reset:hover{background:#eaf3cf;border-color:#527118}.rs-panel .rs-tag:hover{background:#d4f65a}
@keyframes rs-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.rs-panel *{animation:none!important;transition:none!important}.rs-panel button:active{transform:none}}
`;

export default function SearchBar({ filters, onChange, onReset }: SearchBarProps) {
  const { t } = useLanguage();
  const sortOptions = [
    { value: "default", label: t("sortRecommended") },
    { value: "price-asc", label: t("sortCheap") },
    { value: "price-desc", label: t("sortExpensive") },
    { value: "size-desc", label: t("sortLargest") },
    { value: "size-asc", label: t("sortSmallest") },
  ];
  const furniture = [{ value: "all", label: t("allRooms") }, { value: "yes", label: t("furnished") }, { value: "no", label: t("unfurnished") }];
  const id = useId();
  const update = (key: keyof RoomFilters, value: string) => onChange({ ...filters, [key]: value });
  const active = (Object.keys(defaults) as (keyof RoomFilters)[]).filter(key => filters[key] !== defaults[key]);
  const numericMax = Number(filters.maxPrice);
  const upper = 50000;
  const sliderValue = filters.maxPrice === "" || !Number.isFinite(numericMax) ? upper : Math.max(0, Math.min(upper, numericMax));
  const rentInvalid = filters.minPrice !== "" && filters.maxPrice !== "" && Number(filters.minPrice) > Number(filters.maxPrice);
  function tagText(key: keyof RoomFilters) {
    switch (key) {
      case "location": return filters.location;
      case "minPrice": return t("minRentTag", {amount:formatPrice(Number(filters.minPrice))});
      case "maxPrice": return t("maxRentTag", {amount:formatPrice(Number(filters.maxPrice))});
      case "minSize": return t("minSizeTag", {size:filters.minSize});
      case "furnished": return furniture.find(o => o.value === filters.furnished)?.label ?? filters.furnished;
      case "sort": return sortOptions.find(o => o.value === filters.sort)?.label ?? filters.sort;
    }
  }
  return <div className="rs-panel">
    <style>{styles}</style>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-semibold tracking-widest text-[#666E61]">{t("searchYourWay")}</p><h3 className="mt-1 text-2xl font-bold tracking-tight">{t("makeItYours")}</h3></div>
      <button type="button" onClick={onReset} className="rs-reset">↺ {t("resetFilters")}{active.length > 0 ? ` (${active.length})` : ""}</button>
    </div>
    <div className="grid min-w-0 gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-5">
        <div><label className="rs-label" htmlFor={`${id}-location`}>{t("location")}</label><input id={`${id}-location`} className="rs-input" type="text" placeholder={t("cityNeighbourhood")} value={filters.location} onChange={e => update("location", e.target.value)}/><div role="group" aria-label={t("quickLocations")} className="mt-3 flex flex-wrap gap-2">{areas.map(area => <button key={area} type="button" className="rs-pill" aria-pressed={filters.location === area} onClick={() => update("location", area)}>{area || t("allCity", {city:sampleMarket.city})}</button>)}</div></div>
        <fieldset className="min-w-0"><legend className="rs-label">{t("furnishing")}</legend><div className="flex flex-wrap gap-2">{furniture.map(option => <button key={option.value} type="button" className="rs-pill" aria-pressed={filters.furnished === option.value} onClick={() => update("furnished", option.value)}>{option.label}</button>)}</div></fieldset>
        <div><label className="rs-label" htmlFor={`${id}-size`}>{t("minSize")}</label><input id={`${id}-size`} className="rs-input" type="number" min="0" placeholder={t("anySize")} value={filters.minSize} onChange={e => update("minSize", e.target.value)}/><div role="group" aria-label={t("quickSize")} className="mt-3 flex flex-wrap gap-2">{["", "15", "20", "25"].map(size => <button key={size} type="button" className="rs-pill" aria-pressed={filters.minSize === size} onClick={() => update("minSize", size)}>{size ? `${size}+ m²` : t("anySize")}</button>)}</div></div>
      </div>
      <div className="min-w-0 space-y-5">
        <fieldset className="min-w-0"><legend className="rs-label">{t("rentExcluding")}</legend><div className="grid grid-cols-2 gap-3"><div className="min-w-0"><label htmlFor={`${id}-min`} className="mb-2 block text-sm text-[#666E61]">{t("minimum")}</label><input id={`${id}-min`} className="rs-input" type="number" min="0" placeholder="0" value={filters.minPrice} aria-invalid={rentInvalid || undefined} onChange={e => update("minPrice", e.target.value)}/></div><div className="min-w-0"><label htmlFor={`${id}-max`} className="mb-2 block text-sm text-[#666E61]">{t("maximum")}</label><input id={`${id}-max`} className="rs-input" type="number" min="0" placeholder={t("noRentLimit")} value={filters.maxPrice} aria-invalid={rentInvalid || undefined} onChange={e => update("maxPrice", e.target.value)}/></div></div>
        <div className="mt-4 rounded-2xl bg-[#FAF7F2] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor={`${id}-budget`} className="text-sm font-semibold">{t("quickBudget")}</label><span className="rounded-full bg-[#D4F65A] px-3 py-1 text-sm font-bold tabular-nums">{filters.maxPrice === "" ? t("noRentLimit") : Number.isFinite(numericMax) ? formatPrice(numericMax) : t("invalid")}</span></div><input id={`${id}-budget`} type="range" className="rs-range" min={0} max={upper} step={1} value={sliderValue} aria-valuetext={formatPrice(sliderValue)} style={{"--rs-fill":`${sliderValue / upper * 100}%`} as CSSProperties} onChange={e => update("maxPrice", e.target.value)}/><div className="flex flex-wrap justify-between gap-2 text-xs text-[#666E61]"><span>₺0</span><span>{formatPrice(upper)}</span></div><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><small className="text-[#666E61]">{t("exactAmount")}</small><button type="button" className="rs-reset" onClick={() => update("maxPrice", "")}>{t("noRentLimit")}</button></div></div></fieldset>
        <DesignSelect label={t("sortBy")} value={filters.sort} options={sortOptions} onChange={value => update("sort", value)} icon="wallet"/>
      </div>
    </div>
    {active.length > 0 && <div className="mt-6 border-t border-[#D5D8CB] pt-4"><p className="rs-label">{t("activeFilters")}</p><div className="flex flex-wrap gap-2">{active.map(key => <button key={key} type="button" className="rs-tag" aria-label={t("removeFilter", {filter:tagText(key)})} onClick={() => update(key, defaults[key])}>{tagText(key)} <span aria-hidden="true">×</span></button>)}</div></div>}
  </div>;
}
