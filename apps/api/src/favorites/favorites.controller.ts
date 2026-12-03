import { Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { FavoritesService } from './favorites.service.js';

// Saved ("♥") workers. Any normal account can save workers (admins can't).
@Controller('favorites')
@Roles('customer')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  // GET /favorites → saved workers as cards
  @Get()
  list(@CurrentUser() user: UserDocument) {
    return this.favorites.list(user);
  }

  // GET /favorites/ids → { ids: ["<workerId>", ...], ownWorkerId: "<id>" | null }
  @Get('ids')
  ids(@CurrentUser() user: UserDocument) {
    return this.favorites.ids(user);
  }

  // PUT /favorites/:workerId → save (204 No Content)
  @Put(':workerId')
  @HttpCode(204)
  add(@CurrentUser() user: UserDocument, @Param('workerId') workerId: string) {
    return this.favorites.add(user, workerId);
  }

  // DELETE /favorites/:workerId → remove (204 No Content)
  @Delete(':workerId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: UserDocument,
    @Param('workerId') workerId: string,
  ) {
    return this.favorites.remove(user, workerId);
  }
}
