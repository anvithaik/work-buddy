import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ServiceRequest, ServiceRequestSchema } from '../requests/schemas/service-request.schema.js';
import { Review, ReviewSchema } from '../reviews/schemas/review.schema.js';
import { WorkerProfile, WorkerProfileSchema } from '../workers/schemas/worker-profile.schema.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { Report, ReportSchema } from './schemas/report.schema.js';

// Phase 7: complaints from customers and workers (the admin side is in AdminModule).
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Report.name, schema: ReportSchema },
      { name: WorkerProfile.name, schema: WorkerProfileSchema },
      { name: ServiceRequest.name, schema: ServiceRequestSchema },
      { name: Review.name, schema: ReviewSchema },
    ]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
