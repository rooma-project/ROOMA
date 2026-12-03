"use client";

import {useState, useSyncExternalStore, type SubmitEvent} from "react";
import Link from "next/link";
import DesignDateRange from "@/components/ui/DesignDateRange";
import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";
import {useLanguage} from "@/lib/useLanguage";
import {exchangeCopy, periodMatchCopy} from "@/lib/exchangeCopy";
import {planningCopy} from "@/lib/planningCopy";
import {blankExchangePlan, EXCHANGE_KEY, exchangeCurrencies, exchangePurposes, estimateStay, overlapNights, readExchangePlan, stayNights, validExchangePlan, type ExchangePlan} from "@/lib/exchangePlan";
import {parseCalendarDate, type CalendarRange} from "@/lib/calendarDate";

const EVENT = 'rooma:exchange-plan-change';
function subscribe(notify:()=>void){
 const listener=(e:StorageEvent)=>{if(e.key===EXCHANGE_KEY||e.key===null)notify();};
 window.addEventListener('storage',listener);window.addEventListener(EVENT,notify);
 return ()=>{window.removeEventListener('storage',listener);window.removeEventListener(EVENT,notify);};
}
function snapshot(){try{return window.localStorage.getItem(EXCHANGE_KEY)??'';}catch{return '';}}
function serverSnapshot(){return '';}
const emptyRange=():CalendarRange=>({start:'',end:''});

