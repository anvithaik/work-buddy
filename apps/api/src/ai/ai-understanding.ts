import {
  addDays,
  KERALA_DISTRICTS,
  KERALA_PINCODE_REGEX,
  REQUEST_LIMITS,
  type Locale,
} from '@workbuddy/shared';
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Step 1 of the AI Assistant: UNDERSTAND the user's request with Gemini.
// Gemini only fills these fields; it never chooses or invents workers.
// Everything it returns is checked here — anything wrong is simply dropped.
// ---------------------------------------------------------------------------

// What the assistant knows so far (same fields as AiState in the chat schema).
export interface UnderstoodRequest {
  category?: string;
  skill?: string;
  district?: string;
  pincode?: string;
  date?: string;
  time?: string;
  notes?: string;
}

export interface CategoryOption {
  slug: string;
  name: { en: string; ml: string };
}

// The JSON shape Gemini must answer with (Gemini's "responseSchema" format).
export function geminiResponseSchema(categorySlugs: string[]): object {
  const text = (description: string) => ({ type: 'STRING', nullable: true, description });
  return {
    type: 'OBJECT',
    properties: {
      language: { type: 'STRING', enum: ['en', 'ml'] },
      category: { type: 'STRING', nullable: true, enum: categorySlugs },
      skill: text('the specific task in a few English words'),
      district: {
        type: 'STRING',
        nullable: true,
        enum: KERALA_DISTRICTS.map((d) => d.value),
      },
      pincode: text('6-digit Kerala PIN code'),
      date: text('YYYY-MM-DD'),
      time: text('HH:mm, 24-hour'),
      notes: text('short job description for the worker'),
      reply: { type: 'STRING' },
    },
    required: ['language', 'category', 'skill', 'district', 'pincode', 'date', 'time', 'notes', 'reply'],
    propertyOrdering: ['language', 'category', 'skill', 'district', 'pincode', 'date', 'time', 'notes', 'reply'],
  };
}

const WEEKDAY = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'UTC' });

// The instructions Gemini gets before the conversation.
export function buildSystemPrompt(input: {
  categories: CategoryOption[];
  state: UnderstoodRequest;
  today: string;
  locale: Locale;
  alreadySearched: boolean; // workers for exactly this request are already shown
}): string {
  const { categories, state, today, locale, alreadySearched } = input;
  const last = addDays(today, REQUEST_LIMITS.daysAhead);
  const day = (d: string) => `${d} (${WEEKDAY.format(new Date(`${d}T00:00:00Z`))})`;
  return [
    'You are "Work Buddy Assistant". You help people in Kerala, India find a skilled local worker on the Work Buddy app.',
    'Your ONLY job: understand what service the user needs, where and when, and ask short follow-up questions until these are known:',
    '  1. the service category, 2. the place (a Kerala district OR a 6-digit PIN code), 3. the date.',
    'Time and extra details are optional — do not insist on them.',
    '',
    `Today in India is ${day(today)}. Tomorrow is ${day(addDays(today, 1))}. Dates must be between ${today} and ${last}.`,
    '',
    'Service categories (answer with the slug):',
    ...categories.map((c) => `  ${c.slug} = ${c.name.en} / ${c.name.ml}`),
    '',
    'Kerala districts (answer with the value):',
    ...KERALA_DISTRICTS.map((d) => `  ${d.value} = ${d.en} / ${d.ml}`),
    '',
    `Already known in this chat: ${JSON.stringify(state)}`,
    ...(alreadySearched
      ? [
          'Workers for exactly this request were already shown above. If the user only chats or says thanks,',
          'reply briefly and do NOT say you are searching again. If they change the service, place, date or time, update it.',
        ]
      : []),
    '',
    'Rules:',
    '- Return the FULL updated request. Keep earlier values unless the user changes them. Use null when something is unknown.',
    '- Never guess what the user did not say. You may convert words to values: "tomorrow"/"നാളെ" → a date, "next Monday" → a date,',
    '  "morning"/"രാവിലെ" → 09:00, "afternoon"/"ഉച്ചയ്ക്ക്" → 14:00, "evening"/"വൈകുന്നേരം" → 17:00.',
    '- category: the closest slug for the need (e.g. "fan not working" → electrician, "pipe leak" → plumber). Use "other" only if nothing fits.',
    '- pincode: only a 6-digit Kerala PIN code the user wrote. A town name → its district.',
    '- notes: 1–2 sentences describing the job for the worker, in the user\'s language (at least 20 characters), or null.',
    `- language: "ml" when the user's latest message is Malayalam (script or Malayalam in English letters), otherwise "en". If unsure use "${locale}".`,
    '- reply: in that language, friendly, at most 2 short sentences.',
    '  If something required is missing, ask ONE question for it. If everything is known, say you are checking available workers.',
    '- NEVER name workers or promise availability, prices, ratings or distances. The app shows real workers from its database itself.',
    '- If the user asks something unrelated, politely say you can only help find workers for a service.',
  ].join('\n');
}

