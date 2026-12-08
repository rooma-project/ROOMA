import { FIRST_DATE, LAST_DATE, dateAllowed, validCalendarInterval, type CalendarInterval } from './calendarDate';
import { validViewing, type RentalDraft } from './rentalPlan';

export type ViewingSlot = RentalDraft['viewing'];
export type ViewingStatus = 'pending' | 'proposed' | 'confirmed' | 'declined' | 'cancelled';
export type ViewingRequest = { revision: number; status: ViewingStatus; slot: ViewingSlot };
export type ViewingAction = { type: 'request' | 'propose'; slot: ViewingSlot } | { type: 'approve' | 'reject' | 'accept' | 'decline' | 'cancel' };
export const VIEWING_ZONE = 'Europe/Istanbul'; // Current sample listings only.
export const viewingKey = (roomId: number) => `rooma:viewing-request:v1:${roomId}`;
export const availabilityKey = (roomId: number) => `rooma:owner-availability:v1:${roomId}`;
export const viewingEvent = 'rooma:viewing-workflow-change';
export const emptySlot = (): ViewingSlot => ({date:'',time:'',mode:'online'});
export function viewingNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:VIEWING_ZONE,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const get = (type:string) => parts.find(p=>p.type===type)?.value ?? '';
  return {date:`${get('year')}-${get('month')}-${get('day')}`,time:`${get('hour')}:${get('minute')}`};
}
export function futureSlot(slot: ViewingSlot, now = new Date()): boolean {
  const current = viewingNow(now);
  return validViewing(slot,current.date) && (slot.date > current.date || slot.time > current.time);
}
export function readViewing(raw:string):ViewingRequest|null {
  try {
    const x=JSON.parse(raw) as Partial<ViewingRequest>|null;
    if(!x || !Number.isSafeInteger(x.revision) || (x.revision ?? 0)<1 || !['pending','proposed','confirmed','declined','cancelled'].includes(x.status ?? '') || !x.slot || typeof x.slot.date!=='string' || typeof x.slot.time!=='string' || !validViewing(x.slot)) return null;
    return {revision:x.revision!,status:x.status!,slot:{date:x.slot.date,time:x.slot.time,mode:x.slot.mode}};
  } catch {return null;}
}
export function isActiveRequest(request:ViewingRequest|null):boolean {return !!request && ['pending','proposed','confirmed'].includes(request.status);}
// Explicit roles and transitions for the local simulator. Not a security boundary.
export function transitionViewing(current:ViewingRequest|null, actor:'student'|'host', action:ViewingAction, now = new Date()):ViewingRequest|null {
  const revision=(current?.revision ?? 0)+1;
  if(action.type==='request') return actor==='student' && !isActiveRequest(current) && futureSlot(action.slot,now) ? {revision,status:'pending',slot:{...action.slot}} : null;
  if(!current || !isActiveRequest(current))return null;
  const next=(status:ViewingStatus):ViewingRequest=>({...current,revision,status});
  if(action.type==='cancel')return next('cancelled');
  if(actor==='host'){
    if(action.type==='approve' && current.status==='pending' && futureSlot(current.slot,now))return next('confirmed');
    if(action.type==='reject' && current.status==='pending')return next('declined');
    if(action.type==='propose' && ['pending','proposed'].includes(current.status) && futureSlot(action.slot,now) && (action.slot.date!==current.slot.date||action.slot.time!==current.slot.time||action.slot.mode!==current.slot.mode))return {revision,status:'proposed',slot:{...action.slot}};
  } else {
    if(action.type==='accept' && current.status==='proposed' && futureSlot(current.slot,now))return next('confirmed');
    if(action.type==='decline' && current.status==='proposed')return next('declined');
  }
  return null;
}
export function readAvailability(raw:string):CalendarInterval[] {
  try {const x:unknown=JSON.parse(raw); if(!Array.isArray(x))return [];return x.filter((b):b is CalendarInterval=>!!b && typeof b.start==='string' && typeof b.end==='string' && validCalendarInterval(b) && dateAllowed(b.start,FIRST_DATE,LAST_DATE)&&dateAllowed(b.end,FIRST_DATE,LAST_DATE)).slice(0,30).map(b=>({start:b.start,end:b.end}));}catch{return [];}
}
export function addAvailability(blocks:readonly CalendarInterval[], range:CalendarInterval, min=FIRST_DATE):CalendarInterval[]|null {
  if(!validCalendarInterval(range)||!dateAllowed(range.start,min,LAST_DATE)||!dateAllowed(range.end,min,LAST_DATE))return null;
  const sorted=[...blocks,{...range}].sort((a,b)=>a.start.localeCompare(b.start)); const merged:CalendarInterval[]=[];
  for(const b of sorted){const last=merged[merged.length-1]; if(last&&b.start<=last.end){if(b.end>last.end)last.end=b.end;}else merged.push({...b});}
  return merged.length<=30?merged:null;
}
export function readLocal(key:string):string {try{return window.localStorage.getItem(key)??'';}catch{return '';}}
export function writeLocal(key:string,value:unknown):boolean {try{window.localStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new Event(viewingEvent));return true;}catch{return false;}}
export function subscribeViewing(notify:()=>void){window.addEventListener('storage',notify);window.addEventListener(viewingEvent,notify);return ()=>{window.removeEventListener('storage',notify);window.removeEventListener(viewingEvent,notify);};}
export const emptySnapshot=()=>'';