export default function ExchangeExperience(){
 const {locale,dir,t}=useLanguage();
 const [title,intro,city,university,purpose,exchange,internship,other,arrival,departure,budget,currencyPlaceholder,languages,save,clear,nightsLabel,estimateLabel,estimateNote,buddyTitle,buddyNote,,compareNote,sharedNights,invalid,localOnly]=exchangeCopy[locale];
 const common=planningCopy[locale];
 const [periodTitle,autoDates,missingDates,matchUnavailable,manualCompare,useOwnDates]=periodMatchCopy[locale];
 const raw=useSyncExternalStore(subscribe,snapshot,serverSnapshot);
 const [draft,setDraft]=useState<ExchangePlan|null>(null);
 const [comparison,setComparison]=useState<CalendarRange>(emptyRange);
 const [manualOpen,setManualOpen]=useState(false);
 const [notice,setNotice]=useState<'saved'|'invalid'|'error'|null>(null);
 const plan=draft??readExchangePlan(raw);
 const nights=stayNights(plan.dates), estimate=estimateStay(plan), overlap=overlapNights(plan.dates,comparison);
 const formatDate=(value:string)=>{const d=parseCalendarDate(value);return d?new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}).format(d):"—";};
 const number=(n:number)=>new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(n);
 const money=(n:number)=>new Intl.NumberFormat(locale,{style:'currency',currency:plan.currency,currencyDisplay:'code'}).format(n);
 function update<K extends keyof ExchangePlan>(key:K,value:ExchangePlan[K]){setDraft(p=>({... (p??readExchangePlan(raw)),[key]:value}));setNotice(null);}
 function submit(e:SubmitEvent<HTMLFormElement>){e.preventDefault();if(!validExchangePlan(plan)){setNotice('invalid');return;}try{window.localStorage.setItem(EXCHANGE_KEY,JSON.stringify({...plan,city:plan.city.trim(),university:plan.university.trim(),languages:plan.languages.trim(),budget:plan.budget.trim()}));window.dispatchEvent(new Event(EVENT));setDraft(null);setNotice('saved');}catch{setNotice('error');}}
 function reset(){try{window.localStorage.removeItem(EXCHANGE_KEY);window.dispatchEvent(new Event(EVENT));setDraft(blankExchangePlan());setComparison(emptyRange());setManualOpen(false);setNotice(null);}catch{setNotice('error');}}
 return <main id="main-content" className="rex-root" lang={locale} dir={dir}>
   <style>{styles}</style>
   <header className="rex-header"><div><p className="rex-eyebrow"><RoomaIcon name="globe" size={18}/> ROOMA / {title}</p><h1>{title}</h1><p>{intro}</p></div><Link href="/living-tools" className="rex-secondary"><RoomaIcon name="home" size={18}/>{common.title}</Link></header>
   <div className="rex-notice"><RoomaIcon name="info" size={18}/><p>{localOnly}</p></div>
   <div className="rex-layout">
     <form className="rex-panel rex-form" onSubmit={submit} noValidate>
       <fieldset className="rex-purpose"><legend>{purpose}</legend><div className="rex-options">{exchangePurposes.map((id,i)=><label key={id} data-selected={plan.purpose===id}><input type="radio" name="exchange-purpose" checked={plan.purpose===id} onChange={()=>update('purpose',id)}/><span>{['Erasmus+',exchange,internship,other][i]}</span></label>)}</div></fieldset>
       <div className="rex-pair"><label className="rex-field"><span>{city}</span><input dir="auto" value={plan.city} maxLength={120} required onChange={e=>update('city',e.target.value)}/></label><label className="rex-field"><span>{university}</span><input dir="auto" value={plan.university} maxLength={160} onChange={e=>update('university',e.target.value)}/></label></div>
       <DesignDateRange startLabel={arrival} endLabel={departure} value={plan.dates} allowSameDay={false} onChange={v=>update('dates',v)}/>
       <div className="rex-budget"><label className="rex-field"><span>{budget}</span><input type="number" inputMode="decimal" step="0.01" min="0.01" max="100000000" value={plan.budget} required onChange={e=>update('budget',e.target.value)}/></label><DesignSelect label={t('currencyTitle')} value={plan.currency} options={[{value:'',label:currencyPlaceholder},...exchangeCurrencies.map(code=>({value:code,label:code}))]} icon="wallet" onChange={v=>update('currency',v)}/></div>
       <label className="rex-field"><span>{languages}</span><input dir="auto" value={plan.languages} maxLength={120} onChange={e=>update('languages',e.target.value)}/></label>
       <section className="rex-buddy"><div className="rex-heading"><RoomaIcon name="people"/><h2>{buddyTitle}</h2></div><label className="rex-checkbox"><input type="checkbox" checked={plan.buddy} onChange={e=>update('buddy',e.target.checked)}/><span>{buddyNote}</span></label></section>
       <div className="rex-actions"><button type="submit" className="rex-primary"><RoomaIcon name="check" size={18}/>{save}</button><button type="button" className="rex-secondary" onClick={reset}>{clear}</button></div>
       {notice&&<p role={notice==='saved'?'status':'alert'} className="rex-status">{notice==='saved'?common.saved:notice==='error'?common.error:invalid}</p>}
     </form>
     <aside className="rex-side">
       <section className="rex-panel rex-summary"><div className="rex-heading"><RoomaIcon name="wallet"/><h2>{estimateLabel}</h2></div>{plan.city.trim()&&<p className="rex-destination" dir="auto"><RoomaIcon name="pin" size={16}/>{plan.city}</p>}<strong className="rex-total"><bdi>{estimate===null?'—':money(estimate)}</bdi></strong><div className="rex-stat"><span>{nightsLabel}</span><strong>{nights===null?'—':number(nights)}</strong></div><p className="rex-muted">{estimateNote}</p></section>
       <section className="rex-panel rex-links"><Link href="/cities"><RoomaIcon name="globe"/>{t('chooseCity')}<RoomaIcon name="external" size={16}/></Link><Link href="/rooms"><RoomaIcon name="search"/>{t('rooms')}<RoomaIcon name="external" size={16}/></Link><Link href="/roommates"><RoomaIcon name="people"/>{t('roommates')}<RoomaIcon name="external" size={16}/></Link></section>
     </aside>
   </div>
   <section className="rex-panel rex-compare">
     <div className="rex-heading"><RoomaIcon name="people"/><h2>{periodTitle}</h2></div>
     <p className="rex-muted">{autoDates}</p>
     {nights!==null ? <div className="rex-period" aria-live="polite">
       <div className="rex-period-dates">
         <div><span>{arrival}</span><strong><bdi>{formatDate(plan.dates.start)}</bdi></strong></div>
         <div><span>{departure}</span><strong><bdi>{formatDate(plan.dates.end)}</bdi></strong></div>
         <div><span>{nightsLabel}</span><strong>{number(nights)}</strong></div>
       </div>
       {(plan.city.trim()||plan.university.trim())&&<div className="rex-period-place"><RoomaIcon name="pin" size={16}/><span dir="auto">{[plan.city.trim(),plan.university.trim()].filter(Boolean).join(' · ')}</span></div>}
     </div>:<p className="rex-muted" role="status">{missingDates}</p>}
     <div className="rex-match-notice"><RoomaIcon name="info" size={18}/><p>{matchUnavailable}</p></div>
     <details className="rex-manual" open={manualOpen} onToggle={e=>setManualOpen(e.currentTarget.open)}>
       <summary><span><RoomaIcon name="calendar" size={18}/>{manualCompare}</span><RoomaIcon name="chevron" size={18}/></summary>
       {manualOpen&&<div className="rex-manual-body">
         <p className="rex-muted">{compareNote}</p>
         <div className="rex-manual-actions"><button type="button" className="rex-secondary" disabled={nights===null} onClick={()=>setComparison({...plan.dates})}>{useOwnDates}</button></div>
         <div className="rex-compare-grid"><DesignDateRange startLabel={arrival} endLabel={departure} value={comparison} allowSameDay={false} onChange={setComparison}/><div className="rex-result" aria-live="polite"><span>{sharedNights}</span><strong>{overlap===null?'—':number(overlap)}</strong>{overlap!==null&&nights!==null&&<div className="rex-track" role="meter" aria-label={sharedNights} aria-valuemin={0} aria-valuemax={nights} aria-valuenow={overlap}><i style={{width:`${overlap/nights*100}%`}}/></div>}</div></div>
       </div>}
     </details>
   </section>
 </main>;
}
const styles=`
.rex-period{border:1px solid var(--rooma-line);border-radius:10px;overflow:hidden;background:var(--rooma-raised)}
.rex-period-dates{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0}
.rex-period-dates>div{display:grid;gap:6px;min-width:0;padding:14px;align-content:start}
.rex-period-dates>div+div{border-inline-start:1px solid var(--rooma-line)}
.rex-period-dates span{font-size:.8rem;color:var(--rooma-muted)}
.rex-period-dates strong{font-size:.95rem;overflow-wrap:anywhere;font-weight:650}
.rex-period-place{display:flex;align-items:center;gap:8px;padding:10px 14px;border-block-start:1px solid var(--rooma-line);font-size:.85rem;overflow-wrap:anywhere}
.rex-period-place svg,.rex-match-notice svg{flex:none}
.rex-match-notice{display:flex;align-items:start;gap:10px;color:var(--rooma-muted);font-size:.85rem;line-height:1.5}
.rex-manual{border-block-start:1px solid var(--rooma-line);padding-block-start:4px;min-width:0}
.rex-manual summary{display:flex;justify-content:space-between;align-items:center;gap:12px;cursor:pointer;min-height:48px;list-style:none;font-size:.875rem;font-weight:600}
.rex-manual summary::-webkit-details-marker{display:none}
.rex-manual summary>span{display:flex;align-items:center;gap:8px}
.rex-manual[open] summary>svg{transform:rotate(180deg)}
.rex-manual summary:focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px;border-radius:8px}
.rex-manual-body{display:grid;gap:12px;padding-block-start:8px}
.rex-manual-actions{display:flex;flex-wrap:wrap;gap:8px}
.rex-manual-actions button:disabled{opacity:.5;cursor:not-allowed}
@media(max-width:540px){.rex-period-dates{grid-template-columns:repeat(2,minmax(0,1fr))}.rex-period-dates>div:last-child{grid-column:1/-1;border-inline-start:0;border-block-start:1px solid var(--rooma-line)}}

.rex-root{max-width:1160px;margin:auto;padding:28px clamp(14px,3vw,36px) 56px;color:var(--rooma-ink);min-width:0}.rex-root *{box-sizing:border-box}.rex-header{display:flex;align-items:end;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-block-end:20px;border-bottom:1px solid var(--rooma-line)}.rex-header h1{font-size:clamp(1.9rem,3.8vw,2.65rem);font-weight:650;letter-spacing:-.035em;line-height:1.15;margin:7px 0 8px;overflow-wrap:anywhere}.rex-eyebrow{display:flex;align-items:center;gap:8px;color:var(--rooma-muted);font-size:.8rem;font-weight:600}.rex-header p:not(.rex-eyebrow),.rex-muted{font-size:.875rem;line-height:1.6;color:var(--rooma-muted)}.rex-notice{display:flex;align-items:start;gap:10px;border:1px solid var(--rooma-line);border-radius:10px;padding:12px 14px;background:var(--rooma-raised);margin-block:18px;font-size:.82rem;line-height:1.5}.rex-layout{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:20px;align-items:start}.rex-panel{min-width:0;background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:14px;padding:clamp(14px,2.5vw,24px)}.rex-form,.rex-side{display:grid;gap:20px}.rex-purpose{padding:0;border:0;margin:0;min-width:0}.rex-purpose legend,.rex-field>span{font-size:.875rem;font-weight:600;line-height:1.4;margin-bottom:8px;overflow-wrap:anywhere}.rex-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rex-options label{display:flex;align-items:center;gap:8px;min-height:48px;padding:10px;border:1px solid var(--rooma-control);border-radius:10px;font-size:.875rem;cursor:pointer;overflow-wrap:anywhere}.rex-options label[data-selected=true]{background:var(--rooma-soft);border-color:var(--rooma-focus)}.rex-options label input,.rex-checkbox input{accent-color:var(--rooma-focus);width:18px;height:18px;flex:none}.rex-pair,.rex-budget{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:end}.rex-budget{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}.rex-field{min-width:0;display:grid;gap:0}.rex-field>input{min-width:0;width:100%;min-height:52px;padding:11px 12px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-ink);font:inherit;font-size:1rem}.rex-root .rex-budget .rh-select{position:relative;display:grid;min-width:0;gap:0}.rex-root .rex-budget .rh-selectLabel{font-size:.875rem;font-weight:600;margin:0 0 8px;line-height:1.4;color:var(--rooma-ink)}.rex-root .rex-budget .rh-selectTrigger{display:flex;align-items:center;gap:10px;width:100%;min-width:0;min-height:52px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-ink);padding:10px 12px;text-align:start;cursor:pointer;font:inherit;font-size:.875rem}.rex-root .rh-selectValue{flex:1;min-width:0;overflow-wrap:anywhere}.rex-root .rh-selectIcon,.rex-root .rh-selectChevron{flex:none;color:var(--rooma-muted)}.rex-root .rh-selectMenu{position:absolute;inset-inline:0;top:100%;z-index:30;max-height:min(280px,45vh);overflow-y:auto;touch-action:pan-y;padding:4px;background:var(--rooma-surface);color:var(--rooma-ink);border:1px solid var(--rooma-line);border-radius:10px;box-shadow:0 8px 20px #0002}.rex-root .rh-selectMenu[hidden]{display:none}.rex-root .rh-selectOption{display:flex;align-items:center;justify-content:space-between;min-height:44px;gap:8px;padding:8px 10px;border-radius:7px;cursor:pointer;font-size:.875rem}.rex-root .rh-selectOption:is([data-active=true],[aria-selected=true]){background:var(--rooma-soft)}.rex-root .rh-optionCopy{min-width:0;overflow-wrap:anywhere}.rex-root .rh-optionCheck{flex:none}.rex-heading{display:flex;align-items:center;gap:10px;min-width:0}.rex-heading h2{font-size:1.1rem;font-weight:650;line-height:1.35;overflow-wrap:anywhere}.rex-buddy{padding:14px;background:var(--rooma-raised);border:1px solid var(--rooma-line);border-radius:10px;display:grid;gap:10px}.rex-checkbox{display:flex;align-items:start;gap:10px;cursor:pointer;font-size:.875rem;line-height:1.5}.rex-actions{display:flex;flex-wrap:wrap;gap:8px}.rex-primary,.rex-secondary{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:10px 16px;border-radius:10px;font:inherit;font-size:.875rem;font-weight:650;line-height:1.4;text-align:center;cursor:pointer;text-decoration:none;overflow-wrap:anywhere}.rex-primary{background:var(--rooma-lime);color:var(--rooma-on-accent);border:1px solid transparent}.rex-secondary{background:var(--rooma-surface);color:var(--rooma-ink);border:1px solid var(--rooma-control)}.rex-status{border-inline-start:3px solid var(--rooma-focus);padding:10px 12px;background:var(--rooma-raised);font-size:.875rem;line-height:1.5}.rex-summary{display:grid;gap:16px}.rex-destination{display:flex;align-items:center;gap:7px;font-size:.875rem;overflow-wrap:anywhere}.rex-total{font-size:clamp(1.6rem,3vw,2.4rem);line-height:1.15;font-weight:650;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;letter-spacing:-.025em}.rex-stat{display:flex;justify-content:space-between;gap:10px;border-block:1px solid var(--rooma-line);padding:12px 0;font-size:.875rem}.rex-links{padding:10px;display:grid;gap:2px}.rex-links a{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;padding:12px;min-height:46px;border-radius:8px;text-decoration:none;color:var(--rooma-ink);font-size:.875rem;font-weight:550}.rex-links a+a{border-block-start:1px solid var(--rooma-line)}.rex-compare{margin-block-start:20px;display:grid;gap:12px}.rex-compare-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start}.rex-result{padding:16px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-raised);display:grid;gap:8px}.rex-result span{font-size:.85rem;color:var(--rooma-muted)}.rex-result strong{font-size:2rem;font-weight:650;font-variant-numeric:tabular-nums}.rex-track{height:6px;background:var(--rooma-line);border-radius:4px;overflow:hidden}.rex-track i{display:block;height:100%;background:var(--rooma-focus)}.rex-root :is(button,a,input):focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px}@media(hover:hover){.rex-primary:hover{background:var(--rooma-accent-hover)}.rex-secondary:hover,.rex-links a:hover{background:var(--rooma-raised)}}@media(max-width:850px){.rex-layout{grid-template-columns:minmax(0,1fr)}.rex-compare-grid{grid-template-columns:minmax(0,1fr)}}@media(max-width:500px){.rex-pair,.rex-budget{grid-template-columns:minmax(0,1fr)}.rex-actions>*{flex:1}.rex-root{padding-block-start:20px}}@media(max-width:350px){.rex-options{grid-template-columns:minmax(0,1fr)}}
`;
