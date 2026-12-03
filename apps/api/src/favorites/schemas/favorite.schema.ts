import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// "This customer saved this worker." One document per (customer, worker) pair.
@Schema({ timestamps: true })
export class Favorite {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  customerId: Types.ObjectId;

  // The worker PROFILE id (the same id used in /workers/:id).
  @Prop({ type: Types.ObjectId, ref: 'WorkerProfile', required: true })
  workerId: Types.ObjectId;
}

export type FavoriteDocument = HydratedDocument<Favorite>;
export const FavoriteSchema = SchemaFactory.createForClass(Favorite);
// unique pair → saving the same worker twice is impossible, even with double clicks.
FavoriteSchema.index({ customerId: 1, workerId: 1 }, { unique: true });
