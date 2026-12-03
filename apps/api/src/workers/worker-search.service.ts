import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { INDIAN_MOBILE_REGEX, type WorkerSearchQuery, type WorkerSort } from '@workbuddy/shared';
import {
  isValidObjectId,
  Types,
  type Model,
  type PipelineStage,
} from 'mongoose';
import { CategoriesService } from '../categories/categories.service.js';
import { WorkerProfile } from './schemas/worker-profile.schema.js';

// What everyone may see about a worker. NO phone, NO email here: the phone goes only to
// LOGGED-IN users, through GET /workers/phones (the "Call" button, Phase 8 decision).
const CARD_FIELDS = {
  _id: 1,
  name: '$user.name',
  profilePhoto: 1,
  categories: {
    $map: {
      input: '$cats',
      as: 'c',
      in: {
        _id: '$$c._id',
        slug: '$$c.slug',
        icon: '$$c.icon',
        name: '$$c.name',
      },
    },
  },
  otherService: 1,
  district: 1,
  pincode: 1,
  experienceYears: 1,
  ratingAvg: 1,
  ratingCount: 1,
  completedJobs: 1,
  availabilityStatus: 1,
};

// Sorting rules (see WORKER_SORTS in @workbuddy/shared). _id at the end keeps
// the order stable, so "Load more" never shows the same worker twice.
const SORTS: Record<WorkerSort, Record<string, 1 | -1>> = {
  best: {
    proximity: -1,
    ratingAvg: -1,
    ratingCount: -1,
    experienceYears: -1,
    _id: 1,
  },
  rating: { ratingAvg: -1, ratingCount: -1, experienceYears: -1, _id: 1 },
  experience: { experienceYears: -1, ratingAvg: -1, _id: 1 },
  newest: { reviewedAt: -1, _id: -1 },
};

// "plumb.er" typed by a user must not act as a regex pattern → escape special characters.
const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Public side of worker profiles: Find Workers search, worker profile page, counts.
// Only APPROVED profiles of ACTIVE (not suspended) accounts are ever returned.
@Injectable()
export class WorkerSearchService {
  constructor(
    @InjectModel(WorkerProfile.name)
    private readonly profileModel: Model<WorkerProfile>,
    private readonly categoriesService: CategoriesService,
  ) {}

