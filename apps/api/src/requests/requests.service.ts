import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ACCOUNT_SUSPENDED_REASON,
  addDays,
  canDoRequestAction,
  istMoment,
  istToday,
  REQUEST_LIMITS,
  REQUEST_TAB_STATUSES,
  REQUEST_TRANSITIONS,
  type CreateRequestInput,
  type RequestAction,
  type RequestActor,
  type RequestStatus,
  type RequestTab,
} from '@workbuddy/shared';
import { isValidObjectId, Types, type ClientSession, type Model } from 'mongoose';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';
import { WorkerSearchService } from '../workers/worker-search.service.js';
import { actorOf, REQUEST_POPULATE, toRequestView, type PopulatedRequest, type RequestView } from './request-view.js';
import { AvailabilitySlot } from './schemas/availability-slot.schema.js';
import { ServiceRequest, type ServiceRequestDocument } from './schemas/service-request.schema.js';

// Statuses in which a request is still "open" (one at a time per customer + worker).
const OPEN_STATUSES: RequestStatus[] = ['pending', 'accepted', 'in_progress'];

// Reason stored when a pending request is rejected automatically because the
// same slot was given to another customer (the web shows it in EN/ML).
export const SLOT_TAKEN = 'slot_taken';

// Service requests ("bookings"): create, list, and move through the status steps.
@Injectable()
export class RequestsService {
  private readonly logger = new Logger(RequestsService.name);

