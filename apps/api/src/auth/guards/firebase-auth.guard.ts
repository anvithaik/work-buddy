import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_ERROR_CODES } from '@workbuddy/shared';
import { FirebaseService } from '../../firebase/firebase.service.js';
import { UsersService } from '../../users/users.service.js';
import { ALLOW_UNREGISTERED_KEY, IS_PUBLIC_KEY } from '../auth.decorators.js';
import type { AuthenticatedRequest } from '../auth.types.js';

// Runs BEFORE every route (registered globally in AuthModule).
// Secure by default: a route is protected unless marked @Public().
//
// Steps:
// 1. Public route?                 → let it through.
// 2. Read "Authorization: Bearer <token>" header.
// 3. Ask Firebase Admin: is this token real and not expired?
// 4. Email/password users must have verified their email.
// 5. Find their Work Buddy account in MongoDB.
// 6. Block suspended accounts.
@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  private readonly logger = new Logger(FirebaseAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly firebase: FirebaseService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new UnauthorizedException('Please log in to continue.');
    }

    try {
      req.firebaseUser = await this.firebase.verifyIdToken(token);
    } catch (err) {
      // Log the real reason for us, send a simple message to the user.
      this.logger.warn(`Token rejected: ${err instanceof Error ? err.message : String(err)}`);
      throw new UnauthorizedException('Your session has expired. Please log in again.');
    }

    const signedInWithPassword = req.firebaseUser.firebase.sign_in_provider === 'password';
    if (signedInWithPassword && !req.firebaseUser.email_verified) {
      throw new ForbiddenException({
        message: 'Please verify your email address before continuing.',
        code: API_ERROR_CODES.EMAIL_NOT_VERIFIED,
      });
    }

    const user = await this.users.findByFirebaseUid(req.firebaseUser.uid);
    if (!user) {
      if (this.reflector.getAllAndOverride<boolean>(ALLOW_UNREGISTERED_KEY, targets)) {
        return true;
      }
      throw new ForbiddenException({
        message: 'Please complete your registration first.',
        code: API_ERROR_CODES.REGISTRATION_REQUIRED,
      });
    }

    if (user.status === 'suspended') {
      throw new ForbiddenException({
        message: 'Your account has been suspended. Please contact support.',
        code: API_ERROR_CODES.ACCOUNT_SUSPENDED,
      });
    }

    req.user = user;
    return true;
  }
}

function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}
