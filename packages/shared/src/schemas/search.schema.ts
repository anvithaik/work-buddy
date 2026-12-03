import { z } from "zod";
import {
  AVAILABILITY_STATUSES,
  KERALA_DISTRICTS,
  KERALA_PINCODE_REGEX,
} from "../constants.js";

// How Find Workers results can be ordered.
//   best       → nearest first (same PIN, then nearby PINs), then highest rating
//   rating     → highest rating first
//   experience → most years of experience first
//   newest     → most recently approved first
export const WORKER_SORTS = ["best", "rating", "experience", "newest"] as const;
export type WorkerSort = (typeof WORKER_SORTS)[number];

export const SEARCH_PAGE_SIZE = 12;
export const SEARCH_QUERY_MAX = 60;

// An empty box in the URL (?district=) means "no filter", not an error.
const blankToUndefined = (v: unknown) => (v === "" ? undefined : v);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema.optional());

const districtValues = KERALA_DISTRICTS.map((d) => d.value) as [
  string,
  ...string[],
];

// Query string of GET /workers (Find Workers). Every filter is optional.
// URL values are text, so numbers are converted ("coerce").
export const workerSearchSchema = z.object({
  q: optional(z.string().trim().max(SEARCH_QUERY_MAX)),
  category: optional(z.string().trim().max(60)), // category slug, e.g. "plumber"
  district: optional(z.enum(districtValues)),
  pincode: optional(z.string().trim().regex(KERALA_PINCODE_REGEX)),
  minExperience: optional(z.coerce.number().int().min(0).max(60)),
  minRating: optional(z.coerce.number().min(0).max(5)),
  availability: optional(z.enum(AVAILABILITY_STATUSES)),
  sort: z.preprocess(blankToUndefined, z.enum(WORKER_SORTS).default("best")),
  page: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(500).default(1),
  ),
  limit: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(1).max(24).default(SEARCH_PAGE_SIZE),
  ),
});
export type WorkerSearchQuery = z.infer<typeof workerSearchSchema>;

// GET /workers/phones?ids=a,b,c — phone numbers for the "Call" buttons (logged-in users only).
export const WORKER_PHONES_MAX = 24;
export const workerPhonesSchema = z.object({
  ids: z
    .string()
    .transform((s) => [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))])
    .pipe(
      z
        .array(z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"))
        .min(1)
        .max(WORKER_PHONES_MAX),
    ),
});
export type WorkerPhonesQuery = z.infer<typeof workerPhonesSchema>;
