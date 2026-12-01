import { dateAllowed, FIRST_DATE, LAST_DATE, type CalendarRange } from './calendarDate';
import { exchangeCurrencies } from './exchangePlan';
import { validGroup, type GroupPlan } from './groupPlan';

export const HOUSEHOLD_KEY = 'rooma:household:v1';
export const HOUSEHOLD_EVENT = 'rooma:household-change';
export type Person = {id:string;name:string};
export const splitModes = ['equal','exact','percent','shares','adjustment'] as const;
export type SplitMode = typeof splitModes[number];
export type Expense = {id:string;title:string;date:string;cents:number;payer:string;participants:string[];allocations?:Record<string,number>;paid?:Record<string,number>;mode?:SplitMode};
export type Settlement = {id:string;from:string;to:string;cents:number;date:string};
export const itemKinds = ['event','chore','shopping','repair','notice'] as const;
export type ItemKind = typeof itemKinds[number];
export type HouseItem = {id:string;kind:ItemKind;title:string;date:string;assignee:string;done:boolean};
export const moveOutIds = ['notice','condition','bills','keys'] as const;
export type MoveOutId = typeof moveOutIds[number];
export type Household = {name:string;city:string;currency:string;dates:CalendarRange;members:Person[];expenses:Expense[];settlements:Settlement[];items:HouseItem[];rules:string;accepted:string[];moveOut:MoveOutId[]};
const short = (x:unknown,n:number):x is string => typeof x==='string'&&x.length<=n&&!!x.trim();
const validDate = (x:unknown):x is string => typeof x==='string'&&dateAllowed(x,FIRST_DATE,LAST_DATE);
const validCents = (x:unknown):x is number => typeof x==='number'&&Number.isSafeInteger(x)&&x>0&&x<=10_000_000_000;
export function householdFromGroup(g:GroupPlan):Household|null {
 if(!validGroup(g)||!g.members.length)return null;
 return {name:g.name,city:g.city,currency:g.currency,dates:{...g.dates},members:g.members.map(({id,name})=>({id,name})),expenses:[],settlements:[],items:[],rules:'',accepted:[],moveOut:[]};
}
// Currency amounts are integer minor units (two decimal places in this demo).
export function parseUnits(value:string,signed=false):number|null {
 const text=value.trim().replace(',','.');if(!(signed?/^-?\d{1,9}(?:\.\d{1,2})?$/:/^\d{1,9}(?:\.\d{1,2})?$/).test(text))return null;
 const [whole,fraction='']=text.replace(/^-/, '').split('.');const n=(Number(whole)*100+Number(fraction.padEnd(2,'0')))*(text.startsWith('-')?-1:1);return Number.isSafeInteger(n)&&Math.abs(n)<=10_000_000_000?n:null;
}
export function parseCents(value:string):number|null {const n=parseUnits(value);return validCents(n)?n:null;}
function apportion(total:number, ids:string[], weights:number[]):Record<string,number>|null {
 const sum=weights.reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(total)||total<0||!ids.length||sum<=0||weights.some(w=>!Number.isSafeInteger(w)||w<0||w>10000))return null;
 const parts=ids.map((id,i)=>({id,i,units:Math.floor(total*weights[i]/sum),rest:(total*weights[i])%sum}));
 const left=total-parts.reduce((a,b)=>a+b.units,0);parts.sort((a,b)=>b.rest-a.rest||a.i-b.i);for(let i=0;i<left;i++)parts[i].units++;
 return Object.fromEntries(parts.map(p=>[p.id,p.units]));
}
export function calculateSplit(total:number,ids:string[],mode:SplitMode,values:Record<string,string>):Record<string,number>|null {
 if(!validCents(total)||!ids.length||new Set(ids).size!==ids.length)return null;
 if(mode==='equal')return apportion(total,ids,ids.map(()=>1));
 const numbers=ids.map(id=>parseUnits(Object.prototype.hasOwnProperty.call(values,id)?values[id]: '',mode==='adjustment'));
 if(numbers.some(n=>n===null))return null;const ns=numbers as number[],sum=ns.reduce((a,b)=>a+b,0);
 if(mode==='exact')return sum===total?Object.fromEntries(ids.map((id,i)=>[id,ns[i]])):null;
 if(mode==='percent')return sum===10000?apportion(total,ids,ns):null;
 if(mode==='shares')return apportion(total,ids,ns);
 if(mode==='adjustment'){
  const base=apportion(total-sum,ids,ids.map(()=>1));if(!base)return null;
  const parts=ids.map((id,i)=>base[id]+ns[i]);return parts.every(n=>n>=0)?Object.fromEntries(ids.map((id,i)=>[id,parts[i]])):null;
 }return null;
}
function validAllocation(value:unknown,ids:string[],total:number):value is Record<string,number>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const entries=Object.entries(value);return entries.length>0&&entries.every(([id,n])=>ids.includes(id)&&typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=total)&&entries.reduce((a,[,n])=>a+(n as number),0)===total;
}
export function addExpense(h:Household,e:Expense):Household|null {
 const ids=h.members.map(m=>m.id);
 if(h.expenses.length>=200||!short(e.id,80)||h.expenses.some(a=>a.id===e.id)||!short(e.title,120)||!validDate(e.date)||!validCents(e.cents)||!ids.includes(e.payer)||!Array.isArray(e.participants)||!e.participants.length||e.participants.length>ids.length||new Set(e.participants).size!==e.participants.length||!e.participants.every(p=>ids.includes(p)))return null;
 if(e.allocations!==undefined&&(!validAllocation(e.allocations,e.participants,e.cents)||Object.keys(e.allocations).length!==e.participants.length))return null;
 if(e.paid!==undefined&&(!validAllocation(e.paid,ids,e.cents)||!(e.paid[e.payer]>0)))return null;
 if(e.mode!==undefined&&!splitModes.includes(e.mode))return null;
 return {...h,expenses:[...h.expenses,{id:e.id,title:e.title.trim(),date:e.date,cents:e.cents,payer:e.payer,participants:ids.filter(p=>e.participants.includes(p)),allocations:e.allocations?{...e.allocations}:undefined,paid:e.paid?{...e.paid}:undefined,mode:e.mode}]};
}
export function shares(e:Expense):Record<string,number> {return e.allocations??apportion(e.cents,e.participants,e.participants.map(()=>1))??{};}
export function contributions(e:Expense):Record<string,number>{return e.paid??Object.fromEntries([[e.payer,e.cents]]);}
function getAmount(map:Record<string,number>,id:string){return Object.prototype.hasOwnProperty.call(map,id)?map[id]:0;}
export function householdBalance(h:Household){
 const balances=h.members.map(m=>({id:m.id,name:m.name,cents:0}));let total=0;
 for(const e of h.expenses){total+=e.cents;const split=shares(e),paid=contributions(e);for(const b of balances)b.cents+=getAmount(paid,b.id)-getAmount(split,b.id);}
 for(const payment of h.settlements??[]){for(const b of balances){if(b.id===payment.from)b.cents+=payment.cents;if(b.id===payment.to)b.cents-=payment.cents;}}
 return {total,balances};
}
export function suggestedSettlements(h:Household){
 const balances=householdBalance(h).balances;
 const debtors=balances.filter(b=>b.cents<0).map(b=>({id:b.id,left:-b.cents})).sort((a,b)=>b.left-a.left),creditors=balances.filter(b=>b.cents>0).map(b=>({id:b.id,left:b.cents})).sort((a,b)=>b.left-a.left);
 const result:{from:string;to:string;cents:number}[]=[];let i=0,j=0;
 while(i<debtors.length&&j<creditors.length){const d=debtors[i],c=creditors[j],amount=Math.min(d.left,c.left);result.push({from:d.id,to:c.id,cents:amount});d.left-=amount;c.left-=amount;if(d.left===0)i++;if(c.left===0)j++;}return result;
}
function validSettlement(h:Household,s:Settlement){return !!s&&short(s.id,80)&&validDate(s.date)&&validCents(s.cents)&&s.from!==s.to&&h.members.some(m=>m.id===s.from)&&h.members.some(m=>m.id===s.to)&&!(h.settlements??[]).some(a=>a.id===s.id)&&(h.settlements??[]).length<500;}
export function addSettlement(h:Household,s:Settlement):Household|null {
 if(!validSettlement(h,s))return null;const b=householdBalance(h).balances,from=b.find(x=>x.id===s.from),to=b.find(x=>x.id===s.to);
 if(!from||!to||s.cents>Math.min(-from.cents,to.cents))return null;
 return {...h,settlements:[...(h.settlements??[]),{id:s.id,from:s.from,to:s.to,date:s.date,cents:s.cents}]};
}
export function addItem(h:Household,item:HouseItem):Household|null {
 if(h.items.length>=200||!short(item.id,80)||h.items.some(a=>a.id===item.id)||!itemKinds.includes(item.kind)||!short(item.title,160)||!(item.date===''||validDate(item.date))||(['event','chore'].includes(item.kind)&&!item.date)||!(item.assignee===''||h.members.some(m=>m.id===item.assignee))||typeof item.done!=='boolean')return null;
 return {...h,items:[...h.items,{...item,title:item.title.trim()}]};
}
export function readHousehold(raw:string):Household|null {
 try {
 const x=JSON.parse(raw);if(!x||!short(x.name,80)||!short(x.city,120)||!exchangeCurrencies.some(c=>c===x.currency)||!x.dates||!validDate(x.dates.start)||!validDate(x.dates.end)||x.dates.start>=x.dates.end||!Array.isArray(x.members)||!x.members.length||x.members.length>8)return null;
 let h:Household={name:x.name,city:x.city,currency:x.currency,dates:{start:x.dates.start,end:x.dates.end},members:[],expenses:[],settlements:[],items:[],rules:'',accepted:[],moveOut:[]};
 for(const m of x.members){if(!m||!short(m.id,80)||!short(m.name,60)||h.members.some(a=>a.id===m.id))return null;h.members.push({id:m.id,name:m.name});}
 if(Array.isArray(x.expenses))for(const e of x.expenses.slice(0,200))if(e&&typeof e==='object')h=addExpense(h,e)??h;
 if(Array.isArray(x.settlements))for(const payment of x.settlements.slice(0,500))if(validSettlement(h,payment))h.settlements.push({id:payment.id,from:payment.from,to:payment.to,date:payment.date,cents:payment.cents});
 if(Array.isArray(x.items))for(const i of x.items.slice(0,200))if(i&&typeof i==='object')h=addItem(h,i)??h;
 if(typeof x.rules==='string'&&x.rules.length<=2000)h.rules=x.rules;
 if(h.rules.trim()&&Array.isArray(x.accepted))h.accepted=h.members.filter(m=>x.accepted.includes(m.id)).map(m=>m.id);
 if(Array.isArray(x.moveOut))h.moveOut=moveOutIds.filter(id=>x.moveOut.includes(id));
 return h;
 }catch{return null;}
}
export function updateRules(h:Household,rules:string):Household|null {if(rules.length>2000)return null;const next=rules.trim();return next===h.rules?h:{...h,rules:next,accepted:[]};}
export function toggleAcceptance(h:Household,id:string):Household {if(!h.rules.trim()||!h.members.some(m=>m.id===id))return h;return {...h,accepted:h.accepted.includes(id)?h.accepted.filter(a=>a!==id):[...h.accepted,id]};}
