import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
// Mongoose is a CommonJS package: under ESM, Connection/ConnectionStates are not
// named exports, so take the type with "import type" and the value from the default export.
import mongoose, { type Connection } from 'mongoose';
import { Public } from '../auth/auth.decorators.js';

// GET /health — quick "is the server alive and is the database connected?" check.
// Render also uses this URL to know the app is running.
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Public()
  @Get()
  check() {
    const dbConnected = this.connection.readyState === mongoose.ConnectionStates.connected;
    return {
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      time: new Date().toISOString(),
    };
  }
}
