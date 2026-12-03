import { z } from 'zod';
import { ACCOUNT_STATUSES, REQUEST_STATUSES } from '../constants.js';

const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const page = z.coerce.number().int().min(1).default(1);

// Rows per page on the admin lists (users, reports, requests).
export const ADMIN_PAGE_SIZE = 20;

export const ADMIN_LIMITS = {
  reasonMin: 5,
  reasonMax: 300,
  noteMin: 5,
  noteMax: 500,
} as const;

// ---------------- Users ----------------

// "worker" = approved workers (they have the worker role); "customer" = everyone else.
export const ADMIN_USER_KINDS = ['customer', 'worker'] as const;
export type AdminUserKind = (typeof ADMIN_USER_KINDS)[number];

// GET /admin/users?q=&kind=&status=&page=
export const adminUserListSchema = z.object({
  q: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  kind: z.preprocess(blankToUndefined, z.enum(ADMIN_USER_KINDS).optional()),
  status: z.preprocess(blankToUndefined, z.enum(ACCOUNT_STATUSES).optional()),
  page,
});
export type AdminUserListQuery = z.infer<typeof adminUserListSchema>;

// Body of PATCH /admin/users/:id/suspend — the reason is required (your decision).
export const suspendUserSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(ADMIN_LIMITS.reasonMin, `Please write at least ${ADMIN_LIMITS.reasonMin} characters`)
    .max(ADMIN_LIMITS.reasonMax, `At most ${ADMIN_LIMITS.reasonMax} characters`),
});
export type SuspendUserInput = z.infer<typeof suspendUserSchema>;

// Reason saved on requests cancelled because an account was suspended (the web translates it).
export const ACCOUNT_SUSPENDED_REASON = 'account_suspended';

// ---------------- Reports ----------------

// What the admin does with a report. hide_review works only for a reported review.
export const REPORT_ACTIONS = ['hide_review', 'suspend_user', 'dismiss'] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

// GET /admin/reports?status=&page=
export const adminReportListSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(['open', 'resolved']).default('open')),
  page,
});
export type AdminReportListQuery = z.infer<typeof adminReportListSchema>;

// Body of PATCH /admin/reports/:id/resolve — a note is always required.
export const resolveReportSchema = z.object({
  action: z.enum(REPORT_ACTIONS, 'Choose what to do'),
  note: z
    .string()
    .trim()
    .min(ADMIN_LIMITS.noteMin, `Please write at least ${ADMIN_LIMITS.noteMin} characters`)
    .max(ADMIN_LIMITS.noteMax, `At most ${ADMIN_LIMITS.noteMax} characters`),
});
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;

// ---------------- Requests (read-only list) ----------------

// GET /admin/requests?status=&page=
export const adminRequestListSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(REQUEST_STATUSES).optional()),
  page,
});
export type AdminRequestListQuery = z.infer<typeof adminRequestListSchema>;

// ---------------- Categories ----------------

// Lucide icon names the admin can choose for a category (the web has an icon for each).
export const CATEGORY_ICONS = [
  'Zap',
  'Droplets',
  'Hammer',
  'Paintbrush',
  'Wrench',
  'AirVent',
  'Sparkles',
  'WashingMachine',
  'CircleEllipsis',
  'Car',
  'Scissors',
  'Truck',
  'Leaf',
  'Camera',
  'Laptop',
  'Shirt',
  'Fan',
  'Bug',
  'UtensilsCrossed',
  'House',
] as const;
export type CategoryIconName = (typeof CATEGORY_ICONS)[number];

const categoryName = z
  .string()
  .trim()
  .min(2, 'At least 2 characters')
  .max(40, 'At most 40 characters');

// Body of POST /admin/categories
export const categoryInputSchema = z.object({
  nameEn: categoryName,
  nameMl: categoryName,
  icon: z.enum(CATEGORY_ICONS, 'Choose an icon'),
  // Smaller number = shown first. "Other" uses 100 so it stays last.
  order: z.coerce.number().int().min(0).max(1000),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

// Body of PATCH /admin/categories/:id — edit any field, or hide/show (active).
// There is NO delete (your decision): hiding keeps old workers and requests working.
export const updateCategorySchema = categoryInputSchema
  .partial()
  .extend({ active: z.boolean().optional() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Nothing to change');
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

// "AC Technician" → "ac-technician" (the category's id in links, e.g. /workers?category=…).
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
