import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkerSearchService } from '../workers/worker-search.service.js';
import { Favorite } from './schemas/favorite.schema.js';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectModel(Favorite.name) private readonly favoriteModel: Model<Favorite>,
    private readonly workerSearch: WorkerSearchService,
  ) {}

  // Saved workers as cards, most recently saved first.
  // Workers who are no longer visible (suspended / not approved) are left out.
  async list(customer: UserDocument) {
    const favorites = await this.favoriteModel
      .find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .exec();
    return this.workerSearch.cardsByIds(favorites.map((f) => f.workerId));
  }

  // Just the ids — the frontend uses them to fill in the ♥ buttons.
  // ownWorkerId = this user's own worker profile (no ♥ is shown on it).
  async ids(
    customer: UserDocument,
  ): Promise<{ ids: string[]; ownWorkerId: string | null }> {
    const [ids, ownWorkerId] = await Promise.all([
      this.favoriteModel
        .find({ customerId: customer._id })
        .distinct('workerId')
        .exec(),
      this.workerSearch.ownProfileId(customer._id),
    ]);
    return { ids: ids.map(String), ownWorkerId };
  }

  // Save a worker. Doing it twice is harmless (upsert).
  async add(customer: UserDocument, workerId: string): Promise<void> {
    await this.workerSearch.findPublic(workerId); // 404 if not a visible worker
    if (await this.workerSearch.isOwnedBy(workerId, customer._id)) {
      throw new BadRequestException('You cannot save your own worker profile.');
    }
    await this.favoriteModel
      .updateOne(
        { customerId: customer._id, workerId: new Types.ObjectId(workerId) },
        {
          $setOnInsert: {
            customerId: customer._id,
            workerId: new Types.ObjectId(workerId),
          },
        },
        { upsert: true },
      )
      .exec();
  }

  // Remove a saved worker. Removing one that was not saved is harmless.
  async remove(customer: UserDocument, workerId: string): Promise<void> {
    if (!Types.ObjectId.isValid(workerId)) return;
    await this.favoriteModel
      .deleteOne({
        customerId: customer._id,
        workerId: new Types.ObjectId(workerId),
      })
      .exec();
  }
}
