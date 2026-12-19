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

// Where to go right after logging in. `next` = the page that sent the user to
// /login (e.g. Call / Save on a worker card → come back to that page).
// The admin has none of those customer features, so the admin always lands in
// the admin panel — on the requested /admin page (or their profile), else on /admin.
export function afterLoginPath(user: AppUser, next: string | null): string {
  if (user.roles.includes("admin")) {
    const adminPage = next === "/admin" || next?.startsWith("/admin/") || next === "/account";
    return adminPage && next ? next : "/admin";
  }
  return next ?? homePath(user);
}

// Only allow redirects to our own pages ("/worker"), never to other sites ("//evil.com").
export function safeNextPath(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}
