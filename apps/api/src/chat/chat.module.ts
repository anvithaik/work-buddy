import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { ServiceRequest, ServiceRequestSchema } from '../requests/schemas/service-request.schema.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { WorkerProfile, WorkerProfileSchema } from '../workers/schemas/worker-profile.schema.js';
import { WorkersModule } from '../workers/workers.module.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { Conversation, ConversationSchema } from './schemas/conversation.schema.js';
import { Message, MessageSchema } from './schemas/message.schema.js';

// Phase 6: customer ↔ worker chat (text + one photo, ✓/✓✓ seen).
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
      { name: WorkerProfile.name, schema: WorkerProfileSchema },
      { name: ServiceRequest.name, schema: ServiceRequestSchema },
    ]),
    WorkersModule,
    UploadsModule,
    RealtimeModule,
  ],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
