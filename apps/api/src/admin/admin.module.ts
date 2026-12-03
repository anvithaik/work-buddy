import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { Report, ReportSchema } from '../reports/schemas/report.schema.js';
import { RequestsModule } from '../requests/requests.module.js';
import { ServiceRequest, ServiceRequestSchema } from '../requests/schemas/service-request.schema.js';
import { ReviewsModule } from '../reviews/reviews.module.js';
import { User, UserSchema } from '../users/schemas/user.schema.js';
import { WorkerProfile, WorkerProfileSchema } from '../workers/schemas/worker-profile.schema.js';
import { AdminOverviewService } from './admin-overview.service.js';
import { AdminReportsService } from './admin-reports.service.js';
import { AdminUsersService } from './admin-users.service.js';
import { AdminController } from './admin.controller.js';

// Phase 7: admin management — stats, users (suspend/activate), reports, all requests.
// (Worker applications: WorkersModule. Categories: CategoriesModule.)
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: WorkerProfile.name, schema: WorkerProfileSchema },
      { name: ServiceRequest.name, schema: ServiceRequestSchema },
      { name: Report.name, schema: ReportSchema },
    ]),
    RequestsModule,
    ReviewsModule,
    NotificationsModule,
    RealtimeModule,
  ],
  controllers: [AdminController],
  providers: [AdminOverviewService, AdminUsersService, AdminReportsService],
})
export class AdminModule {}
