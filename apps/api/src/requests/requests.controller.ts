import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  cancelRequestSchema,
  createRequestSchema,
  rejectRequestSchema,
  requestListSchema,
  type CancelRequestInput,
  type CreateRequestInput,
  type RejectRequestInput,
  type RequestListQuery,
} from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { RequestsService } from './requests.service.js';

// Service requests. Every normal account has the "customer" role (approved workers too),
// so @Roles('customer') lets both sides in; the service then checks WHICH side the
// user is on for each request. Worker-only routes add @Roles('worker').
@Controller('requests')
@Roles('customer')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  // POST /requests — customer sends a request to a worker
  @Post()
  create(@CurrentUser() user: UserDocument, @Body({ schema: createRequestSchema }) body: CreateRequestInput) {
    return this.requests.create(user, body);
  }

  // GET /requests/mine?tab=pending|active|history — requests I SENT
  @Get('mine')
  mine(@CurrentUser() user: UserDocument, @Query({ schema: requestListSchema }) query: RequestListQuery) {
    return this.requests.list(user, 'customer', query.tab);
  }

  // GET /requests/incoming?tab=pending|active|history — requests sent TO me (workers)
  @Get('incoming')
  @Roles('worker')
  incoming(@CurrentUser() user: UserDocument, @Query({ schema: requestListSchema }) query: RequestListQuery) {
    return this.requests.list(user, 'worker', query.tab);
  }

  // GET /requests/:id — details (customer or worker of this request only)
  @Get(':id')
  findOne(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.requests.findOne(user, id);
  }

  // PATCH /requests/:id/accept (worker)
  @Patch(':id/accept')
  accept(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.requests.act(user, id, 'accept');
  }

  // PATCH /requests/:id/reject { reason? } (worker)
  @Patch(':id/reject')
  reject(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body({ schema: rejectRequestSchema }) body: RejectRequestInput,
  ) {
    return this.requests.act(user, id, 'reject', body.reason);
  }

  // PATCH /requests/:id/start (worker) — work has begun
  @Patch(':id/start')
  start(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.requests.act(user, id, 'start');
  }

  // PATCH /requests/:id/complete (worker)
  @Patch(':id/complete')
  complete(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.requests.act(user, id, 'complete');
  }

  // PATCH /requests/:id/cancel { reason } (customer, or worker after accepting)
  @Patch(':id/cancel')
  cancel(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body({ schema: cancelRequestSchema }) body: CancelRequestInput,
  ) {
    return this.requests.act(user, id, 'cancel', body.reason);
  }
}
