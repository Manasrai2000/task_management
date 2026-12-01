import { Controller, Get, Header, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { AuthenticatedUser, TenantContext } from '../common/interfaces/auth-context.interface';
import {
  MeCalendarQueryDto,
  MeCalendarResponseDto,
  MeDashboardQueryDto,
  MeDashboardResponseDto,
} from './dto/me-dashboard.dto';
import { MeService } from './me.service';

@ApiTags('Personal Workspace')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get('dashboard')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Personal Dashboard (My Tasks, Overdue, Upcoming, Blocking Others, My Blocked)',
    description:
      'Returns the logged-in user personal dashboard sections in one round-trip, bucketed in their IANA timezone (Sec 6.2 & Sec 7.1).',
  })
  @ApiResponse({ status: 200, type: MeDashboardResponseDto })
  async getDashboard(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: MeDashboardQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<MeDashboardResponseDto> {
    return this.meService.getDashboard(companyId, query, user, tenant);
  }

  @Get('calendar')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Calendar View (tasks & sub-tasks by currentDeadline in user timezone)',
    description:
      'Returns calendar items for month/week/day views with currentDeadline, originalDeadline, status, and blocked indicator (Sec 7.2 & FAQ #7).',
  })
  @ApiResponse({ status: 200, type: MeCalendarResponseDto })
  async getCalendar(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: MeCalendarQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<MeCalendarResponseDto> {
    return this.meService.getCalendar(companyId, query, user, tenant);
  }

  @Get('calendar/feed-url')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Generate signed iCalendar (.ics) subscription URL for external calendar apps',
  })
  getCalendarFeedUrl(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('includeCompanyWide') includeCompanyWide: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ): { token: string; feedPath: string } {
    return this.meService.getIcalFeedToken(
      companyId,
      user,
      tenant,
      includeCompanyWide === 'true',
    );
  }

  @Get('calendar.ics')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="taskflow-deadlines.ics"')
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Download personal iCalendar (.ics) file of task deadlines',
  })
  async downloadIcal(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('includeCompanyWide') includeCompanyWide: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<string> {
    const isAdminOrSuper =
      user.isSuperAdmin ||
      tenant.isSuperAdminOverride ||
      tenant.companyRole === CompanyRole.COMPANY_ADMIN;
    return this.meService.buildIcalFeed(
      companyId,
      tenant.membershipId,
      Boolean(includeCompanyWide === 'true' && isAdminOrSuper),
    );
  }
}
