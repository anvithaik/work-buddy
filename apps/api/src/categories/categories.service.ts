import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { slugify, type CategoryInput, type UpdateCategoryInput } from '@workbuddy/shared';
import { isValidObjectId, Model } from 'mongoose';
import { Category, CategoryDocument } from './schemas/category.schema.js';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(@InjectModel(Category.name) private readonly categoryModel: Model<Category>) {}

  // Active categories, A→Z by English name ("Other" last — see the order field).
  findActive(): Promise<CategoryDocument[]> {
    return this.categoryModel.find({ active: true }).sort({ order: 1, 'name.en': 1 }).exec();
  }

  findBySlug(slug: string): Promise<CategoryDocument | null> {
    return this.categoryModel.findOne({ slug }).exec();
  }

  // How many of these ids are real, active categories? (used to check the worker form)
  countActive(ids: string[]): Promise<number> {
    return this.categoryModel.countDocuments({ _id: { $in: ids }, active: true }).exec();
  }

  // ---------------- Admin (Phase 7) ----------------

  // GET /admin/categories — ALL categories, hidden ones too.
  findAll(): Promise<CategoryDocument[]> {
    return this.categoryModel.find().sort({ order: 1, 'name.en': 1 }).exec();
  }

  // POST /admin/categories — the slug (link id) is made from the English name.
  async create(input: CategoryInput): Promise<CategoryDocument> {
    const slug = slugify(input.nameEn);
    if (!slug) throw new BadRequestException('The English name needs at least one letter or number.');
    try {
      const category = await this.categoryModel.create({
        name: { en: input.nameEn, ml: input.nameMl },
        slug,
        icon: input.icon,
        order: input.order,
      });
      this.logger.log(`Category created: ${slug}`);
      return category;
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new ConflictException('A category with this English name already exists.');
      }
      throw err;
    }
  }

  // PATCH /admin/categories/:id — change names / icon / order, or hide / show.
  // The slug never changes, so old links keep working. There is no delete (your decision).
  async update(id: string, input: UpdateCategoryInput): Promise<CategoryDocument> {
    const set: Record<string, unknown> = {};
    if (input.nameEn !== undefined) set['name.en'] = input.nameEn;
    if (input.nameMl !== undefined) set['name.ml'] = input.nameMl;
    if (input.icon !== undefined) set.icon = input.icon;
    if (input.order !== undefined) set.order = input.order;
    if (input.active !== undefined) set.active = input.active;
    const category = isValidObjectId(id)
      ? await this.categoryModel.findByIdAndUpdate(id, { $set: set }, { returnDocument: 'after' }).exec()
      : null;
    if (!category) throw new NotFoundException('Category not found.');
    this.logger.log(`Category updated: ${category.slug} ${JSON.stringify(set)}`);
    return category;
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
