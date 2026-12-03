import {
  PHONE_VISIBLE_STATUSES,
  requestActionsFor,
  type RequestActor,
  type RequestStatus,
} from '@workbuddy/shared';
import type { Types } from 'mongoose';
import type { HistoryEntry, Schedule } from './schemas/service-request.schema.js';

// A request as it comes out of MongoDB with its links filled in ("populated").
// A linked document can be null if it was deleted.
export interface PopulatedRequest {
  _id: Types.ObjectId;
  customerId: { _id: Types.ObjectId; name: string } | null;
  workerUserId: { _id: Types.ObjectId; name: string } | null;
  workerId: {
    _id: Types.ObjectId;
    profilePhoto?: { url: string; publicId: string };
    contactPhone?: string;
  } | null;
  categoryId: { _id: Types.ObjectId; slug: string; icon: string; name: { en: string; ml: string } } | null;
  description: string;
  address: string;
  district: string;
  pincode: string;
  customerPhone: string;
  schedule: Schedule;
  startAt: Date;
  expiresAt: Date;
  status: RequestStatus;
  reason?: string;
  history: HistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

// Fill-in for "populate" that the API asks MongoDB for (only the fields we show).
export const REQUEST_POPULATE = [
  { path: 'customerId', select: 'name' },
  { path: 'workerUserId', select: 'name' },
  { path: 'workerId', select: 'profilePhoto contactPhone' },
  { path: 'categoryId', select: 'slug icon name' },
];

// Is this user the customer or the worker of the request? (null = neither → not allowed to see it)
export function actorOf(request: PopulatedRequest, userId: Types.ObjectId): RequestActor | null {
  if (request.customerId?._id.equals(userId)) return 'customer';
  if (request.workerUserId?._id.equals(userId)) return 'worker';
  return null;
}

// What the API sends to the browser for one request, from one side's point of view.
// PRIVACY: both phone numbers are included ONLY after the worker accepted (your decision).
export function toRequestView(request: PopulatedRequest, actor: RequestActor) {
  const showPhones = PHONE_VISIBLE_STATUSES.includes(request.status);
  return {
    _id: request._id,
    status: request.status,
    actor, // which side is looking: "customer" or "worker"
    actions: requestActionsFor(request.status, actor), // buttons this side may press now
    category: request.categoryId,
    description: request.description,
    address: request.address,
    district: request.district,
    pincode: request.pincode,
    schedule: request.schedule,
    startAt: request.startAt,
    expiresAt: request.expiresAt,
    reason: request.reason,
    history: request.history,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    customer: {
      _id: request.customerId?._id ?? null,
      name: request.customerId?.name ?? '',
      phone: showPhones ? request.customerPhone : undefined,
    },
    worker: {
      _id: request.workerId?._id ?? null, // worker PROFILE id (for the public profile link)
      name: request.workerUserId?.name ?? '',
      profilePhoto: request.workerId?.profilePhoto,
      phone: showPhones ? request.workerId?.contactPhone : undefined,
    },
  };
}
export type RequestView = ReturnType<typeof toRequestView>;
