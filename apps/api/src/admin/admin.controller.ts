import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  adminReportListSchema,
  adminRequestListSchema,
  adminUserListSchema,
  resolveReportSchema,
  suspendUserSchema,
  type AdminReportListQuery,
  type AdminRequestListQuery,
  type AdminUserListQuery,
  type ResolveReportInput,
  type SuspendUserInput,
} from '@workbuddy/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AdminOverviewService } from './admin-overview.service.js';
import { AdminReportsService } from './admin-reports.service.js';
import { AdminUsersService } from './admin-users.service.js';

// Everything under /admin is for admins only (@Roles('admin') on the class).
@Controller('admin')
@Roles('admin')
export class AdminController {
  constructor(
    private readonly overview: AdminOverviewService,
    private readonly users: AdminUsersService,
    private readonly reports: AdminReportsService,
  ) {}

  // GET /admin/stats — numbers for the admin dashboard
  @Get('stats')
  stats() {
    return this.overview.stats();
  }

  // GET /admin/requests?status=&page= — all requests (view only)
  @Get('requests')
  requests(@Query({ schema: adminRequestListSchema }) query: AdminRequestListQuery) {
    return this.overview.requests(query);
  }

  // GET /admin/users?q=&kind=&status=&page=
  @Get('users')
  listUsers(@Query({ schema: adminUserListSchema }) query: AdminUserListQuery) {
    return this.users.list(query);
  }

  // PATCH /admin/users/:id/suspend { reason }
  @Patch('users/:id/suspend')
  suspend(
    @CurrentUser() admin: UserDocument,
    @Param('id') id: string,
    @Body({ schema: suspendUserSchema }) body: SuspendUserInput,
  ) {
    return this.users.suspend(admin, id, body.reason);
  }

  // PATCH /admin/users/:id/activate
  @Patch('users/:id/activate')
  activate(@CurrentUser() admin: UserDocument, @Param('id') id: string) {
    return this.users.activate(admin, id);
  }

  // GET /admin/reports?status=open|resolved&page=
  @Get('reports')
  listReports(@Query({ schema: adminReportListSchema }) query: AdminReportListQuery) {
    return this.reports.list(query);
  }

  // PATCH /admin/reports/:id/resolve { action, note }
  @Patch('reports/:id/resolve')
  resolve(
    @CurrentUser() admin: UserDocument,
    @Param('id') id: string,
    @Body({ schema: resolveReportSchema }) body: ResolveReportInput,
  ) {
    return this.reports.resolve(admin, id, body);
  }
}
