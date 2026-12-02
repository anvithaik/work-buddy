import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@workbuddy/shared';
import type { AuthenticatedRequest } from './auth.types.js';

// Decorators are "labels" we stick on routes. The guards read these labels.

// @Public() → anyone can call this route, no login needed (e.g. search workers).
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// @AllowUnregistered() → logged in with Firebase, but no Work Buddy account yet.
// Only used by POST /auth/sync (the route that creates that account).
export const ALLOW_UNREGISTERED_KEY = 'allowUnregistered';
export const AllowUnregistered = () => SetMetadata(ALLOW_UNREGISTERED_KEY, true);

// @Roles('admin') → only these roles may call the route.
export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

// @CurrentUser() user → gives the logged-in user's database record to the handler.
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().user;
});

// @FirebaseUser() decoded → gives the verified Firebase token data (uid, email...).
export const FirebaseUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthenticatedRequest>().firebaseUser;
});
