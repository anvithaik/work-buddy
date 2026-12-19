import { Logger, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import type { Env } from './config/env.schema.js';
import { SocketIoAdapter } from './realtime/socket-io.adapter.js';
import { parseCorsOrigins } from './config/cors-origins.js';

// A home-network address (10.x.x.x, 172.16–31.x.x, 192.168.x.x) on the website's port 3000.
const DEV_LAN_ORIGIN = /^http:\/\/(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}:3000$/;

// Entry point: this is the first code that runs when the backend starts.
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // CORS: allow our Next.js frontend (a different address) to call this API.
  const origins: (string | RegExp)[] = parseCorsOrigins(config.get('CORS_ORIGIN', { infer: true }));
  // Not secret: printed so a wrong value is easy to spot in the hosting logs.
  Logger.log(`Allowed websites (CORS): ${origins.join(', ')}`, 'Bootstrap');
  // Development only: also allow the website opened by the laptop's WiFi IP
  // (testing on a phone), whatever that IP is after a WiFi change.
  if (config.get('NODE_ENV', { infer: true }) === 'development') {
    origins.push(DEV_LAN_ORIGIN);
  }
  app.enableCors({ origin: origins });
  // The live connection (Socket.IO, Phase 6) uses the same allowed addresses.
  app.useWebSocketAdapter(new SocketIoAdapter(app, origins));

  // Validate every @Body({ schema }) / @Query({ schema }) with its Zod schema.
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  // Turn every error into the same JSON shape + a log line (no silent errors).
  app.useGlobalFilters(new AllExceptionsFilter());

  // Close the MongoDB connection cleanly when the server stops.
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  Logger.log(`🚀 Work Buddy API running on http://localhost:${port}`, 'Bootstrap');
}

await bootstrap();
