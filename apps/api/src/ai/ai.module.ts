import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CategoriesModule } from '../categories/categories.module.js';
import {
  AvailabilitySlot,
  AvailabilitySlotSchema,
} from '../requests/schemas/availability-slot.schema.js';
import {
  ServiceRequest,
  ServiceRequestSchema,
} from '../requests/schemas/service-request.schema.js';
import { WorkersModule } from '../workers/workers.module.js';
import { AiMatchingService } from './ai-matching.service.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { GeminiService } from './gemini.service.js';
import { AiChat, AiChatSchema } from './schemas/ai-chat.schema.js';

// Phase 8: AI Assistant — Gemini understands, our code matches real workers.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AiChat.name, schema: AiChatSchema },
      { name: AvailabilitySlot.name, schema: AvailabilitySlotSchema },
      { name: ServiceRequest.name, schema: ServiceRequestSchema },
    ]),
    CategoriesModule,
    WorkersModule,
  ],
  controllers: [AiController],
  providers: [AiService, AiMatchingService, GeminiService],
})
export class AiModule {}
