import type { AvailabilityStatus, UploadedImage } from "@workbuddy/shared";

// One chat, seen from MY side (GET /conversations, GET /conversations/:id).
export interface Conversation {
  _id: string;
  me: "customer" | "worker"; // which side I am in this chat
  other: {
    name: string;
    photoUrl?: string;
    workerId: string | null; // the worker's public profile (only when I'm the customer)
    availability?: AvailabilityStatus;
  };
  lastMessage?: {
    text?: string;
    hasImage: boolean;
    senderId: string;
    at: string;
  };
  lastActivityAt: string;
  unread: number; // MY unread messages in this chat
}

// One message (REST answer and the live "message" event).
export interface ChatMessage {
  _id: string;
  conversationId: string;
  senderId: string;
  text?: string;
  image?: UploadedImage;
  readAt?: string; // set when the other person has seen it (✓✓)
  createdAt: string;
}

// GET /conversations/:id/messages — 30 at a time, oldest first.
export interface MessagePage {
  items: ChatMessage[];
  hasMore: boolean;
}

// The live "read" event: `readerId` opened the chat at `readAt`.
export interface ReadEvent {
  conversationId: string;
  readerId: string;
  readAt: string;
}
