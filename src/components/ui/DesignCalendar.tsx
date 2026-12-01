"use client";

import {useEffect, useId, useRef, useState} from "react";
import {useLanguage} from "@/lib/useLanguage";
import {calendarBounds, calendarDays, clampDate, dateAllowed, localToday, monthStart, parseCalendarDate, shiftMonth} from "@/lib/calendarDate";

// Select, previous month, next month, today, clear.
const copy = {
  en: ["Choose a date", "Previous month", "Next month", "Today", "Clear"],
  tr: ["Tarih seç", "Önceki ay", "Sonraki ay", "Bugün", "Temizle"],
  de: ["Datum auswählen", "Vorheriger Monat", "Nächster Monat", "Heute", "Löschen"],
  es: ["Elegir fecha", "Mes anterior", "Mes siguiente", "Hoy", "Borrar"],
  fr: ["Choisir une date", "Mois précédent", "Mois suivant", "Aujourd’hui", "Effacer"],
  it: ["Scegli una data", "Mese precedente", "Mese successivo", "Oggi", "Cancella"],
  ru: ["Выбрать дату", "Предыдущий месяц", "Следующий месяц", "Сегодня", "Очистить"],
  nb: ["Velg dato", "Forrige måned", "Neste måned", "I dag", "Tøm"],
  ar: ["اختر تاريخًا", "الشهر السابق", "الشهر التالي", "اليوم", "مسح"],
  pt: ["Escolher data", "Mês anterior", "Mês seguinte", "Hoje", "Limpar"],
  pl: ["Wybierz datę", "Poprzedni miesiąc", "Następny miesiąc", "Dzisiaj", "Wyczyść"],
  nl: ["Kies een datum", "Vorige maand", "Volgende maand", "Vandaag", "Wissen"],
  uk: ["Вибрати дату", "Попередній місяць", "Наступний місяць", "Сьогодні", "Очистити"],
  ko: ["날짜 선택", "이전 달", "다음 달", "오늘", "지우기"],
  hr: ["Odaberi datum", "Prethodni mjesec", "Sljedeći mjesec", "Danas", "Očisti"],
  ja: ["日付を選択", "前の月", "次の月", "今日", "クリア"],
  zh: ["选择日期", "上个月", "下个月", "今天", "清除"],
  el: ["Επιλογή ημερομηνίας", "Προηγούμενος μήνας", "Επόμενος μήνας", "Σήμερα", "Εκκαθάριση"],
  bg: ["Избери дата", "Предишен месец", "Следващ месец", "Днес", "Изчисти"],
} as const;

