import { KERALA_DISTRICTS, type Locale } from '@workbuddy/shared';
import type { MissingField } from './ai-understanding.js';

// ---------------------------------------------------------------------------
// Fixed answers written by US, not by the AI. Results are always described by
// this code, from real database numbers — so the AI can never claim that a worker
// exists or is free when that is not true.
// ---------------------------------------------------------------------------

const intlLocale = (lang: Locale) => (lang === 'ml' ? 'ml-IN' : 'en-IN');

// "2026-12-10" → "Thursday, 10 December" / "വ്യാഴാഴ്‌ച, 10 ഡിസംബർ"
export function dateText(date: string, lang: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

// "17:00" → "5:00 pm"
export function timeText(time: string, lang: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  }).format(new Date(`1970-01-01T${time}:00Z`));
}

export function placeText(place: { district?: string; pincode?: string }, lang: Locale): string {
  const district = KERALA_DISTRICTS.find((d) => d.value === place.district);
  const name = district ? district[lang] : undefined;
  if (name && place.pincode) return `${name} (PIN ${place.pincode})`;
  return name ?? `PIN ${place.pincode ?? ''}`;
}

// Follow-up question when the AI could not give one (or a value had to be dropped).
export function askFor(field: MissingField, lang: Locale): string {
  const text: Record<MissingField, Record<Locale, string>> = {
    category: {
      en: 'What service do you need? For example: electrician, plumber or carpenter.',
      ml: 'ഏത് സേവനമാണ് വേണ്ടത്? ഉദാ: ഇലക്ട്രീഷ്യൻ, പ്ലംബർ, ആശാരി.',
    },
    place: {
      en: 'Where do you need the service? Please tell me your district or 6-digit PIN code.',
      ml: 'എവിടെയാണ് സേവനം വേണ്ടത്? നിങ്ങളുടെ ജില്ലയോ 6 അക്ക PIN കോഡോ പറയൂ.',
    },
    date: {
      en: 'Which day do you need the worker? (Today or within the next 30 days.)',
      ml: 'ഏത് ദിവസമാണ് തൊഴിലാളിയെ വേണ്ടത്? (ഇന്നു മുതൽ 30 ദിവസത്തിനുള്ളിൽ.)',
    },
  };
  return text[field][lang];
}

interface ResultInput {
  lang: Locale;
  count: number;
  category: string; // already translated
  place: string;
  date: string;
  time?: string;
}

export function foundText(r: ResultInput): string {
  const when = r.time ? `${dateText(r.date, r.lang)}, ${timeText(r.time, r.lang)}` : dateText(r.date, r.lang);
  if (r.lang === 'ml')
    return (
      `${r.place} ഭാഗത്ത് ${when} ലഭ്യമായ ${r.count} ${r.category} തൊഴിലാളികളെ കണ്ടെത്തി. ` +
      'റേറ്റിംഗ്, ദൂരം, ലഭ്യത, പരിചയം എന്നിവ നോക്കിയാണ് ക്രമം. പ്രൊഫൈൽ കാണാനും ചാറ്റ് ചെയ്യാനും വിളിക്കാനും താഴെയുള്ള ബട്ടണുകൾ ഉപയോഗിക്കൂ.'
    );
  return (
    `I found ${r.count} available ${r.count === 1 ? 'worker' : 'workers'} for ${r.category} near ${r.place} on ${when}. ` +
    'They are ranked by rating, distance, availability and experience. Use the buttons below to view a profile, chat, call or contact them.'
  );
}

// Nobody with status "Available" in that area.
export function noneInAreaText(r: Omit<ResultInput, 'count' | 'date' | 'time'>): string {
  if (r.lang === 'ml')
    return `ക്ഷമിക്കണം, ഇപ്പോൾ ${r.place} ഭാഗത്ത് ലഭ്യമായ ${r.category} തൊഴിലാളികൾ ഇല്ല. അടുത്തുള്ള മറ്റൊരു ജില്ലയോ PIN കോഡോ പറയൂ, അല്ലെങ്കിൽ പിന്നീട് വീണ്ടും ശ്രമിക്കൂ.`;
  return `Sorry, there is no available ${r.category} worker near ${r.place} right now. Try a nearby district or PIN code, or check again later.`;
}

// Workers exist, but all are booked at that day/time. `suggest` = a nearby day with a free slot.
export function allBookedText(r: Omit<ResultInput, 'count'> & { suggest?: string }): string {
  const when = r.time ? `${dateText(r.date, r.lang)}, ${timeText(r.time, r.lang)}` : dateText(r.date, r.lang);
  if (r.lang === 'ml')
    return r.suggest
      ? `${r.place} ഭാഗത്തെ ${r.category} തൊഴിലാളികൾ ${when} തിരക്കിലാണ്. ${dateText(r.suggest, r.lang)} ഒഴിവുള്ളവരുണ്ട് — ആ ദിവസം നോക്കട്ടെ?`
      : `${r.place} ഭാഗത്തെ ${r.category} തൊഴിലാളികൾ ${when} തിരക്കിലാണ്. ദയവായി മറ്റൊരു ദിവസം പറയൂ.`;
  return r.suggest
    ? `All ${r.category} workers near ${r.place} are booked on ${when}. Some have free time on ${dateText(r.suggest, r.lang)} — shall I check that day?`
    : `All ${r.category} workers near ${r.place} are booked on ${when}. Please try another day.`;
}
