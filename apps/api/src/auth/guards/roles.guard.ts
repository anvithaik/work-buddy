import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@workbuddy/shared';
import { ROLES_KEY } from '../auth.decorators.js';
import type { AuthenticatedRequest } from '../auth.types.js';

// Runs AFTER FirebaseAuthGuard. If a route has @Roles(...), only those roles pass.
// Example: @Roles('admin') on "approve worker" → a customer gets 403 Forbidden.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // no @Roles label → any logged-in user is fine
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    // Allowed if the user has AT LEAST ONE of the required roles.
    if (!user || !user.roles.some((role) => requiredRoles.includes(role))) {
      throw new ForbiddenException('You do not have permission to do this.');
    }
    return true;
  }
}
