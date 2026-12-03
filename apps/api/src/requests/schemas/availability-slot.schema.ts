import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SLOT_STATUSES, type SlotStatus } from '@workbuddy/shared';
import { HydratedDocument, Types } from 'mongoose';

// One free time a worker offers, e.g. 10 Dec 2026, 09:00 → 12:00 (Indian time).
// date/startTime/endTime = exactly what the worker typed (shown back as-is);
// startAt/endAt = the same times as exact moments (for "is it past?", overlap checks, sorting).
@Schema({ timestamps: true })
export class AvailabilitySlot {
  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile', required: true })
  workerId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string; // "2026-12-10"

  @Prop({ type: String, required: true })
  startTime: string; // "09:00"

  @Prop({ type: String, required: true })
  endTime: string; // "12:00"

  @Prop({ type: Date, required: true })
  startAt: Date;

  @Prop({ type: Date, required: true })
  endAt: Date;

  // open → customers can choose it; booked → a request for it was ACCEPTED.
  @Prop({ type: String, enum: SLOT_STATUSES, default: 'open' })
  status: SlotStatus;

  @Prop({ type: Types.ObjectId, ref: 'ServiceRequest' })
  bookedRequestId?: Types.ObjectId;
}

export type AvailabilitySlotDocument = HydratedDocument<AvailabilitySlot>;
export const AvailabilitySlotSchema = SchemaFactory.createForClass(AvailabilitySlot);
// "This worker's slots, in time order" is the most common query.
AvailabilitySlotSchema.index({ workerId: 1, startAt: 1 });