// What Gemini answered, loosely typed: every field may be missing or wrong.
const looseText = z.string().trim().nullish().catch(null);
const geminiAnswerSchema = z.object({
  language: z.enum(['en', 'ml']).catch('en'),
  category: looseText,
  skill: looseText,
  district: looseText,
  pincode: looseText,
  date: looseText,
  time: looseText,
  notes: looseText,
  reply: z.string().trim().catch(''),
});

export interface CleanAnswer {
  language: Locale;
  fields: UnderstoodRequest; // only the values that passed the checks
  reply: string;
  // Gemini gave a category/place/date/time that failed the checks (e.g. a date 2 months
  // away) → its reply may be wrong, so we ask again with our own question.
  dropped: boolean;
}

// Check every value Gemini gave. Unknown category/district, bad PIN, a date outside
// today…today+30, a wrong time format → dropped (as if Gemini said nothing).
export function cleanGeminiAnswer(
  raw: unknown,
  opts: { categorySlugs: Set<string>; today: string },
): CleanAnswer {
  // Not even an object (should not happen) → treat it as an empty answer.
  const parsed = geminiAnswerSchema.safeParse(raw);
  const a = parsed.success ? parsed.data : geminiAnswerSchema.parse({});
  const last = addDays(opts.today, REQUEST_LIMITS.daysAhead);
  const pin = a.pincode?.replace(/\s/g, '');
  const fields: UnderstoodRequest = {
    category: a.category && opts.categorySlugs.has(a.category) ? a.category : undefined,
    skill: a.skill ? a.skill.slice(0, 80) : undefined,
    district: KERALA_DISTRICTS.some((d) => d.value === a.district) ? (a.district ?? undefined) : undefined,
    pincode: pin && KERALA_PINCODE_REGEX.test(pin) ? pin : undefined,
    date:
      a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && a.date >= opts.today && a.date <= last
        ? a.date
        : undefined,
    time: a.time && /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) ? a.time : undefined,
    notes: a.notes ? a.notes.slice(0, REQUEST_LIMITS.descriptionMax) : undefined,
  };
  const dropped = (['category', 'district', 'pincode', 'date', 'time'] as const).some(
    (k) => !!a[k] && fields[k] === undefined,
  );
  return { language: a.language, fields, reply: a.reply.slice(0, 600), dropped };
}

// New knowledge on top of the old. A value Gemini left empty keeps the old one —
// except when the user switched to another service: then the old skill/notes no longer fit.
export function mergeState(old: UnderstoodRequest, next: UnderstoodRequest): UnderstoodRequest {
  const serviceChanged = !!next.category && !!old.category && next.category !== old.category;
  const keep = <K extends keyof UnderstoodRequest>(key: K) =>
    next[key] ?? (serviceChanged && (key === 'skill' || key === 'notes') ? undefined : old[key]);
  return {
    category: keep('category'),
    skill: keep('skill'),
    district: keep('district'),
    pincode: keep('pincode'),
    date: keep('date'),
    time: keep('time'),
    notes: keep('notes'),
  };
}

export type MissingField = 'category' | 'place' | 'date';

// What we still need before searching (your decision: service + place + date).
export function missingFields(s: UnderstoodRequest): MissingField[] {
  const missing: MissingField[] = [];
  if (!s.category) missing.push('category');
  if (!s.district && !s.pincode) missing.push('place');
  if (!s.date) missing.push('date');
  return missing;
}

// Same key = same search → don't search again (e.g. the user only says "thanks").
export function searchKey(s: UnderstoodRequest): string {
  return [s.category, s.skill, s.district, s.pincode, s.date, s.time].map((v) => v ?? '').join('|');
}
