import { describe, expect, it } from 'vitest';
import { buildDaily } from './admin-overview.service.js';

describe('buildDaily (admin "per day" graphs)', () => {
  it('has one entry per day, oldest first, with 0 for empty days', () => {
    const days = buildDaily('2026-12-29', 5, [{ _id: '2026-12-30', n: 2 }], [{ _id: '2027-01-02', n: 1 }]);
    expect(days).toEqual([
      { date: '2026-12-29', requests: 0, users: 0 },
      { date: '2026-12-30', requests: 2, users: 0 },
      { date: '2026-12-31', requests: 0, users: 0 },
      { date: '2027-01-01', requests: 0, users: 0 },
      { date: '2027-01-02', requests: 0, users: 1 },
    ]);
  });

  it('ignores rows outside the period', () => {
    const days = buildDaily('2026-12-01', 2, [{ _id: '2026-11-30', n: 9 }], []);
    expect(days.map((d) => d.requests)).toEqual([0, 0]);
  });
});
