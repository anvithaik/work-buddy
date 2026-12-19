import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { Auth, DecodedIdToken, getAuth } from 'firebase-admin/auth';
import type { Env } from '../config/env.schema.js';
import { normalizePrivateKey } from './private-key.js';

// Wraps the Firebase Admin SDK. The backend uses it to CHECK login tokens
// that the browser got from Firebase — it never sees user passwords.
@Injectable()
export class FirebaseService {
  private readonly logger = new Logger(FirebaseService.name);
  private readonly app: App;

  constructor(config: ConfigService<Env, true>) {
    // getApps() check: don't initialise twice (e.g. during hot reload).
    this.app =
      getApps()[0] ??
      initializeApp({
        credential: cert({
          projectId: config.get('FIREBASE_PROJECT_ID', { infer: true }),
          clientEmail: config.get('FIREBASE_CLIENT_EMAIL', { infer: true }),
          // Clean up however the key was pasted (quotes, "\n" as text, …).
          privateKey: normalizePrivateKey(config.get('FIREBASE_PRIVATE_KEY', { infer: true })),
        }),
      });
    this.logger.log('Firebase Admin initialised ✅');
  }

  get auth(): Auth {
    return getAuth(this.app);
  }

  // Checks the token's signature, expiry and project. Throws if anything is wrong.
  verifyIdToken(token: string): Promise<DecodedIdToken> {
    return this.auth.verifyIdToken(token);
  }
}
