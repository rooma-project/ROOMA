"use client";
import {useState,useSyncExternalStore} from 'react';
import Link from 'next/link';
import type {Room} from '@/data/rooms';
import DesignCalendar from '@/components/ui/DesignCalendar';
import DesignDateRange from '@/components/ui/DesignDateRange';
import DesignSelect from '@/components/ui/DesignSelect';
import RoomaIcon from '@/components/ui/RoomaIcon';
import {useLanguage} from '@/lib/useLanguage';
import {listingCopy} from '@/lib/listingCopy';
import {rentalCopy} from '@/lib/rentalCopy';
import {localizeRoomTitle} from '@/lib/sampleContentCopy';
import {parseCalendarDate,FIRST_DATE,LAST_DATE,rangeAllowed,type CalendarRange} from '@/lib/calendarDate';
import {viewingTimes} from '@/lib/rentalPlan';
import {viewingCopy} from '@/lib/viewingCopy';
import {VIEWING_ZONE,viewingKey,availabilityKey,readViewing,readAvailability,addAvailability,transitionViewing,viewingNow,futureSlot,isActiveRequest,emptySlot,readLocal,writeLocal,subscribeViewing,emptySnapshot,type ViewingAction,type ViewingSlot,type ViewingStatus} from '@/lib/viewingPlan';

const statusIndex:Record<ViewingStatus,4|5|6|7|8>={pending:4,proposed:5,confirmed:6,declined:7,cancelled:8};
const blankRange=():CalendarRange=>({start:'',end:''});
const subscribeDay=()=>()=>{};
const serverDay=()=>FIRST_DATE;
function todaySnapshot(){return viewingNow().date;}
function useToday(){return useSyncExternalStore(subscribeDay,todaySnapshot,serverDay);}
export function useOwnerAvailability(roomId:number){const key=availabilityKey(roomId);const raw=useSyncExternalStore(subscribeViewing,()=>readLocal(key),emptySnapshot);return readAvailability(raw);}
function formatDate(locale:string,value:string){const date=parseCalendarDate(value);return date?new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'UTC',calendar:'gregory'}).format(date):'—';}

function SlotEditor({initial,label,onSave}:{initial:ViewingSlot;label:string;onSave:(slot:ViewingSlot)=>boolean}){
 const {locale}=useLanguage(); const c=viewingCopy[locale],r=rentalCopy[locale]; const today=useToday();
 const [slot,setSlot]=useState(initial);
 const valid=today!==FIRST_DATE&&futureSlot(slot);
 return <div className="rvw-stack">
   <div className="rvw-pair">
    <DesignCalendar label={c[2]} value={slot.date} min={today} popover onChange={date=>setSlot(old=>({...old,date}))}/>
    <DesignSelect label={`${r[5]} · ${VIEWING_ZONE}`} icon="clock" value={slot.time} options={[{value:'',label:r[6]},...viewingTimes.map(time=>({value:time,label:time}))]} onChange={time=>setSlot(old=>({...old,time}))}/>
   </div>
   <div className="rvw-actions">{(['online','inPerson'] as const).map(mode=><button type="button" key={mode} aria-pressed={slot.mode===mode} onClick={()=>setSlot(old=>({...old,mode}))} className="rvw-btn">{mode==='online'?r[7]:r[8]}</button>)}</div>
   <button type="button" className="rvw-btn rvw-primary" disabled={!valid} onClick={()=>onSave(slot)}><RoomaIcon name="check" size={18}/>{label}</button>
 </div>;
}

