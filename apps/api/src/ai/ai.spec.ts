import { addDays, aiMessageSchema, AI_LIMITS } from '@workbuddy/shared';
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AiRateLimiter } from './ai-rate-limit.js';
import { allBookedText, askFor, foundText } from './ai-replies.js';
import {
  checkDay,
  distanceLabel,
  scoreWorker,
  skillMatches,
  type Candidate,
  type DaySlot,
} from './ai-scoring.js';
import { cleanGeminiAnswer, mergeState, missingFields, searchKey } from './ai-understanding.js';

const today = '2026-12-03';
const opts = { categorySlugs: new Set(['electrician', 'plumber']), today };

describe('cleanGeminiAnswer — every AI value is checked', () => {
  it('keeps correct values', () => {
    const a = cleanGeminiAnswer(
      {
        language: 'ml',
        category: 'electrician',
        skill: 'fan repair',
        district: 'ernakulam',
        pincode: '682 001',
        date: '2026-12-04',
        time: '17:00',
        notes: 'Ceiling fan is not working in the bedroom.',
        reply: 'ശരി',
      },
      opts,
    );
    expect(a.language).toBe('ml');
    expect(a.fields).toMatchObject({
      category: 'electrician',
      district: 'ernakulam',
      pincode: '682001',
      date: '2026-12-04',
      time: '17:00',
    });
    expect(a.dropped).toBe(false);
  });

  it('drops unknown categories, wrong districts, bad PINs, dates outside 30 days and bad times', () => {
    const a = cleanGeminiAnswer(
      {
        language: 'en',
        category: 'astronaut',
        district: 'chennai',
        pincode: '560001', // Bengaluru, not Kerala
        date: addDays(today, 31),
        time: '25:00',
        reply: 'Searching…',
      },
      opts,
    );
    expect(a.fields).toEqual({
      category: undefined,
      skill: undefined,
      district: undefined,
      pincode: undefined,
      date: undefined,
      time: undefined,
      notes: undefined,
    });
    expect(a.dropped).toBe(true);
  });

  it('a past date is dropped; a broken answer does not crash', () => {
    expect(cleanGeminiAnswer({ date: '2026-12-02' }, opts).fields.date).toBeUndefined();
    const broken = cleanGeminiAnswer('not json at all', opts);
    expect(broken.reply).toBe('');
    expect(broken.language).toBe('en');
  });
});

describe('conversation state', () => {
  it('keeps what was known, adds what is new', () => {
    const s = mergeState({ category: 'plumber', district: 'kollam' }, { date: '2026-12-05' });
    expect(s).toMatchObject({ category: 'plumber', district: 'kollam', date: '2026-12-05' });
  });

  it('forgets the old skill when the service changes', () => {
    const s = mergeState({ category: 'plumber', skill: 'tap leak' }, { category: 'electrician' });
    expect(s.skill).toBeUndefined();
  });

  it('needs service + place (district OR PIN) + date before searching', () => {
    expect(missingFields({})).toEqual(['category', 'place', 'date']);
    expect(missingFields({ category: 'plumber', pincode: '682001' })).toEqual(['date']);
    expect(
      missingFields({ category: 'plumber', district: 'kollam', date: '2026-12-05' }),
    ).toEqual([]);
  });

  it('the same request gives the same search key', () => {
    const s = { category: 'plumber', district: 'kollam', date: '2026-12-05' };
    expect(searchKey(s)).toBe(searchKey({ ...s, notes: 'other words' }));
    expect(searchKey(s)).not.toBe(searchKey({ ...s, date: '2026-12-06' }));
  });
});

const worker = (over: Partial<Candidate> = {}): Candidate => ({
  _id: new Types.ObjectId(),
  district: 'ernakulam',
  pincode: '682001',
  skills: ['Fan repair', 'Wiring'],
  description: 'House wiring and repairs',
  experienceYears: 5,
  ratingAvg: 4.5,
  ratingCount: 10,
  completedJobs: 10,
  ...over,
});

describe('distance labels (PIN / district, no km)', () => {
  const place = { district: 'ernakulam', pincode: '682001' };
  it('labels by how much of the PIN code matches', () => {
    expect(distanceLabel(worker(), place)).toBe('same_pin');
    expect(distanceLabel(worker({ pincode: '682005' }), place)).toBe('nearby');
    expect(distanceLabel(worker({ pincode: '682301' }), place)).toBe('same_area');
    expect(distanceLabel(worker({ pincode: '686001' }), place)).toBe('same_district');
    expect(distanceLabel(worker({ pincode: '695001', district: 'thiruvananthapuram' }), place)).toBeNull();
  });
});

