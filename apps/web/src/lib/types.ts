import type { AccountStatus, Locale, Role } from "@workbuddy/shared";

// A Work Buddy account as the API returns it (GET /auth/me, POST /auth/sync).
export interface AppUser {
  _id: string;
  firebaseUid: string;
  email: string;
  name: string;
  phone?: string;
  // ["customer"] → normal user · ["customer","worker"] → approved worker · ["admin"]
  roles: Role[];
  status: AccountStatus;
  locale: Locale;
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

// Where a user lands after logging in: EVERYONE goes to the same /dashboard
// (no automatic redirect by account type). Only the admin account has its own page.
export function homePath(user: AppUser): string {
  return user.roles.includes("admin") ? "/admin" : "/dashboard";
}

// Only allow redirects to our own pages ("/worker"), never to other sites ("//evil.com").
export function safeNextPath(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}
