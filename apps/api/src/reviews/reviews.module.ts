import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ServiceRequest, ServiceRequestSchema } from '../requests/schemas/service-request.schema.js';
import { WorkerProfile, WorkerProfileSchema } from '../workers/schemas/worker-profile.schema.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';
import { Review, ReviewSchema } from './schemas/review.schema.js';

// Phase 7: reviews after a completed request + the worker's rating.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Review.name, schema: ReviewSchema },
      { name: ServiceRequest.name, schema: ServiceRequestSchema },
      { name: WorkerProfile.name, schema: WorkerProfileSchema },
    ]),
    NotificationsModule,
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
