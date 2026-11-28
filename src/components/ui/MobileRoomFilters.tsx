"use client";

import { useEffect, useId, useRef } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { mobileCopy } from "@/lib/mobileNav";
import SearchBar, { type RoomFilters } from "@/components/home/SearchBar";

type Props = { filters: RoomFilters; onChange: (filters: RoomFilters) => void; onReset: () => void };

export default function MobileRoomFilters(props: Props) {
  const { locale, t } = useLanguage();
  const labels = mobileCopy[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const f = props.filters;
  const count = [f.location !== "", f.minPrice !== "", f.maxPrice !== "", f.minSize !== "", f.furnished !== "all", f.sort !== "default"].filter(Boolean).length;
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (desktop.matches && dialog.current?.open) dialog.current.close(); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  function close() { dialog.current?.close(); }
  return <>
    <div className="rooma-desktop-filters"><SearchBar {...props}/></div>
    <div className="rooma-mobile-filter-trigger">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-controls={id} className="rooma-filter-open" onClick={() => { if (!dialog.current?.open) dialog.current?.showModal(); }}>
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#D4F65A"/><circle cx="16" cy="12" r="2" fill="#D4F65A"/><circle cx="10" cy="18" r="2" fill="#D4F65A"/></svg>
        <span>{labels[4]}</span>{count > 0 && <span className="rooma-filter-count">{count}</span>}
      </button>
      {count > 0 && <button type="button" className="rooma-filter-reset" onClick={props.onReset}>{t("resetFilters")}</button>}
    </div>
    <dialog id={id} ref={dialog} className="rooma-filter-sheet" aria-labelledby={`${id}-title`} onClose={() => { if (trigger.current?.getClientRects().length) trigger.current.focus({ preventScroll:true }); }}>
      <div className="rooma-sheet-header"><span className="rooma-sheet-grip" aria-hidden="true"/><h2 id={`${id}-title`}>{labels[4]}</h2><button type="button" aria-label={t("close")} className="rooma-sheet-close" onClick={close}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
      <div className="rooma-sheet-scroll"><SearchBar {...props}/></div>
      <div className="rooma-sheet-footer"><button type="button" onClick={close}>{labels[5]}</button></div>
    </dialog>
  </>;
}
