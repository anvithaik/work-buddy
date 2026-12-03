import { createHash } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IMAGE_FORMATS, type UploadedImage, type UploadKind } from '@workbuddy/shared';
import type { Env } from '../config/env.schema.js';

// Where each kind of upload lives: worker photos vs chat photos.
export type UploadArea = 'workers' | 'chat';

// Cloudinary's rule: sort the params A→Z, join as a=1&b=2, add the secret, SHA-1 it.
export function signParams(params: Record<string, string | number>, secret: string): string {
  const toSign = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  return createHash('sha1').update(toSign + secret).digest('hex');
}

// Cloudinary SIGNED upload (approved in the plan):
// 1. browser asks us for a signature (POST /uploads/signature)
// 2. we sign the upload settings with the API SECRET — the secret never leaves the server
// 3. browser uploads the file straight to Cloudinary with that signature
// Cloudinary rejects the upload if anyone changes the folder/formats/time we signed.
@Injectable()
export class UploadsService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  // Every user gets their own folder, e.g. workbuddy/workers/<userId>/profile
  // or workbuddy/chat/<userId> for photos sent in chats.
  private folderFor(userId: string, kind: UploadKind): string {
    return kind === 'chat' ? `workbuddy/chat/${userId}` : `workbuddy/workers/${userId}/${kind}`;
  }

  createSignature(userId: string, kind: UploadKind) {
    const params = {
      allowed_formats: IMAGE_FORMATS.join(','),
      folder: this.folderFor(userId, kind),
      timestamp: Math.floor(Date.now() / 1000), // Cloudinary accepts it for 1 hour
    };
    const signature = signParams(params, this.config.get('CLOUDINARY_API_SECRET', { infer: true }));

    return {
      ...params,
      signature,
      apiKey: this.config.get('CLOUDINARY_API_KEY', { infer: true }),
      cloudName: this.config.get('CLOUDINARY_CLOUD_NAME', { infer: true }),
    };
  }

  // Before saving image links, make sure they are OUR Cloudinary account's images
  // and inside THIS user's folder — nobody can submit someone else's photos.
  assertOwnImages(userId: string, images: UploadedImage[], area: UploadArea = 'workers'): void {
    const cloudName = this.config.get('CLOUDINARY_CLOUD_NAME', { infer: true });
    const prefix = `workbuddy/${area}/${userId}/`;
    for (const image of images) {
      const ok =
        image.publicId.startsWith(prefix) &&
        image.url.startsWith(`https://res.cloudinary.com/${cloudName}/`) &&
        image.url.includes(image.publicId);
      if (!ok) {
        throw new BadRequestException('One of the photos is invalid. Please upload it again.');
      }
    }
  }
}
