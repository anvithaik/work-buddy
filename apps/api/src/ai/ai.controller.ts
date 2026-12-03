import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { aiMessageSchema, type AiMessageInput } from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AiService } from './ai.service.js';

// AI Assistant — logged-in users only (your decision). Every user has the customer role.
@Controller('ai')
@Roles('customer')
export class AiController {
  constructor(private readonly ai: AiService) {}

  // GET /ai/chats — my chat history (newest first)
  @Get('chats')
  list(@CurrentUser() user: UserDocument) {
    return this.ai.list(user);
  }

  // GET /ai/chats/:id — one chat with messages + recommended workers
  @Get('chats/:id')
  get(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.ai.get(user, id);
  }

  // POST /ai/message { chatId?, text, locale } — no chatId = a new chat
  @Post('message')
  message(
    @CurrentUser() user: UserDocument,
    @Body({ schema: aiMessageSchema }) body: AiMessageInput,
  ) {
    return this.ai.message(user, body);
  }

  // DELETE /ai/chats/:id
  @Delete('chats/:id')
  remove(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.ai.remove(user, id);
  }
}
