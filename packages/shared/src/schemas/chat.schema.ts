import { z } from 'zod';
import { uploadedImageSchema } from './worker.schema.js';

// Limits for chat (used by the chat box AND the API).
export const CHAT_LIMITS = {
  textMax: 1000, // characters per message
  pageSize: 30, // messages loaded at a time ("Load older" fetches 30 more)
  notificationsShown: 20, // latest notifications in the bell
} as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

// Body of POST /conversations — a customer opens a chat from a worker's profile.
export const startChatSchema = z.object({ workerId: objectId });
export type StartChatInput = z.infer<typeof startChatSchema>;

// Body of POST /conversations/:id/messages — text, one photo, or both (never empty).
export const sendMessageSchema = z
  .object({
    text: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .max(CHAT_LIMITS.textMax, `A message can have at most ${CHAT_LIMITS.textMax} characters`)
        .optional(),
    ),
    image: uploadedImageSchema.optional(),
  })
  .refine((m) => m.text !== undefined || m.image !== undefined, {
    message: 'Write a message or add a photo',
    path: ['text'],
  });
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

// Query of GET /conversations/:id/messages — "before" = load the messages older than this one.
export const messagesQuerySchema = z.object({
  before: z.preprocess(blankToUndefined, objectId.optional()),
});
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;
