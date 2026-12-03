import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { addDays, AI_LIMITS, type DistanceLabel } from '@workbuddy/shared';
import { Types, type Model } from 'mongoose';
import { AvailabilitySlot } from '../requests/schemas/availability-slot.schema.js';
import { ServiceRequest } from '../requests/schemas/service-request.schema.js';
import { WorkerSearchService } from '../workers/worker-search.service.js';
import {
  checkDay,
  distanceLabel,
  scoreWorker,
  type Candidate,
  type DayJob,
  type DaySlot,
} from './ai-scoring.js';

export interface MatchInput {
  categoryId: Types.ObjectId;
  district?: string;
  pincode?: string;
  date: string;
  time?: string;
  skill?: string;
  userId: Types.ObjectId; // the person asking (their own worker profile is left out)
}

export interface MatchedWorker {
  workerId: Types.ObjectId;
  score: number;
  distance: DistanceLabel;
  freeSlot?: { slotId: Types.ObjectId; date: string; startTime: string; endTime: string };
  ratingAvg: number;
}

export interface MatchResult {
  workers: MatchedWorker[]; // top 5, best first
  candidates: number; // "Available" workers in the area before the day/time check
  suggestDate?: string; // when all were booked: the nearest day (next 7) with a free slot
}

// Finds REAL workers for the understood request and ranks them (top 5).
// Rules (your decisions): status "Available" only · in the asked district / postal area ·
// booked at that day/time → left out · a free slot that day ranks higher.
@Injectable()
export class AiMatchingService {
  constructor(
    private readonly workerSearch: WorkerSearchService,
    @InjectModel(AvailabilitySlot.name) private readonly slotModel: Model<AvailabilitySlot>,
    @InjectModel(ServiceRequest.name) private readonly requestModel: Model<ServiceRequest>,
  ) {}

  async match(input: MatchInput, now = new Date()): Promise<MatchResult> {
    const place = { district: input.district, pincode: input.pincode };
    const candidates = await this.workerSearch.aiCandidates<Candidate>({
      categoryId: input.categoryId,
      district: input.district,
      pincode: input.pincode,
      excludeUserId: input.userId,
    });
    if (candidates.length === 0) return { workers: [], candidates: 0 };

    const ids = candidates.map((c) => c._id);
    // That day's slots and accepted jobs of all candidates — 2 queries in total.
    const [slots, jobs] = await Promise.all([
      this.slotModel
        .find({ workerId: { $in: ids }, date: input.date })
        .select('workerId date startTime endTime status startAt')
        .lean<(DaySlot & { workerId: Types.ObjectId })[]>(),
      this.requestModel
        .find({
          workerId: { $in: ids },
          'schedule.date': input.date,
          status: { $in: ['accepted', 'in_progress'] },
        })
        .select('workerId schedule')
        .lean<{ workerId: Types.ObjectId; schedule: DayJob }[]>(),
    ]);
    const slotsOf = groupBy(slots, (s) => String(s.workerId));
    const jobsOf = groupBy(jobs, (j) => String(j.workerId));

    const ranked: MatchedWorker[] = [];
    for (const worker of candidates) {
      const label = distanceLabel(worker, place);
      if (!label) continue;
      const day = checkDay(
        slotsOf.get(String(worker._id)) ?? [],
        (jobsOf.get(String(worker._id)) ?? []).map((j) => j.schedule),
        input.time,
        now,
      );
      if (day.excluded) continue;
      ranked.push({
        workerId: worker._id,
        score: scoreWorker({ worker, label, place, fit: day.fit, skill: input.skill }),
        distance: label,
        ratingAvg: worker.ratingAvg,
        ...(day.freeSlot && {
          freeSlot: {
            slotId: day.freeSlot._id,
            date: day.freeSlot.date,
            startTime: day.freeSlot.startTime,
            endTime: day.freeSlot.endTime,
          },
        }),
      });
    }

    // Best score first; same score → better rating; then a fixed order (id).
    ranked.sort(
      (a, b) =>
        b.score - a.score ||
        b.ratingAvg - a.ratingAvg ||
        String(a.workerId).localeCompare(String(b.workerId)),
    );
    const workers = ranked.slice(0, AI_LIMITS.topWorkers);
    if (workers.length > 0) return { workers, candidates: candidates.length };

    // Everyone was booked: look for the nearest day (next 7 days) with a free slot.
    const next = await this.slotModel
      .findOne({
        workerId: { $in: ids },
        status: 'open',
        date: { $gt: input.date, $lte: addDays(input.date, 7) },
        startAt: { $gt: now },
      })
      .sort({ startAt: 1 })
      .select('date')
      .lean<{ date: string }>();
    return { workers: [], candidates: candidates.length, suggestDate: next?.date };
  }
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
}
