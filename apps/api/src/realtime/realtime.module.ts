import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { RealtimeGateway } from './realtime.gateway.js';

// Phase 6: the live connection used by notifications and chat.
@Module({
  imports: [UsersModule],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
