import { readBackup, type BackupPlan } from './backupPlan';
import { exchangeCurrencies } from './exchangePlan';
import { FIRST_DATE, LAST_DATE, rangeAllowed, type CalendarRange } from './calendarDate';

export const GROUP_KEY = 'rooma:group-plan:v1';
export const GROUP_EVENT = 'rooma:group-plan-change';
export type Member = { id: string; name: string; budget: number };
export type Vote = { memberId: string; roomId: number; choice: 'yes' | 'no' };
export type GroupNote = { id: string; memberId: string; text: string; at: string };
export type GroupPlan = { name: string; city: string; currency: string; dates: CalendarRange; capacity: number; monthlyCost: number | null; members: Member[]; shortlist: number[]; votes: Vote[]; notes: GroupNote[]; backup?: BackupPlan };
export const blankGroup = (): GroupPlan => ({name:'',city:'',currency:'',dates:{start:'',end:''},capacity:4,monthlyCost:null,members:[],shortlist:[],votes:[],notes:[]});
const str = (v: unknown, max: number): v is string => typeof v==='string' && v.length<=max;
const amount = (v: unknown): v is number => typeof v==='number' && Number.isFinite(v) && v>=0 && v<=100_000_000 && Math.abs(v*100-Math.round(v*100))<0.0001;
export function parseAmount(v: string): number | null { const text=v.trim().replace(',','.'); const n=Number(text); return /^\d+(?:\.\d{1,2})?$/.test(text) && amount(n) ? n : null; }
const currency = (v: unknown): v is string => exchangeCurrencies.some(c=>c===v);
const validId = (v: unknown): v is string => str(v,80) && v.length>0;
const validRoom = (v: unknown): v is number => typeof v==='number' && Number.isSafeInteger(v) && v>0;
const unique = <T>(arr:T[]) => [...new Set(arr)];
export function validGroup(g: GroupPlan): boolean {
 return !!g.name.trim() && str(g.name,80) && !!g.city.trim() && str(g.city,120) && currency(g.currency) && Number.isInteger(g.capacity) && g.capacity>=2 && g.capacity<=8 && g.capacity>=g.members.length && rangeAllowed(g.dates,FIRST_DATE,LAST_DATE,[],false);
}
export function readGroup(raw: string): GroupPlan {
 try {
  const x=JSON.parse(raw); if(!x||typeof x!=='object')return blankGroup();
  const g=blankGroup();
  if(str(x.name,80))g.name=x.name; if(str(x.city,120))g.city=x.city; if(currency(x.currency))g.currency=x.currency;
  if(x.dates && typeof x.dates.start==='string' && typeof x.dates.end==='string' && rangeAllowed(x.dates,FIRST_DATE,LAST_DATE,[],false))g.dates={start:x.dates.start,end:x.dates.end};
  if(Number.isInteger(x.capacity)&&x.capacity>=2&&x.capacity<=8)g.capacity=x.capacity;
  if(amount(x.monthlyCost))g.monthlyCost=x.monthlyCost;
  if(Array.isArray(x.members))for(const m of x.members.slice(0,g.capacity))if(m&&validId(m.id)&&str(m.name,60)&&m.name.trim()&&amount(m.budget)&&!g.members.some(a=>a.id===m.id))g.members.push({id:m.id,name:m.name,budget:m.budget});
  if(Array.isArray(x.shortlist))g.shortlist=unique(x.shortlist.filter(validRoom) as number[]).slice(0,20);
  if(Array.isArray(x.votes))for(const v of x.votes.slice(0,160))if(v&&g.members.some(m=>m.id===v.memberId)&&g.shortlist.includes(v.roomId)&&(v.choice==='yes'||v.choice==='no')&&!g.votes.some(a=>a.memberId===v.memberId&&a.roomId===v.roomId))g.votes.push({memberId:v.memberId,roomId:v.roomId,choice:v.choice});
  if(Array.isArray(x.notes))for(const n of x.notes.slice(-100))if(n&&validId(n.id)&&g.members.some(m=>m.id===n.memberId)&&str(n.text,1000)&&n.text.trim()&&str(n.at,40)&&Number.isFinite(Date.parse(n.at))&&!g.notes.some(a=>a.id===n.id))g.notes.push({id:n.id,memberId:n.memberId,text:n.text,at:n.at});
  if(x.backup && validGroup(g))g.backup=readBackup(x.backup,g);
  return g;
 }catch{return blankGroup();}
}
export function addMember(g:GroupPlan,m:Member):GroupPlan|null {
 if(!validId(m.id)||!str(m.name,60)||!m.name.trim()||!amount(m.budget)||g.members.length>=g.capacity||g.members.some(a=>a.id===m.id))return null;
 return {...g,members:[...g.members,{...m,name:m.name.trim()}]};
}
export function removeMember(g:GroupPlan,id:string):GroupPlan {return {...g,members:g.members.filter(m=>m.id!==id),votes:g.votes.filter(v=>v.memberId!==id),notes:g.notes.filter(n=>n.memberId!==id)};}
export function toggleRoom(g:GroupPlan,id:number):GroupPlan {if(!validRoom(id))return g;return g.shortlist.includes(id)?{...g,shortlist:g.shortlist.filter(r=>r!==id),votes:g.votes.filter(v=>v.roomId!==id)}:g.shortlist.length<20?{...g,shortlist:[...g.shortlist,id]}:g;}
export function castVote(g:GroupPlan,memberId:string,roomId:number,choice:Vote['choice']):GroupPlan {
 if(!g.members.some(m=>m.id===memberId)||!g.shortlist.includes(roomId))return g;
 const old=g.votes.find(v=>v.memberId===memberId&&v.roomId===roomId), votes=g.votes.filter(v=>v.memberId!==memberId||v.roomId!==roomId);
 return {...g,votes:old?.choice===choice?votes:[...votes,{memberId,roomId,choice}]};
}
export function addNote(g:GroupPlan,n:GroupNote):GroupPlan {if(!validId(n.id)||g.notes.some(a=>a.id===n.id)||!g.members.some(m=>m.id===n.memberId)||!str(n.text,1000)||!n.text.trim()||!str(n.at,40)||!Number.isFinite(Date.parse(n.at)))return g;return {...g,notes:[...g.notes,{...n,text:n.text.trim()}].slice(-100)};}
export function groupBudget(g:GroupPlan,monthly:number|null) {const total=g.members.reduce((s,m)=>s+m.budget,0); const perPerson=monthly!==null&&amount(monthly)&&g.members.length?monthly/g.members.length:null;return {total,open:g.capacity-g.members.length,perPerson,affordable:perPerson===null?null:g.members.every(m=>m.budget+1e-8>=perPerson)};}
