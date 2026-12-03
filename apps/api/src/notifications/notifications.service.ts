import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { CHAT_LIMITS, type NotificationType } from '@workbuddy/shared';
import { isValidObjectId, type ClientSession, type Connection, type Model, type Types } from 'mongoose';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { Notification, type NotificationDocument } from './schemas/notification.schema.js';

export interface NewNotification {
  userId: Types.ObjectId;
  type: NotificationType;
  data?: Record<string, string>;
  link?: string;
}

// What the browser receives for one notification.
export function toNotificationView(n: NotificationDocument) {
  return { _id: n._id, type: n.type, data: n.data, link: n.link, read: n.read, createdAt: n.get('createdAt') as Date };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  // Notifications created inside a transaction wait here until it is COMMITTED.
  private readonly waiting = new WeakMap<ClientSession, NotificationDocument[]>();

  constructor(
    @InjectModel(Notification.name) private readonly model: Model<Notification>,
    @InjectConnection() private readonly connection: Connection,
    private readonly realtime: RealtimeGateway,
  ) {}

  // Run `work` as ONE MongoDB transaction (all saved, or nothing saved) — like
  // connection.transaction() — and push its notifications live only AFTER it is saved.
  // So nobody ever gets a popup about something that was then undone.
  async transaction(work: (session: ClientSession) => Promise<void>): Promise<void> {
    let queue: NotificationDocument[] = [];
    await this.connection.transaction(async (session) => {
      queue = []; // MongoDB may retry a transaction: each try starts with an empty list
      this.waiting.set(session, queue);
      await work(session);
    });
    for (const n of queue) this.publish(n);
  }

  // Save a notification.
  // - inside this.transaction(): saved with the transaction, pushed live after commit
  // - no session: saved and pushed live straight away
  async create(data: NewNotification, session?: ClientSession): Promise<void> {
    const [doc] = await this.model.create([data], { session });
    if (!session) return this.publish(doc);
    const queue = this.waiting.get(session);
    if (queue) queue.push(doc);
    else this.logger.warn('Notification saved in a transaction not started by NotificationsService — not sent live');
  }

  private publish(n: NotificationDocument): void {
    this.realtime.emitToUser(n.userId, 'notification', toNotificationView(n));
  }

  // ---------------- The bell ----------------

  // GET /notifications → the latest ones + how many are unread.
  async latest(userId: Types.ObjectId) {
    const [items, unread] = await Promise.all([
      this.model.find({ userId }).sort({ createdAt: -1 }).limit(CHAT_LIMITS.notificationsShown).exec(),
      this.model.countDocuments({ userId, read: false }),
    ]);
    return { items: items.map(toNotificationView), unread };
  }

  // PATCH /notifications/:id/read
  async markRead(userId: Types.ObjectId, id: string): Promise<void> {
    const result = isValidObjectId(id)
      ? await this.model.updateOne({ _id: id, userId }, { $set: { read: true } }).exec()
      : null;
    if (!result || result.matchedCount === 0) throw new NotFoundException('Notification not found.');
  }

  // PATCH /notifications/read-all
  async markAllRead(userId: Types.ObjectId): Promise<void> {
    await this.model.updateMany({ userId, read: false }, { $set: { read: true } }).exec();
  }
}
