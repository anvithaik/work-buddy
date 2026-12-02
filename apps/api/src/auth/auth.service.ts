import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { SyncUserInput } from '@workbuddy/shared';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { UsersService } from '../users/users.service.js';
import type { UserDocument } from '../users/schemas/user.schema.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly users: UsersService) {}

  async sync(firebaseUser: DecodedIdToken, input: SyncUserInput): Promise<UserDocument> {
    const existing = await this.users.findByFirebaseUid(firebaseUser.uid);
    if (existing) {
      // Already registered: return the account. The role can NOT be changed here,
      // otherwise a customer could turn themselves into a worker by calling sync again.
      if (existing.status === 'suspended') {
        throw new ForbiddenException('Your account has been suspended. Please contact support.');
      }
      return existing;
    }

    if (!firebaseUser.email) {
      throw new BadRequestException('Your login account has no email address.');
    }

    const user = await this.users.create({
      firebaseUid: firebaseUser.uid,
      email: firebaseUser.email,
      name: input.name,
      phone: input.phone,
      role: input.role,
      photoUrl: typeof firebaseUser.picture === 'string' ? firebaseUser.picture : undefined,
    });
    this.logger.log(`New ${user.role} registered: ${user.email}`);
    return user;
  }
}
