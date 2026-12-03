import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CHAT_LIMITS, type SendMessageInput } from '@workbuddy/shared';
import { isValidObjectId, Types, type Model } from 'mongoose';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { ServiceRequest } from '../requests/schemas/service-request.schema.js';
import { UploadsService } from '../uploads/uploads.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkerProfile } from '../workers/schemas/worker-profile.schema.js';
import { WorkerSearchService } from '../workers/worker-search.service.js';
import {
  CONVERSATION_POPULATE,
  sideOf,
  toConversationView,
  toMessageView,
  type ChatSide,
  type ConversationView,
  type MessageView,
  type PopulatedConversation,
} from './chat-view.js';
import { Conversation, type ConversationDocument } from './schemas/conversation.schema.js';
import { Message } from './schemas/message.schema.js';

// Chat between a customer and a worker.
// Sending goes through this REST API; the other person receives it live via Socket.IO.
@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Conversation.name) private readonly conversationModel: Model<Conversation>,
    @InjectModel(Message.name) private readonly messageModel: Model<Message>,
    @InjectModel(WorkerProfile.name) private readonly profileModel: Model<WorkerProfile>,
    @InjectModel(ServiceRequest.name) private readonly requestModel: Model<ServiceRequest>,
    private readonly workerSearch: WorkerSearchService,
    private readonly uploads: UploadsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  // ---------------- Start a chat ----------------

  // POST /conversations { workerId } — customer presses "Chat" on a worker's profile.
  // Allowed any time, also when the worker is Offline (your decision).
  async startWithWorker(customer: UserDocument, workerId: string): Promise<ConversationView> {
    await this.workerSearch.findPublic(workerId); // 404 unless an approved, active worker
    const profile = await this.profileModel.findById(workerId).orFail().exec();
    if (profile.userId.equals(customer._id)) {
      throw new BadRequestException('You cannot chat with yourself.');
    }
    const conversation = await this.findOrCreate(customer._id, profile._id, profile.userId);
    return this.view(conversation._id, customer._id);
  }

  // POST /conversations/from-request/:requestId — from a request page.
  // This is how a WORKER starts a chat: only with a customer who sent them a request (your decision).
  async startFromRequest(user: UserDocument, requestId: string): Promise<ConversationView> {
    const request = isValidObjectId(requestId) ? await this.requestModel.findById(requestId).exec() : null;
    const isParty = request && (request.customerId.equals(user._id) || request.workerUserId.equals(user._id));
    if (!request || !isParty) throw new NotFoundException('Request not found.');
    const conversation = await this.findOrCreate(request.customerId, request.workerId, request.workerUserId);
    return this.view(conversation._id, user._id);
  }

  // One chat per customer + worker: return the existing one, or create it.
  private async findOrCreate(
    customerId: Types.ObjectId,
    workerId: Types.ObjectId,
    workerUserId: Types.ObjectId,
  ): Promise<ConversationDocument> {
    try {
      return await this.conversationModel
        .findOneAndUpdate(
          { customerId, workerId },
          { $setOnInsert: { workerUserId, lastActivityAt: new Date() } },
          { upsert: true, returnDocument: 'after' },
        )
        .orFail()
        .exec();
    } catch (err) {
      // Two clicks at the same moment: the unique index stopped a duplicate → use the one that won.
      if ((err as { code?: number }).code === 11000) {
        return this.conversationModel.findOne({ customerId, workerId }).orFail().exec();
      }
      throw err;
    }
  }

  // ---------------- Read ----------------

  // GET /conversations — my chats (as a customer AND as a worker), newest activity first.
  // Chats with no messages yet are not listed.
  async list(user: UserDocument): Promise<ConversationView[]> {
    const conversations = await this.conversationModel
      .find({
        $or: [{ customerId: user._id }, { workerUserId: user._id }],
        lastMessage: { $exists: true },
      })
      .sort({ lastActivityAt: -1 })
      .limit(100)
      .populate(CONVERSATION_POPULATE)
      .lean<PopulatedConversation[]>()
      .exec();
    return conversations.flatMap((c) => {
      const side = sideOf(c, user._id);
      return side ? [toConversationView(c, side)] : [];
    });
  }

  // GET /conversations/unread-count → the number on the 💬 icon.
  async unreadCount(user: UserDocument): Promise<{ count: number }> {
    const sum = async (match: Record<string, unknown>, field: string) => {
      const [row] = await this.conversationModel.aggregate<{ n: number }>([
        { $match: match },
        { $group: { _id: null, n: { $sum: `$${field}` } } },
      ]);
      return row?.n ?? 0;
    };
    const [asCustomer, asWorker] = await Promise.all([
      sum({ customerId: user._id }, 'unreadCustomer'),
      sum({ workerUserId: user._id }, 'unreadWorker'),
    ]);
    return { count: asCustomer + asWorker };
  }

  // GET /conversations/:id
  findOne(user: UserDocument, id: string): Promise<ConversationView> {
    return this.view(id, user._id);
  }

  // GET /conversations/:id/messages?before=<messageId>
  // The newest 30 (oldest → newest); "before" loads the 30 older than that message.
  async messages(user: UserDocument, id: string, before?: string) {
    const { conversation } = await this.loadOwn(user, id);
    const filter: Record<string, unknown> = { conversationId: conversation._id };
    if (before) filter._id = { $lt: new Types.ObjectId(before) };
    const found = await this.messageModel
      .find(filter)
      .sort({ _id: -1 })
      .limit(CHAT_LIMITS.pageSize + 1) // one extra tells us if there are even older ones
      .exec();
    const hasMore = found.length > CHAT_LIMITS.pageSize;
    return { items: found.slice(0, CHAT_LIMITS.pageSize).reverse().map(toMessageView), hasMore };
  }

  // ---------------- Write ----------------

  // POST /conversations/:id/messages { text?, image? }
  async send(user: UserDocument, id: string, input: SendMessageInput): Promise<MessageView> {
    const { conversation, side } = await this.loadOwn(user, id);
    if (input.image) this.uploads.assertOwnImages(user.id as string, [input.image], 'chat');

    const message = await this.messageModel.create({
      conversationId: conversation._id,
      senderId: user._id,
      text: input.text,
      image: input.image,
    });
    const at = message.get('createdAt') as Date;
    // Update the chat list preview + add 1 to the OTHER side's unread count.
    await this.conversationModel
      .updateOne(
        { _id: conversation._id },
        {
          $set: {
            lastMessage: { text: input.text?.slice(0, 120), hasImage: !!input.image, senderId: user._id, at },
            lastActivityAt: at,
          },
          $inc: side === 'customer' ? { unreadWorker: 1 } : { unreadCustomer: 1 },
        },
      )
      .exec();

    const view = toMessageView(message);
    // Live: to the other person, and to my own other open tabs.
    for (const userId of [conversation.customerId, conversation.workerUserId]) {
      this.realtime.emitToUser(userId, 'message', view);
    }
    return view;
  }

  // PATCH /conversations/:id/read — I opened the chat: the other person's messages are now "seen" (✓✓).
  async markRead(user: UserDocument, id: string): Promise<void> {
    const { conversation, side } = await this.loadOwn(user, id);
    const readAt = new Date();
    const result = await this.messageModel
      .updateMany(
        { conversationId: conversation._id, senderId: { $ne: user._id }, readAt: { $exists: false } },
        { $set: { readAt } },
      )
      .exec();
    await this.conversationModel
      .updateOne({ _id: conversation._id }, { $set: side === 'customer' ? { unreadCustomer: 0 } : { unreadWorker: 0 } })
      .exec();
    if (result.modifiedCount > 0) {
      const event = { conversationId: conversation._id, readerId: user._id, readAt };
      for (const userId of [conversation.customerId, conversation.workerUserId]) {
        this.realtime.emitToUser(userId, 'read', event);
      }
    }
  }

  // ---------------- Helpers ----------------

  // The chat, only if this user is in it (otherwise "not found" — we don't even say it exists).
  private async loadOwn(user: UserDocument, id: string): Promise<{ conversation: ConversationDocument; side: ChatSide }> {
    const conversation = isValidObjectId(id) ? await this.conversationModel.findById(id).exec() : null;
    const side = conversation ? sideOf(conversation, user._id) : null;
    if (!conversation || !side) throw new NotFoundException('Chat not found.');
    return { conversation, side };
  }

  private async view(id: Types.ObjectId | string, userId: Types.ObjectId): Promise<ConversationView> {
    const c = isValidObjectId(id)
      ? await this.conversationModel.findById(id).populate(CONVERSATION_POPULATE).lean<PopulatedConversation>().exec()
      : null;
    const side = c ? sideOf(c, userId) : null;
    if (!c || !side) throw new NotFoundException('Chat not found.');
    return toConversationView(c, side);
  }
}