  // The first steps shared by every public query:
  // approved only → join the account (name, status) → active accounts only → join categories.
  private visible(match: Record<string, unknown>): PipelineStage[] {
    return [
      { $match: { ...match, verificationStatus: 'approved' } },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
          pipeline: [{ $project: { name: 1, status: 1, createdAt: 1 } }],
        },
      },
      { $unwind: '$user' },
      { $match: { 'user.status': 'active' } },
      {
        $lookup: {
          from: 'categories',
          localField: 'categories',
          foreignField: '_id',
          as: 'cats',
        },
      },
    ];
  }

  // GET /workers — Find Workers.
  async search(query: WorkerSearchQuery) {
    const empty = {
      items: [],
      total: 0,
      page: query.page,
      pageSize: query.limit,
      hasMore: false,
    };
    const match: Record<string, unknown> = {};

    if (query.category) {
      const category = await this.categoriesService.findBySlug(query.category);
      if (!category) return empty; // unknown category → nothing to show (not an error)
      match.categories = category._id;
    }
    if (query.district) match.district = query.district;
    if (query.minExperience !== undefined)
      match.experienceYears = { $gte: query.minExperience };
    if (query.minRating !== undefined)
      match.ratingAvg = { $gte: query.minRating };
    if (query.availability) match.availabilityStatus = query.availability;

    const pipeline = this.visible(match);

    // Free text: worker name, skills, description, "Other" service, category names (EN + ML).
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      pipeline.push({
        $match: {
          $or: [
            { 'user.name': rx },
            { skills: rx },
            { description: rx },
            { otherService: rx },
            { 'cats.name.en': rx },
            { 'cats.name.ml': rx },
          ],
        },
      });
    }

    // "Nearest first": same PIN = 3, same first 4 digits = 2, same first 3 digits
    // (same postal area) = 1, else 0. Without a PIN everyone gets 0.
    const pin = query.pincode;
    pipeline.push({
      $addFields: {
        proximity: pin
          ? {
              $switch: {
                // oxlint-disable unicorn/no-thenable -- MongoDB $switch REQUIRES a key named "then"
                branches: [
                  { case: { $eq: ['$pincode', pin] }, then: 3 },
                  {
                    case: {
                      $eq: [{ $substrCP: ['$pincode', 0, 4] }, pin.slice(0, 4)],
                    },
                    then: 2,
                  },
                  {
                    case: {
                      $eq: [{ $substrCP: ['$pincode', 0, 3] }, pin.slice(0, 3)],
                    },
                    then: 1,
                  },
                ],
                // oxlint-enable unicorn/no-thenable
                default: 0,
              },
            }
          : 0,
      },
    });

    pipeline.push(
      { $sort: SORTS[query.sort] },
      {
        // One trip to the database: this page's workers AND the total count.
        $facet: {
          items: [
            { $skip: (query.page - 1) * query.limit },
            { $limit: query.limit },
            {
              $project: { ...CARD_FIELDS, skills: { $slice: ['$skills', 4] } },
            },
          ],
          total: [{ $count: 'n' }],
        },
      },
    );

    const [result] = await this.profileModel.aggregate<{
      items: unknown[];
      total: { n: number }[];
    }>(pipeline);
    const total = result?.total[0]?.n ?? 0;
    return {
      items: result?.items ?? [],
      total,
      page: query.page,
      pageSize: query.limit,
      hasMore: query.page * query.limit < total,
    };
  }

  // GET /workers/:id — the public worker profile page.
  async findPublic(id: string) {
    const [profile] = isValidObjectId(id)
      ? await this.profileModel.aggregate([
          ...this.visible({ _id: new Types.ObjectId(id) }),
          {
            $project: {
              ...CARD_FIELDS,
              skills: 1,
              description: 1,
              portfolio: 1,
              memberSince: '$user.createdAt',
            },
          },
        ])
      : [];
    if (!profile) throw new NotFoundException('Worker not found.');
    return profile as Record<string, unknown>;
  }

  // GET /workers/phones?ids= — { "<workerId>": "9876543210" | null } for the "Call" buttons.
  // Only visible workers (approved + active). A missing / invalid number → null
  // (the button is then disabled with a message).
  async phones(ids: string[]): Promise<Record<string, string | null>> {
    const rows = await this.profileModel.aggregate<{ _id: Types.ObjectId; contactPhone?: string }>([
      ...this.visible({ _id: { $in: ids.map((id) => new Types.ObjectId(id)) } }),
      { $project: { contactPhone: 1 } },
    ]);
    return Object.fromEntries(
      rows.map((r) => {
        const phone = r.contactPhone?.replace(/\D/g, '').slice(-10) ?? '';
        return [String(r._id), INDIAN_MOBILE_REGEX.test(phone) ? phone : null];
      }),
    );
  }

  // AI Assistant: visible workers of ONE category whose status is "Available",
  // in the asked district OR the same postal area (first 3 PIN digits).
  // The user's own worker profile is left out. Ranking happens in ai-scoring.ts.
  async aiCandidates<T>(opts: {
    categoryId: Types.ObjectId;
    district?: string;
    pincode?: string;
    excludeUserId: Types.ObjectId;
  }): Promise<T[]> {
    const near: Record<string, unknown>[] = [];
    if (opts.district) near.push({ district: opts.district });
    if (opts.pincode) near.push({ pincode: { $regex: `^${opts.pincode.slice(0, 3)}` } });
    if (near.length === 0) return [];
    return this.profileModel.aggregate<T>([
      ...this.visible({
        categories: opts.categoryId,
        availabilityStatus: 'available',
        userId: { $ne: opts.excludeUserId },
        $or: near,
      }),
      {
        $project: {
          district: 1,
          pincode: 1,
          skills: 1,
          description: 1,
          otherService: 1,
          experienceYears: 1,
          ratingAvg: 1,
          ratingCount: 1,
          completedJobs: 1,
        },
      },
      { $limit: 300 }, // safety cap; Kerala areas have far fewer workers per category
    ]);
  }

  // Is this worker profile the user's own? (A worker can't save themselves.)
  async isOwnedBy(workerId: string, userId: Types.ObjectId): Promise<boolean> {
    if (!isValidObjectId(workerId)) return false;
    return (await this.profileModel.exists({ _id: workerId, userId })) !== null;
  }

  // Id of this user's own worker profile (any status), or null if they never applied.
  // Lets the frontend hide the ♥ button on the user's own profile.
  async ownProfileId(userId: Types.ObjectId): Promise<string | null> {
    const own = await this.profileModel.exists({ userId });
    return own ? String(own._id) : null;
  }

  // Cards for a list of worker ids, in the SAME order as the ids (used by Favorites).
  async cardsByIds(ids: Types.ObjectId[]) {
    if (ids.length === 0) return [];
    const cards = await this.profileModel.aggregate<{ _id: Types.ObjectId }>([
      ...this.visible({ _id: { $in: ids } }),
      { $project: { ...CARD_FIELDS, skills: { $slice: ['$skills', 4] } } },
    ]);
    const byId = new Map(cards.map((c) => [String(c._id), c]));
    return ids.map((id) => byId.get(String(id))).filter((c) => c !== undefined);
  }

  // GET /workers/category-counts — how many visible workers offer each category.
  async categoryCounts(): Promise<Record<string, number>> {
    const rows = await this.profileModel.aggregate<{
      _id: string;
      count: number;
    }>([
      ...this.visible({}),
      { $unwind: '$cats' },
      { $group: { _id: '$cats.slug', count: { $sum: 1 } } },
    ]);
    return Object.fromEntries(rows.map((r) => [r._id, r.count]));
  }
}
