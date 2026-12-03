import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@workbuddy/shared';
import { RolesGuard } from './roles.guard.js';

// Builds a fake request context with the given user role.
function contextWithRole(role?: Role): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user: role ? { roles: [role] } : undefined }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  it('allows any logged-in user when the route has no @Roles', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextWithRole('customer'))).toBe(true);
  });

  it('allows a user whose role is listed', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);
    expect(guard.canActivate(contextWithRole('admin'))).toBe(true);
  });

  it('blocks a user whose role is not listed', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);
    expect(() => guard.canActivate(contextWithRole('customer'))).toThrow(ForbiddenException);
  });

  it('blocks when there is no user', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['worker']);
    expect(() => guard.canActivate(contextWithRole())).toThrow(ForbiddenException);
  });
});
