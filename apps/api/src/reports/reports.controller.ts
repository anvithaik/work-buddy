import { Body, Controller, Post } from '@nestjs/common';
import { createReportSchema, type CreateReportInput } from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { ReportsService } from './reports.service.js';

// Normal accounts (customers and workers) send complaints; admins handle them in /admin/reports.
@Controller('reports')
@Roles('customer')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  // POST /reports { targetType, workerId | requestId | reviewId, reason, details }
  @Post()
  create(@CurrentUser() user: UserDocument, @Body({ schema: createReportSchema }) body: CreateReportInput) {
    return this.reports.create(user, body);
  }
}
