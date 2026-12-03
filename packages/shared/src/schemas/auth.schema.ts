import { z } from 'zod';

// Indian mobile number: 10 digits starting with 6, 7, 8 or 9.
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

// Limits shared by the backend schema and the frontend forms.
export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const PASSWORD_MIN = 8;

// Body of POST /auth/sync — sent right after a user registers with Firebase.
// There is NO role here: everyone starts as a customer. Becoming a worker is a
// separate step from the dashboard ("Become a worker"). Admins are created only by
// the server-side create-admin script. Unknown fields (like "role") are dropped by Zod.
export const syncUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(NAME_MIN, `Name must be at least ${NAME_MIN} characters`)
    .max(NAME_MAX, `Name must be at most ${NAME_MAX} characters`),
  phone: z
    .string()
    .trim()
    .regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number')
    .optional(),
});

// TypeScript type generated from the schema — no need to write it twice.
export type SyncUserInput = z.infer<typeof syncUserSchema>;
