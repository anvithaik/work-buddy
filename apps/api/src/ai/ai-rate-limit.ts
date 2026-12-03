import { AI_LIMITS } from '@workbuddy/shared';

// At most AI_LIMITS.perMinute messages per user in any 60 seconds ("sliding window").
// Kept in memory: fine for one server. (Several servers would need Redis instead.)
export class AiRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number = AI_LIMITS.perMinute,
    private readonly windowMs = 60_000,
  ) {}

  // true = allowed (and counted); false = too many, try again later.
  take(userId: string, now = Date.now()): boolean {
    const recent = (this.hits.get(userId) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(userId, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(userId, recent);
    // Forget users who have been quiet, so the map does not grow forever.
    if (this.hits.size > 5000) {
      for (const [id, times] of this.hits) {
        if (times.every((t) => now - t >= this.windowMs)) this.hits.delete(id);
      }
    }
    return true;
  }
}