export default function ViewingPanel({room,actor='student',initial=emptySlot()}:{room:Room;actor?:'student'|'host';initial?:ViewingSlot}){
 const {locale,dir}=useLanguage(); const c=viewingCopy[locale],r=rentalCopy[locale],l=listingCopy[locale];
 const key=viewingKey(room.id); const raw=useSyncExternalStore(subscribeViewing,()=>readLocal(key),emptySnapshot);
 const request=readViewing(raw);const active=isActiveRequest(request);const [error,setError]=useState(false);const [proposalRevision,setProposalRevision]=useState<number|null>(null);
 const editing=!!request&&proposalRevision===request.revision;
 function act(action:ViewingAction){
   const fresh=readLocal(key);if(fresh!==raw){setError(true);return false;}
   const next=transitionViewing(readViewing(fresh),actor,action);
   if(!next||!writeLocal(key,next)){setError(true);return false;}
   setError(false);setProposalRevision(null);return true;
 }
 return <section className="rvw-root" lang={locale} dir={dir}>
  <style>{styles}</style>
  <h2><RoomaIcon name="calendar" size={21}/>{c[0]}</h2>
  <p className="rvw-note">{c[1]}</p>
  {request&&<div className="rvw-status" data-status={request.status}>
   <strong role="status">{c[statusIndex[request.status]]}</strong>
   <span><bdi>{formatDate(locale,request.slot.date)} · {request.slot.time} ({VIEWING_ZONE})</bdi> · {request.slot.mode==='online'?r[7]:r[8]}</span>
   {actor==='host'&&request.status==='pending'&&<div className="rvw-actions">
    <button type="button" className="rvw-btn rvw-primary" disabled={!futureSlot(request.slot)} onClick={()=>act({type:'approve'})}>{c[9]}</button>
    <button type="button" className="rvw-btn" aria-expanded={editing} onClick={()=>setProposalRevision(editing?null:request.revision)}>{c[10]}</button>
    <button type="button" className="rvw-btn" onClick={()=>act({type:'reject'})}>{c[11]}</button>
   </div>}
   {actor==='host'&&request.status==='proposed'&&<button type="button" className="rvw-btn" aria-expanded={editing} onClick={()=>setProposalRevision(editing?null:request.revision)}>{c[10]}</button>}
   {actor==='host'&&editing&&['pending','proposed'].includes(request.status)&&<SlotEditor key={`proposal-${request.revision}`} initial={request.slot} label={c[10]} onSave={slot=>act({type:'propose',slot})}/>}
   {actor==='student'&&request.status==='proposed'&&<div className="rvw-actions"><button type="button" className="rvw-btn rvw-primary" disabled={!futureSlot(request.slot)} onClick={()=>act({type:'accept'})}>{c[12]}</button><button type="button" className="rvw-btn" onClick={()=>act({type:'decline'})}>{c[13]}</button></div>}
   {active&&<button type="button" className="rvw-btn" onClick={()=>act({type:'cancel'})}>{l.cancel}</button>}
  </div>}
  {actor==='student'&&!active&&<SlotEditor key={`request-${request?.revision??0}`} initial={request?.slot??initial} label={c[3]} onSave={slot=>act({type:'request',slot})}/>}
  {actor==='host'&&!request&&<p className="rvw-note">{c[15]}</p>}
  {error&&<p role="alert" className="rvw-note">{c[18]}</p>}
  {actor==='student'?<Link className="rvw-link" href="/dashboard#viewing-requests">{c[19]}</Link>:<Link className="rvw-link" href={`/rooms/${room.id}`}>{l.view} · {localizeRoomTitle(locale,room)}</Link>}
 </section>;
}

function AvailabilityEditor({room}: {room:Room}){
 const {locale}=useLanguage();const c=viewingCopy[locale],l=listingCopy[locale],r=rentalCopy[locale];const today=useToday();const key=availabilityKey(room.id);const raw=useSyncExternalStore(subscribeViewing,()=>readLocal(key),emptySnapshot);const blocks=readAvailability(raw);
 const [range,setRange]=useState<CalendarRange>(blankRange);const [error,setError]=useState(false);
 function update(remove?:number){
  const fresh=readLocal(key);if(fresh!==raw){setError(true);return;}
  const next=remove===undefined?addAvailability(blocks,range,today):blocks.filter((_,i)=>i!==remove);
  if(!next||!writeLocal(key,next)){setError(true);return;}setError(false);setRange(blankRange());
 }
 return <details className="rvw-availability"><summary>{c[16]}</summary><div className="rvw-stack">
  <p className="rvw-note">{c[17]}</p>
  <DesignDateRange startLabel={c[20]} endLabel={c[21]} min={today} value={range} onChange={setRange}/>
  <button type="button" className="rvw-btn" disabled={today===FIRST_DATE||!rangeAllowed(range,today,LAST_DATE,[],true)} onClick={()=>update()}><RoomaIcon name="plus" size={18}/>{r[3]}</button>
  {blocks.map((block,i)=><div key={`${block.start}-${block.end}`} className="rvw-block"><bdi>{formatDate(locale,block.start)} – {formatDate(locale,block.end)}</bdi><button type="button" className="rvw-btn" onClick={()=>update(i)}>{l.remove}</button></div>)}
  {error&&<p role="alert" className="rvw-note">{c[18]}</p>}
 </div></details>;
}
export function LandlordRentalPanel({rooms}:{rooms:readonly Room[]}){
 const {locale,dir}=useLanguage();const c=viewingCopy[locale];
 return <section id="viewing-requests" className="rvw-dashboard rvw-root" lang={locale} dir={dir}><style>{styles}</style>
  <h2>{c[14]}</h2><p className="rvw-note">{c[1]}</p>
  {rooms.map(room=><article key={room.id} className="rvw-card"><h3 dir="auto">{localizeRoomTitle(locale,room)} · <bdi>{room.location}</bdi></h3><ViewingPanel room={room} actor="host"/><AvailabilityEditor room={room}/></article>)}
 </section>;
}

