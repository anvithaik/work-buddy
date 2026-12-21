import { env } from "./env";

// For SERVER Components only. GET from our API (no login token — public routes only).
// Returns null for 404 (the page shows "not found"); any other failure is thrown,
// so the error page appears and the server log shows why (no silent errors).
export async function serverGet<T>(
  path: string,
  revalidateSeconds = 60,
): Promise<T | null> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
    next: { revalidate: revalidateSeconds },
    // Long enough for the free Render server to wake up (20–60 s after 15 idle minutes).
    signal: AbortSignal.timeout(55_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return (await res.json()) as T;
}
