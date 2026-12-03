import type { UploadedImage, VerificationStatus } from "@workbuddy/shared";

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
