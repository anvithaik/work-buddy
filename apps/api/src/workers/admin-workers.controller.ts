import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  rejectWorkerSchema,
  VERIFICATION_STATUSES,
  type RejectWorkerInput,
  type VerificationStatus,
} from '@workbuddy/shared';
import { z } from 'zod';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkersService } from './workers.service.js';

const listQuerySchema = z.object({ status: z.enum(VERIFICATION_STATUSES).default('pending') });

// Admin review of worker applications. @Roles('admin') on the class → every route here.
@Controller('admin/workers')
@Roles('admin')
export class AdminWorkersController {
  constructor(private readonly workersService: WorkersService) {}

  // GET /admin/workers?status=pending|approved|rejected
  @Get()
  list(@Query({ schema: listQuerySchema }) query: { status: VerificationStatus }) {
    return this.workersService.list(query.status);
  }

  // GET /admin/workers/counts → { pending, approved, rejected }
  // (declared BEFORE ":id" so "counts" is not mistaken for an id)
  @Get('counts')
  counts() {
    return this.workersService.counts();
  }

  // GET /admin/workers/:id — one application with all details and photos.
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.workersService.findOne(id);
  }

  // PATCH /admin/workers/:id/approve
  @Patch(':id/approve')
  approve(@Param('id') id: string, @CurrentUser() admin: UserDocument) {
    return this.workersService.approve(id, admin);
  }

  // PATCH /admin/workers/:id/reject { reason }
  @Patch(':id/reject')
  reject(
    @Param('id') id: string,
    @CurrentUser() admin: UserDocument,
    @Body({ schema: rejectWorkerSchema }) body: RejectWorkerInput,
  ) {
    return this.workersService.reject(id, admin, body.reason);
  }
}
