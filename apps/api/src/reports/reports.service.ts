import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { CreateReportInput } from '@workbuddy/shared';
import type { Model, Types } from 'mongoose';
import { ServiceRequest } from '../requests/schemas/service-request.schema.js';
import { Review } from '../reviews/schemas/review.schema.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';
import { Report } from './schemas/report.schema.js';

// What a report is about, worked out from the ids the browser sent.
interface Target {
  targetKey: string;
  reportedUserId: Types.ObjectId;
  workerId?: Types.ObjectId;
  requestId?: Types.ObjectId;
  reviewId?: Types.ObjectId;
}

// Reports (complaints) — your decisions:
//   customer → a worker (from the profile)
//   worker   → a customer (only one they met through a request)
//   worker   → a review written about them
@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @InjectModel(Report.name) private readonly reportModel: Model<Report>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    @InjectModel(ServiceRequest.name) private readonly requestModel: Model<ServiceRequest>,
    @InjectModel(Review.name) private readonly reviewModel: Model<Review>,
  ) {}

  // POST /reports
  async create(user: UserDocument, input: CreateReportInput): Promise<{ _id: Types.ObjectId }> {
    const target = await this.targetOf(user, input);
    if (target.reportedUserId.equals(user._id)) throw new BadRequestException('You cannot report yourself.');
    try {
      const report = await this.reportModel.create({
        reporterId: user._id,
        targetType: input.targetType,
        ...target,
        reason: input.reason,
        details: input.details,
      });
      this.logger.log(`Report ${report.id as string} (${target.targetKey}) by ${user.email}`);
      return { _id: report._id };
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new ConflictException('You have already reported this. An admin will look at it soon.');
      }
      throw err;
    }
  }

  // Check the reporter is allowed to report this, and find whose account it is about.
  // Anything not found / not theirs → 404 (we don't say whether it exists).
  private async targetOf(user: UserDocument, input: CreateReportInput): Promise<Target> {
    if (input.targetType === 'worker') {
      const profile = await this.profileModel.findOne({ _id: input.workerId, verificationStatus: 'approved' }).exec();
      if (!profile) throw new NotFoundException('Worker not found.');
      return { targetKey: `worker:${String(profile._id)}`, reportedUserId: profile.userId, workerId: profile._id };
    }
    if (input.targetType === 'customer') {
      const request = await this.requestModel.findOne({ _id: input.requestId, workerUserId: user._id }).exec();
      if (!request) throw new NotFoundException('Request not found.');
      return {
        targetKey: `customer:${String(request.customerId)}`,
        reportedUserId: request.customerId,
        requestId: request._id,
      };
    }
    const review = await this.reviewModel.findOne({ _id: input.reviewId, workerUserId: user._id }).exec();
    if (!review) throw new NotFoundException('Review not found.');
    if (review.hidden) throw new ConflictException('This review has already been hidden by an admin.');
    return {
      targetKey: `review:${String(review._id)}`,
      reportedUserId: review.customerId,
      workerId: review.workerId,
      reviewId: review._id,
    };
  }
}
