"use client";

import { useState, useSyncExternalStore } from 'react';
import type { Room } from '@/data/rooms';
import DesignDateRange from '@/components/ui/DesignDateRange';
import ViewingPanel, { useOwnerAvailability } from '@/components/rooms/ViewingPanel';
import RoomaIcon from '@/components/ui/RoomaIcon';
import { useLanguage } from '@/lib/useLanguage';
import { listingCopy } from '@/lib/listingCopy';
import { planningCopy } from '@/lib/planningCopy';
import { exchangeCopy } from '@/lib/exchangeCopy';
import { localizedPrice } from '@/lib/sampleContentCopy';
import { rentalCopy } from '@/lib/rentalCopy';
import { FIRST_DATE, localToday, parseCalendarDate, type CalendarRange } from '@/lib/calendarDate';
import { readRentalDraft, rentalKey, validStay, rentalCost, type RentalDraft } from '@/lib/rentalPlan';

const event = 'rooma:rental-draft-change';
function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(event, notify);
  return () => { window.removeEventListener('storage', notify); window.removeEventListener(event, notify); };
}
function serverSnapshot() { return ''; }
function subscribeToday() { return () => {}; }
function serverToday() { return FIRST_DATE; }
const blankRange = (): CalendarRange => ({start:'',end:''});

