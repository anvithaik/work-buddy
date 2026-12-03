import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  REPORT_ACTIONS,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  type ReportAction,
  type ReportReason,
  type ReportStatus,
  type ReportTarget,
} from '@workbuddy/shared';
import { HydratedDocument, Types } from 'mongoose';

// What the admin decided, and why.
@Schema({ _id: false })
export class Resolution {
  @Prop({ type: String, enum: REPORT_ACTIONS, required: true })
  action: ReportAction;

  @Prop({ type: String, required: true })
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  by: Types.ObjectId;

  @Prop({ type: Date, required: true })
  at: Date;
}
const ResolutionSchema = SchemaFactory.createForClass(Resolution);

// One complaint sent to the admin.
@Schema({ timestamps: true })
export class Report {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  reporterId: Types.ObjectId;

  @Prop({ type: String, enum: REPORT_TARGETS, required: true })
  targetType: ReportTarget;

  // "worker:<id>", "customer:<id>" or "review:<id>" — used to stop duplicate open reports.
  @Prop({ type: String, required: true })
  targetKey: string;

  // The account the complaint is about (the one the admin may suspend).
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  reportedUserId: Types.ObjectId;

  // Context, depending on targetType.
  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile' })
  workerId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ServiceRequest' })
  requestId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Review' })
  reviewId?: Types.ObjectId;

  @Prop({ type: String, enum: REPORT_REASONS, required: true })
  reason: ReportReason;

  @Prop({ type: String, required: true, trim: true })
  details: string;

  @Prop({ type: String, enum: REPORT_STATUSES, default: 'open', index: true })
  status: ReportStatus;

  @Prop({ type: ResolutionSchema })
  resolution?: Resolution;
}

export type ReportDocument = HydratedDocument<Report>;
export const ReportSchema = SchemaFactory.createForClass(Report);
// One OPEN report per person per target: the database refuses a second one
// (partial index = the rule applies only while status is "open").
ReportSchema.index(
  { reporterId: 1, targetKey: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } },
);
