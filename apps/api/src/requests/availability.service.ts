import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  addDays,
  istMoment,
  istToday,
  REQUEST_LIMITS,
  type AvailabilityStatus,
  type CreateSlotInput,
} from '@workbuddy/shared';
import { isValidObjectId, Types, type Model } from 'mongoose';
import { WorkerProfile, type WorkerProfileDocument } from '../workers/schemas/worker-profile.schema.js';
import { WorkerSearchService } from '../workers/worker-search.service.js';
import { AvailabilitySlot } from './schemas/availability-slot.schema.js';

// A worker may keep at most this many upcoming slots (stops accidental floods).
const MAX_UPCOMING_SLOTS = 100;

// What anyone may see about a slot.
const SLOT_FIELDS = '_id date startTime endTime startAt endAt status';

// Worker availability: the Available/Busy/Offline status + free time slots.
@Injectable()
export class AvailabilityService {
  constructor(
    @InjectModel(AvailabilitySlot.name) private readonly slotModel: Model<AvailabilitySlot>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    private readonly workerSearch: WorkerSearchService,
  ) {}

  // The logged-in worker's APPROVED profile (the "worker" role alone is not enough:
  // it is checked again here so a profile changed later can't be used).
  async ownProfile(userId: Types.ObjectId): Promise<WorkerProfileDocument> {
    const profile = await this.profileModel.findOne({ userId, verificationStatus: 'approved' }).exec();
    if (!profile) throw new ForbiddenException('Only approved workers can manage availability.');
    return profile;
  }

  // GET /availability → { status, slots } for the worker's own page.
  async mine(userId: Types.ObjectId) {
    const profile = await this.ownProfile(userId);
    const slots = await this.slotModel
      .find({ workerId: profile._id, endAt: { $gt: new Date() } })
      .sort({ startAt: 1 })
      .select(`${SLOT_FIELDS} bookedRequestId`)
      .lean()
      .exec();
    return { status: profile.availabilityStatus, slots };
  }

  // PATCH /availability/status
  async setStatus(userId: Types.ObjectId, status: AvailabilityStatus) {
    const profile = await this.ownProfile(userId);
    profile.availabilityStatus = status;
    await profile.save();
    return { status };
  }

  // POST /availability/slots
  async addSlot(userId: Types.ObjectId, input: CreateSlotInput) {
    const profile = await this.ownProfile(userId);
    const today = istToday();
    const lastDay = addDays(today, REQUEST_LIMITS.daysAhead);
    if (input.date < today || input.date > lastDay) {
      throw new ConflictException(`Choose a date from today up to ${REQUEST_LIMITS.daysAhead} days ahead.`);
    }
    const startAt = istMoment(input.date, input.startTime);
    const endAt = istMoment(input.date, input.endTime);
    if (startAt <= new Date()) throw new ConflictException('This time has already passed.');

    // Two slots overlap when one starts before the other ends AND ends after the other starts.
    const overlap = await this.slotModel.exists({
      workerId: profile._id,
      startAt: { $lt: endAt },
      endAt: { $gt: startAt },
    });
    if (overlap) throw new ConflictException('This time overlaps with one of your other slots.');

    const upcoming = await this.slotModel.countDocuments({ workerId: profile._id, endAt: { $gt: new Date() } });
    if (upcoming >= MAX_UPCOMING_SLOTS) {
      throw new ConflictException(`You can have at most ${MAX_UPCOMING_SLOTS} upcoming slots.`);
    }

    const slot = await this.slotModel.create({ ...input, workerId: profile._id, startAt, endAt });
    return slot.toObject();
  }

  // DELETE /availability/slots/:id — only a slot nobody has booked.
  async removeSlot(userId: Types.ObjectId, slotId: string): Promise<void> {
    const profile = await this.ownProfile(userId);
    const slot = isValidObjectId(slotId)
      ? await this.slotModel.findOne({ _id: slotId, workerId: profile._id }).exec()
      : null;
    if (!slot) throw new NotFoundException('Slot not found.');
    if (slot.status === 'booked') {
      throw new ConflictException('This slot is booked. Cancel the request first if you cannot come.');
    }
    await slot.deleteOne();
  }

  // GET /workers/:id/slots (public) — the worker's open, upcoming slots for the request form.
  async openSlots(workerId: string) {
    await this.workerSearch.findPublic(workerId); // 404 unless an approved, active worker
    const lastDay = addDays(istToday(), REQUEST_LIMITS.daysAhead);
    return this.slotModel
      .find({
        workerId: new Types.ObjectId(workerId),
        status: 'open',
        startAt: { $gt: new Date(), $lt: istMoment(addDays(lastDay, 1)) },
      })
      .sort({ startAt: 1 })
      .select(SLOT_FIELDS)
      .lean()
      .exec();
  }
}
