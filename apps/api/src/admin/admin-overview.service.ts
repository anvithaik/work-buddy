import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ADMIN_PAGE_SIZE,
  IST_TIME_ZONE,
  REQUEST_STATUSES,
  addDays,
  istMoment,
  istToday,
  type AdminRequestListQuery,
  type RequestStatus,
} from '@workbuddy/shared';
import type { Model } from 'mongoose';
import { Report } from '../reports/schemas/report.schema.js';
import { ServiceRequest } from '../requests/schemas/service-request.schema.js';
import { User } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';

// How many days the admin dashboard's "per day" graphs show (today included).
export const CHART_DAYS = 30;

interface DayRow {
  _id: string; // "2026-12-19" (Indian date)
  n: number;
}

// Every day from firstDay, oldest first, with 0 for days without data
// (so the graph has a bar for each day, not only the busy ones).
export function buildDaily(firstDay: string, days: number, requests: DayRow[], users: DayRow[]) {
  const req = new Map(requests.map((r) => [r._id, r.n]));
  const usr = new Map(users.map((r) => [r._id, r.n]));
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(firstDay, i);
    return { date, requests: req.get(date) ?? 0, users: usr.get(date) ?? 0 };
  });
}

// Admin dashboard numbers + the read-only list of all requests.
@Injectable()
export class AdminOverviewService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    @InjectModel(ServiceRequest.name) private readonly requestModel: Model<ServiceRequest>,
    @InjectModel(Report.name) private readonly reportModel: Model<Report>,
  ) {}

  // GET /admin/stats
  async stats() {
    // Graph period: the last CHART_DAYS days in Indian time, from midnight.
    const firstDay = addDays(istToday(), -(CHART_DAYS - 1));
    const since = istMoment(firstDay);
    const perDay = [
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: IST_TIME_ZONE } },
          n: { $sum: 1 },
        },
      },
    ];

    const [users, suspended, approvedWorkers, pendingWorkers, byStatus, openReports, requestDays, userDays, byCategory] = await Promise.all([
      this.userModel.countDocuments({ roles: { $ne: 'admin' } }).exec(),
      this.userModel.countDocuments({ roles: { $ne: 'admin' }, status: 'suspended' }).exec(),
      this.profileModel.countDocuments({ verificationStatus: 'approved' }).exec(),
      this.profileModel.countDocuments({ verificationStatus: 'pending' }).exec(),
      this.requestModel.aggregate<{ _id: RequestStatus; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.reportModel.countDocuments({ status: 'open' }).exec(),
      this.requestModel.aggregate<DayRow>([{ $match: { createdAt: { $gte: since } } }, ...perDay]),
      this.userModel.aggregate<DayRow>([{ $match: { createdAt: { $gte: since }, roles: { $ne: 'admin' } } }, ...perDay]),
      // Approved workers per service category (a worker with 2 categories counts in both).
      this.profileModel.aggregate<{ categoryId: string; name: { en: string; ml: string }; icon: string; n: number }>([
        { $match: { verificationStatus: 'approved' } },
        { $unwind: '$categories' },
        { $group: { _id: '$categories', n: { $sum: 1 } } },
        { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
        { $unwind: '$category' },
        { $project: { _id: 0, categoryId: '$_id', name: '$category.name', icon: '$category.icon', n: 1 } },
        { $sort: { n: -1, 'name.en': 1 } },
      ]),
    ]);
    // Every status present, even with 0 (so the page always shows the same boxes).
    const requests = Object.fromEntries(REQUEST_STATUSES.map((s) => [s, 0])) as Record<RequestStatus, number>;
    for (const row of byStatus) requests[row._id] = row.n;
    return {
      users,
      suspended,
      approvedWorkers,
      pendingWorkers,
      requests,
      openReports,
      daily: buildDaily(firstDay, CHART_DAYS, requestDays, userDays),
      workersByCategory: byCategory,
    };
  }

  // GET /admin/requests?status=&page= — newest first, view only.
  async requests(query: AdminRequestListQuery) {
    const filter = query.status ? { status: query.status } : {};
    const [items, total] = await Promise.all([
      this.requestModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * ADMIN_PAGE_SIZE)
        .limit(ADMIN_PAGE_SIZE)
        .select('status reason schedule district customerId workerId workerUserId categoryId createdAt')
        .populate([
          { path: 'customerId', select: 'name email' },
          { path: 'workerUserId', select: 'name email' },
          { path: 'categoryId', select: 'name icon' },
        ])
        .lean()
        .exec(),
      this.requestModel.countDocuments(filter).exec(),
    ]);
    return { items, total, page: query.page, hasMore: query.page * ADMIN_PAGE_SIZE < total };
  }
}
