import type { AvailabilityStatus } from '@workbuddy/shared';
import type { Types } from 'mongoose';
import type { LastMessage } from './schemas/conversation.schema.js';
import type { MessageDocument } from './schemas/message.schema.js';

export type ChatSide = 'customer' | 'worker';

// A conversation as it comes out of MongoDB with its links filled in ("populated").
export interface PopulatedConversation {
  _id: Types.ObjectId;
  customerId: { _id: Types.ObjectId; name: string; photoUrl?: string } | null;
  workerUserId: { _id: Types.ObjectId; name: string } | null;
  workerId: {
    _id: Types.ObjectId;
    profilePhoto?: { url: string; publicId: string };
    availabilityStatus?: AvailabilityStatus;
  } | null;
  lastMessage?: LastMessage;
  lastActivityAt: Date;
  unreadCustomer: number;
  unreadWorker: number;
}

export const CONVERSATION_POPULATE = [
  { path: 'customerId', select: 'name photoUrl' },
  { path: 'workerUserId', select: 'name' },
  { path: 'workerId', select: 'profilePhoto availabilityStatus' },
];

// Which side of this chat is the user on? null = not in this chat → not allowed to see it.
export function sideOf(
  c: { customerId: { _id: Types.ObjectId } | Types.ObjectId | null; workerUserId: { _id: Types.ObjectId } | Types.ObjectId | null },
  userId: Types.ObjectId,
): ChatSide | null {
  const idOf = (v: { _id: Types.ObjectId } | Types.ObjectId | null) => (v && '_id' in v ? v._id : v);
  if (idOf(c.customerId)?.equals(userId)) return 'customer';
  if (idOf(c.workerUserId)?.equals(userId)) return 'worker';
  return null;
}

// What the browser gets for one chat, from one side's point of view:
// "other" = the person I'm talking to; "unread" = MY unread count.
export function toConversationView(c: PopulatedConversation, me: ChatSide) {
  const other =
    me === 'customer'
      ? {
          name: c.workerUserId?.name ?? '',
          photoUrl: c.workerId?.profilePhoto?.url,
          workerId: c.workerId?._id ?? null, // link to the public profile
          availability: c.workerId?.availabilityStatus,
        }
      : { name: c.customerId?.name ?? '', photoUrl: c.customerId?.photoUrl, workerId: null, availability: undefined };
  return {
    _id: c._id,
    me,
    other,
    lastMessage: c.lastMessage,
    lastActivityAt: c.lastActivityAt,
    unread: me === 'customer' ? c.unreadCustomer : c.unreadWorker,
  };
}
export type ConversationView = ReturnType<typeof toConversationView>;

export function toMessageView(m: MessageDocument) {
  return {
    _id: m._id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    text: m.text,
    image: m.image,
    readAt: m.readAt,
    createdAt: m.get('createdAt') as Date,
  };
}
export type MessageView = ReturnType<typeof toMessageView>;
