import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  OTHER_CATEGORY_SLUG,
  type VerificationStatus,
  type WorkerApplicationInput,
} from '@workbuddy/shared';
import { isValidObjectId, Types, type ClientSession, type Model } from 'mongoose';
import { CategoriesService } from '../categories/categories.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { UsersService } from '../users/users.service.js';
import { WorkerProfile, WorkerProfileDocument } from './schemas/worker-profile.schema.js';

// What the admin list/detail pages need about the applicant.
const APPLICANT_FIELDS = 'name email phone photoUrl createdAt';

@Injectable()
export class WorkersService {
  private readonly logger = new Logger(WorkersService.name);

  constructor(
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    private readonly categoriesService: CategoriesService,
    private readonly uploadsService: UploadsService,
    private readonly usersService: UsersService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ---------------- Worker side ----------------

  // The logged-in user's application (or null if they never applied).
  findMine(userId: Types.ObjectId): Promise<WorkerProfileDocument | null> {
    return this.profileModel.findOne({ userId }).populate('categories').exec();
  }

  // Worker Registration Form submit.
  // - first time          → new profile, status "pending"
  // - after a rejection   → update the same profile, back to "pending"
  // - pending / approved  → refused (nothing to submit)
  async submit(user: UserDocument, input: WorkerApplicationInput): Promise<WorkerProfileDocument> {
    // 1. Categories must really exist (the form could be tampered with).
    const found = await this.categoriesService.countActive(input.categoryIds);
    if (found !== input.categoryIds.length) {
      throw new BadRequestException('One of the chosen categories does not exist. Please choose again.');
    }
    // 2. "Other" chosen → the service name is required. Not chosen → ignore any name sent.
    const other = await this.categoriesService.findBySlug(OTHER_CATEGORY_SLUG);
    const picksOther = !!other && input.categoryIds.includes(other.id as string);
    if (picksOther && !input.otherService) {
      throw new BadRequestException('You chose "Other" — please type the name of your service.');
    }
    // 3. Photos must be this user's own uploads.
    this.uploadsService.assertOwnImages(user.id as string, [input.profilePhoto, ...input.portfolio]);

    const fields = {
      categories: input.categoryIds.map((id) => new Types.ObjectId(id)),
      otherService: picksOther ? input.otherService : undefined,
      skills: input.skills,
      experienceYears: input.experienceYears,
      district: input.district,
      pincode: input.pincode,
      description: input.description,
      contactPhone: input.contactPhone,
      profilePhoto: input.profilePhoto,
      portfolio: input.portfolio,
    };

    const existing = await this.profileModel.findOne({ userId: user._id }).exec();
    if (existing?.verificationStatus === 'pending') {
      throw new ConflictException('Your application is already under review.');
    }
    if (existing?.verificationStatus === 'approved') {
      throw new ConflictException('You are already an approved worker.');
    }

    let profile: WorkerProfileDocument;
    if (existing) {
      // Resubmitting after a rejection: clear the old review.
      existing.set({ ...fields, verificationStatus: 'pending', submittedAt: new Date() });
      existing.set({ rejectionReason: undefined, reviewedAt: undefined, reviewedBy: undefined });
      profile = await existing.save();
      this.logger.log(`Worker application RE-submitted by ${user.email}`);
    } else {
      profile = await this.profileModel.create({ ...fields, userId: user._id });
      this.logger.log(`New worker application from ${user.email}`);
    }
    return profile.populate('categories');
  }

  // ---------------- Admin side ----------------

  // Applications with one status. Pending: oldest first (fair queue). Others: newest first.
  list(status: VerificationStatus): Promise<WorkerProfileDocument[]> {
    return this.profileModel
      .find({ verificationStatus: status })
      .sort({ submittedAt: status === 'pending' ? 1 : -1 })
      .populate('userId', APPLICANT_FIELDS)
      .populate('categories')
      .exec();
  }

  // How many applications are in each status (for the admin dashboard).
  async counts(): Promise<Record<VerificationStatus, number>> {
    const rows = await this.profileModel.aggregate<{ _id: VerificationStatus; count: number }>([
      { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
    ]);
    const result = { pending: 0, approved: 0, rejected: 0 };
    for (const row of rows) result[row._id] = row.count;
    return result;
  }

  async findOne(id: string): Promise<WorkerProfileDocument> {
    const profile = isValidObjectId(id)
      ? await this.profileModel
          .findById(id)
          .populate('userId', APPLICANT_FIELDS)
          .populate('categories')
          .populate('reviewedBy', 'name')
          .exec()
      : null;
    if (!profile) throw new NotFoundException('Worker application not found.');
    return profile;
  }

  // Approve: profile → "approved", account gets the "worker" role, worker is notified.
  // A TRANSACTION makes these 3 writes all-or-nothing: if one fails, none is saved.
  // (notificationsService.transaction also sends the live notification only after saving.)
  async approve(id: string, admin: UserDocument): Promise<WorkerProfileDocument> {
    await this.notificationsService.transaction(async (session) => {
      const profile = await this.takePending(id, session);
      profile.set({ verificationStatus: 'approved', reviewedAt: new Date(), reviewedBy: admin._id });
      profile.set({ rejectionReason: undefined });
      await profile.save({ session });
      await this.usersService.addRole(profile.userId, 'worker', session);
      await this.notificationsService.create(
        { userId: profile.userId, type: 'worker_approved', link: '/worker' },
        session,
      );
    });
    this.logger.log(`Worker application ${id} APPROVED by ${admin.email}`);
    return this.findOne(id);
  }

  // Reject with a reason: the worker sees it and can fix + resubmit.
  async reject(id: string, admin: UserDocument, reason: string): Promise<WorkerProfileDocument> {
    await this.notificationsService.transaction(async (session) => {
      const profile = await this.takePending(id, session);
      profile.set({
        verificationStatus: 'rejected',
        rejectionReason: reason,
        reviewedAt: new Date(),
        reviewedBy: admin._id,
      });
      await profile.save({ session });
      await this.notificationsService.create(
        { userId: profile.userId, type: 'worker_rejected', data: { reason }, link: '/become-worker' },
        session,
      );
    });
    this.logger.log(`Worker application ${id} REJECTED by ${admin.email}`);
    return this.findOne(id);
  }

  // Only a PENDING application can be approved/rejected (no double review).
  private async takePending(id: string, session: ClientSession): Promise<WorkerProfileDocument> {
    const profile = isValidObjectId(id) ? await this.profileModel.findById(id).session(session).exec() : null;
    if (!profile) throw new NotFoundException('Worker application not found.');
    if (profile.verificationStatus !== 'pending') {
      throw new ConflictException(`This application was already ${profile.verificationStatus}.`);
    }
    return profile;
  }
}
