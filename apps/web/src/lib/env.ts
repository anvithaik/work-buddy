import { z } from "zod";

// Frontend settings from apps/web/.env.local.
// NEXT_PUBLIC_ variables are built into the browser code, so they must NOT be secrets.
// (The Firebase web config is public by design — security comes from Firebase
// rules and our backend's token check.)
const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url("NEXT_PUBLIC_API_URL must be a URL, e.g. http://localhost:4000"),
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1, "NEXT_PUBLIC_FIREBASE_API_KEY is missing"),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1, "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN is missing"),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1, "NEXT_PUBLIC_FIREBASE_PROJECT_ID is missing"),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1, "NEXT_PUBLIC_FIREBASE_APP_ID is missing"),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().optional(),
});

// Each variable must be written out in full: Next.js replaces
// "process.env.NEXT_PUBLIC_X" with its value at build time.
const result = envSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
});

if (!result.success) {
  // Fail fast with a clear message instead of a confusing Firebase error later.
  throw new Error(
    `Frontend environment is not set up correctly:\n${z.prettifyError(result.error)}\n` +
      "Copy apps/web/.env.example to apps/web/.env.local and fill in the values.",
  );
}

export const env = result.data;

// The API address the BROWSER calls.
// Development: the API runs on the same computer as the website, so we use the
// address the page was opened with — "localhost" on the laptop, the laptop's
// WiFi IP on a phone. A WiFi change (new IP) then needs no .env change.
// Production: the .env value is used as it is.
export function browserApiUrl(): string {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") {
    return env.NEXT_PUBLIC_API_URL;
  }
  const url = new URL(env.NEXT_PUBLIC_API_URL);
  url.hostname = window.location.hostname;
  return url.origin;
}
