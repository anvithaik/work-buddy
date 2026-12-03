import { rejectWorkerSchema, workerApplicationSchema } from '@workbuddy/shared';
import { describe, expect, it } from 'vitest';

// A valid Worker Registration Form; each test breaks one thing.
const valid = {
  categoryIds: ['665f1c2a9b1e8a0012345678'],
  skills: ['Wiring', 'Inverter repair'],
  experienceYears: 5,
  district: 'ernakulam',
  pincode: '682001',
  contactPhone: '9876543210',
  description: 'House wiring, fan and light fitting, inverter installation.',
  profilePhoto: {
    url: 'https://res.cloudinary.com/demo/image/upload/v1/workbuddy/workers/x/profile/a.jpg',
    publicId: 'workbuddy/workers/x/profile/a',
  },
  portfolio: [],
};

describe('workerApplicationSchema', () => {
  it('accepts a complete form', () => {
    expect(workerApplicationSchema.safeParse(valid).success).toBe(true);
  });

  it('portfolio and skills are optional', () => {
    const { portfolio: _p, skills: _s, ...rest } = valid;
    const result = workerApplicationSchema.parse(rest);
    expect(result.portfolio).toEqual([]);
    expect(result.skills).toEqual([]);
  });

  it('allows at most 3 categories, at least 1', () => {
    const ids = ['a', 'b', 'c', 'd'].map((c) => c.repeat(24));
    expect(workerApplicationSchema.safeParse({ ...valid, categoryIds: ids }).success).toBe(false);
    expect(workerApplicationSchema.safeParse({ ...valid, categoryIds: [] }).success).toBe(false);
  });

  it('rejects a PIN code outside Kerala and an unknown district', () => {
    expect(workerApplicationSchema.safeParse({ ...valid, pincode: '560001' }).success).toBe(false);
    expect(workerApplicationSchema.safeParse({ ...valid, district: 'chennai' }).success).toBe(false);
  });

  it('requires the profile photo to be a Cloudinary link', () => {
    const photo = { url: 'https://evil.example.com/a.jpg', publicId: 'x' };
    expect(workerApplicationSchema.safeParse({ ...valid, profilePhoto: photo }).success).toBe(false);
  });

  it('accepts an "Other" service name, but not a too-short one', () => {
    expect(workerApplicationSchema.safeParse({ ...valid, otherService: 'Welding' }).success).toBe(true);
    expect(workerApplicationSchema.safeParse({ ...valid, otherService: 'W' }).success).toBe(false);
  });

  it('requires a description of at least 30 characters', () => {
    expect(workerApplicationSchema.safeParse({ ...valid, description: 'Too short' }).success).toBe(false);
  });
});

describe('rejectWorkerSchema', () => {
  it('needs a real reason', () => {
    expect(rejectWorkerSchema.safeParse({ reason: 'no' }).success).toBe(false);
    expect(rejectWorkerSchema.safeParse({ reason: 'Profile photo is not clear' }).success).toBe(true);
  });
});
