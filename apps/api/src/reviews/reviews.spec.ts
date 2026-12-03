import {
  createReportSchema,
  createReviewSchema,
  REVIEW_LIMITS,
  shortName,
  slugify,
  updateCategorySchema,
} from '@workbuddy/shared';
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { roundRating, toReviewView } from './review-view.js';

describe('createReviewSchema', () => {
  it('needs 1 to 5 whole stars; the comment is optional', () => {
    expect(createReviewSchema.safeParse({ rating: 5 }).success).toBe(true);
    expect(createReviewSchema.safeParse({ rating: 3, comment: 'Good work' }).success).toBe(true);
    expect(createReviewSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(createReviewSchema.safeParse({ rating: 6 }).success).toBe(false);
    expect(createReviewSchema.safeParse({ rating: 4.5 }).success).toBe(false);
    expect(createReviewSchema.safeParse({ comment: 'no stars' }).success).toBe(false);
  });

  it('treats a blank comment as no comment, and limits its length', () => {
    expect(createReviewSchema.parse({ rating: 4, comment: '   ' }).comment).toBeUndefined();
    const long = 'a'.repeat(REVIEW_LIMITS.commentMax + 1);
    expect(createReviewSchema.safeParse({ rating: 4, comment: long }).success).toBe(false);
  });
});

describe('review privacy and rating', () => {
  it('shows only the first name and the initial of the last name', () => {
    expect(shortName('Anvitha Iyer')).toBe('Anvitha I.');
    expect(shortName('  Rahul  K  Menon ')).toBe('Rahul M.');
    expect(shortName('Anvi')).toBe('Anvi');
    expect(shortName('')).toBe('');
  });

  it('the review view never contains the full name', () => {
    const view = toReviewView({
      _id: new Types.ObjectId(),
      customerId: { _id: new Types.ObjectId(), name: 'Anvitha Iyer' },
      rating: 5,
      hidden: false,
      createdAt: new Date(),
    });
    expect(view.name).toBe('Anvitha I.');
    expect(JSON.stringify(view)).not.toContain('Iyer');
  });

  it('rounds the average to 1 decimal; no reviews → 0', () => {
    expect(roundRating(4.25)).toBe(4.3);
    expect(roundRating(13 / 3)).toBe(4.3);
    expect(roundRating(undefined)).toBe(0);
  });
});

describe('createReportSchema', () => {
  const id = new Types.ObjectId().toHexString();
  const base = { reason: 'fraud', details: 'He asked for money before the work.' };

  it('needs the right id for each kind of report', () => {
    expect(createReportSchema.safeParse({ targetType: 'worker', workerId: id, ...base }).success).toBe(true);
    expect(createReportSchema.safeParse({ targetType: 'customer', requestId: id, ...base }).success).toBe(true);
    expect(createReportSchema.safeParse({ targetType: 'review', reviewId: id, ...base }).success).toBe(true);
    expect(createReportSchema.safeParse({ targetType: 'customer', workerId: id, ...base }).success).toBe(false);
  });

  it('needs a reason from the list and an explanation of 10+ characters', () => {
    expect(createReportSchema.safeParse({ targetType: 'worker', workerId: id, reason: 'spam', details: base.details }).success).toBe(false);
    expect(createReportSchema.safeParse({ targetType: 'worker', workerId: id, reason: 'fraud', details: 'short' }).success).toBe(false);
  });
});

describe('admin categories', () => {
  it('makes a link id (slug) from the English name', () => {
    expect(slugify('AC Technician')).toBe('ac-technician');
    expect(slugify('  Car / Bike Mechanic! ')).toBe('car-bike-mechanic');
  });

  it('an edit must change something; hide/show alone is fine', () => {
    expect(updateCategorySchema.safeParse({}).success).toBe(false);
    expect(updateCategorySchema.safeParse({ active: false }).success).toBe(true);
    expect(updateCategorySchema.safeParse({ icon: 'NotAnIcon' }).success).toBe(false);
  });
});
