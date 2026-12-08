import { FIRST_DATE, LAST_DATE, rangeAllowed, type CalendarRange } from './calendarDate';
import { overlapNights, stayNights } from './exchangePlan';
import type { GroupPlan, Member } from './groupPlan';

export const backupKinds = ['vacancy', 'departure', 'cancel', 'dates', 'takeover'] as const;
export type BackupKind = typeof backupKinds[number];
export type BackupCandidate = { id: string; name: string; budget: number; dates: CalendarRange };
export type BackupPlan = { scope: string; kind: BackupKind; memberId: string; dates: CalendarRange; candidates: BackupCandidate[] };
export const backupScope = (g: GroupPlan) => JSON.stringify([g.name, g.city, g.currency, g.dates.start, g.dates.end]);
export const blankBackup = (g: GroupPlan): BackupPlan => ({scope:backupScope(g),kind:'vacancy',memberId:'',dates:{...g.dates},candidates:[]});
const isRecord = (v:unknown): v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const text = (v:unknown,max:number): v is string => typeof v==='string' && v.trim().length>0 && v.length<=max;
const money = (v:unknown): v is number => typeof v==='number' && Number.isFinite(v) && v>=0 && v<=100_000_000 && Math.abs(v*100-Math.round(v*100))<.0001;
function dates(v:unknown): CalendarRange | null {
 if(!isRecord(v)||typeof v.start!=='string'||typeof v.end!=='string')return null;
 const r={start:v.start,end:v.end};return rangeAllowed(r,FIRST_DATE,LAST_DATE,[],false)?r:null;
}
function candidate(v:unknown): BackupCandidate | null {
 if(!isRecord(v)||!text(v.id,80)||!text(v.name,60)||!money(v.budget))return null;
 const r=dates(v.dates);return r?{id:v.id,name:v.name.trim(),budget:v.budget,dates:r}:null;
}
export function validBackup(g:GroupPlan,b:BackupPlan):boolean {
 if(b.scope!==backupScope(g)||!backupKinds.includes(b.kind)||!dates(b.dates))return false;
 if(b.kind==='departure'||b.kind==='takeover')return g.members.some(m=>m.id===b.memberId)&&b.dates.start>=g.dates.start&&b.dates.end===g.dates.end;
 if(b.kind==='vacancy'||b.kind==='cancel')return b.dates.start===g.dates.start&&b.dates.end===g.dates.end;
 return true;
}
export function readBackup(value:unknown,g:GroupPlan):BackupPlan {
 const b=blankBackup(g);
 if(!isRecord(value)||value.scope!==b.scope)return b;
 if(Array.isArray(value.candidates))for(const v of value.candidates.slice(0,30)){
  const c=candidate(v);if(c&&!b.candidates.some(a=>a.id===c.id||a.name.toLowerCase()===c.name.toLowerCase()))b.candidates.push(c);
 }
 const kind=backupKinds.find(k=>k===value.kind), r=dates(value.dates);
 if(!kind||!r)return b;
 const next={...b,kind,dates:r,memberId:typeof value.memberId==='string'?value.memberId:''};
 return validBackup(g,next)?next:b;
}
export function addCandidate(b:BackupPlan,v:BackupCandidate):BackupPlan|null {
 const c=candidate(v);if(!c||b.candidates.length>=30||b.candidates.some(a=>a.id===c.id||a.name.toLowerCase()===c.name.toLowerCase()))return null;
 return {...b,candidates:[...b.candidates,c]};
}
export function backupImpact(g:GroupPlan,b:BackupPlan) {
 const valid=validBackup(g,b);
 const departing=valid&&(b.kind==='departure'||b.kind==='takeover');
 const remaining:Member[]=g.members.filter(m=>!departing||m.id!==b.memberId);
 const cost=money(g.monthlyCost)?g.monthlyCost:null;
 const before=cost!==null&&g.members.length?cost/g.members.length:null;
 const after=valid&&b.kind!=='cancel'&&cost!==null&&remaining.length?cost/remaining.length:null;
 const vacancies=Math.max(0,g.capacity-remaining.length);
 const replacement=valid&&b.kind!=='cancel'&&cost!==null&&vacancies>0?cost/(remaining.length+1):null;
 return {valid,remaining,vacancies,before,after,replacement,affordable:after===null?null:remaining.every(m=>m.budget+1e-8>=after),replacementAffordable:replacement===null?null:remaining.every(m=>m.budget+1e-8>=replacement)};
}
export function rankCandidates(g:GroupPlan,b:BackupPlan) {
 const impact=backupImpact(g,b), required=stayNights(b.dates);
 return b.candidates.map(c=>{
  const nights=overlapNights(c.dates,b.dates);
  const full=required!==null&&nights===required;
  const fit=impact.replacement===null?null:c.budget+1e-8>=impact.replacement;
  const eligible=impact.valid&&impact.vacancies>0&&b.kind!=='cancel'&&full&&fit===true&&impact.replacementAffordable===true;
  return {candidate:c,nights,full,fit,eligible};
 }).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||Number(b.full)-Number(a.full)||(b.nights??0)-(a.nights??0)||Number(b.fit===true)-Number(a.fit===true)||b.candidate.budget-a.candidate.budget);
}
