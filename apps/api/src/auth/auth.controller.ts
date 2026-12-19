import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { syncUserSchema, updateProfileSchema, type SyncUserInput, type UpdateProfileInput } from '@workbuddy/shared';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AllowUnregistered, CurrentUser, FirebaseUser } from './auth.decorators.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // POST /auth/sync — called by the frontend right after Firebase sign-up/sign-in.
  // Creates the Work Buddy account the first time; returns it every time after.
  // @Body({ schema }) → the global validation pipe checks the body with Zod
  // (the SAME schema the frontend form uses).
  @Post('sync')
  @AllowUnregistered()
  sync(
    @FirebaseUser() firebaseUser: DecodedIdToken,
    @Body({ schema: syncUserSchema }) body: SyncUserInput,
  ) {
    return this.authService.sync(firebaseUser, body);
  }

  // GET /auth/me — "who am I?" Returns the logged-in user's account.
  @Get('me')
  me(@CurrentUser() user: UserDocument) {
    return user;
  }

  // PATCH /auth/me — the user changes their own name / mobile ("My profile" page).
  // Always the logged-in user's own account: there is no id in the URL to change.
  @Patch('me')
  updateMe(
    @CurrentUser() user: UserDocument,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileInput,
  ) {
    return this.authService.updateProfile(user, body);
  }
}
