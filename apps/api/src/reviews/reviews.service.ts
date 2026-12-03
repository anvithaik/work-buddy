import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { REVIEW_LIMITS, shortName, type CreateReviewInput } from '@workbuddy/shared';
import { isValidObjectId, Types, type ClientSession, type Model } from 'mongoose';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ServiceRequest } from '../requests/schemas/service-request.schema.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';
import { roundRating, toReviewView, type PopulatedReview, type ReviewView } from './review-view.js';
import { Review } from './schemas/review.schema.js';

// Reviews (Phase 7): written by the customer after a COMPLETED request, one per request,
// never changed afterwards. The worker's rating is recalculated in the same transaction.
@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    @InjectModel(Review.name) private readonly reviewModel: Model<Review>,
    @InjectModel(ServiceRequest.name) private readonly requestModel: Model<ServiceRequest>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    private readonly notifications: NotificationsService,
  ) {}

  // POST /requests/:id/review
  async create(customer: UserDocument, requestId: string, input: CreateReviewInput): Promise<ReviewView> {
    const request = isValidObjectId(requestId) ? await this.requestModel.findById(requestId).exec() : null;
    // Only the customer of this request may review it (anyone else: "not found").
    if (!request || !request.customerId.equals(customer._id)) throw new NotFoundException('Request not found.');
    if (request.status !== 'completed') {
      throw new ConflictException('You can write a review only after the work is completed.');
    }
    if (await this.reviewModel.exists({ requestId: request._id })) {
      throw new ConflictException('You have already reviewed this job. A review cannot be changed.');
    }

    // Review + new rating + notification for the worker: all saved, or nothing saved.
    try {
      await this.notifications.transaction(async (session) => {
        await this.reviewModel.create(
          [
            {
              requestId: request._id,
              customerId: customer._id,
              workerId: request.workerId,
              workerUserId: request.workerUserId,
              rating: input.rating,
              comment: input.comment,
            },
          ],
          { session },
        );
        await this.recalcRating(request.workerId, session);
        await this.notifications.create(
          {
            userId: request.workerUserId,
            type: 'review_new',
            data: { name: shortName(customer.name), rating: String(input.rating) },
            link: `/workers/${String(request.workerId)}`,
          },
          session,
        );
      });
    } catch (err) {
      // Two clicks at the same moment: the unique index on requestId stopped the second one.
      if ((err as { code?: number }).code === 11000) {
        throw new ConflictException('You have already reviewed this job. A review cannot be changed.');
      }
      throw err;
    }
    this.logger.log(`Review for request ${requestId} by ${customer.email}: ${input.rating}★`);
    return this.forRequest(customer, requestId) as Promise<ReviewView>;
  }

  // GET /requests/:id/review — the review of this request (or null), for its customer or worker.
  async forRequest(user: UserDocument, requestId: string): Promise<ReviewView | null> {
    const request = isValidObjectId(requestId) ? await this.requestModel.findById(requestId).exec() : null;
    const isParty = request && (request.customerId.equals(user._id) || request.workerUserId.equals(user._id));
    if (!isParty) throw new NotFoundException('Request not found.');
    const review = await this.reviewModel
      .findOne({ requestId: request._id })
      .populate({ path: 'customerId', select: 'name' })
      .lean<PopulatedReview>()
      .exec();
    return review ? toReviewView(review) : null;
  }

  // GET /workers/:id/reviews?page= — public: visible reviews, newest first, 10 at a time.
  async listForWorker(workerId: string, page: number) {
    if (!isValidObjectId(workerId)) throw new NotFoundException('Worker not found.');
    const size = REVIEW_LIMITS.pageSize;
    const found = await this.reviewModel
      .find({ workerId: new Types.ObjectId(workerId), hidden: false })
      .sort({ createdAt: -1 })
      .skip((page - 1) * size)
      .limit(size + 1) // one extra → tells us if there is another page
      .populate({ path: 'customerId', select: 'name' })
      .lean<PopulatedReview[]>()
      .exec();
    return { items: found.slice(0, size).map(toReviewView), hasMore: found.length > size };
  }

  // Admin action on a reported review: hide it, and recalculate the worker's rating.
  async hide(reviewId: Types.ObjectId, session: ClientSession): Promise<void> {
    const review = await this.reviewModel
      .findOneAndUpdate({ _id: reviewId, hidden: false }, { $set: { hidden: true } }, { session })
      .exec();
    if (!review) throw new ConflictException('This review is already hidden or no longer exists.');
    await this.recalcRating(review.workerId, session);
  }

  // Worker's ratingAvg + ratingCount = average and number of VISIBLE reviews.
  // Recalculated from the reviews themselves (not +1 / -1), so it can never drift.
  private async recalcRating(workerId: Types.ObjectId, session: ClientSession): Promise<void> {
    const [row] = await this.reviewModel
      .aggregate<{ avg: number; count: number }>([
        { $match: { workerId, hidden: false } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      .session(session)
      .exec();
    await this.profileModel
      .updateOne(
        { _id: workerId },
        { $set: { ratingAvg: roundRating(row?.avg), ratingCount: row?.count ?? 0 } },
        { session },
      )
      .exec();
  }
}
