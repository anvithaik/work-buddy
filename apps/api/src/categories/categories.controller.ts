import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.decorators.js';
import { CategoriesService } from './categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  // GET /categories — public: visitors browse categories without logging in.
  @Public()
  @Get()
  findAll() {
    return this.categoriesService.findActive();
  }
}
