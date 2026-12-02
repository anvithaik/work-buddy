import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Category, CategoryDocument } from './schemas/category.schema.js';

@Injectable()
export class CategoriesService {
  constructor(@InjectModel(Category.name) private readonly categoryModel: Model<Category>) {}

  // Active categories, A→Z by English name.
  findActive(): Promise<CategoryDocument[]> {
    return this.categoryModel.find({ active: true }).sort({ 'name.en': 1 }).exec();
  }

  // Insert if new, update if the slug already exists → safe to run many times.
  async upsertMany(categories: Category[]): Promise<number> {
    const result = await this.categoryModel.bulkWrite(
      categories.map((c) => ({
        updateOne: { filter: { slug: c.slug }, update: { $set: c }, upsert: true },
      })),
    );
    return result.upsertedCount + result.modifiedCount;
  }
}
