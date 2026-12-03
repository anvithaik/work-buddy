import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CategoriesModule } from '../categories/categories.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminWorkersController } from './admin-workers.controller.js';
import {
  WorkerProfile,
  WorkerProfileSchema,
} from './schemas/worker-profile.schema.js';
import { PublicWorkersController } from './public-workers.controller.js';
import { WorkerSearchService } from './worker-search.service.js';
import { MyWorkerController } from './workers.controller.js';
import { WorkersService } from './workers.service.js';

// Phase 3: worker applications + admin approval. Phase 4: public search + profile.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: WorkerProfile.name, schema: WorkerProfileSchema },
    ]),
    CategoriesModule,
    UploadsModule,
    UsersModule,
    NotificationsModule,
  ],
  controllers: [
    MyWorkerController,
    AdminWorkersController,
    PublicWorkersController,
  ],
  providers: [WorkersService, WorkerSearchService],
  exports: [WorkersService, WorkerSearchService],
})
export class WorkersModule {}
