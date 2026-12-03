import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// Name in both UI languages (English + Malayalam toggle).
@Schema({ _id: false })
export class LocalizedName {
  @Prop({ type: String, required: true, trim: true })
  en: string;

  @Prop({ type: String, required: true, trim: true })
  ml: string;
}
const LocalizedNameSchema = SchemaFactory.createForClass(LocalizedName);

// A service category, e.g. Electrician, Plumber.
@Schema({ timestamps: true })
export class Category {
  @Prop({ type: LocalizedNameSchema, required: true })
  name: LocalizedName;

  // URL-friendly id, e.g. "ac-technician". unique → no duplicates.
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  // Name of a Lucide React icon, shown on the frontend (e.g. "Zap").
  @Prop({ type: String, required: true })
  icon: string;

  // Display order: smaller first. "Other" uses 100 so it is always last.
  @Prop({ type: Number, default: 0 })
  order?: number;

  // Admin can hide a category without deleting it.
  @Prop({ type: Boolean, default: true })
  active: boolean;
}

export type CategoryDocument = HydratedDocument<Category>;
export const CategorySchema = SchemaFactory.createForClass(Category);
