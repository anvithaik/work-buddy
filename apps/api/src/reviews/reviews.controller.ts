import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  createReviewSchema,
  reviewListSchema,
  type CreateReviewInput,
  type ReviewListQuery,
} from '@workbuddy/shared';
import { CurrentUser, Public, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { ReviewsService } from './reviews.service.js';

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  // POST /requests/:id/review { rating, comment? } — the customer, after the job is completed.
  @Post('requests/:id/review')
  @Roles('customer')
  create(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body({ schema: createReviewSchema }) body: CreateReviewInput,
  ) {
    return this.reviews.create(user, id, body);
  }

  // GET /requests/:id/review — shown on the request page (customer AND worker).
  @Get('requests/:id/review')
  @Roles('customer')
  forRequest(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.reviews.forRequest(user, id);
  }

  // GET /workers/:id/reviews?page= — public, on the worker profile.
  @Public()
  @Get('workers/:id/reviews')
  list(@Param('id') id: string, @Query({ schema: reviewListSchema }) query: ReviewListQuery) {
    return this.reviews.listForWorker(id, query.page);
  }
}
