"use client";
import { useSyncExternalStore } from "react";
import { defaultFilters, invalidDiscovery, type DiscoveryFilters } from "./roomDiscovery";
const key = "rooma:planning:v1";
const event = "rooma:planning-change";
const empty = '{"searches":[],"tasks":[]}';
const taskIds = ["rules","cleaning","bills","keys","verify","visit","terms"] as const;
export type TaskId = typeof taskIds[number];
export type SavedSearch = { market: string; filters: DiscoveryFilters };
export type PlanningState = { searches: SavedSearch[]; tasks: TaskId[] };
export function validFilters(value: unknown): DiscoveryFilters | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const f = {...defaultFilters};
  for (const k of Object.keys(defaultFilters) as (keyof DiscoveryFilters)[]) {
    if (typeof raw[k] !== "string" || (raw[k] as string).length > 120) return null;
    f[k] = raw[k] as string;
  }
  if (!["all","yes","no"].includes(f.furnished) || !["rent","total"].includes(f.budgetMode) || !["default","price-asc","price-desc","size-asc","size-desc"].includes(f.sort) || invalidDiscovery(f)) return null;
  return f;
}
export function parsePlanning(raw: string): PlanningState {
  const result: PlanningState = {searches:[],tasks:[]};
  try {
    const obj = JSON.parse(raw);
    if (Array.isArray(obj?.searches)) for (const s of obj.searches.slice(0,20)) {
      const f = validFilters(s?.filters);
      if (f && typeof s?.market === "string" && s.market.length > 0 && s.market.length <= 80) { const entry = {market:s.market,filters:f}; if(!result.searches.some(r=>searchKey(r)===searchKey(entry)))result.searches.push(entry); }
    }
    if (Array.isArray(obj?.tasks)) result.tasks = taskIds.filter(id=>obj.tasks.includes(id));
  } catch { /* invalid stored data is ignored */ }
  return result;
}
function snapshot(){try{return window.localStorage.getItem(key) ?? empty;}catch{return empty;}}
function subscribe(notify:()=>void){const listener=(e:StorageEvent)=>{if(e.key===key||e.key===null)notify();};window.addEventListener("storage",listener);window.addEventListener(event,notify);return()=>{window.removeEventListener("storage",listener);window.removeEventListener(event,notify);};}
export function usePlanning(){return parsePlanning(useSyncExternalStore(subscribe,snapshot,()=>empty));}
function change(fn:(s:PlanningState)=>PlanningState){try{const state=parsePlanning(window.localStorage.getItem(key)??empty);window.localStorage.setItem(key,JSON.stringify(fn(state)));window.dispatchEvent(new Event(event));return true;}catch{return false;}}
export function searchKey(s:SavedSearch){return JSON.stringify(s);}
export function saveSearch(market:string,filters:DiscoveryFilters){const checked=validFilters(filters);if(!checked||!market||market.length>80)return false;const item={market,filters:checked};return change(s=>({...s,searches:[item,...s.searches.filter(r=>searchKey(r)!==searchKey(item))].slice(0,20)}));}
export function removeSearch(item:SavedSearch){return change(s=>({...s,searches:s.searches.filter(r=>searchKey(r)!==searchKey(item))}));}
export function toggleTask(id:TaskId){return change(s=>({...s,tasks:s.tasks.includes(id)?s.tasks.filter(t=>t!==id):[...s.tasks,id]}));}
export function clearTasks(){return change(s=>({...s,tasks:[]}));}
export function splitCosts(rent:number,utilities:number,people:number,months:number){if(![rent,utilities].every(n=>Number.isFinite(n)&&n>=0)||!Number.isInteger(people)||people<1||people>8||!Number.isInteger(months)||months<1||months>12)return null;const monthly=rent+utilities;return {monthly,perPerson:monthly/people,stay:monthly*months};}
