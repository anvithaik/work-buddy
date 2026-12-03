import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ _id: false })
export class ChatImage {
  @Prop({ type: String, required: true })
  url: string;

  @Prop({ type: String, required: true })
  publicId: string;
}
const ChatImageSchema = SchemaFactory.createForClass(ChatImage);

// One chat message: text, one photo, or both.
@Schema({ timestamps: true })
export class Message {
  @Prop({ type: Types.ObjectId, ref: 'Conversation', required: true })
  conversationId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  senderId: Types.ObjectId;

  @Prop({ type: String })
  text?: string;

  @Prop({ type: ChatImageSchema })
  image?: ChatImage;

  // When the OTHER person read it (✓✓). Empty = not read yet (✓).
  @Prop({ type: Date })
  readAt?: Date;
}

export type MessageDocument = HydratedDocument<Message>;
export const MessageSchema = SchemaFactory.createForClass(Message);
// "Messages of one chat, newest first" — used every time a chat is opened.
MessageSchema.index({ conversationId: 1, _id: -1 });
