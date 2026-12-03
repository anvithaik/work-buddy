import { WORKER_PHONES_MAX } from "@workbuddy/shared";
import { api } from "./api";

// Worker phone numbers for the "Call" buttons (logged-in users only).
//
// A Find Workers page shows many cards. Instead of one API call per card, every
// card asks lookupPhone() and we collect the ids for a moment, then send ONE call:
//   GET /workers/phones?ids=a,b,c  →  { a: "9876543210", b: null, ... }
// null = the worker has no valid Indian mobile number → the button is disabled.
// Answers are remembered (cached) for the logged-in user; a different user starts fresh.

type Waiter = {
  resolve: (phone: string | null) => void;
  reject: (err: unknown) => void;
};

const cache = new Map<string, string | null>();
let cacheOwner: string | null = null;
let waiting = new Map<string, Waiter[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

export function lookupPhone(
  userId: string,
  workerId: string,
): Promise<string | null> {
  if (cacheOwner !== userId) {
    cache.clear();
    cacheOwner = userId;
  }
  if (cache.has(workerId)) return Promise.resolve(cache.get(workerId) ?? null);

  return new Promise((resolve, reject) => {
    const list = waiting.get(workerId) ?? [];
    list.push({ resolve, reject });
    waiting.set(workerId, list);
    timer ??= setTimeout(() => void flush(userId), 30);
  });
}

async function flush(userId: string) {
  timer = null;
  const batch = waiting;
  waiting = new Map();
  const ids = [...batch.keys()];

  // The API accepts at most WORKER_PHONES_MAX ids per call.
  for (let i = 0; i < ids.length; i += WORKER_PHONES_MAX) {
    const chunk = ids.slice(i, i + WORKER_PHONES_MAX);
    try {
      const { data } = await api.get<Record<string, string | null>>(
        "/workers/phones",
        {
          params: { ids: chunk.join(",") },
        },
      );
      for (const id of chunk) {
        // A worker missing from the answer is hidden/suspended → no number.
        const phone = data[id] ?? null;
        if (cacheOwner === userId) cache.set(id, phone);
        batch.get(id)?.forEach((w) => w.resolve(phone));
      }
    } catch (err) {
      console.error("[phone-lookup] Could not load phone numbers:", err);
      for (const id of chunk) batch.get(id)?.forEach((w) => w.reject(err));
    }
  }
}
