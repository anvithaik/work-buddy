import type {
  AvailabilityStatus,
  UploadedImage,
  VerificationStatus,
} from "@workbuddy/shared";

// A service category as GET /categories returns it.
export interface Category {
  _id: string;
  slug: string;
  icon: string;
  name: { en: string; ml: string };
}

// The applicant's basic details (admin pages get these "populated" from users).
export interface Applicant {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
}

// A worker profile / application as the API returns it.
// `userId` is just an id for the worker's own view, and the applicant's details for admin.
export interface WorkerApplication {
  _id: string;
  userId: string | Applicant;
  categories: Category[];
  otherService?: string; // typed by the worker when "Other" is one of the categories
  skills: string[];
  experienceYears: number;
  district: string;
  pincode: string;
  description: string;
  contactPhone: string;
  profilePhoto: UploadedImage;
  portfolio: UploadedImage[];
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: { _id: string; name: string } | string;
}

// ---- Public (customer-facing) worker data — never includes phone or email ----

// One worker in Find Workers results / Favorites / Home "top workers".
export interface WorkerCardData {
  _id: string;
  name: string;
  profilePhoto: UploadedImage;
  categories: Category[];
  otherService?: string;
  district: string;
  pincode: string;
  experienceYears: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
  availabilityStatus: AvailabilityStatus;
  skills: string[];
}

// The public worker profile page.
export interface PublicWorker extends WorkerCardData {
  description: string;
  portfolio: UploadedImage[];
  memberSince: string;
}

// GET /workers response.
export interface WorkerSearchResult {
  items: WorkerCardData[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
