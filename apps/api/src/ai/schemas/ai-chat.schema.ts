import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { DISTANCE_LABELS, LOCALES, type DistanceLabel, type Locale } from '@workbuddy/shared';
import { HydratedDocument, Types } from 'mongoose';

// What the assistant has understood so far in this chat (filled step by step).
// Required before searching: category + (district or pincode) + date. The rest is optional.
@Schema({ _id: false })
export class AiState {
  @Prop({ type: String }) category?: string; // category slug, e.g. "electrician"
  @Prop({ type: String }) skill?: string; // e.g. "fan repair"
  @Prop({ type: String }) district?: string; // district value, e.g. "ernakulam"
  @Prop({ type: String }) pincode?: string; // "682001"
  @Prop({ type: String }) date?: string; // "2026-12-10" (Indian date)
  @Prop({ type: String }) time?: string; // "10:00" (optional)
  @Prop({ type: String }) notes?: string; // short job description, used to pre-fill the request form
}
const AiStateSchema = SchemaFactory.createForClass(AiState);

// A worker's free slot that fits the asked date (and time, when given).
@Schema({ _id: false })
export class AiFreeSlot {
  @Prop({ type: Types.ObjectId, required: true }) slotId: Types.ObjectId;
  @Prop({ type: String, required: true }) date: string;
  @Prop({ type: String, required: true }) startTime: string;
  @Prop({ type: String, required: true }) endTime: string;
}
const AiFreeSlotSchema = SchemaFactory.createForClass(AiFreeSlot);

// One recommended worker. Only the id + why it ranked: the card (name, photo, rating…)
// is read FRESH from the database every time the chat is opened — never stored copies.
@Schema({ _id: false })
export class AiRecommendation {
  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile', required: true }) workerId: Types.ObjectId;
  @Prop({ type: Number, required: true }) score: number;
  @Prop({ type: String, enum: DISTANCE_LABELS, required: true }) distance: DistanceLabel;
  @Prop({ type: AiFreeSlotSchema }) freeSlot?: AiFreeSlot;
}
const AiRecommendationSchema = SchemaFactory.createForClass(AiRecommendation);

// The search that produced the recommendations (for the "Contact worker" pre-fill).
@Schema({ _id: false })
export class AiSearch {
  @Prop({ type: Types.ObjectId, ref: 'Category', required: true }) categoryId: Types.ObjectId;
  @Prop({ type: String, required: true }) date: string;
  @Prop({ type: String }) time?: string;
  @Prop({ type: String }) district?: string;
  @Prop({ type: String }) pincode?: string;
  @Prop({ type: String }) notes?: string;
}
const AiSearchSchema = SchemaFactory.createForClass(AiSearch);

@Schema()
export class AiMessage {
  @Prop({ type: String, enum: ['user', 'assistant'], required: true })
  role: 'user' | 'assistant';

  @Prop({ type: String, required: true })
  text: string;

  // Language of this message (used for the voice reply).
  @Prop({ type: String, enum: LOCALES, required: true })
  lang: Locale;

  @Prop({ type: [AiRecommendationSchema], default: undefined })
  workers?: AiRecommendation[];

  @Prop({ type: AiSearchSchema })
  search?: AiSearch;

  @Prop({ type: Date, required: true })
  at: Date;
}
const AiMessageSchema = SchemaFactory.createForClass(AiMessage);

// One conversation with the AI Assistant ("New chat" starts another one).
@Schema({ timestamps: true, collection: 'aichats' })
export class AiChat {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  // The first words of the first message, shown in the history list.
  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: [AiMessageSchema], default: [] })
  messages: Types.DocumentArray<AiMessage>;

  @Prop({ type: AiStateSchema, default: () => ({}) })
  state: AiState;

  // The last searched (category|place|date|time), so the same search is not repeated
  // when the user only says "thanks".
  @Prop({ type: String })
  lastSearchKey?: string;
}

export type AiChatDocument = HydratedDocument<AiChat>;
export const AiChatSchema = SchemaFactory.createForClass(AiChat);
// "My chats, newest first" — the history sidebar.
AiChatSchema.index({ userId: 1, updatedAt: -1 });
