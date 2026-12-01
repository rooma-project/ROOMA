import { FIRST_DATE, LAST_DATE, rangeAllowed, validCalendarInterval, dateAllowed, type CalendarRange, type CalendarInterval } from './calendarDate';
import { stayNights } from './exchangePlan';

export type RentalDraft = { dates: CalendarRange; blocked: CalendarInterval[]; viewing: { date: string; time: string; mode: 'online' | 'inPerson' }; application: boolean };
export const rentalKey = (roomId: number) => `rooma:rental-draft:v1:${roomId}`;
export const emptyRentalDraft = (): RentalDraft => ({ dates: { start: '', end: '' }, blocked: [], viewing: { date: '', time: '', mode: 'online' }, application: false });
export const viewingTimes = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
export function validStay(draft: RentalDraft, min = FIRST_DATE): boolean { return rangeAllowed(draft.dates, min, LAST_DATE, draft.blocked, false); }
export function validViewing(v: RentalDraft['viewing'], min = FIRST_DATE): boolean { return dateAllowed(v.date, min, LAST_DATE) && viewingTimes.includes(v.time) && ['online', 'inPerson'].includes(v.mode); }
export function rentalCost(draft: RentalDraft, rent: number, utilities: number, deposit: number) {
  if (!validStay(draft) || ![rent, utilities, deposit].every(n => Number.isFinite(n) && n >= 0)) return null;
  const nights = stayNights(draft.dates)!;
  const rentCost = rent * nights / 30;
  const bills = utilities * nights / 30;
  const stay = rentCost + bills;
  const total = stay + deposit;
  return Number.isFinite(total) ? { nights, rent: rentCost, bills, stay, deposit, total } : null;
}
export function readRentalDraft(raw: string): RentalDraft {
  const blank = emptyRentalDraft();
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return blank;
    const x = data as Partial<RentalDraft>;
    const blocked = Array.isArray(x.blocked) ? x.blocked.filter(b => b && typeof b.start === 'string' && typeof b.end === 'string' && validCalendarInterval(b) && b.start >= FIRST_DATE && b.end <= LAST_DATE).slice(0, 30).map(b => ({start:b.start,end:b.end})) : [];
    const dates = x.dates && typeof x.dates.start === 'string' && typeof x.dates.end === 'string' && rangeAllowed(x.dates,FIRST_DATE,LAST_DATE,blocked,false) ? {start:x.dates.start,end:x.dates.end} : blank.dates;
    const viewing = x.viewing && typeof x.viewing.date === 'string' && typeof x.viewing.time === 'string' && validViewing(x.viewing) ? {date:x.viewing.date,time:x.viewing.time,mode:x.viewing.mode} : blank.viewing;
    return { dates, blocked, viewing, application: x.application === true && !!dates.end };
  } catch { return blank; }
}
