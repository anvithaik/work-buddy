import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  workerPhonesSchema,
  workerSearchSchema,
  type WorkerPhonesQuery,
  type WorkerSearchQuery,
} from '@workbuddy/shared';
import { Public } from '../auth/auth.decorators.js';
import { WorkerSearchService } from './worker-search.service.js';

// Public pages (no login needed): Find Workers, worker profile, Services counts.
@Controller('workers')
export class PublicWorkersController {
  constructor(private readonly search: WorkerSearchService) {}

  // GET /workers?q=&category=&district=&pincode=&minExperience=&minRating=&availability=&sort=&page=
  @Public()
  @Get()
  find(@Query({ schema: workerSearchSchema }) query: WorkerSearchQuery) {
    return this.search.search(query);
  }

  // GET /workers/category-counts → { electrician: 4, plumber: 2, ... }
  // (declared BEFORE ":id" so the word is not taken as an id)
  @Public()
  @Get('category-counts')
  categoryCounts() {
    return this.search.categoryCounts();
  }

  // GET /workers/phones?ids=a,b — phone numbers for the "Call" buttons.
  // NOT @Public: only logged-in users get numbers (stops bots collecting them).
  @Get('phones')
  phones(@Query({ schema: workerPhonesSchema }) query: WorkerPhonesQuery) {
    return this.search.phones(query.ids);
  }

  // GET /workers/:id — one approved worker's public profile (no phone number).
  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.search.findPublic(id);
  }
}
