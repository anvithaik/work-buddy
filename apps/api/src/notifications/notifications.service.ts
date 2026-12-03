import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { NotificationType } from '@workbuddy/shared';
import { ClientSession, Model, Types } from 'mongoose';
import { Notification } from './schemas/notification.schema.js';

@Injectable()
export class NotificationsService {
  constructor(@InjectModel(Notification.name) private readonly model: Model<Notification>) {}

  // Save a notification. `session` lets it be part of a transaction
  // (e.g. "approve worker" + "notify worker" succeed or fail together).
  async create(
    data: { userId: Types.ObjectId; type: NotificationType; data?: Record<string, string>; link?: string },
    session?: ClientSession,
  ): Promise<void> {
    await this.model.create([data], { session });
  }
}