describe('scoreWorker — weights 30/25/20/15/10 (+10 skill)', () => {
  it('a perfect worker gets 100, never more', () => {
    const best = worker({ ratingAvg: 5, experienceYears: 30, completedJobs: 99 });
    const place = { pincode: '682001' };
    expect(scoreWorker({ worker: best, label: 'same_pin', place, fit: 'exact' })).toBe(100);
    expect(
      scoreWorker({ worker: best, label: 'same_pin', place, fit: 'exact', skill: 'fan' }),
    ).toBe(100);
  });

  it('nearer, free and skilled workers score higher', () => {
    const w = worker({ ratingAvg: 4, experienceYears: 3, completedJobs: 2 });
    const place = { pincode: '682001' };
    const near = scoreWorker({ worker: w, label: 'same_pin', place, fit: 'exact' });
    const far = scoreWorker({ worker: w, label: 'same_district', place, fit: 'exact' });
    const noSlot = scoreWorker({ worker: w, label: 'same_pin', place, fit: 'none' });
    const skilled = scoreWorker({ worker: w, label: 'same_pin', place, fit: 'exact', skill: 'fan repair' });
    expect(near).toBeGreaterThan(far);
    expect(near).toBeGreaterThan(noSlot);
    expect(skilled).toBe(near + 10);
  });

  it('a new worker (no reviews) gets a neutral rating score, not a fake rating', () => {
    const fresh = worker({ ratingAvg: 0, ratingCount: 0, experienceYears: 0, completedJobs: 0 });
    // 12 (neutral rating) + 25 (district only) + 10 (no slot) = 47
    expect(
      scoreWorker({ worker: fresh, label: 'same_district', place: { district: 'ernakulam' }, fit: 'none' }),
    ).toBe(47);
  });

  it('matches the skill by words', () => {
    expect(skillMatches(worker(), 'ceiling fan')).toBe(true);
    expect(skillMatches(worker(), 'AC gas filling')).toBe(false);
    expect(skillMatches(worker(), undefined)).toBe(false);
  });
});

describe('checkDay — your availability rules', () => {
  const now = new Date('2026-12-03T00:00:00+05:30');
  const slot = (start: string, end: string, status: 'open' | 'booked' = 'open'): DaySlot => ({
    _id: new Types.ObjectId(),
    date: '2026-12-04',
    startTime: start,
    endTime: end,
    status,
    startAt: new Date(`2026-12-04T${start}:00+05:30`),
  });

  it('a free slot at the asked time = best fit', () => {
    const r = checkDay([slot('09:00', '12:00')], [], '10:00', now);
    expect(r).toMatchObject({ excluded: false, fit: 'exact' });
    expect(r.freeSlot?.startTime).toBe('09:00');
  });

  it('booked at the asked time → left out', () => {
    expect(checkDay([slot('09:00', '12:00', 'booked')], [], '10:00', now).excluded).toBe(true);
    expect(checkDay([], [{ startTime: '10:30' }], '11:00', now).excluded).toBe(true);
  });

  it('free at another time that day = lower fit; no slots at all = still shown', () => {
    expect(checkDay([slot('14:00', '16:00')], [], '10:00', now).fit).toBe('sameDay');
    expect(checkDay([], [], '10:00', now)).toEqual({ excluded: false, fit: 'none' });
  });

  it('no time asked: fully booked day → left out', () => {
    expect(checkDay([slot('09:00', '12:00', 'booked')], [], undefined, now).excluded).toBe(true);
    expect(checkDay([slot('09:00', '12:00')], [], undefined, now).fit).toBe('exact');
  });
});

describe('fixed replies (never written by the AI)', () => {
  it('describes results from real numbers', () => {
    const text = foundText({
      lang: 'en',
      count: 3,
      category: 'Electrician',
      place: 'Ernakulam',
      date: '2026-12-04',
    });
    expect(text).toContain('3 available workers');
    expect(text).toContain('Ernakulam');
  });

  it('suggests another day when everyone is booked', () => {
    const text = allBookedText({
      lang: 'en',
      category: 'Plumber',
      place: 'Kollam',
      date: '2026-12-04',
      suggest: '2026-12-05',
    });
    expect(text).toContain('5 December');
  });

  it('has Malayalam follow-up questions', () => {
    expect(askFor('place', 'ml')).toContain('PIN');
  });
});

describe('limits', () => {
  it('allows 10 messages a minute per user, then blocks until the minute passes', () => {
    const limiter = new AiRateLimiter();
    const t = 1_000_000;
    for (let i = 0; i < AI_LIMITS.perMinute; i++) expect(limiter.take('u1', t + i)).toBe(true);
    expect(limiter.take('u1', t + 100)).toBe(false);
    expect(limiter.take('u2', t + 100)).toBe(true); // other users are not affected
    expect(limiter.take('u1', t + 60_001)).toBe(true);
  });

  it('a message must be 1–500 characters', () => {
    expect(aiMessageSchema.safeParse({ text: '  ' }).success).toBe(false);
    expect(aiMessageSchema.safeParse({ text: 'a'.repeat(501) }).success).toBe(false);
    expect(aiMessageSchema.parse({ text: 'Need a plumber' }).locale).toBe('en');
  });
});
