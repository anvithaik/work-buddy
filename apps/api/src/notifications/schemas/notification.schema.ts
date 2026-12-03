import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { NOTIFICATION_TYPES, type NotificationType } from '@workbuddy/shared';
import { HydratedDocument, Types } from 'mongoose';

// One in-app notification for one user.
// We store the TYPE + data (not English text), so the frontend can show it in
// English or Malayalam. The bell that shows them live arrives in Phase 6.
@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: NOTIFICATION_TYPES, required: true })
  type: NotificationType;

  // Extra details, e.g. { reason: "Photo is not clear" } for a rejection.
  @Prop({ type: Object, default: {} })
  data: Record<string, string>;

  // Page to open when the notification is clicked.
  @Prop({ type: String })
  link?: string;

  @Prop({ type: Boolean, default: false })
  read: boolean;
}

export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