  constructor(
    @InjectModel(ServiceRequest.name) private readonly requestModel: Model<ServiceRequest>,
    @InjectModel(AvailabilitySlot.name) private readonly slotModel: Model<AvailabilitySlot>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    private readonly workerSearch: WorkerSearchService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------- Create ----------------

  // POST /requests — a customer asks a worker for a service.
  async create(customer: UserDocument, input: CreateRequestInput): Promise<RequestView> {
    await this.workerSearch.findPublic(input.workerId); // 404 unless an approved, active worker
    const profile = await this.profileModel.findById(input.workerId).orFail().exec();

    if (profile.userId.equals(customer._id)) {
      throw new BadRequestException('You cannot send a request to yourself.');
    }
    if (profile.availabilityStatus === 'offline') {
      throw new ConflictException('This worker is offline right now and is not taking requests.');
    }
    if (!profile.categories.some((c) => c.equals(input.categoryId))) {
      throw new BadRequestException('This worker does not offer the chosen service.');
    }

    // One open request per customer + worker (stops repeated requests).
    await this.expireOld({ customerId: customer._id, workerId: profile._id });
    const open = await this.requestModel.exists({
      customerId: customer._id,
      workerId: profile._id,
      status: { $in: OPEN_STATUSES },
    });
    if (open) {
      throw new ConflictException(
        'You already have an open request with this worker. Wait for it to finish, or cancel it first.',
      );
    }

    const when = await this.scheduleFor(profile._id, input);
    let requestId = '';
    // Request + notification for the worker: saved together or not at all.
    await this.notifications.transaction(async (session) => {
      const [request] = await this.requestModel.create(
        [
          {
            customerId: customer._id,
            workerId: profile._id,
            workerUserId: profile.userId,
            categoryId: new Types.ObjectId(input.categoryId),
            description: input.description,
            address: input.address,
            district: input.district,
            pincode: input.pincode,
            customerPhone: input.phone,
            ...when,
            history: [{ status: 'pending', at: new Date(), actor: 'customer' }],
          },
        ],
        { session },
      );
      requestId = request.id as string;
      await this.notifications.create(
        {
          userId: profile.userId,
          type: 'request_new',
          data: { name: customer.name },
          link: `/worker/requests/${requestId}`,
        },
        session,
      );
    });
    this.logger.log(`New service request ${requestId} from ${customer.email}`);
    return this.findOne(customer, requestId);
  }

  // When the work should happen: one of the worker's open slots, or a preferred date (+ time).
  private async scheduleFor(workerId: Types.ObjectId, input: CreateRequestInput) {
    if (input.slotId) {
      const slot = await this.slotModel
        .findOne({ _id: input.slotId, workerId, status: 'open', startAt: { $gt: new Date() } })
        .exec();
      if (!slot) throw new ConflictException('This time slot is no longer available. Please choose another one.');
      return {
        slotId: slot._id,
        schedule: { date: slot.date, startTime: slot.startTime, endTime: slot.endTime },
        startAt: slot.startAt,
        expiresAt: slot.startAt, // a slot can't be accepted after it has started
      };
    }

    const date = input.preferredDate;
    const today = istToday();
    if (!date || date < today || date > addDays(today, REQUEST_LIMITS.daysAhead)) {
      throw new BadRequestException(`Choose a date from today up to ${REQUEST_LIMITS.daysAhead} days ahead.`);
    }
    const startAt = istMoment(date, input.preferredTime ?? '00:00');
    // With a time: expires at that time. Date only: expires when that day ends.
    const expiresAt = input.preferredTime ? startAt : istMoment(addDays(date, 1));
    if (expiresAt <= new Date()) throw new BadRequestException('This time has already passed.');
    return { schedule: { date, startTime: input.preferredTime }, startAt, expiresAt };
  }

  // ---------------- Read ----------------

  // GET /requests/mine (customer) and GET /requests/incoming (worker), one tab at a time.
  async list(user: UserDocument, actor: RequestActor, tab: RequestTab): Promise<RequestView[]> {
    const owner = actor === 'customer' ? { customerId: user._id } : { workerUserId: user._id };
    await this.expireOld(owner);
    const requests = await this.requestModel
      .find({ ...owner, status: { $in: REQUEST_TAB_STATUSES[tab] } })
      // Upcoming work: soonest first. History: most recently changed first.
      .sort(tab === 'history' ? { updatedAt: -1 } : { startAt: 1 })
      .limit(100)
      .populate(REQUEST_POPULATE)
      .lean<PopulatedRequest[]>()
      .exec();
    return requests.map((r) => toRequestView(r, actor));
  }

  // GET /requests/:id — only the customer or the worker of this request may see it.
  async findOne(user: UserDocument, id: string): Promise<RequestView> {
    if (!isValidObjectId(id)) throw new NotFoundException('Request not found.');
    await this.expireOld({ _id: new Types.ObjectId(id) });
    const request = await this.requestModel
      .findById(id)
      .populate(REQUEST_POPULATE)
      .lean<PopulatedRequest>()
      .exec();
    const actor = request ? actorOf(request, user._id) : null;
    // Someone else's request → "not found" (we don't even say it exists).
    if (!request || !actor) throw new NotFoundException('Request not found.');
    return toRequestView(request, actor);
  }

  // ---------------- Change status ----------------

  // PATCH /requests/:id/accept | reject | start | complete | cancel
  // Everything one action changes (request, slot, other requests, job count, notifications)
  // happens in ONE transaction: all saved, or nothing saved.
  async act(user: UserDocument, id: string, action: RequestAction, reason?: string): Promise<RequestView> {
    await this.findOne(user, id); // 404 if missing / not yours (also marks it expired if its time passed)

    await this.notifications.transaction(async (session) => {
      const request = await this.requestModel.findById(id).session(session).orFail().exec();
      const actor: RequestActor = request.customerId.equals(user._id) ? 'customer' : 'worker';
      const from = request.status;
      if (!canDoRequestAction(action, from, actor)) {
        throw new ConflictException(`This request is ${from.replace('_', ' ')} — that is not possible any more.`);
      }
      const to = REQUEST_TRANSITIONS[action].to;
      const now = new Date();

      if (action === 'accept' && request.slotId) await this.bookSlot(request, session, now);
      if (action === 'cancel' && from === 'accepted' && request.slotId) await this.freeSlot(request, session);
      if (action === 'complete') {
        await this.profileModel
          .updateOne({ _id: request.workerId }, { $inc: { completedJobs: 1 } }, { session })
          .exec();
      }

      request.status = to;
      if (reason) request.reason = reason;
      request.history.push({ status: to, at: now, actor, reason });
      await request.save({ session });
      await this.notify(request, action, actor, user.name, reason, session);
    });

    this.logger.log(`Request ${id}: ${action} by ${user.email}`);
    return this.findOne(user, id);
  }

  // Accept with a slot: book it. Only an OPEN slot can be booked — the check and the change
  // are one database step, so two accepts at the same moment can't both win.
  private async bookSlot(request: ServiceRequestDocument, session: ClientSession, now: Date) {
    const slot = await this.slotModel
      .findOneAndUpdate(
        { _id: request.slotId, status: 'open' },
        { $set: { status: 'booked', bookedRequestId: request._id } },
        { session, returnDocument: 'after' },
      )
      .exec();
    if (!slot) throw new ConflictException('This time slot is already booked for another request.');

    // Other customers waiting for the same slot → rejected automatically (your decision).
    const others = await this.requestModel
      .find({ slotId: request.slotId, status: 'pending', _id: { $ne: request._id } })
      .session(session)
      .exec();
    for (const other of others) {
      other.status = 'rejected';
      other.reason = SLOT_TAKEN;
      other.history.push({ status: 'rejected', at: now, actor: 'system', reason: SLOT_TAKEN });
      await other.save({ session });
      await this.notifications.create(
        {
          userId: other.customerId,
          type: 'request_rejected',
          data: { reason: SLOT_TAKEN },
          link: `/dashboard/requests/${other.id as string}`,
        },
        session,
      );
    }
  }

  // An accepted request was cancelled → its slot is free again.
  private async freeSlot(request: ServiceRequestDocument, session: ClientSession) {
    await this.slotModel
      .updateOne(
        { _id: request.slotId, bookedRequestId: request._id },
        { $set: { status: 'open' }, $unset: { bookedRequestId: 1 } },
        { session },
      )
      .exec();
  }

  // Tell the OTHER side what happened (saved in the DB; the bell comes in Phase 6).
  private async notify(
    request: ServiceRequestDocument,
    action: RequestAction,
    actor: RequestActor,
    name: string, // who did it — shown in the notification ("Anvi accepted your request")
    reason: string | undefined,
    session: ClientSession,
  ) {
    const toCustomer = { userId: request.customerId, link: `/dashboard/requests/${request.id as string}` };
    const toWorker = { userId: request.workerUserId, link: `/worker/requests/${request.id as string}` };
    const data: Record<string, string> = reason ? { name, reason } : { name };

    if (action === 'accept') await this.notifications.create({ ...toCustomer, type: 'request_accepted', data }, session);
    if (action === 'reject') await this.notifications.create({ ...toCustomer, type: 'request_rejected', data }, session);
    if (action === 'complete') await this.notifications.create({ ...toCustomer, type: 'request_completed', data }, session);
    if (action === 'cancel') {
      const target = actor === 'customer' ? toWorker : toCustomer;
      await this.notifications.create({ ...target, type: 'request_cancelled', data: { ...data, by: actor } }, session);
    }
  }

  // ---------------- Account suspended (Phase 7) ----------------

  // An admin suspended this account → every open request it is part of (as customer OR
  // worker) is cancelled automatically, booked slots open again, and the OTHER person is told.
  // Runs inside the admin's transaction (session), so it all happens together with the suspension.
  async cancelAllFor(user: UserDocument, session: ClientSession): Promise<number> {
    const open = await this.requestModel
      .find({
        $or: [{ customerId: user._id }, { workerUserId: user._id }],
        status: { $in: OPEN_STATUSES },
      })
      .session(session)
      .exec();
    const now = new Date();
    for (const request of open) {
      if (request.status === 'accepted' && request.slotId) await this.freeSlot(request, session);
      request.status = 'cancelled';
      request.reason = ACCOUNT_SUSPENDED_REASON;
      request.history.push({ status: 'cancelled', at: now, actor: 'system', reason: ACCOUNT_SUSPENDED_REASON });
      await request.save({ session });

      const suspendedIsCustomer = request.customerId.equals(user._id);
      await this.notifications.create(
        {
          userId: suspendedIsCustomer ? request.workerUserId : request.customerId,
          type: 'request_cancelled',
          data: { name: user.name, reason: ACCOUNT_SUSPENDED_REASON, by: 'system' },
          link: suspendedIsCustomer
            ? `/worker/requests/${request.id as string}`
            : `/dashboard/requests/${request.id as string}`,
        },
        session,
      );
    }
    return open.length;
  }

  // ---------------- Expiry ----------------

  // PENDING requests whose time has passed → "expired" (your decision).
  // There is no timer: this runs just before requests are read, so nobody ever sees a stale one.
  private async expireOld(filter: Record<string, unknown>): Promise<void> {
    const now = new Date();
    await this.requestModel
      .updateMany(
        { ...filter, status: 'pending', expiresAt: { $lte: now } },
        { $set: { status: 'expired' }, $push: { history: { status: 'expired', at: now, actor: 'system' } } },
      )
      .exec();
  }
}
