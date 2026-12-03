import { Logger } from '@nestjs/common';
import { WebSocketGateway, WebSocketServer, type OnGatewayConnection } from '@nestjs/websockets';
import type { Types } from 'mongoose';
import type { Server, Socket } from 'socket.io';
import { FirebaseService } from '../firebase/firebase.service.js';
import { UsersService } from '../users/users.service.js';

// Each user listens in their own private "room" (user:<id>). The server sends
// live events (new notification, new chat message, "seen") only to that room.
export const userRoom = (userId: Types.ObjectId | string) => `user:${String(userId)}`;

// The live connection (Socket.IO).
// - Browsers only LISTEN here. Sending (messages, actions) goes through the normal
//   REST API, which already has validation, login checks and error handling.
// - On connect the browser sends its Firebase login token; we check it exactly like
//   FirebaseAuthGuard does. No valid token → disconnected immediately.
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly firebase: FirebaseService,
    private readonly users: UsersService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const auth = client.handshake.auth as { token?: unknown };
      if (typeof auth.token !== 'string' || !auth.token) throw new Error('no token');

      const decoded = await this.firebase.verifyIdToken(auth.token);
      if (decoded.firebase.sign_in_provider === 'password' && !decoded.email_verified) {
        throw new Error('email not verified');
      }
      const user = await this.users.findByFirebaseUid(decoded.uid);
      if (!user || user.status === 'suspended') throw new Error('no active account');

      await client.join(userRoom(user._id));
    } catch (err) {
      this.logger.warn(`Live connection refused: ${err instanceof Error ? err.message : String(err)}`);
      client.disconnect(true);
    }
  }

  // A suspended account: close its open live connections at once (they can't reconnect —
  // handleConnection refuses suspended accounts).
  disconnectUser(userId: Types.ObjectId | string): void {
    this.server.in(userRoom(userId)).disconnectSockets(true);
  }

  // Send an event to every open tab of one user.
  emitToUser(userId: Types.ObjectId | string, event: string, payload: unknown): void {
    this.server.to(userRoom(userId)).emit(event, payload);
  }
}
