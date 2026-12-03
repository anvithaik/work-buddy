import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

// ---------------- Reviews (Phase 7, your decisions) ----------------
// Only after a request is COMPLETED · one per request · cannot be changed later ·
// stars required, comment optional · no worker reply · shown as "First L."

export const REVIEW_LIMITS = {
  commentMax: 500,
  pageSize: 10, // reviews per "Load more" on the worker profile
} as const;

// Body of POST /requests/:id/review
export const createReviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose 1 to 5 stars').max(5, 'Choose 1 to 5 stars'),
  comment: z.preprocess(
    blankToUndefined,
    z.string().trim().max(REVIEW_LIMITS.commentMax, `At most ${REVIEW_LIMITS.commentMax} characters`).optional(),
  ),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

// GET /workers/:id/reviews?page=
export const reviewListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});
export type ReviewListQuery = z.infer<typeof reviewListSchema>;

// Privacy on the public profile: "Anvitha Iyer" → "Anvitha I." (one word stays as it is).
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

// ---------------- Reports (complaints to the admin) ----------------
// customer → a worker (from the profile) · worker → a customer (from a request) ·
// worker → a review about themselves. Reason from a list + an explanation.

export const REPORT_TARGETS = ['worker', 'customer', 'review'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const REPORT_REASONS = ['bad_behaviour', 'fraud', 'fake_info', 'no_show', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['open', 'resolved'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_LIMITS = {
  detailsMin: 10,
  detailsMax: 500,
} as const;

const reportBase = {
  reason: z.enum(REPORT_REASONS, 'Choose a reason'),
  details: z
    .string()
    .trim()
    .min(REPORT_LIMITS.detailsMin, `Please explain in at least ${REPORT_LIMITS.detailsMin} characters`)
    .max(REPORT_LIMITS.detailsMax, `At most ${REPORT_LIMITS.detailsMax} characters`),
};

// Body of POST /reports — WHAT is reported decides which id is sent:
//   worker   → workerId  (the worker's public profile id)
//   customer → requestId (the request where the worker met this customer)
//   review   → reviewId
export const createReportSchema = z.discriminatedUnion('targetType', [
  z.object({ targetType: z.literal('worker'), workerId: objectId, ...reportBase }),
  z.object({ targetType: z.literal('customer'), requestId: objectId, ...reportBase }),
  z.object({ targetType: z.literal('review'), reviewId: objectId, ...reportBase }),
]);
export type CreateReportInput = z.infer<typeof createReportSchema>;
