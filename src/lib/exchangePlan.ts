import { FIRST_DATE, LAST_DATE, parseCalendarDate, rangeAllowed, type CalendarRange } from './calendarDate';

export const exchangeCurrencies = ['EUR','TRY','USD','GBP','CAD','AUD','CHF','NOK','SEK','DKK','PLN','UAH','RUB','JPY','KRW','CNY','AED','SAR','BRL','INR','NZD','MXN','ZAR'] as const;
export const exchangePurposes = ['erasmus','exchange','internship','other'] as const;
export type ExchangePlan = { purpose: typeof exchangePurposes[number]; city: string; university: string; dates: CalendarRange; budget: string; currency: string; languages: string; buddy: boolean };
export const EXCHANGE_KEY = 'rooma:exchange-plan:v1';
export const blankExchangePlan = (): ExchangePlan => ({purpose:'erasmus',city:'',university:'',dates:{start:'',end:''},budget:'',currency:'',languages:'',buddy:false});
export function stayNights(range: CalendarRange): number | null {
  if (!rangeAllowed(range,FIRST_DATE,LAST_DATE,[],false)) return null;
  return (parseCalendarDate(range.end)!.getTime()-parseCalendarDate(range.start)!.getTime())/86400000;
}
// Departure is excluded: two stays meeting on the same day have no shared night.
export function overlapNights(a: CalendarRange,b: CalendarRange): number | null {
  if (stayNights(a)===null || stayNights(b)===null) return null;
  const start = a.start > b.start ? a.start : b.start;
  const end = a.end < b.end ? a.end : b.end;
  return start >= end ? 0 : stayNights({start,end});
}
export function validBudget(value: string): boolean { return /^\d+(?:\.\d{1,2})?$/.test(value.trim()) && Number(value)>0 && Number(value)<=100_000_000; }
export function estimateStay(plan: ExchangePlan): number | null {
  const n=stayNights(plan.dates);
  return n!==null && validBudget(plan.budget) && exchangeCurrencies.some(c=>c===plan.currency) ? Number(plan.budget)*n/30 : null;
}
export function validExchangePlan(plan: ExchangePlan): boolean {
  return !!plan.city.trim() && plan.city.length<=120 && plan.university.length<=160 && plan.languages.length<=120 && exchangePurposes.some(p=>p===plan.purpose) && estimateStay(plan)!==null;
}
export function readExchangePlan(raw: string): ExchangePlan {
  try {
    const p: unknown=JSON.parse(raw);
    if (!p || typeof p!=='object') return blankExchangePlan();
    const x=p as Record<string,unknown>;
    const dates=x.dates as Record<string,unknown> | null;
    if (!dates || typeof dates.start!=='string' || typeof dates.end!=='string' || typeof x.city!=='string' || typeof x.university!=='string' || typeof x.budget!=='string' || typeof x.currency!=='string' || typeof x.languages!=='string' || typeof x.buddy!=='boolean' || !exchangePurposes.some(v=>v===x.purpose)) return blankExchangePlan();
    const result:ExchangePlan={purpose:x.purpose as ExchangePlan['purpose'],city:x.city,university:x.university,dates:{start:dates.start,end:dates.end},budget:x.budget,currency:x.currency,languages:x.languages,buddy:x.buddy};
    return validExchangePlan(result)?result:blankExchangePlan();
  } catch { return blankExchangePlan(); }
}
