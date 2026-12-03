import dns from 'node:dns';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { envSchema, type Env } from './config/env.schema.js';
import { FavoritesModule } from './favorites/favorites.module.js';
import { RequestsModule } from './requests/requests.module.js';
import { ChatModule } from './chat/chat.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { AdminModule } from './admin/admin.module.js';
import { AiModule } from './ai/ai.module.js';
import { FirebaseModule } from './firebase/firebase.module.js';
import { HealthController } from './health/health.controller.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { UploadsModule } from './uploads/uploads.module.js';
import { UsersModule } from './users/users.module.js';
import { WorkersModule } from './workers/workers.module.js';

// The ROOT module: it plugs every feature module into the app.
@Module({
  imports: [
    // 1. Read .env and validate it with Zod (envSchema). Missing key → app stops.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validationSchema: envSchema,
    }),

    // 2. Connect to MongoDB Atlas using MONGODB_URL from the config.
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const logger = new Logger('MongoDB');

        // Windows/Node.js DNS workaround (see Phase 0). Only if DNS_SERVERS is set.
        const dnsServers = config.get('DNS_SERVERS', { infer: true });
        if (dnsServers) {
          dns.setServers(dnsServers.split(',').map((s) => s.trim()));
          logger.log(`Using DNS servers: ${dnsServers}`);
        }

        return {
          uri: config.get('MONGODB_URL', { infer: true }),
          serverSelectionTimeoutMS: 10_000, // give up after 10s instead of hanging
          retryAttempts: 3,
          onConnectionCreate: (connection) => {
            connection.on('connected', () =>
              logger.log(`Connected ✅ (database: ${connection.name})`),
            );
            connection.on('disconnected', () => logger.warn('Disconnected ⚠️'));
            connection.on('error', (err) =>
              logger.error(`Connection error: ${err.message}`),
            );
          },
        };
      },
    }),

    // 3. Feature modules
    FirebaseModule,
    UsersModule,
    AuthModule,
    CategoriesModule,
    UploadsModule,
    NotificationsModule,
    WorkersModule,
    FavoritesModule,
    RequestsModule,
    ChatModule,
    ReviewsModule,
    ReportsModule,
    AdminModule,
    AiModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
