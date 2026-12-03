import { Body, Controller, Get, Post } from '@nestjs/common';
import { workerApplicationSchema, type WorkerApplicationInput } from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { WorkersService } from './workers.service.js';

// The logged-in user's OWN worker application ("Switch to Worker" → form → status).
@Controller('workers/me')
@Roles('customer')
export class MyWorkerController {
  constructor(private readonly workersService: WorkersService) {}

  // GET /workers/me/application → { application: {...} } or { application: null }
  @Get('application')
  async getMine(@CurrentUser() user: UserDocument) {
    return { application: await this.workersService.findMine(user._id) };
  }

  // POST /workers/me/application — submit (or re-submit after rejection) the form.
  @Post('application')
  submit(
    @CurrentUser() user: UserDocument,
    @Body({ schema: workerApplicationSchema }) body: WorkerApplicationInput,
  ) {
    return this.workersService.submit(user, body);
  }
}
