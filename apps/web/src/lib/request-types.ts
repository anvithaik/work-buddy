import type {
  AvailabilityStatus,
  RequestAction,
  RequestActor,
  RequestStatus,
  SlotStatus,
  UploadedImage,
} from "@workbuddy/shared";
import type { Category } from "./worker-types";

// One worker time slot (dates/times are Indian time, exactly as the worker typed them).
export interface Slot {
  _id: string;
  date: string; // "2026-12-10"
  startTime: string; // "09:00"
  endTime: string; // "12:00"
  startAt: string;
  endAt: string;
  status: SlotStatus;
  bookedRequestId?: string;
}

// GET /availability
export interface MyAvailability {
  status: AvailabilityStatus;
  slots: Slot[];
}

// When the work should happen: a slot (start + end) or a preferred date (+ optional time).
export interface Schedule {
  date: string;
  startTime?: string;
  endTime?: string;
}

export interface HistoryEntry {
  status: RequestStatus;
  at: string;
  actor: "customer" | "worker" | "system";
  reason?: string;
}

// A service request as the API returns it, from the viewer's side.
// Phone numbers are present only after the worker accepted.
export interface ServiceRequest {
  _id: string;
  status: RequestStatus;
  actor: RequestActor; // which side is looking
  actions: RequestAction[]; // buttons this side may press now
  category: Category | null;
  description: string;
  address: string;
  district: string;
  pincode: string;
  schedule: Schedule;
  startAt: string;
  reason?: string; // "slot_taken" = rejected automatically
  history: HistoryEntry[];
  createdAt: string;
  updatedAt: string;
  customer: { _id: string | null; name: string; phone?: string };
  worker: {
    _id: string | null;
    name: string;
    profilePhoto?: UploadedImage;
    phone?: string;
  };
}
