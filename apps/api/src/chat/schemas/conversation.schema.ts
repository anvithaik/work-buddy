import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// A short copy of the newest message, for the chat list ("Okay, I'll come at 10…").
@Schema({ _id: false })
export class LastMessage {
  @Prop({ type: String })
  text?: string;

  @Prop({ type: Boolean, default: false })
  hasImage: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  senderId: Types.ObjectId;

  @Prop({ type: Date, required: true })
  at: Date;
}
const LastMessageSchema = SchemaFactory.createForClass(LastMessage);

// One chat between ONE customer and ONE worker (your decision: one chat per pair).
@Schema({ timestamps: true })
export class Conversation {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  customerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile', required: true })
  workerId: Types.ObjectId;

  // The worker's account (so "my chats as a worker" is one simple query).
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  workerUserId: Types.ObjectId;

  @Prop({ type: LastMessageSchema })
  lastMessage?: LastMessage;

  // For sorting the chat list: newest activity first.
  @Prop({ type: Date, default: () => new Date() })
  lastActivityAt: Date;

  // Messages each side has not read yet (the 💬 badge).
  @Prop({ type: Number, default: 0 })
  unreadCustomer: number;

  @Prop({ type: Number, default: 0 })
  unreadWorker: number;
}

export type ConversationDocument = HydratedDocument<Conversation>;
export const ConversationSchema = SchemaFactory.createForClass(Conversation);
// The database itself refuses a second chat for the same customer + worker.
ConversationSchema.index({ customerId: 1, workerId: 1 }, { unique: true });
