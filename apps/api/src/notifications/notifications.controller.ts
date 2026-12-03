import { Controller, Get, HttpCode, Param, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { NotificationsService } from './notifications.service.js';

// The 🔔 bell. Any logged-in user (no @Roles) — each sees only their own notifications.
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  // GET /notifications → { items: [...latest], unread: 3 }
  @Get()
  latest(@CurrentUser() user: UserDocument) {
    return this.notifications.latest(user._id);
  }

  // PATCH /notifications/read-all (declared before ":id")
  @Patch('read-all')
  @HttpCode(204)
  markAllRead(@CurrentUser() user: UserDocument) {
    return this.notifications.markAllRead(user._id);
  }

  // PATCH /notifications/:id/read
  @Patch(':id/read')
  @HttpCode(204)
  markRead(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.notifications.markRead(user._id, id);
  }
}
