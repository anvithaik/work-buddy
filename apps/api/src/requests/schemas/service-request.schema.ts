import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { REQUEST_STATUSES, type RequestStatus } from '@workbuddy/shared';
import { HydratedDocument, Types } from 'mongoose';

// When the work should happen, as the customer chose it (Indian time):
// a worker's slot → date + start + end; a preferred date → date (+ optional time).
@Schema({ _id: false })
export class Schedule {
  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: String })
  startTime?: string;

  @Prop({ type: String })
  endTime?: string;
}
const ScheduleSchema = SchemaFactory.createForClass(Schedule);

// One step in the request's life, for the status timeline on the detail page.
// actor "system" = done automatically (expired, or rejected because the slot went to someone else).
@Schema({ _id: false })
export class HistoryEntry {
  @Prop({ type: String, enum: REQUEST_STATUSES, required: true })
  status: RequestStatus;

  @Prop({ type: Date, required: true })
  at: Date;

  @Prop({ type: String, enum: ['customer', 'worker', 'system'], required: true })
  actor: 'customer' | 'worker' | 'system';

  @Prop({ type: String })
  reason?: string;
}
const HistoryEntrySchema = SchemaFactory.createForClass(HistoryEntry);

// A customer's request to one worker ("booking").
@Schema({ timestamps: true })
export class ServiceRequest {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  customerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile', required: true })
  workerId: Types.ObjectId;

  // The worker's account (copied here so "my incoming requests" is one simple query).
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  workerUserId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Category', required: true })
  categoryId: Types.ObjectId;

  @Prop({ type: String, required: true })
  description: string;

  @Prop({ type: String, required: true })
  address: string;

  @Prop({ type: String, required: true })
  district: string;

  @Prop({ type: String, required: true })
  pincode: string;

  // Shown to the worker only after accepting (your decision).
  @Prop({ type: String, required: true })
  customerPhone: string;

  @Prop({ type: Types.ObjectId, ref: 'AvailabilitySlot', index: true })
  slotId?: Types.ObjectId;

  @Prop({ type: ScheduleSchema, required: true })
  schedule: Schedule;

  // The schedule as an exact moment (for sorting).
  @Prop({ type: Date, required: true })
  startAt: Date;

  // A PENDING request after this moment becomes "expired" (your decision).
  // Slot → the slot's start time. Preferred date → that time, or the end of that day.
  @Prop({ type: Date, required: true })
  expiresAt: Date;

  @Prop({ type: String, enum: REQUEST_STATUSES, default: 'pending', index: true })
  status: RequestStatus;

  // Latest reject / cancel reason ("slot_taken" when rejected automatically).
  @Prop({ type: String })
  reason?: string;

  @Prop({ type: [HistoryEntrySchema], default: [] })
  history: HistoryEntry[];
}

export type ServiceRequestDocument = HydratedDocument<ServiceRequest>;
export const ServiceRequestSchema = SchemaFactory.createForClass(ServiceRequest);
