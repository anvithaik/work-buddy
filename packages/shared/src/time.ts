// Date + time helpers. Work Buddy is for Kerala, so every date and time a person
// types or sees is INDIAN time (IST = UTC+05:30, no daylight saving).
// We keep the typed text ("2026-12-10", "09:00") for showing it back exactly as typed,
// and an exact moment (Date) for comparing / sorting.

export const IST_OFFSET = '+05:30';
export const IST_TIME_ZONE = 'Asia/Kolkata';

// "2026-12-10"
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
// "09:00" … "23:59" (24-hour clock)
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

// Is "2026-02-31" a real calendar date? (the regex alone would accept it)
export function isRealDate(date: string): boolean {
  if (!DATE_REGEX.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

// "2026-12-10" + "09:00" (Indian time) → the exact moment.
export function istMoment(date: string, time = '00:00'): Date {
  return new Date(`${date}T${time}:00${IST_OFFSET}`);
}

// Today's date in India, e.g. "2026-12-03".
export function istToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST_TIME_ZONE }).format(now);
}

// "2026-12-10" + n days → "2026-12-15".
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// "09:30" → 570 (minutes since midnight).
export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
