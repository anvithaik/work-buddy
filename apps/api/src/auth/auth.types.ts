import type { Request } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { UserDocument } from '../users/schemas/user.schema.js';

// A request after FirebaseAuthGuard has checked it.
export interface AuthenticatedRequest extends Request {
  firebaseUser?: DecodedIdToken; // who Firebase says this is
  user?: UserDocument; // their Work Buddy account (missing before /auth/sync)
}
