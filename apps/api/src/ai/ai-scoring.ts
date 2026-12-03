import { AI_SCORE_WEIGHTS as W, type DistanceLabel } from '@workbuddy/shared';
import type { Types } from 'mongoose';

// ---------------------------------------------------------------------------
// Step 2 of the AI Assistant: RANK real workers with our own rules (not the AI).
// Pure functions (no database) → easy to test and to explain in the viva.
// ---------------------------------------------------------------------------

export interface Candidate {
  _id: Types.ObjectId;
  district: string;
  pincode: string;
  skills: string[];
  description: string;
  otherService?: string;
  experienceYears: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
}

export interface Place {
  district?: string;
  pincode?: string;
}

// How near is the worker? From PIN codes and districts only (no maps).
export function distanceLabel(worker: Place & { pincode: string }, place: Place): DistanceLabel | null {
  const pin = place.pincode;
  if (pin) {
    if (worker.pincode === pin) return 'same_pin';
    if (worker.pincode.slice(0, 4) === pin.slice(0, 4)) return 'nearby';
    if (worker.pincode.slice(0, 3) === pin.slice(0, 3)) return 'same_area';
  }
  if (place.district && worker.district === place.district) return 'same_district';
  return null;
}

// Location points (max 25). With only a district, "same district" is the best possible match.
export function locationPoints(label: DistanceLabel, place: Place): number {
  if (!place.pincode) return W.location;
  const share: Record<DistanceLabel, number> = {
    same_pin: 1,
    nearby: 0.85,
    same_area: 0.7,
    same_district: 0.5,
  };
  return W.location * share[label];
}

// ---- Availability on the asked day (time) ----

export interface DaySlot {
  _id: Types.ObjectId;
  date: string;
  startTime: string;
  endTime: string;
  status: 'open' | 'booked';
  startAt: Date;
}

// An accepted / in-progress job on that day (may have no time).
export interface DayJob {
  startTime?: string;
  endTime?: string;
}

// exact   = a free slot at the asked time (or any free slot when no time was asked)
// sameDay = a free slot that day, but at another time
// none    = status "Available" but no slots added for that day
export type SlotFit = 'exact' | 'sameDay' | 'none';

export interface DayCheck {
  excluded: boolean; // already booked at that time → not recommended
  fit: SlotFit;
  freeSlot?: DaySlot;
}

export const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

// Your rule: workers with a free slot that day come first; booked at that day/time → left out.
export function checkDay(slots: DaySlot[], jobs: DayJob[], time: string | undefined, now: Date): DayCheck {
  const open = slots
    .filter((s) => s.status === 'open' && s.startAt > now)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  // Busy times: booked slots + accepted jobs (a job with only a start time counts as 1 hour).
  const busy: [number, number][] = [
    ...slots
      .filter((s) => s.status === 'booked')
      .map((s): [number, number] => [toMinutes(s.startTime), toMinutes(s.endTime)]),
    ...jobs
      .filter((j) => j.startTime)
      .map((j): [number, number] => {
        const start = toMinutes(j.startTime ?? '00:00');
        return [start, j.endTime ? toMinutes(j.endTime) : start + 60];
      }),
  ];

  if (time) {
    const t = toMinutes(time);
    if (busy.some(([s, e]) => s <= t && t < e)) return { excluded: true, fit: 'none' };
    const atTime = open.find((s) => toMinutes(s.startTime) <= t && t < toMinutes(s.endTime));
    if (atTime) return { excluded: false, fit: 'exact', freeSlot: atTime };
    if (open[0]) return { excluded: false, fit: 'sameDay', freeSlot: open[0] };
    return { excluded: false, fit: 'none' };
  }

  if (open[0]) return { excluded: false, fit: 'exact', freeSlot: open[0] };
  // Has bookings that day and no free slot left → fully booked.
  if (busy.length > 0) return { excluded: true, fit: 'none' };
  return { excluded: false, fit: 'none' };
}

const AVAILABILITY_SHARE: Record<SlotFit, number> = { exact: 1, sameDay: 0.7, none: 0.5 };

// Does the worker mention the asked skill? ("fan repair" → any word of 3+ letters)
export function skillMatches(worker: Candidate, skill: string | undefined): boolean {
  if (!skill) return false;
  const text = [...worker.skills, worker.description, worker.otherService ?? '']
    .join(' ')
    .toLowerCase();
  return skill
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3)
    .some((w) => text.includes(w));
}

// The score (0–100) with your approved weights:
// rating 30 · location 25 · availability 20 · experience 15 · completed jobs 10 (+10 skill bonus, max 100).
// A worker with no reviews yet gets a neutral 12/30 for rating — never a made-up rating.
export function scoreWorker(input: {
  worker: Candidate;
  label: DistanceLabel;
  place: Place;
  fit: SlotFit;
  skill?: string;
}): number {
  const { worker, label, place, fit, skill } = input;
  const rating =
    worker.ratingCount > 0 ? (Math.min(Math.max(worker.ratingAvg, 0), 5) / 5) * W.rating : 12;
  const total =
    rating +
    locationPoints(label, place) +
    W.availability * AVAILABILITY_SHARE[fit] +
    Math.min(Math.max(worker.experienceYears, 0), 15) * (W.experience / 15) +
    Math.min(Math.max(worker.completedJobs, 0), 20) * (W.completedJobs / 20) +
    (skillMatches(worker, skill) ? W.skillBonus : 0);
  return Math.min(100, Math.round(total));
}
