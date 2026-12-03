import { Body, Controller, Post } from '@nestjs/common';
import { uploadSignatureSchema, type UploadSignatureInput } from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { UploadsService } from './uploads.service.js';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  // POST /uploads/signature { kind: "profile" | "portfolio" | "chat" }
  // Logged-in users get a short-lived permission to upload ONE kind of image
  // into their own folder. (Admins don't upload worker photos.)
  @Post('signature')
  @Roles('customer', 'worker')
  signature(
    @CurrentUser() user: UserDocument,
    @Body({ schema: uploadSignatureSchema }) body: UploadSignatureInput,
  ) {
    return this.uploadsService.createSignature(user.id as string, body.kind);
  }
}
