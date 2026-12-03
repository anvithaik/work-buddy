import { z } from 'zod';

// Every environment variable the backend needs, with its rules.
// ConfigModule checks .env against this schema when the app starts.
// If something is missing or wrong, the app STOPS with a clear message
// instead of crashing later in a confusing way (fail fast — no silent errors).
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  // Frontend URL(s) allowed to call this API (comma-separated).
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  // MongoDB Atlas
  MONGODB_URL: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URL must start with mongodb:// or mongodb+srv://'),
  // Optional Windows/Node.js DNS workaround, e.g. "8.8.8.8,1.1.1.1"
  DNS_SERVERS: z.string().optional(),

  // Firebase Admin SDK (from the service account JSON file)
  FIREBASE_PROJECT_ID: z.string().min(1, 'FIREBASE_PROJECT_ID is required'),
  FIREBASE_CLIENT_EMAIL: z.email('FIREBASE_CLIENT_EMAIL must be an email'),
  FIREBASE_PRIVATE_KEY: z
    .string()
    .includes('BEGIN PRIVATE KEY', { message: 'FIREBASE_PRIVATE_KEY looks wrong' }),

  // Cloudinary (used from Phase 3)
  CLOUDINARY_CLOUD_NAME: z.string().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
  CLOUDINARY_API_KEY: z.string().min(1, 'CLOUDINARY_API_KEY is required'),
  CLOUDINARY_API_SECRET: z.string().min(1, 'CLOUDINARY_API_SECRET is required'),

  // Google Gemini (used from Phase 8)
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
  // Which model to use, and a lighter one to try when the first is busy (optional).
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash'),
  GEMINI_FALLBACK_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
});

export type Env = z.infer<typeof envSchema>;
