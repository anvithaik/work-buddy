import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  createSlotSchema,
  updateAvailabilitySchema,
  type CreateSlotInput,
  type UpdateAvailabilityInput,
} from '@workbuddy/shared';
import { CurrentUser, Public, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AvailabilityService } from './availability.service.js';

// The worker's own availability page: status + time slots. Approved workers only.
@Controller('availability')
@Roles('worker')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  // GET /availability → { status, slots }
  @Get()
  mine(@CurrentUser() user: UserDocument) {
    return this.availability.mine(user._id);
  }

  // PATCH /availability/status { status: available | busy | offline }
  @Patch('status')
  setStatus(@CurrentUser() user: UserDocument, @Body({ schema: updateAvailabilitySchema }) body: UpdateAvailabilityInput) {
    return this.availability.setStatus(user._id, body.status);
  }

  // POST /availability/slots { date, startTime, endTime }
  @Post('slots')
  addSlot(@CurrentUser() user: UserDocument, @Body({ schema: createSlotSchema }) body: CreateSlotInput) {
    return this.availability.addSlot(user._id, body);
  }

  // DELETE /availability/slots/:id (204)
  @Delete('slots/:id')
  @HttpCode(204)
  removeSlot(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.availability.removeSlot(user._id, id);
  }
}

// GET /workers/:id/slots — public: a worker's open slots (shown on the profile + request form).
@Controller('workers')
export class PublicSlotsController {
  constructor(private readonly availability: AvailabilityService) {}

  @Public()
  @Get(':id/slots')
  openSlots(@Param('id') id: string) {
    return this.availability.openSlots(id);
  }
}
