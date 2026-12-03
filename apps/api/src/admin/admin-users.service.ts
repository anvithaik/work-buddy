import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ADMIN_PAGE_SIZE, type AdminUserListQuery } from '@workbuddy/shared';
import { isValidObjectId, type ClientSession, type Model, type Types } from 'mongoose';
import { NotificationsService } from '../notifications/notifications.service.js';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { RequestsService } from '../requests/requests.service.js';
import { User, type UserDocument } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Admin → Users: list, suspend (reason required), activate.
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    private readonly requests: RequestsService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // GET /admin/users?q=&kind=&status=&page= — newest accounts first. Admins are never listed.
  async list(query: AdminUserListQuery) {
    const roles =
      query.kind === 'worker'
        ? { $all: ['worker'], $ne: 'admin' }
        : query.kind === 'customer'
          ? { $nin: ['worker', 'admin'] }
          : { $ne: 'admin' };
    const filter: Record<string, unknown> = { roles };
    if (query.status) filter.status = query.status;
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * ADMIN_PAGE_SIZE)
        .limit(ADMIN_PAGE_SIZE)
        .select('name email phone roles status suspendedReason suspendedAt createdAt')
        .lean()
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);
    // Workers: link to their public profile.
    const profiles = await this.profileModel
      .find({ userId: { $in: users.map((u) => u._id) }, verificationStatus: 'approved' })
      .select('userId')
      .lean()
      .exec();
    const profileOf = new Map(profiles.map((p) => [String(p.userId), p._id]));
    return {
      items: users.map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        roles: u.roles,
        status: u.status,
        suspendedReason: u.suspendedReason,
        suspendedAt: u.suspendedAt,
        createdAt: (u as { createdAt?: Date }).createdAt,
        workerId: profileOf.get(String(u._id)) ?? null, // link to the public profile (approved workers)
      })),
      total,
      page: query.page,
      hasMore: query.page * ADMIN_PAGE_SIZE < total,
    };
  }

  // PATCH /admin/users/:id/suspend { reason }
  async suspend(admin: UserDocument, id: string, reason: string) {
    let cancelled = 0;
    await this.notifications.transaction(async (session) => {
      cancelled = await this.suspendInSession(admin, id, reason, session);
    });
    this.afterSuspend(id);
    this.logger.log(`User ${id} suspended by ${admin.email} (${cancelled} open requests cancelled)`);
    return this.userModel.findById(id).select('name email status suspendedReason suspendedAt').lean().exec();
  }

  // The suspension itself, inside a transaction (also used when the admin resolves a report):
  // account → suspended, and its open requests → cancelled (your decision). Returns how many.
  async suspendInSession(admin: UserDocument, id: string | Types.ObjectId, reason: string, session: ClientSession) {
    if (!isValidObjectId(id)) throw new NotFoundException('User not found.');
    const user = await this.userModel.findById(id).session(session).exec();
    if (!user) throw new NotFoundException('User not found.');
    if (user.roles.includes('admin')) throw new BadRequestException('Admin accounts cannot be suspended.');
    if (user._id.equals(admin._id)) throw new BadRequestException('You cannot suspend yourself.');
    if (user.status === 'suspended') throw new ConflictException('This account is already suspended.');

    user.status = 'suspended';
    user.suspendedReason = reason;
    user.suspendedAt = new Date();
    await user.save({ session });
    return this.requests.cancelAllFor(user, session);
  }

  // After the suspension is SAVED: close the account's live connections (chat, bell).
  afterSuspend(id: string | Types.ObjectId): void {
    this.realtime.disconnectUser(id);
  }

  // PATCH /admin/users/:id/activate — back to normal (cancelled requests stay cancelled).
  async activate(admin: UserDocument, id: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('User not found.');
    const user = await this.userModel
      .findOneAndUpdate(
        { _id: id, status: 'suspended' },
        { $set: { status: 'active' }, $unset: { suspendedReason: 1, suspendedAt: 1 } },
        { returnDocument: 'after' },
      )
      .select('name email status')
      .lean()
      .exec();
    if (!user) throw new ConflictException('This account is not suspended.');
    this.logger.log(`User ${id} activated by ${admin.email}`);
    return user;
  }
}
