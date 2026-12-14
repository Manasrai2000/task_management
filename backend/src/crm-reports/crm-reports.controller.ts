import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { CrmPermission } from '../common/constants/crm-permissions.constants';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { RequireCrmPermissions } from '../common/decorators/require-crm-permissions.decorator';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { CrmReportsService } from './crm-reports.service';

@ApiTags('CRM Dashboard, Reports & Search')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/crm')
export class CrmReportsController {
  constructor(private readonly crmReportsService: CrmReportsService) {}

  @Get('dashboard/kpis')
  @RequireCrmPermissions(CrmPermission.REPORT_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Get role-scoped LeadFlow KPI summary' })
  getDashboardKpis(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.crmReportsService.getDashboardKpis(companyId, tenant);
  }

  @Get('dashboard/trend')
  @RequireCrmPermissions(CrmPermission.REPORT_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiQuery({ name: 'range', required: false, enum: ['7d', '30d', '90d'] })
  @ApiOperation({ summary: 'Get lead creation and conversion trend' })
  getDashboardTrend(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
    @Query('range') range?: '7d' | '30d' | '90d',
  ) {
    return this.crmReportsService.getDashboardTrend(companyId, tenant, range);
  }

  @Get('dashboard/activity')
  @RequireCrmPermissions(CrmPermission.REPORT_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Get recent CRM lead activity feed' })
  getDashboardActivity(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.crmReportsService.getDashboardActivity(companyId, tenant);
  }

  @Get('reports')
  @RequireCrmPermissions(CrmPermission.REPORT_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Get CRM funnel, source, team & event conversion reports' })
  getReports(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.crmReportsService.getReports(companyId, tenant);
  }

  @Get('search')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiQuery({ name: 'q', required: true })
  @ApiOperation({ summary: 'Global Cmd+K search across Tasks, Users, and (if permitted) Leads' })
  search(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
    @Query('q') q = '',
  ) {
    return this.crmReportsService.globalSearch(companyId, tenant, q);
  }
}
