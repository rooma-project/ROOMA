// Local drafts only. No verified stay, publication, authorization or moderation is implied.
export const reviewCategories = {
 room: ['light','noise','clean','thermal','internet','comfort','transport','value','accuracy','communication'],
 roommate: ['communication','responsibility','clean','respect','rules','reliability'],
 host: ['communication','reliability','accuracy','responsibility','respect'],
} as const;
export type ReviewKind = keyof typeof reviewCategories;
export type ScoreKey = typeof reviewCategories[ReviewKind][number];
export type Scores = Partial<Record<ScoreKey,number>>;
export type ReviewDraft = { scores: Scores; comment: string; period: string };
export const blankReview = (): ReviewDraft => ({scores:{},comment:'',period:''});
export function parseReview(raw:string, kind:ReviewKind):ReviewDraft {
 try { const x=JSON.parse(raw); if(!x||typeof x!=='object')return blankReview(); const scores:Scores={};
 for(const k of reviewCategories[kind]){const n=x.scores?.[k];if(Number.isInteger(n)&&n>=0&&n<=5)scores[k]=n;}
 return {scores,comment:typeof x.comment==='string'?x.comment.slice(0,1500):'',period:typeof x.period==='string'?x.period.slice(0,80):''}; }catch{return blankReview();}
}
export function reviewSummary(scores:Scores,kind:ReviewKind){const values=reviewCategories[kind].map(k=>scores[k]).filter((n):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=5);return {count:values.length,average:values.length?values.reduce((a,b)=>a+b,0)/values.length:null};}
export const reviewKey=(kind:ReviewKind,id:number)=>`rooma:review-draft:v1:${kind}:${id}`;
export const reportReasons=['fraud','accuracy','harassment','privacy','other'] as const;
export type ReportReason=typeof reportReasons[number];
export type ReportDraft={id:string;target:string;reason:ReportReason;details:string;createdAt:string};
export const reportsKey='rooma:report-drafts:v1';
export function parseReports(raw:string):ReportDraft[]{try{const x=JSON.parse(raw);if(!Array.isArray(x))return [];const seen=new Set<string>();return x.filter((v):v is ReportDraft=>{if(!v||typeof v.id!=='string'||seen.has(v.id)||typeof v.target!=='string'||!v.target.trim()||!reportReasons.includes(v.reason)||typeof v.details!=='string'||typeof v.createdAt!=='string'||!Number.isFinite(Date.parse(v.createdAt)))return false;seen.add(v.id);return true;}).slice(0,30).map(v=>({id:v.id.slice(0,100),target:v.target.slice(0,160),reason:v.reason,details:v.details.slice(0,1000),createdAt:v.createdAt}));}catch{return [];}}
export const trustEvent='rooma:trust-drafts';
export function readTrust(key:string):string{try{return window.localStorage.getItem(key)??'';}catch{return '';}}
export function writeTrust(key:string,value:unknown):boolean{try{window.localStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new Event(trustEvent));return true;}catch{return false;}}
export function subscribeTrust(fn:()=>void){window.addEventListener('storage',fn);window.addEventListener(trustEvent,fn);return()=>{window.removeEventListener('storage',fn);window.removeEventListener(trustEvent,fn);};}
export const emptyTrust=()=>'';
export const verificationKey=(id:number)=>`rooma:verification-preparation:v1:${id}`;
export function parseChecklist(raw:string):boolean[]{try{const x=JSON.parse(raw);return [0,1,2].map(i=>Array.isArray(x)&&x[i]===true);}catch{return [false,false,false];}}
