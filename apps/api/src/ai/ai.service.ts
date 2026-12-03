import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  AI_LIMITS,
  API_ERROR_CODES,
  istToday,
  type AiMessageInput,
  type Locale,
} from '@workbuddy/shared';
import { isValidObjectId, Types, type Model } from 'mongoose';
import { CategoriesService } from '../categories/categories.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkerSearchService } from '../workers/worker-search.service.js';
import { AiMatchingService } from './ai-matching.service.js';
import { AiRateLimiter } from './ai-rate-limit.js';
import { allBookedText, askFor, foundText, noneInAreaText, placeText } from './ai-replies.js';
import {
  buildSystemPrompt,
  cleanGeminiAnswer,
  geminiResponseSchema,
  mergeState,
  missingFields,
  searchKey,
  type UnderstoodRequest,
} from './ai-understanding.js';
import { GeminiService, type GeminiTurn } from './gemini.service.js';
import { AiChat, type AiChatDocument, type AiMessage } from './schemas/ai-chat.schema.js';

// The AI Assistant, step by step for one message:
//  1. rate limit (10/min)  2. Gemini UNDERSTANDS the message (category, place, date…)
//  3. our code CHECKS every value  4. something missing → ask a follow-up question
//  5. all known → our code finds and ranks REAL workers  6. save both messages in the chat.
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly limiter = new AiRateLimiter();

  constructor(
    @InjectModel(AiChat.name) private readonly chatModel: Model<AiChat>,
    private readonly gemini: GeminiService,
    private readonly matching: AiMatchingService,
    private readonly categories: CategoriesService,
    private readonly workerSearch: WorkerSearchService,
  ) {}

  // GET /ai/chats — the history sidebar (newest first).
  async list(user: UserDocument) {
    const chats = await this.chatModel
      .find({ userId: user._id })
      .sort({ updatedAt: -1 })
      .limit(AI_LIMITS.chatsPerUser)
      .select('title updatedAt')
      .lean<{ _id: Types.ObjectId; title: string; updatedAt: Date }[]>();
    return chats.map((c) => ({ _id: c._id, title: c.title, updatedAt: c.updatedAt }));
  }

  // GET /ai/chats/:id — one chat with its messages and FRESH worker cards.
  async get(user: UserDocument, id: string) {
    return this.view(await this.findOwn(user, id));
  }

  // DELETE /ai/chats/:id
  async remove(user: UserDocument, id: string) {
    const chat = await this.findOwn(user, id);
    await chat.deleteOne();
    return { deleted: true };
  }

  // POST /ai/message — the user's message in, the assistant's answer out.
  async message(user: UserDocument, input: AiMessageInput) {
    if (!this.limiter.take(String(user._id))) {
      throw new HttpException(
        {
          message: 'You are sending messages too fast. Please wait a minute.',
          code: API_ERROR_CODES.AI_RATE_LIMIT,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const chat = input.chatId ? await this.findOwn(user, input.chatId) : null;
    if (chat && chat.messages.length + 2 > AI_LIMITS.messagesPerChat) {
      throw new BadRequestException({
        message: 'This chat is full. Please start a new chat.',
        code: API_ERROR_CODES.AI_CHAT_FULL,
      });
    }

    const categories = await this.categories.findActive();
    const slugs = categories.map((c) => c.slug);
    const today = istToday();
    const oldState: UnderstoodRequest = chat ? stateOf(chat) : {};
    // An old chat opened days later: a date that has passed must be asked again.
    if (oldState.date && oldState.date < today) oldState.date = undefined;

    // 2. Gemini understands the message (sees the last messages for context).
    const raw = await this.gemini.generateJson(
      buildSystemPrompt({
        categories,
        state: oldState,
        today,
        locale: input.locale,
        alreadySearched: !!chat?.lastSearchKey && chat.lastSearchKey === searchKey(oldState),
      }),
      this.turns(chat, input.text),
      geminiResponseSchema(slugs),
    );

    // 3. Check every value; merge with what we knew.
    const answer = cleanGeminiAnswer(raw, { categorySlugs: new Set(slugs), today });
    const lang: Locale = answer.language;
    const state = mergeState(oldState, answer.fields);
    const missing = missingFields(state);
    const now = new Date();

    const reply: Omit<AiMessage, 'at'> = { role: 'assistant', text: '', lang };
    let lastSearchKey = chat?.lastSearchKey;

    if (missing.length > 0) {
      // 4. Ask a follow-up question (ours when Gemini's answer can't be trusted).
      reply.text = answer.dropped || !answer.reply ? askFor(missing[0], lang) : answer.reply;
    } else if (searchKey(state) === chat?.lastSearchKey) {
      // Same request as before (e.g. "thanks") → just the friendly reply, no new search.
      reply.text = answer.reply || askFor('date', lang);
    } else {
      // 5. Everything known → find real workers.
      const category = categories.find((c) => c.slug === state.category);
      if (!category) throw new BadRequestException('Unknown service category.');
      const result = await this.matching.match(
        {
          categoryId: category._id,
          district: state.district,
          pincode: state.pincode,
          date: state.date ?? today,
          time: state.time,
          skill: state.skill,
          userId: user._id,
        },
        now,
      );
      const words = {
        lang,
        category: category.name[lang],
        place: placeText(state, lang),
        date: state.date ?? today,
        time: state.time,
      };
      if (result.workers.length > 0) {
        reply.text = foundText({ ...words, count: result.workers.length });
        reply.workers = result.workers.map((w) => ({
          workerId: w.workerId,
          score: w.score,
          distance: w.distance,
          freeSlot: w.freeSlot,
        }));
        reply.search = {
          categoryId: category._id,
          date: words.date,
          time: state.time,
          district: state.district,
          pincode: state.pincode,
          notes: state.notes,
        };
      } else if (result.candidates === 0) {
        reply.text = noneInAreaText(words);
      } else {
        reply.text = allBookedText({ ...words, suggest: result.suggestDate });
      }
      lastSearchKey = searchKey(state);
      this.logger.log(
        `AI search ${lastSearchKey} → ${result.workers.length} of ${result.candidates} candidates`,
      );
    }

    // 6. Save the user's message and the answer.
    const messages = [
      { role: 'user' as const, text: input.text, lang, at: now },
      { ...reply, at: new Date(now.getTime() + 1) },
    ];
    let saved: AiChatDocument;
    if (chat) {
      chat.messages.push(...messages);
      chat.state = state;
      chat.lastSearchKey = lastSearchKey;
      saved = await chat.save();
    } else {
      saved = await this.chatModel.create({
        userId: user._id,
        title: input.text.replace(/\s+/g, ' ').slice(0, 60),
        messages,
        state,
        lastSearchKey,
      });
      await this.trimOldChats(user._id);
    }
    return this.view(saved);
  }

  // ---------------- helpers ----------------

  private async findOwn(user: UserDocument, id: string): Promise<AiChatDocument> {
    const chat = isValidObjectId(id)
      ? await this.chatModel.findOne({ _id: id, userId: user._id })
      : null;
    if (!chat) throw new NotFoundException('Chat not found.');
    return chat;
  }

  // The last messages + the new one, in Gemini's format. Gemini wants the user first.
  private turns(chat: AiChatDocument | null, text: string): GeminiTurn[] {
    const past = (chat?.messages ?? [])
      .slice(-AI_LIMITS.historyForAi)
      .map((m): GeminiTurn => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text }));
    while (past[0]?.role === 'model') past.shift();
    return [...past, { role: 'user', text }];
  }

  // Keep only the newest 20 chats of this user (your limit).
  private async trimOldChats(userId: Types.ObjectId) {
    const old = await this.chatModel
      .find({ userId })
      .sort({ updatedAt: -1 })
      .skip(AI_LIMITS.chatsPerUser)
      .select('_id')
      .lean<{ _id: Types.ObjectId }[]>();
    if (old.length > 0) await this.chatModel.deleteMany({ _id: { $in: old.map((c) => c._id) } });
  }

  // What the web gets. Worker cards are read NOW from the database, so name, photo,
  // rating and Available/Busy are always current; a worker who was hidden or
  // suspended meanwhile simply disappears from old recommendations.
  private async view(chat: AiChatDocument) {
    const ids = [
      ...new Set(chat.messages.flatMap((m) => (m.workers ?? []).map((w) => String(w.workerId)))),
    ].map((id) => new Types.ObjectId(id));
    const cards = await this.workerSearch.cardsByIds(ids);
    const cardOf = new Map(cards.map((c) => [String(c._id), c]));

    return {
      _id: chat._id,
      title: chat.title,
      updatedAt: chat.get('updatedAt') as Date,
      messages: chat.messages.map((m) => ({
        _id: m._id,
        role: m.role,
        text: m.text,
        lang: m.lang,
        at: m.at,
        ...(m.search && { search: m.search }),
        ...(m.workers && {
          workers: m.workers
            .map((w) => {
              const card = cardOf.get(String(w.workerId));
              return card
                ? { worker: card, score: w.score, distance: w.distance, freeSlot: w.freeSlot }
                : null;
            })
            .filter((w) => w !== null),
        }),
      })),
    };
  }
}

function stateOf(chat: AiChatDocument): UnderstoodRequest {
  const s = chat.state;
  return {
    category: s.category,
    skill: s.skill,
    district: s.district,
    pincode: s.pincode,
    date: s.date,
    time: s.time,
    notes: s.notes,
  };
}
