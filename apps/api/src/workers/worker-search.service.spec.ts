import { workerSearchSchema } from '@workbuddy/shared';
import type { Model, PipelineStage } from 'mongoose';
import { describe, expect, it } from 'vitest';
import type { CategoriesService } from '../categories/categories.service.js';
import type { WorkerProfile } from './schemas/worker-profile.schema.js';
import { WorkerSearchService } from './worker-search.service.js';

// A fake database model that remembers the pipeline it was given.
function setup(total = 30) {
  const calls: PipelineStage[][] = [];
  const model = {
    aggregate: (pipeline: PipelineStage[]) => {
      calls.push(pipeline);
      return Promise.resolve([{ items: [], total: [{ n: total }] }]);
    },
  } as unknown as Model<WorkerProfile>;
  const categories = {
    findBySlug: () => Promise.resolve(null),
  } as unknown as CategoriesService;
  return { service: new WorkerSearchService(model, categories), calls };
}

describe('WorkerSearchService.search', () => {
  it('only returns approved workers of active accounts', async () => {
    const { service, calls } = setup();
    await service.search(workerSearchSchema.parse({}));
    const text = JSON.stringify(calls[0]);
    expect(text).toContain('"verificationStatus":"approved"');
    expect(text).toContain('"user.status":"active"');
  });

  it('never sends the phone number or email to the public', async () => {
    const { service, calls } = setup();
    await service.search(workerSearchSchema.parse({}));
    const text = JSON.stringify(calls[0]);
    expect(text).not.toContain('contactPhone');
    expect(text).not.toContain('email');
  });

  it('works out "Load more" (hasMore) from the total', async () => {
    const { service } = setup(30);
    expect(
      (await service.search(workerSearchSchema.parse({ page: '2' }))).hasMore,
    ).toBe(true); // 24 < 30
    expect(
      (await service.search(workerSearchSchema.parse({ page: '3' }))).hasMore,
    ).toBe(false); // 36 ≥ 30
  });

  it('treats special characters in the search text as plain text', async () => {
    const { service, calls } = setup();
    await service.search(workerSearchSchema.parse({ q: 'a.b(c' }));
    // find the regex used for the worker name
    const textMatch = calls[0].find(
      (stage) => '$match' in stage && '$or' in stage.$match,
    ) as {
      $match: { $or: { 'user.name'?: RegExp }[] };
    };
    const rx = textMatch.$match.$or[0]['user.name']!;
    expect(rx.test('a.b(c')).toBe(true); // finds the exact text
    expect(rx.test('aXb(c')).toBe(false); // "." is NOT a wildcard
  });

  it('returns nothing (not an error) for an unknown category', async () => {
    const { service, calls } = setup();
    const result = await service.search(
      workerSearchSchema.parse({ category: 'astronaut' }),
    );
    expect(result.items).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});
