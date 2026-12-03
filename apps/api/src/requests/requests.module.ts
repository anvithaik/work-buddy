import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { WorkerProfile, WorkerProfileSchema } from '../workers/schemas/worker-profile.schema.js';
import { WorkersModule } from '../workers/workers.module.js';
import { AvailabilityController, PublicSlotsController } from './availability.controller.js';
import { AvailabilityService } from './availability.service.js';
import { RequestsController } from './requests.controller.js';
import { RequestsService } from './requests.service.js';
import { AvailabilitySlot, AvailabilitySlotSchema } from './schemas/availability-slot.schema.js';
import { ServiceRequest, ServiceRequestSchema } from './schemas/service-request.schema.js';

// Phase 5: worker availability (status + slots) and service requests (booking).
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ServiceRequest.name, schema: ServiceRequestSchema },
      { name: AvailabilitySlot.name, schema: AvailabilitySlotSchema },
      { name: WorkerProfile.name, schema: WorkerProfileSchema },
    ]),
    WorkersModule,
    NotificationsModule,
  ],
  controllers: [RequestsController, AvailabilityController, PublicSlotsController],
  providers: [RequestsService, AvailabilityService],
  exports: [RequestsService], // AdminModule: cancel requests of a suspended account
})
export class RequestsModule {}
