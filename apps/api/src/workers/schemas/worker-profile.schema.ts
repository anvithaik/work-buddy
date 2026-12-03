import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  AVAILABILITY_STATUSES,
  KERALA_DISTRICTS,
  VERIFICATION_STATUSES,
  WORKER_LIMITS,
  type AvailabilityStatus,
  type VerificationStatus,
} from '@workbuddy/shared';
import { HydratedDocument, Types } from 'mongoose';

// A photo stored on Cloudinary: its web address + its id there (needed to delete it later).
@Schema({ _id: false })
export class Image {
  @Prop({ type: String, required: true })
  url: string;

  @Prop({ type: String, required: true })
  publicId: string;
}
const ImageSchema = SchemaFactory.createForClass(Image);

// The worker part of an account ("workerprofiles" collection).
// Created by the Worker Registration Form; the account gets the "worker" role
// only when an admin APPROVES it. Customers only ever see approved profiles.
@Schema({ timestamps: true })
export class WorkerProfile {
  // Whose profile this is. unique → one worker profile per account.
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  // 1–3 service categories (links to the categories collection).
  @Prop({ type: [{ type: Types.ObjectId, ref: 'Category' }], required: true })
  categories: Types.ObjectId[];

  // The service name typed by the worker when they chose "Other" (e.g. "Welding").
  @Prop({ type: String, trim: true })
  otherService?: string;

  @Prop({ type: [String], default: [] })
  skills: string[];

  @Prop({ type: Number, required: true, min: 0, max: WORKER_LIMITS.experienceMax })
  experienceYears: number;

  @Prop({ type: String, required: true, enum: KERALA_DISTRICTS.map((d) => d.value), index: true })
  district: string;

  @Prop({ type: String, required: true, index: true })
  pincode: string;

  @Prop({ type: String, required: true, trim: true })
  description: string;

  @Prop({ type: String, required: true })
  contactPhone: string;

  @Prop({ type: ImageSchema, required: true })
  profilePhoto: Image;

  @Prop({ type: [ImageSchema], default: [] })
  portfolio: Image[];

  // ---- Admin review ----
  @Prop({ type: String, enum: VERIFICATION_STATUSES, default: 'pending', index: true })
  verificationStatus: VerificationStatus;

  // Filled when rejected, so the worker knows what to fix.
  @Prop({ type: String })
  rejectionReason?: string;

  @Prop({ type: Date, default: () => new Date() })
  submittedAt: Date;

  @Prop({ type: Date })
  reviewedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId;

  // ---- Used in later phases (availability, reviews, requests) ----
  @Prop({ type: String, enum: AVAILABILITY_STATUSES, default: 'offline' })
  availabilityStatus: AvailabilityStatus;

  @Prop({ type: Number, default: 0 })
  ratingAvg: number;

  @Prop({ type: Number, default: 0 })
  ratingCount: number;

  @Prop({ type: Number, default: 0 })
  completedJobs: number;
}

export type WorkerProfileDocument = HydratedDocument<WorkerProfile>;
export const WorkerProfileSchema = SchemaFactory.createForClass(WorkerProfile);
