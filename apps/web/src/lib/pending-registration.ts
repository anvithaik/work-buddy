// Problem: with email/password sign-up, the user must verify their email BEFORE
// the backend accepts them. So we can't create their Work Buddy account right away.
// Solution: remember the register form (name, phone) in the browser, and send
// it to POST /auth/sync once the email is verified.

const KEY = "workbuddy.pendingRegistration";
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // forget after 1 day

export interface PendingRegistration {
  name?: string;
  phone?: string;
}

export function savePendingRegistration(data: PendingRegistration): void {
  localStorage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
}

export function readPendingRegistration(): PendingRegistration | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingRegistration & { savedAt: number };
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      clearPendingRegistration();
      return null;
    }
    return { name: parsed.name, phone: parsed.phone };
  } catch {
    clearPendingRegistration(); // corrupted data — start fresh
    return null;
  }
}

export function clearPendingRegistration(): void {
  localStorage.removeItem(KEY);
}
