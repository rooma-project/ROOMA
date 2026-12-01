// Date-only values are Gregorian ISO strings. UTC arithmetic avoids DST shifts.
export const FIRST_DATE = '1900-01-01';
export const LAST_DATE = '2100-12-31';
export function parseCalendarDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
export function dateKey(date: Date): string { return date.toISOString().slice(0, 10); }
export function localToday(date = new Date()): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function monthStart(value: string): string { return `${value.slice(0, 7)}-01`; }
export function shiftMonth(value: string, offset: number): string {
  const date = parseCalendarDate(monthStart(value))!;
  date.setUTCMonth(date.getUTCMonth()+offset);
  return dateKey(date);
}
export function calendarBounds(min?: string, max?: string) {
  const lower = min && parseCalendarDate(min) && min > FIRST_DATE ? min : FIRST_DATE;
  const upper = max && parseCalendarDate(max) && max < LAST_DATE ? max : LAST_DATE;
  return { lower, upper };
}
export function dateAllowed(value: string, lower: string, upper: string): boolean {
  return !!parseCalendarDate(value) && value >= lower && value <= upper;
}
export function clampDate(value: string, lower: string, upper: string): string {
  return value < lower ? lower : value > upper ? upper : value;
}
export function calendarDays(month: string, weekStart: number): (string | null)[] {
  const first = parseCalendarDate(monthStart(month))!;
  const offset = (first.getUTCDay() - weekStart + 7) % 7;
  const end = parseCalendarDate(shiftMonth(month, 1))!;
  end.setUTCDate(0);
  const count = end.getUTCDate();
  return Array.from({length: Math.ceil((offset + count)/7)*7}, (_, i) => {
    const day = i-offset+1;
    return day < 1 || day > count ? null : `${month.slice(0, 7)}-${String(day).padStart(2,'0')}`;
  });
}

// Inclusive date-only intervals: the first and last day are both unavailable.
export type CalendarInterval = { start: string; end: string };
export type CalendarRange = { start: string; end: string };
export function validCalendarInterval(interval: CalendarInterval): boolean {
  return !!parseCalendarDate(interval.start) && !!parseCalendarDate(interval.end) && interval.start <= interval.end;
}
export function isBlockedDay(day: string, blocked: readonly CalendarInterval[]): boolean {
  return blocked.some(b => validCalendarInterval(b) && b.start <= day && day <= b.end);
}
export function rangeIntersectsBlocked(start: string, end: string, blocked: readonly CalendarInterval[]): boolean {
  if (!validCalendarInterval({start, end})) return false;
  return blocked.some(b => validCalendarInterval(b) && b.start <= end && b.end >= start);
}
export function rangeAllowed(range: CalendarRange, lower: string, upper: string, blocked: readonly CalendarInterval[], allowSameDay = true): boolean {
  return dateAllowed(range.start, lower, upper) && dateAllowed(range.end, lower, upper) &&
    (allowSameDay ? range.start <= range.end : range.start < range.end) &&
    !rangeIntersectsBlocked(range.start, range.end, blocked);
}
