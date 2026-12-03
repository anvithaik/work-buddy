import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  categoryInputSchema,
  updateCategorySchema,
  type CategoryInput,
  type UpdateCategoryInput,
} from '@workbuddy/shared';
import { Roles } from '../auth/auth.decorators.js';
import { CategoriesService } from './categories.service.js';

// Admin → Categories: add, edit, hide/show (no delete — your decision).
@Controller('admin/categories')
@Roles('admin')
export class AdminCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  // GET /admin/categories — hidden ones included
  @Get()
  findAll() {
    return this.categories.findAll();
  }

  // POST /admin/categories { nameEn, nameMl, icon, order }
  @Post()
  create(@Body({ schema: categoryInputSchema }) body: CategoryInput) {
    return this.categories.create(body);
  }

  // PATCH /admin/categories/:id { any of: nameEn, nameMl, icon, order, active }
  @Patch(':id')
  update(@Param('id') id: string, @Body({ schema: updateCategorySchema }) body: UpdateCategoryInput) {
    return this.categories.update(id, body);
  }
}
