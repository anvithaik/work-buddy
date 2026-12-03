// One-time migration: old users have `role: "customer"` (one value);
// the new design uses `roles: ["customer"]` (a list). Safe to run again.
// Run in apps/api:  npm run migrate:roles
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { AppModule } from '../app.module.js';

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });

try {
  const users = app.get<Connection>(getConnectionToken()).collection('users');
  const old = await users.find({ role: { $exists: true } }).toArray();
  for (const doc of old) {
    await users.updateOne({ _id: doc._id }, { $set: { roles: [doc.role] }, $unset: { role: '' } });
  }
  console.log(`✅ Migrated ${old.length} user(s) from "role" to "roles".`);
} catch (err) {
  console.error(`❌ Migration failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  await app.close();
}
