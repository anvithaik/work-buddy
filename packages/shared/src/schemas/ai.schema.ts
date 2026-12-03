import { z } from 'zod';
import { LOCALES } from '../constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

// ---------------- AI Assistant (Phase 8, your decisions) ----------------
// Logged-in users only · Malayalam + English · text or voice · history saved in the database.
// The AI only UNDERSTANDS the request; our own code finds and ranks REAL workers.

export const AI_LIMITS = {
  textMax: 500, // one message
  chatsPerUser: 20, // older chats are deleted automatically
  messagesPerChat: 60, // then "please start a new chat"
  perMinute: 10, // messages per user per minute (protects the Gemini quota)
  topWorkers: 5, // recommendations shown
  historyForAi: 12, // last messages Gemini sees
} as const;

// Recommendation score (0–100), the weights you approved.
// Skill bonus: +10 when the worker's skills/description mention the asked skill (max 100).
export const AI_SCORE_WEIGHTS = {
  rating: 30,
  location: 25,
  availability: 20,
  experience: 15, // 1 point per year, max 15 years
  completedJobs: 10, // 0.5 point per job, max 20 jobs
  skillBonus: 10,
} as const;

// How near the worker is — from PIN codes / districts (no maps, no km).
//   same_pin      → exactly the same PIN code
//   nearby        → first 4 digits of the PIN are the same
//   same_area     → first 3 digits (same postal area)
//   same_district → same district
export const DISTANCE_LABELS = ['same_pin', 'nearby', 'same_area', 'same_district'] as const;
export type DistanceLabel = (typeof DISTANCE_LABELS)[number];

// Body of POST /ai/message — no chatId = start a new chat.
export const aiMessageSchema = z.object({
  chatId: objectId.optional(),
  text: z
    .string()
    .trim()
    .min(1, 'Please type a message')
    .max(AI_LIMITS.textMax, `At most ${AI_LIMITS.textMax} characters`),
  locale: z.enum(LOCALES).default('en'),
});
export type AiMessageInput = z.infer<typeof aiMessageSchema>;