type Props = {id?: string; name?: string; label: string; value: string; onChange: (value: string)=>void; min?: string; max?: string; required?: boolean; popover?: boolean};
function CalendarIcon(){return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2m4 0h2m-8 3h2"/></svg>}
function Chevron({back=false, rtl=false}:{back?:boolean;rtl?:boolean}){return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={back!==rtl?"m15 6-6 6 6 6":"m9 6 6 6-6 6"}/></svg>}
export default function DesignCalendar({id,name,label,value,onChange,min,max,required=false,popover=false}:Props){
  const {locale,dir}=useLanguage();
  const [choose,prev,next,todayLabel,clear]=copy[locale];
  const uid=useId(); const root=useRef<HTMLDivElement>(null); const trigger=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  const [month,setMonth]=useState('2000-01-01');
  const [today,setToday]=useState('');
  const {lower,upper}=calendarBounds(min,max);
  const possible=lower<=upper;
  const visibleMonth=possible?monthStart(clampDate(month,lower,upper)):month;
  const fmt=(options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC',calendar:'gregory'});
  const format=(iso:string,options:Intl.DateTimeFormatOptions)=>fmt(options).format(parseCalendarDate(iso)!);
  const weekStart=locale==='ar'?6:['en','ja','ko'].includes(locale)?0:1;
  const selectedDate=parseCalendarDate(value);
  const validValue=dateAllowed(value,lower,upper);
  const openCalendar=()=>{if(open){setOpen(false);return;}const now=localToday();setToday(now);setMonth(monthStart(clampDate(validValue?value:now,lower,upper)));setOpen(true);};
  const close=()=>{setOpen(false);trigger.current?.focus();};
  const select=(date:string)=>{if(!dateAllowed(date,lower,upper))return;onChange(date);close();};
  useEffect(()=>{
    if(!open||!popover)return;
    function outside(e:PointerEvent){if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);}
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[open,popover]);
  const days=open&&possible?calendarDays(visibleMonth,weekStart):[];
  const canPrev=possible&&visibleMonth>monthStart(lower),canNext=possible&&visibleMonth<monthStart(upper);
  return <div ref={root} data-popover={popover||undefined} data-open={open||undefined} className="rooma-calendar" dir={dir} lang={locale} onBlur={e=>{if(popover&&open&&e.relatedTarget instanceof Node&&!root.current?.contains(e.relatedTarget))setOpen(false);}} onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();}}}>
    <style>{styles}</style>
    <label id={`${uid}-label`} htmlFor={id??`${uid}-trigger`} className="rc-label">{label}{required&&<span aria-hidden="true"> *</span>}</label>
    {name&&<input type="hidden" name={name} value={value}/>}
    <button ref={trigger} id={id??`${uid}-trigger`} type="button" className="rc-trigger" aria-labelledby={`${uid}-label ${uid}-value`} aria-expanded={open} aria-controls={`${uid}-calendar`} disabled={!possible} onClick={openCalendar}>
      <CalendarIcon/><span id={`${uid}-value`} className="rc-value">{selectedDate?format(value,{dateStyle:'medium'}):choose}</span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={open?'m6 15 6-6 6 6':'m6 9 6 6 6-6'}/></svg>
    </button>
    <div id={`${uid}-calendar`} hidden={!open} className="rc-panel" role="group" aria-labelledby={`${uid}-label`}>
      {open&&possible&&<><div className="rc-nav"><button type="button" aria-label={prev} disabled={!canPrev} onClick={()=>setMonth(shiftMonth(visibleMonth,-1))}><Chevron back rtl={dir==='rtl'}/></button><strong aria-live="polite">{format(visibleMonth,{month:'long',year:'numeric'})}</strong><button type="button" aria-label={next} disabled={!canNext} onClick={()=>setMonth(shiftMonth(visibleMonth,1))}><Chevron rtl={dir==='rtl'}/></button></div>
      <div className="rc-grid">{Array.from({length:7},(_,i)=>{const weekday=(weekStart+i)%7;const date=new Date(Date.UTC(2023,0,1+weekday));return <span key={weekday} className="rc-weekday" aria-label={fmt({weekday:'long'}).format(date)}>{fmt({weekday:'short'}).format(date)}</span>;})}
        {days.map((date,i)=>date?<button key={date} type="button" className="rc-day" disabled={!dateAllowed(date,lower,upper)} aria-label={format(date,{dateStyle:'full'})} aria-pressed={date===value} aria-current={date===today?'date':undefined} onClick={()=>select(date)}>{new Intl.NumberFormat(locale).format(Number(date.slice(-2)))}</button>:<span key={`empty-${i}`} aria-hidden="true"/>)}
      </div><div className="rc-footer"><button type="button" disabled={!dateAllowed(today,lower,upper)} onClick={()=>select(today)}>{todayLabel}</button>{!required&&<button type="button" disabled={!value} onClick={()=>{onChange('');close();}}>{clear}</button>}</div></>}
    </div>
  </div>;
}
const styles=`
.rooma-calendar{min-width:0;display:grid;gap:8px;color:var(--rooma-ink)}
.rooma-calendar .rc-label{font-size:.875rem;font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.rooma-calendar button{font:inherit;color:inherit;cursor:pointer;min-width:0;box-sizing:border-box}
.rooma-calendar button:focus-visible{outline:2px solid var(--rooma-focus);outline-offset:2px}
.rooma-calendar button:disabled{opacity:.4;cursor:not-allowed}
.rooma-calendar .rc-trigger{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:10px 14px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-surface);text-align:start}
.rooma-calendar .rc-trigger[aria-expanded=true]{border-color:var(--rooma-focus);box-shadow:0 0 0 1px var(--rooma-focus)}
.rooma-calendar .rc-trigger svg{flex:none;color:var(--rooma-muted)}
.rooma-calendar .rc-value{flex:1;min-width:0;overflow-wrap:anywhere;font-size:.9rem}
.rooma-calendar .rc-panel{padding:12px;border:1px solid var(--rooma-line);background:var(--rooma-surface);border-radius:14px;max-width:420px;width:100%;box-sizing:border-box}
.rooma-calendar .rc-panel[hidden]{display:none}
.rooma-calendar[data-popover=true]{position:relative;}
.rooma-calendar[data-popover=true][data-open=true]{z-index:55;}
.rooma-calendar[data-popover=true] .rc-panel{position:absolute;inset-block-start:calc(100% + 6px);inset-inline-start:0;z-index:56;box-shadow:0 12px 32px #0002;max-width:420px;width:min(100%,420px);max-height:min(480px,70dvh);overflow:auto;overscroll-behavior:contain;}

.rooma-calendar .rc-nav{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:4px;margin-bottom:10px;text-align:center}
.rooma-calendar .rc-nav strong{font-size:.95rem;overflow-wrap:anywhere}
.rooma-calendar .rc-nav button,.rooma-calendar .rc-footer button{min-height:44px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-raised);display:grid;place-items:center;padding:6px 10px}
.rooma-calendar .rc-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.rooma-calendar .rc-weekday{text-align:center;color:var(--rooma-muted);font-size:.68rem;min-height:28px;display:grid;place-items:center;overflow-wrap:anywhere}
.rooma-calendar .rc-day{display:grid;place-items:center;min-height:40px;padding:2px;border:1px solid transparent;background:transparent;border-radius:8px;font-size:.9rem;font-variant-numeric:tabular-nums}
.rooma-calendar .rc-day[aria-current=date]{border-color:var(--rooma-focus)}
.rooma-calendar .rc-day[aria-pressed=true]{background:var(--rooma-lime);color:var(--rooma-on-accent);font-weight:700}
.rooma-calendar .rc-day:disabled{text-decoration:line-through}
.rooma-calendar .rc-footer{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid var(--rooma-line)}
.rooma-calendar .rc-footer button{font-size:.82rem;font-weight:600}
@media(hover:hover){.rooma-calendar button:not(:disabled):hover{background:var(--rooma-raised)}.rooma-calendar .rc-day[aria-pressed=true]:hover{background:var(--rooma-accent-hover)}}
@media(min-width:500px){.rooma-calendar .rc-day{min-height:44px}}
@media(max-width:360px){.rooma-calendar .rc-panel{padding:6px}.rooma-calendar .rc-grid{gap:1px}.rooma-calendar .rc-day{font-size:.8rem}}
`;