const styles=`
.rvw-root,.rvw-stack{display:grid;gap:14px;min-width:0;color:var(--rooma-ink);overflow:visible;}
.rvw-root h2{display:flex;align-items:center;gap:8px;font-size:1.25rem;font-weight:650;line-height:1.4;margin:0;overflow-wrap:anywhere;}
.rvw-root h2 svg{flex:none;}.rvw-note{margin:0;color:var(--rooma-muted);font-size:.86rem;line-height:1.55;overflow-wrap:anywhere;}
.rvw-stack{container-type:inline-size;}
.rvw-pair{display:grid;gap:12px;align-items:start;min-width:0;}
.rvw-pair>div{min-width:0;}.rvw-pair .rc-label,.rvw-pair .rh-selectLabel{font-size:.85rem;min-height:1.4em;}
.rvw-pair .rc-trigger,.rvw-pair .rh-selectTrigger{min-height:52px!important;box-sizing:border-box;}
.rvw-actions{display:flex;flex-wrap:wrap;gap:8px;min-width:0;}.rvw-actions .rvw-btn{flex:1 1 130px;}
.rvw-btn{min-height:44px;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 14px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-surface);color:var(--rooma-ink);font-size:.87rem;font-weight:600;cursor:pointer;min-width:0;overflow-wrap:anywhere;text-align:center;}
.rvw-btn:hover:not(:disabled){background:var(--rooma-raised);}.rvw-btn:disabled{opacity:.5;cursor:not-allowed;}.rvw-btn[aria-pressed=true]{background:var(--rooma-soft);border-color:var(--rooma-focus);}
.rvw-primary{background:var(--rooma-lime);color:var(--rooma-on-accent);border-color:transparent;}.rvw-primary:hover:not(:disabled){background:var(--rooma-accent-hover);}
.rvw-root :is(button,a,summary):focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px;}
.rvw-status{display:grid;gap:10px;border:1px solid var(--rooma-line);background:var(--rooma-raised);border-radius:12px;padding:14px;min-width:0;font-size:.9rem;overflow-wrap:anywhere;}
.rvw-status[data-status=confirmed]{border-color:var(--rooma-focus);background:var(--rooma-soft);}.rvw-status[data-status=proposed]{border-inline-start:4px solid var(--rooma-sand);}
.rvw-link{font-size:.87rem;color:var(--rooma-link);font-weight:600;text-decoration:underline;text-underline-offset:3px;justify-self:start;}
.rvw-dashboard{margin-block:28px;scroll-margin-block-start:100px;}.rvw-card{display:grid;gap:16px;border:1px solid var(--rooma-line);border-radius:14px;background:var(--rooma-surface);padding:18px;min-width:0;}.rvw-card h3{font-size:1rem;font-weight:650;overflow-wrap:anywhere;}.rvw-card .rvw-root h2{font-size:1rem;}
.rvw-availability{border-block-start:1px solid var(--rooma-line);padding-block-start:12px;min-width:0;}.rvw-availability summary{cursor:pointer;font-weight:600;min-height:44px;align-content:center;}.rvw-availability .rvw-stack{padding-block-start:8px;}.rvw-block{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:.87rem;}
@container (min-width:540px){.rvw-pair{grid-template-columns:repeat(2,minmax(0,1fr));}.rvw-pair :is(.rc-label,.rh-selectLabel){min-height:2.8em;display:flex;align-items:flex-end;}}
@supports(grid-template-rows:subgrid){@container (min-width:540px){.rvw-pair{row-gap:8px;}.rvw-pair>div{display:grid!important;grid-row:span 2;grid-template-rows:subgrid!important;row-gap:8px!important;}.rvw-pair :is(.rc-label,.rh-selectLabel){min-height:0;}}}
`;
