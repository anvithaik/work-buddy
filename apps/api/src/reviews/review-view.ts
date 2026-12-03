import { shortName } from '@workbuddy/shared';
import type { Types } from 'mongoose';

// A review as read from MongoDB with the customer's name filled in.
export interface PopulatedReview {
  _id: Types.ObjectId;
  customerId: { _id: Types.ObjectId; name: string } | null;
  rating: number;
  comment?: string;
  hidden: boolean;
  createdAt: Date;
}

// What the browser gets for one review. The name is shortened ("Anvitha I.") for privacy.
export function toReviewView(review: PopulatedReview) {
  return {
    _id: review._id,
    rating: review.rating,
    comment: review.comment,
    name: shortName(review.customerId?.name ?? ''),
    hidden: review.hidden,
    createdAt: review.createdAt,
  };
}
export type ReviewView = ReturnType<typeof toReviewView>;

// Average of the visible ratings, rounded to 1 decimal (4.25 → 4.3). No reviews → 0.
export function roundRating(avg: number | undefined): number {
  return avg ? Math.round(avg * 10) / 10 : 0;
}
