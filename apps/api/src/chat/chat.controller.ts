import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  messagesQuerySchema,
  sendMessageSchema,
  startChatSchema,
  type MessagesQuery,
  type SendMessageInput,
  type StartChatInput,
} from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { ChatService } from './chat.service.js';

// Chat. Every normal account has the "customer" role (approved workers too),
// so @Roles('customer') lets both sides in; ChatService checks the user is IN each chat.
@Controller('conversations')
@Roles('customer')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  // POST /conversations { workerId } — "Chat" button on a worker profile
  @Post()
  start(@CurrentUser() user: UserDocument, @Body({ schema: startChatSchema }) body: StartChatInput) {
    return this.chat.startWithWorker(user, body.workerId);
  }

  // POST /conversations/from-request/:requestId — "Chat" button on a request page
  @Post('from-request/:requestId')
  startFromRequest(@CurrentUser() user: UserDocument, @Param('requestId') requestId: string) {
    return this.chat.startFromRequest(user, requestId);
  }

  // GET /conversations — my chats
  @Get()
  list(@CurrentUser() user: UserDocument) {
    return this.chat.list(user);
  }

  // GET /conversations/unread-count → { count } (declared before ":id")
  @Get('unread-count')
  unreadCount(@CurrentUser() user: UserDocument) {
    return this.chat.unreadCount(user);
  }

  // GET /conversations/:id
  @Get(':id')
  findOne(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.chat.findOne(user, id);
  }

  // GET /conversations/:id/messages?before=<messageId>
  @Get(':id/messages')
  messages(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Query({ schema: messagesQuerySchema }) query: MessagesQuery,
  ) {
    return this.chat.messages(user, id, query.before);
  }

  // POST /conversations/:id/messages { text?, image? }
  @Post(':id/messages')
  send(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body({ schema: sendMessageSchema }) body: SendMessageInput,
  ) {
    return this.chat.send(user, id, body);
  }

  // PATCH /conversations/:id/read — mark the other person's messages as seen
  @Patch(':id/read')
  @HttpCode(204)
  markRead(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.chat.markRead(user, id);
  }
}
