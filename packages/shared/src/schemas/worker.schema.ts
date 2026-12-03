import { z } from 'zod';
import { KERALA_DISTRICTS, KERALA_PINCODE_REGEX } from '../constants.js';
import { INDIAN_MOBILE_REGEX } from './auth.schema.js';

// Limits for the Worker Registration Form (used by the form AND the API).
export const WORKER_LIMITS = {
  categoriesMin: 1,
  categoriesMax: 3,
  skillsMax: 15,
  skillMin: 2,
  skillMax: 40,
  experienceMax: 60,
  otherServiceMin: 2,
  otherServiceMax: 60,
  descriptionMin: 30,
  descriptionMax: 1000,
  portfolioMax: 10,
  imageMaxBytes: 5 * 1024 * 1024, // 5 MB
  rejectReasonMin: 5,
  rejectReasonMax: 500,
} as const;

// Image types a worker may upload.
export const IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp'] as const;

// A MongoDB id: 24 hex characters.
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

// An image already uploaded to Cloudinary: where it is + its id there.
// (The API also checks it is inside this user's own folder.)
export const uploadedImageSchema = z.object({
  url: z.url().startsWith('https://res.cloudinary.com/', 'Image must be uploaded to Cloudinary'),
  publicId: z.string().min(1).max(200),
});
export type UploadedImage = z.infer<typeof uploadedImageSchema>;

const districtValues = KERALA_DISTRICTS.map((d) => d.value) as [string, ...string[]];

// Body of POST /workers/me/application — the Worker Registration Form.
export const workerApplicationSchema = z.object({
  categoryIds: z
    .array(objectId)
    .min(WORKER_LIMITS.categoriesMin, 'Choose at least one service category')
    .max(WORKER_LIMITS.categoriesMax, `Choose at most ${WORKER_LIMITS.categoriesMax} categories`)
    .refine((ids) => new Set(ids).size === ids.length, 'A category was chosen twice'),
  // Only used when the "Other" category is chosen (the API checks that rule).
  otherService: z
    .string()
    .trim()
    .min(WORKER_LIMITS.otherServiceMin, 'Type the name of your service')
    .max(WORKER_LIMITS.otherServiceMax)
    .optional(),
  skills: z
    .array(z.string().trim().min(WORKER_LIMITS.skillMin).max(WORKER_LIMITS.skillMax))
    .max(WORKER_LIMITS.skillsMax, `At most ${WORKER_LIMITS.skillsMax} skills`)
    .default([]),
  experienceYears: z
    .number('Enter your experience in years')
    .int('Use whole years')
    .min(0)
    .max(WORKER_LIMITS.experienceMax),
  district: z.enum(districtValues, 'Choose your district'),
  pincode: z.string().trim().regex(KERALA_PINCODE_REGEX, 'Enter a valid Kerala PIN code'),
  contactPhone: z.string().trim().regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number'),
  description: z
    .string()
    .trim()
    .min(WORKER_LIMITS.descriptionMin, `Write at least ${WORKER_LIMITS.descriptionMin} characters`)
    .max(WORKER_LIMITS.descriptionMax),
  profilePhoto: uploadedImageSchema,
  portfolio: z
    .array(uploadedImageSchema)
    .max(WORKER_LIMITS.portfolioMax, `At most ${WORKER_LIMITS.portfolioMax} photos`)
    .default([]),
});
export type WorkerApplicationInput = z.infer<typeof workerApplicationSchema>;

// Body of PATCH /admin/workers/:id/reject — the admin must say why.
export const rejectWorkerSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(WORKER_LIMITS.rejectReasonMin, `Reason must be at least ${WORKER_LIMITS.rejectReasonMin} characters`)
    .max(WORKER_LIMITS.rejectReasonMax),
});
export type RejectWorkerInput = z.infer<typeof rejectWorkerSchema>;

// Body of POST /uploads/signature — which kind of image is about to be uploaded.
// profile / portfolio = Worker Registration Form; chat = a photo sent in a chat (Phase 6).
export const UPLOAD_KINDS = ['profile', 'portfolio', 'chat'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
export const uploadSignatureSchema = z.object({
  kind: z.enum(UPLOAD_KINDS),
});
export type UploadSignatureInput = z.infer<typeof uploadSignatureSchema>;

// Notification types stored in the database (shown in the bell in Phase 6).
export const NOTIFICATION_TYPES = [
  'worker_approved',
  'worker_rejected',
  'request_new', // → worker: a customer sent a request
  'request_accepted', // → customer
  'request_rejected', // → customer
  'request_cancelled', // → the other side
  'request_completed', // → customer
  'review_new', // → worker: a customer reviewed a finished job (Phase 7)
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
