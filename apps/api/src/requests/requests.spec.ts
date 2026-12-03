import {
  addDays,
  canDoRequestAction,
  createRequestSchema,
  createSlotSchema,
  isRealDate,
  istMoment,
  istToday,
  requestActionsFor,
} from '@workbuddy/shared';
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { actorOf, toRequestView, type PopulatedRequest } from './request-view.js';

describe('Indian-time helpers', () => {
  it('reads typed date + time as Indian time (UTC+05:30)', () => {
    expect(istMoment('2026-12-10', '09:00').toISOString()).toBe('2026-12-10T03:30:00.000Z');
  });

  it("gives India's date, which can differ from the UTC date", () => {
    // 20:00 UTC on 3 Dec = 01:30 on 4 Dec in India
    expect(istToday(new Date('2026-12-03T20:00:00Z'))).toBe('2026-12-04');
  });

  it('adds days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('rejects impossible dates', () => {
    expect(isRealDate('2026-02-31')).toBe(false);
    expect(isRealDate('2026-02-28')).toBe(true);
  });
});

describe('createSlotSchema', () => {
  it('accepts 09:00 → 12:00', () => {
    expect(createSlotSchema.safeParse({ date: '2026-12-10', startTime: '09:00', endTime: '12:00' }).success).toBe(true);
  });

  it('refuses a slot shorter than 30 minutes, or ending before it starts', () => {
    expect(createSlotSchema.safeParse({ date: '2026-12-10', startTime: '09:00', endTime: '09:20' }).success).toBe(false);
    expect(createSlotSchema.safeParse({ date: '2026-12-10', startTime: '12:00', endTime: '09:00' }).success).toBe(false);
  });

  it('refuses a bad time', () => {
    expect(createSlotSchema.safeParse({ date: '2026-12-10', startTime: '25:00', endTime: '26:00' }).success).toBe(false);
  });
});

describe('createRequestSchema', () => {
  const base = {
    workerId: '665f1c2a9b1e8a0012345678',
    categoryId: '665f1c2a9b1e8a0012345679',
    description: 'Kitchen tap is leaking and needs replacing.',
    address: 'House 12, MG Road, Kochi',
    district: 'ernakulam',
    pincode: '682001',
    phone: '9876543210',
  };

  it('accepts a slot, or a preferred date', () => {
    expect(createRequestSchema.safeParse({ ...base, slotId: '665f1c2a9b1e8a0012345670' }).success).toBe(true);
    expect(createRequestSchema.safeParse({ ...base, preferredDate: '2026-12-10' }).success).toBe(true);
    expect(createRequestSchema.safeParse({ ...base, preferredDate: '2026-12-10', preferredTime: '10:30' }).success).toBe(
      true,
    );
  });

  it('needs exactly one of slot / preferred date', () => {
    expect(createRequestSchema.safeParse(base).success).toBe(false);
    expect(
      createRequestSchema.safeParse({ ...base, slotId: '665f1c2a9b1e8a0012345670', preferredDate: '2026-12-10' }).success,
    ).toBe(false);
  });

  it('treats empty boxes as "not given"', () => {
    const r = createRequestSchema.parse({ ...base, slotId: '', preferredDate: '2026-12-10', preferredTime: '' });
    expect(r.slotId).toBeUndefined();
    expect(r.preferredTime).toBeUndefined();
  });

  it('needs a 20+ character description', () => {
    expect(createRequestSchema.safeParse({ ...base, preferredDate: '2026-12-10', description: 'Leak' }).success).toBe(
      false,
    );
  });
});

describe('request status rules', () => {
  it('worker: accept / reject only while pending', () => {
    expect(canDoRequestAction('accept', 'pending', 'worker')).toBe(true);
    expect(canDoRequestAction('accept', 'accepted', 'worker')).toBe(false);
    expect(canDoRequestAction('reject', 'pending', 'worker')).toBe(true);
  });

  it('customer can never accept, start or complete', () => {
    expect(canDoRequestAction('accept', 'pending', 'customer')).toBe(false);
    expect(canDoRequestAction('start', 'accepted', 'customer')).toBe(false);
    expect(canDoRequestAction('complete', 'in_progress', 'customer')).toBe(false);
  });

  it('cancel: customer while pending/accepted, worker only after accepting', () => {
    expect(canDoRequestAction('cancel', 'pending', 'customer')).toBe(true);
    expect(canDoRequestAction('cancel', 'accepted', 'customer')).toBe(true);
    expect(canDoRequestAction('cancel', 'pending', 'worker')).toBe(false);
    expect(canDoRequestAction('cancel', 'accepted', 'worker')).toBe(true);
    expect(canDoRequestAction('cancel', 'in_progress', 'customer')).toBe(false);
  });

  it('finished requests allow nothing', () => {
    for (const status of ['completed', 'rejected', 'cancelled', 'expired'] as const) {
      expect(requestActionsFor(status, 'worker')).toEqual([]);
      expect(requestActionsFor(status, 'customer')).toEqual([]);
    }
  });

  it('work goes accepted → in progress → completed', () => {
    expect(requestActionsFor('accepted', 'worker')).toEqual(['start', 'cancel']);
    expect(requestActionsFor('in_progress', 'worker')).toEqual(['complete']);
  });
});

describe('toRequestView (privacy)', () => {
  const customerId = new Types.ObjectId();
  const workerUserId = new Types.ObjectId();
  const request = (status: PopulatedRequest['status']): PopulatedRequest => ({
    _id: new Types.ObjectId(),
    customerId: { _id: customerId, name: 'Customer' },
    workerUserId: { _id: workerUserId, name: 'Worker' },
    workerId: { _id: new Types.ObjectId(), contactPhone: '9000000001' },
    categoryId: null,
    description: 'Fix the tap',
    address: 'Somewhere',
    district: 'ernakulam',
    pincode: '682001',
    customerPhone: '9000000002',
    schedule: { date: '2026-12-10' },
    startAt: new Date(),
    expiresAt: new Date(),
    status,
    history: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  it('hides BOTH phone numbers until the worker accepts', () => {
    for (const status of ['pending', 'rejected', 'cancelled', 'expired'] as const) {
      const view = toRequestView(request(status), 'customer');
      expect(view.worker.phone).toBeUndefined();
      expect(view.customer.phone).toBeUndefined();
    }
  });

  it('shows both phone numbers after accepting', () => {
    for (const status of ['accepted', 'in_progress', 'completed'] as const) {
      const view = toRequestView(request(status), 'worker');
      expect(view.worker.phone).toBe('9000000001');
      expect(view.customer.phone).toBe('9000000002');
    }
  });

  it('knows which side is looking, and nobody else', () => {
    const r = request('pending');
    expect(actorOf(r, customerId)).toBe('customer');
    expect(actorOf(r, workerUserId)).toBe('worker');
    expect(actorOf(r, new Types.ObjectId())).toBeNull();
  });
});
