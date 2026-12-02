import { syncUserSchema } from '@workbuddy/shared';
import { envSchema } from './env.schema.js';

const validEnv = {
  MONGODB_URL: 'mongodb+srv://u:p@cluster0.x.mongodb.net/workbuddy',
  FIREBASE_PROJECT_ID: 'demo',
  FIREBASE_CLIENT_EMAIL: 'bot@demo.iam.gserviceaccount.com',
  FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n',
  CLOUDINARY_CLOUD_NAME: 'demo',
  CLOUDINARY_API_KEY: '123',
  CLOUDINARY_API_SECRET: 'secret',
  GEMINI_API_KEY: 'key',
};

describe('envSchema', () => {
  it('accepts a complete env and fills defaults', () => {
    const env = envSchema.parse(validEnv);
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGIN).toBe('http://localhost:3000');
  });

  it('rejects a missing MongoDB URL', () => {
    const { MONGODB_URL: _removed, ...rest } = validEnv;
    expect(envSchema.safeParse(rest).success).toBe(false);
  });

  it('rejects a URL that is not MongoDB', () => {
    expect(envSchema.safeParse({ ...validEnv, MONGODB_URL: 'http://x' }).success).toBe(false);
  });
});

describe('syncUserSchema (shared)', () => {
  it('accepts a customer', () => {
    expect(syncUserSchema.safeParse({ role: 'customer', name: 'Anu' }).success).toBe(true);
  });

  it('refuses admin as a role — admins only come from the script', () => {
    expect(syncUserSchema.safeParse({ role: 'admin', name: 'Hacker' }).success).toBe(false);
  });

  it('checks Indian mobile numbers', () => {
    expect(syncUserSchema.safeParse({ role: 'worker', name: 'Raju', phone: '9876543210' }).success).toBe(true);
    expect(syncUserSchema.safeParse({ role: 'worker', name: 'Raju', phone: '12345' }).success).toBe(false);
  });
});
