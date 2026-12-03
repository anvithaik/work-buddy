import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import type { Env } from '../config/env.schema.js';
import { signParams, UploadsService } from './uploads.service.js';

describe('signParams', () => {
  it('matches the example signature from the Cloudinary documentation', () => {
    const signature = signParams(
      { timestamp: 1315060510, public_id: 'sample_image', eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop' },
      'abcd',
    );
    expect(signature).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e');
  });
});

describe('UploadsService', () => {
  // A fake config: only the values this service reads.
  const values: Partial<Env> = {
    CLOUDINARY_CLOUD_NAME: 'demo-cloud',
    CLOUDINARY_API_KEY: '123',
    CLOUDINARY_API_SECRET: 'secret',
  };
  const config = { get: (key: keyof Env) => values[key] } as unknown as ConfigService<Env, true>;
  const service = new UploadsService(config);
  const userId = '665f1c2a9b1e8a0012345678';

  it('signs an upload into the user own folder, without exposing the secret', () => {
    const result = service.createSignature(userId, 'profile');
    expect(result.folder).toBe(`workbuddy/workers/${userId}/profile`);
    expect(result.signature).toMatch(/^[a-f\d]{40}$/);
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('accepts the user own image', () => {
    const publicId = `workbuddy/workers/${userId}/profile/abc`;
    const url = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${publicId}.jpg`;
    expect(() => service.assertOwnImages(userId, [{ url, publicId }])).not.toThrow();
  });

  it("rejects another user's image", () => {
    const publicId = 'workbuddy/workers/someone-else/profile/abc';
    const url = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${publicId}.jpg`;
    expect(() => service.assertOwnImages(userId, [{ url, publicId }])).toThrow(BadRequestException);
  });

  it('chat photos go to a separate chat folder, and a worker photo is not accepted as a chat photo', () => {
    expect(service.createSignature(userId, 'chat').folder).toBe(`workbuddy/chat/${userId}`);
    const chatId = `workbuddy/chat/${userId}/xyz`;
    const chatUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${chatId}.jpg`;
    expect(() => service.assertOwnImages(userId, [{ url: chatUrl, publicId: chatId }], 'chat')).not.toThrow();
    const workerId = `workbuddy/workers/${userId}/profile/abc`;
    const workerUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v1/${workerId}.jpg`;
    expect(() => service.assertOwnImages(userId, [{ url: workerUrl, publicId: workerId }], 'chat')).toThrow(
      BadRequestException,
    );
  });

  it('rejects an image from a different Cloudinary account', () => {
    const publicId = `workbuddy/workers/${userId}/profile/abc`;
    const url = `https://res.cloudinary.com/other-cloud/image/upload/v1/${publicId}.jpg`;
    expect(() => service.assertOwnImages(userId, [{ url, publicId }])).toThrow(BadRequestException);
  });
});
