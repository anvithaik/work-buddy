import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ADMIN_PAGE_SIZE, REQUEST_STATUSES, type AdminRequestListQuery, type RequestStatus } from '@workbuddy/shared';
import type { Model } from 'mongoose';
import { Report } from '../reports/schemas/report.schema.js';
import { ServiceRequest } from '../requests/schemas/service-request.schema.js';
import { User } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';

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
    const [users, suspended, approvedWorkers, pendingWorkers, byStatus, openReports] = await Promise.all([
      this.userModel.countDocuments({ roles: { $ne: 'admin' } }).exec(),
      this.userModel.countDocuments({ roles: { $ne: 'admin' }, status: 'suspended' }).exec(),
      this.profileModel.countDocuments({ verificationStatus: 'approved' }).exec(),
      this.profileModel.countDocuments({ verificationStatus: 'pending' }).exec(),
      this.requestModel.aggregate<{ _id: RequestStatus; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      this.reportModel.countDocuments({ status: 'open' }).exec(),
    ]);
    // Every status present, even with 0 (so the page always shows the same boxes).
    const requests = Object.fromEntries(REQUEST_STATUSES.map((s) => [s, 0])) as Record<RequestStatus, number>;
    for (const row of byStatus) requests[row._id] = row.n;
    return { users, suspended, approvedWorkers, pendingWorkers, requests, openReports };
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
