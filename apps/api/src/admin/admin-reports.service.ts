import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ADMIN_PAGE_SIZE, type AdminReportListQuery, type ResolveReportInput } from '@workbuddy/shared';
import { isValidObjectId, type Model } from 'mongoose';
import { NotificationsService } from '../notifications/notifications.service.js';
import { Report } from '../reports/schemas/report.schema.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AdminUsersService } from './admin-users.service.js';

// Admin → Reports: read complaints and decide (hide the review / suspend the account / close).
@Injectable()
export class AdminReportsService {
  private readonly logger = new Logger(AdminReportsService.name);

  constructor(
    @InjectModel(Report.name) private readonly reportModel: Model<Report>,
    private readonly reviews: ReviewsService,
    private readonly users: AdminUsersService,
    private readonly notifications: NotificationsService,
  ) {}

  // GET /admin/reports?status=open|resolved&page=
  // Open: oldest first (handle them in order). Resolved: most recent first.
  async list(query: AdminReportListQuery) {
    const filter = { status: query.status };
    const [items, total] = await Promise.all([
      this.reportModel
        .find(filter)
        .sort(query.status === 'open' ? { createdAt: 1 } : { updatedAt: -1 })
        .skip((query.page - 1) * ADMIN_PAGE_SIZE)
        .limit(ADMIN_PAGE_SIZE)
        .populate([
          { path: 'reporterId', select: 'name email' },
          { path: 'reportedUserId', select: 'name email status' },
          { path: 'reviewId', select: 'rating comment hidden' },
          { path: 'resolution.by', select: 'name' },
        ])
        .lean()
        .exec(),
      this.reportModel.countDocuments(filter).exec(),
    ]);
    return { items, total, page: query.page, hasMore: query.page * ADMIN_PAGE_SIZE < total };
  }

  // PATCH /admin/reports/:id/resolve { action, note }
  // The action and closing the report happen in ONE transaction.
  async resolve(admin: UserDocument, id: string, input: ResolveReportInput) {
    if (!isValidObjectId(id)) throw new NotFoundException('Report not found.');
    let suspendedUserId: string | null = null;

    await this.notifications.transaction(async (session) => {
      suspendedUserId = null;
      const report = await this.reportModel.findById(id).session(session).exec();
      if (!report) throw new NotFoundException('Report not found.');
      if (report.status !== 'open') throw new ConflictException('This report has already been handled.');

      if (input.action === 'hide_review') {
        if (report.targetType !== 'review' || !report.reviewId) {
          throw new BadRequestException('Only a reported review can be hidden.');
        }
        await this.reviews.hide(report.reviewId, session);
      }
      if (input.action === 'suspend_user') {
        await this.users.suspendInSession(admin, report.reportedUserId, input.note, session);
        suspendedUserId = String(report.reportedUserId);
      }

      report.status = 'resolved';
      report.resolution = { action: input.action, note: input.note, by: admin._id, at: new Date() };
      await report.save({ session });
    });

    if (suspendedUserId) this.users.afterSuspend(suspendedUserId);
    this.logger.log(`Report ${id} resolved by ${admin.email}: ${input.action}`);
    return { ok: true };
  }
}
