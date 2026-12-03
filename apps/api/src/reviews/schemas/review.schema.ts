import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// One review = a customer's stars (+ optional comment) for ONE completed request.
@Schema({ timestamps: true })
export class Review {
  // unique → the database itself refuses a second review for the same request.
  @Prop({ type: Types.ObjectId, ref: 'ServiceRequest', required: true, unique: true })
  requestId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  customerId: Types.ObjectId;

  // The worker's PROFILE (public page) and their account (for notifications/reports).
  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile', required: true })
  workerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  workerUserId: Types.ObjectId;

  @Prop({ type: Number, required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ type: String, trim: true })
  comment?: string;

  // An admin hid it after a report → not shown and not counted in the rating.
  @Prop({ type: Boolean, default: false })
  hidden: boolean;
}

export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);
// Worker profile list: visible reviews of one worker, newest first.
ReviewSchema.index({ workerId: 1, hidden: 1, createdAt: -1 });