export default function RentalPanel({room}: {room: Room}) {
  const {locale, dir, t} = useLanguage();
  const [stayTitle, unknown, , , , , , , , applicationTitle, saveDraft, localNote, estimateNote, invalid, savedLabel] = rentalCopy[locale];
  const l = listingCopy[locale], p = planningCopy[locale];
  const arrival = exchangeCopy[locale][8], departure = exchangeCopy[locale][9], nightsLabel = exchangeCopy[locale][15];
  const key = rentalKey(room.id);
  const raw = useSyncExternalStore(subscribe, () => { try {return window.localStorage.getItem(key) ?? '';} catch {return '';} }, serverSnapshot);
  const today = useSyncExternalStore(subscribeToday, () => localToday(), serverToday);
  const stored = readRentalDraft(raw);
  const blocked = useOwnerAvailability(room.id);
  const [dates, setDates] = useState<CalendarRange | null>(null);
  const [notice, setNotice] = useState<{area:'stay'; kind:'saved'|'invalid'|'error'} | null>(null);
  const stayDates = dates ?? stored.dates;
  const stay = {...stored, blocked, dates:stayDates};
  const cost = validStay(stay,today) ? rentalCost(stay,room.price,room.utilities,room.deposit) : null;
  const sameSaved = !!cost && stored.application && stored.dates.start === stayDates.start && stored.dates.end === stayDates.end;
  const format = (s:string) => {const d=parseCalendarDate(s);return d?new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'UTC'}).format(d):'—';};
  const money = (n:number) => localizedPrice(locale,n);
  function persist(next:RentalDraft, area:'stay') {
    try {window.localStorage.setItem(key,JSON.stringify({...next,blocked:[]}));window.dispatchEvent(new Event(event));setNotice({area,kind:'saved'});return true;}
    catch {setNotice({area,kind:'error'});return false;}
  }
  function saveApplication(){if(!cost){setNotice({area:'stay',kind:'invalid'});return;}if(persist({...stored,dates:stayDates,application:true},'stay'))setDates(null);}
  function feedback(area:'stay'){return notice?.area===area?<p className="rrp-note" role={notice.kind==='saved'?'status':'alert'}>{notice.kind==='saved'?p.saved:notice.kind==='error'?p.error:invalid}</p>:null;}
  return <div className="rrp-root" lang={locale} dir={dir}>
    <style>{styles}</style>
    <section className="rrp-section">
      <h2><RoomaIcon name="calendar" size={21}/>{stayTitle}</h2>
      <p className="rrp-note">{unknown}</p>
      <DesignDateRange startLabel={arrival} endLabel={departure} value={stayDates} min={today} blocked={blocked} allowSameDay={false} onChange={v=>{setDates(v);setNotice(null);}}/>
      {stayDates.start && stayDates.end && !cost && <p role="alert" className="rrp-note">{invalid}</p>}
      {cost && <div className="rrp-estimate"><dl>
        <div><dt>{nightsLabel}</dt><dd>{new Intl.NumberFormat(locale).format(cost.nights)}</dd></div>
        <div><dt>{l.rent}</dt><dd><bdi>{money(cost.rent)}</bdi></dd></div>
        <div><dt>{l.utilities}</dt><dd><bdi>{money(cost.bills)}</bdi></dd></div>
        <div><dt>{p.stay}</dt><dd><bdi>{money(cost.stay)}</bdi></dd></div>
        <div><dt>{l.deposit}</dt><dd><bdi>{money(cost.deposit)}</bdi></dd></div>
        <div className="rrp-total"><dt>{t('estimatedTotal')}</dt><dd><bdi>{money(cost.total)}</bdi></dd></div>
      </dl><p className="rrp-note">{estimateNote}</p></div>}
    </section>
    <section className="rrp-section">
      <h2><RoomaIcon name="note" size={21}/>{applicationTitle}</h2><p className="rrp-note">{localNote}</p>
      <button type="button" className="rrp-button rrp-primary" disabled={!cost} onClick={saveApplication}><RoomaIcon name="check" size={18}/>{saveDraft}</button>
      {stored.application && <div className="rrp-saved"><p>{validStay({...stored,blocked},today)?savedLabel:invalid} · <bdi>{format(stored.dates.start)} – {format(stored.dates.end)}</bdi></p><button type="button" className="rrp-button" onClick={()=>{if(persist({...stored,application:false,dates:blankRange()},'stay'))setDates(blankRange());}}>{l.cancel}</button></div>}
      {sameSaved && <p className="rrp-note" role="status">{savedLabel}</p>}{feedback('stay')}
    </section>
    <div className="rrp-section"><ViewingPanel room={room} initial={stored.viewing}/></div>
  </div>;
}
const styles = `
.rrp-root{display:grid;gap:24px;min-width:0;color:var(--rooma-ink);}
.rrp-section{display:grid;gap:14px;min-width:0;padding-block:24px;border-block-end:1px solid var(--rooma-line);}
.rrp-section h2{display:flex;align-items:center;gap:9px;font-size:1.3rem;font-weight:650;line-height:1.35;margin:0;overflow-wrap:anywhere;}
.rrp-section h2 svg{flex:none;}.rrp-note{font-size:.86rem;color:var(--rooma-muted);line-height:1.55;overflow-wrap:anywhere;margin:0;}
.rrp-estimate,.rrp-saved{display:grid;gap:12px;border:1px solid var(--rooma-line);background:var(--rooma-raised);border-radius:12px;padding:16px;min-width:0;}
.rrp-estimate dl{display:grid;gap:10px;margin:0;font-size:.9rem;}.rrp-estimate dl>div{display:flex;justify-content:space-between;gap:12px;align-items:baseline;}.rrp-estimate dt{min-width:0;overflow-wrap:anywhere;}.rrp-estimate dd{margin:0;text-align:end;flex:none;font-variant-numeric:tabular-nums;}.rrp-total{border-block-start:1px solid var(--rooma-line);padding-block-start:12px;font-weight:650;}
.rrp-details{border:1px solid var(--rooma-line);border-radius:12px;padding:12px 14px;background:var(--rooma-surface);min-width:0;}.rrp-details summary{cursor:pointer;font-weight:600;font-size:.88rem;min-height:36px;align-content:center;overflow-wrap:anywhere;}.rrp-stack{display:grid;gap:12px;padding-block-start:10px;min-width:0;}
.rrp-pair{display:grid;gap:12px;min-width:0;align-items:end;}.rrp-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
.rrp-button{display:flex;justify-content:center;align-items:center;gap:8px;min-height:44px;padding:10px 12px;background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:10px;font-size:.88rem;font-weight:600;color:var(--rooma-ink);cursor:pointer;overflow-wrap:anywhere;text-align:center;min-width:0;}.rrp-button:hover:not(:disabled){background:var(--rooma-raised);}.rrp-button[aria-pressed=true]{background:var(--rooma-soft);border-color:var(--rooma-focus);}.rrp-button:disabled{opacity:.5;cursor:not-allowed;}.rrp-primary{background:var(--rooma-lime);color:var(--rooma-on-accent);border-color:transparent;}.rrp-primary:hover:not(:disabled){background:var(--rooma-accent-hover);}.rrp-root :is(button,summary):focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px;}
.rrp-block{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding-block:8px;border-block-start:1px solid var(--rooma-line);font-size:.84rem;}.rrp-saved p{margin:0;font-size:.87rem;overflow-wrap:anywhere;line-height:1.5;}
@media(min-width:600px){.rrp-pair{grid-template-columns:repeat(2,minmax(0,1fr));}}
`;
