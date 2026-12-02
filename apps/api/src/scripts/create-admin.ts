// Makes an existing Firebase user a Work Buddy ADMIN.
// There is NO public admin sign-up — this server-side script is the only way.
//
// Steps:
//   1. Firebase Console → Authentication → Users → Add user (email + password)
//   2. In apps/api:  npm run create-admin -- admin@example.com
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { FirebaseService } from '../firebase/firebase.service.js';
import { UsersService } from '../users/users.service.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('❌ Usage: npm run create-admin -- admin@example.com');
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  // Only real errors — hides the normal "Disconnected" notice when the script closes the DB.
  logger: ['error'],
});

try {
  const firebase = app.get(FirebaseService);
  const users = app.get(UsersService);

  const firebaseUser = await firebase.auth.getUserByEmail(email).catch((err: { code?: string }) => {
    if (err.code === 'auth/user-not-found') {
      throw new Error(
        `No Firebase user with email ${email}. Create it first: Firebase Console → Authentication → Users → Add user.`,
      );
    }
    throw err;
  });

  // The person running this script is trusted, so mark the email as verified
  // (our auth guard requires verified emails for email/password logins).
  if (!firebaseUser.emailVerified) {
    await firebase.auth.updateUser(firebaseUser.uid, { emailVerified: true });
  }

  const admin = await users.upsertAdmin(firebaseUser.uid, email, firebaseUser.displayName ?? 'Admin');
  console.log(`✅ ${admin.email} is now an admin (id: ${admin.id}).`);
} catch (err) {
  console.error(`❌ Could not create admin: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  await app.close();
}
