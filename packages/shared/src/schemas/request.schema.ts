import { z } from 'zod';
import {
  AVAILABILITY_STATUSES,
  KERALA_DISTRICTS,
  KERALA_PINCODE_REGEX,
  type RequestStatus,
} from '../constants.js';
import { isRealDate, minutesOf, TIME_REGEX } from '../time.js';
import { INDIAN_MOBILE_REGEX } from './auth.schema.js';

// Limits for slots and service requests (used by the forms AND the API).
export const REQUEST_LIMITS = {
  daysAhead: 30, // slots / preferred dates: today … today + 30 days
  slotMinMinutes: 30, // a slot is at least 30 minutes long
  descriptionMin: 20,
  descriptionMax: 1000,
  addressMin: 10,
  addressMax: 300,
  reasonMin: 5,
  reasonMax: 300,
} as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const dateField = z.string().trim().refine(isRealDate, 'Choose a valid date');
const timeField = z.string().trim().regex(TIME_REGEX, 'Choose a valid time');
const districtValues = KERALA_DISTRICTS.map((d) => d.value) as [string, ...string[]];
const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

// ---------------- Worker availability ----------------

// Body of PATCH /workers/me/availability — Available / Busy / Offline.
export const updateAvailabilitySchema = z.object({
  status: z.enum(AVAILABILITY_STATUSES),
});
export type UpdateAvailabilityInput = z.infer<typeof updateAvailabilitySchema>;

// open = customers can pick it; booked = given to an accepted request.
export const SLOT_STATUSES = ['open', 'booked'] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

// Body of POST /availability/slots — e.g. 2026-12-10, 09:00 → 12:00 (Indian time).
// "Not in the past" and "at most 30 days ahead" depend on today → checked by the API.
export const createSlotSchema = z
  .object({ date: dateField, startTime: timeField, endTime: timeField })
  .refine((s) => minutesOf(s.endTime) - minutesOf(s.startTime) >= REQUEST_LIMITS.slotMinMinutes, {
    message: `End time must be at least ${REQUEST_LIMITS.slotMinMinutes} minutes after the start time`,
    path: ['endTime'],
  });
export type CreateSlotInput = z.infer<typeof createSlotSchema>;

// ---------------- Service requests ----------------

// Body of POST /requests — the "Request service" form.
// Either a worker's slot (slotId) OR a preferred date (+ optional time) — exactly one.
export const createRequestSchema = z
  .object({
    workerId: objectId,
    categoryId: objectId,
    description: z
      .string()
      .trim()
      .min(REQUEST_LIMITS.descriptionMin, `Describe the work in at least ${REQUEST_LIMITS.descriptionMin} characters`)
      .max(REQUEST_LIMITS.descriptionMax),
    address: z
      .string()
      .trim()
      .min(REQUEST_LIMITS.addressMin, `Address must be at least ${REQUEST_LIMITS.addressMin} characters`)
      .max(REQUEST_LIMITS.addressMax),
    district: z.enum(districtValues, 'Choose your district'),
    pincode: z.string().trim().regex(KERALA_PINCODE_REGEX, 'Enter a valid Kerala PIN code'),
    phone: z.string().trim().regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number'),
    slotId: z.preprocess(blankToUndefined, objectId.optional()),
    preferredDate: z.preprocess(blankToUndefined, dateField.optional()),
    preferredTime: z.preprocess(blankToUndefined, timeField.optional()),
  })
  .superRefine((r, ctx) => {
    if (!r.slotId && !r.preferredDate) {
      ctx.addIssue({ code: 'custom', path: ['preferredDate'], message: 'Choose a time slot or a preferred date' });
    }
    if (r.slotId && (r.preferredDate || r.preferredTime)) {
      ctx.addIssue({ code: 'custom', path: ['slotId'], message: 'Choose either a slot or a preferred date, not both' });
    }
  });
export type CreateRequestInput = z.infer<typeof createRequestSchema>;

// Body of PATCH /requests/:id/reject — the reason is optional.
export const rejectRequestSchema = z.object({
  reason: z.preprocess(blankToUndefined, z.string().trim().max(REQUEST_LIMITS.reasonMax).optional()),
});
export type RejectRequestInput = z.infer<typeof rejectRequestSchema>;

// Body of PATCH /requests/:id/cancel — the reason is required.
export const cancelRequestSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(REQUEST_LIMITS.reasonMin, `Reason must be at least ${REQUEST_LIMITS.reasonMin} characters`)
    .max(REQUEST_LIMITS.reasonMax),
});
export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;

// Tabs on "My requests" (customer) and "Requests" (worker).
export const REQUEST_TABS = ['pending', 'active', 'history'] as const;
export type RequestTab = (typeof REQUEST_TABS)[number];
export const REQUEST_TAB_STATUSES: Record<RequestTab, readonly RequestStatus[]> = {
  pending: ['pending'],
  active: ['accepted', 'in_progress'],
  history: ['completed', 'rejected', 'cancelled', 'expired'],
};

// Query of GET /requests/mine and GET /requests/incoming.
export const requestListSchema = z.object({
  tab: z.preprocess(blankToUndefined, z.enum(REQUEST_TABS).default('pending')),
});
export type RequestListQuery = z.infer<typeof requestListSchema>;

// ---------------- Who may change a request, and when ----------------

export type RequestActor = 'customer' | 'worker';
export const REQUEST_ACTIONS = ['accept', 'reject', 'start', 'complete', 'cancel'] as const;
export type RequestAction = (typeof REQUEST_ACTIONS)[number];

// For each button: the new status, and from which statuses each side may press it.
// The API enforces this; the web uses it to decide which buttons to show.
export const REQUEST_TRANSITIONS: Record<
  RequestAction,
  { to: RequestStatus; from: Partial<Record<RequestActor, readonly RequestStatus[]>> }
> = {
  accept: { to: 'accepted', from: { worker: ['pending'] } },
  reject: { to: 'rejected', from: { worker: ['pending'] } },
  start: { to: 'in_progress', from: { worker: ['accepted'] } },
  complete: { to: 'completed', from: { worker: ['in_progress'] } },
  cancel: { to: 'cancelled', from: { customer: ['pending', 'accepted'], worker: ['accepted'] } },
};

export function canDoRequestAction(action: RequestAction, status: RequestStatus, actor: RequestActor): boolean {
  return REQUEST_TRANSITIONS[action].from[actor]?.includes(status) ?? false;
}

export function requestActionsFor(status: RequestStatus, actor: RequestActor): RequestAction[] {
  return REQUEST_ACTIONS.filter((a) => canDoRequestAction(a, status, actor));
}

// Phone numbers are shown to both sides only in these statuses (your decision).
export const PHONE_VISIBLE_STATUSES: readonly RequestStatus[] = ['accepted', 'in_progress', 'completed'];
