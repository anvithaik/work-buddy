import { z } from 'zod';

// Indian mobile number: 10 digits starting with 6, 7, 8 or 9.
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

// Body of POST /auth/sync — sent right after a user registers with Firebase.
// Only 'customer' or 'worker' can be chosen here. 'admin' is NOT allowed:
// admins are created only by the server-side create-admin script.
export const syncUserSchema = z.object({
  role: z.enum(['customer', 'worker'], {
    message: 'Role must be customer or worker',
  }),
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters'),
  phone: z
    .string()
    .trim()
    .regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number')
    .optional(),
});

// TypeScript type generated from the schema — no need to write it twice.
export type SyncUserInput = z.infer<typeof syncUserSchema>;
