import { IST_TIME_ZONE } from "@workbuddy/shared";
import type { Schedule } from "./request-types";

// Dates and times are stored as typed text in Indian time ("2026-12-10", "09:00"),
// so they are shown exactly as typed — no time-zone surprises on any computer.

const intlLocale = (locale: string) => (locale === "ml" ? "ml-IN" : "en-IN");

// "2026-12-10" → "Thu, 10 Dec 2026" / Malayalam equivalent.
export function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC", // the text is a calendar date, not a moment
  }).format(new Date(`${date}T00:00:00Z`));
}

// "14:30" → "2:30 pm".
export function formatTime(time: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(`1970-01-01T${time}:00Z`));
}

// "09:00"–"12:00" → "9:00 am – 12:00 pm"
export function formatTimeRange(start: string, end: string, locale: string) {
  return `${formatTime(start, locale)} – ${formatTime(end, locale)}`;
}

// A request's schedule in one line: "Thu, 10 Dec 2026 · 9:00 am – 12:00 pm".
export function formatSchedule(schedule: Schedule, locale: string): string {
  const date = formatDate(schedule.date, locale);
  if (schedule.startTime && schedule.endTime) {
    return `${date} · ${formatTimeRange(schedule.startTime, schedule.endTime, locale)}`;
  }
  if (schedule.startTime)
    return `${date} · ${formatTime(schedule.startTime, locale)}`;
  return date;
}

// An exact moment (e.g. a history entry) in Indian time: "3 Dec, 2:15 pm".
export function formatMoment(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: IST_TIME_ZONE,
  }).format(new Date(iso));
}
