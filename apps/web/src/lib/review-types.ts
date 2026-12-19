import type {
  AccountStatus,
  ReportAction,
  ReportReason,
  ReportStatus,
  ReportTarget,
  RequestStatus,
  Role,
} from "@workbuddy/shared";
import type { Schedule } from "./request-types";

// One review (worker profile list, request page). `name` is already short: "Anvitha I."
export interface Review {
  _id: string;
  rating: number;
  comment?: string;
  name: string;
  hidden: boolean;
  createdAt: string;
}

export interface ReviewPage {
  items: Review[];
  hasMore: boolean;
}

// ---------------- Admin ----------------

// One page of an admin list.
export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  hasMore: boolean;
}

// GET /admin/stats
export interface AdminStats {
  users: number;
  suspended: number;
  approvedWorkers: number;
  pendingWorkers: number;
  requests: Record<RequestStatus, number>;
  openReports: number;
  // Graphs: the last 30 days (Indian dates, oldest first, 0 on empty days)…
  daily: { date: string; requests: number; users: number }[];
  // …and approved workers per service category (most first).
  workersByCategory: {
    categoryId: string;
    name: { en: string; ml: string };
    icon: string;
    n: number;
  }[];
}

// GET /admin/users
export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  roles: Role[];
  status: AccountStatus;
  suspendedReason?: string;
  suspendedAt?: string;
  createdAt: string;
  workerId: string | null; // approved worker → public profile
}

interface PersonRef {
  _id: string;
  name: string;
  email: string;
  status?: AccountStatus;
}

// GET /admin/reports
export interface AdminReport {
  _id: string;
  reporterId: PersonRef | null;
  reportedUserId: PersonRef | null;
  targetType: ReportTarget;
  workerId?: string;
  requestId?: string;
  reviewId?: {
    _id: string;
    rating: number;
    comment?: string;
    hidden: boolean;
  } | null;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  resolution?: {
    action: ReportAction;
    note: string;
    by: { _id: string; name: string } | null;
    at: string;
  };
  createdAt: string;
}

// GET /admin/requests
export interface AdminRequest {
  _id: string;
  status: RequestStatus;
  reason?: string;
  schedule: Schedule;
  district: string;
  customerId: { _id: string; name: string; email: string } | null;
  workerUserId: { _id: string; name: string; email: string } | null;
  workerId: string;
  categoryId: {
    _id: string;
    icon: string;
    name: { en: string; ml: string };
  } | null;
  createdAt: string;
}

// GET /admin/categories (hidden ones too)
export interface AdminCategory {
  _id: string;
  slug: string;
  icon: string;
  order: number;
  active: boolean;
  name: { en: string; ml: string };
}
