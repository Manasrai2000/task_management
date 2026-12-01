import { Controller, Get, Header, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { AnalyticsService } from './analytics.service';
import {
  AnalyticsFilterQueryDto,
  EmployeePerformanceResponseDto,
  LeaderboardResponseDto,
  OverduePendingResponseDto,
} from './dto/analytics.dto';

@ApiTags('Analytics')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overdue-pending')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Overdue pending tasks report by employee (Company Admin / Super Admin only)',
    description:
      'Lists employees sorted by overdue pending tasks count based on originalDeadline (FAQ #4, Sec 5.1).',
  })
  @ApiResponse({ status: 200, type: OverduePendingResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async getOverduePending(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: AnalyticsFilterQueryDto,
  ): Promise<OverduePendingResponseDto> {
    return this.analyticsService.getOverduePending(companyId, query);
  }

  @Get('performance')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Employee timeliness performance breakdown (Company Admin / Super Admin only)',
    description:
      'Calculates % Completed before time, % Completed on time, % Delayed (immutable originalDeadline), and blocked hours overlay (Sec 5.2, 5.3, 6.4).',
  })
  @ApiResponse({ status: 200, type: EmployeePerformanceResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async getPerformance(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: AnalyticsFilterQueryDto,
  ): Promise<EmployeePerformanceResponseDto> {
    return this.analyticsService.getPerformance(companyId, query);
  }

  @Get('leaderboard')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Company-wide employee timeliness ranking leaderboard (Company Admin / Super Admin only)',
    description:
      'Ranks active employees using configurable company score weights and minimum task threshold with tie-breakers (Sec 5.4, FAQ #4, #5).',
  })
  @ApiResponse({ status: 200, type: LeaderboardResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async getLeaderboard(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: AnalyticsFilterQueryDto,
  ): Promise<LeaderboardResponseDto> {
    return this.analyticsService.getLeaderboard(companyId, query);
  }

  @Get('export')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="analytics-report.csv"')
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Export company analytics & ranking report as CSV (Company Admin / Super Admin)',
  })
  @ApiResponse({ status: 200, description: 'CSV report stream' })
  async exportCsv(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: AnalyticsFilterQueryDto,
  ): Promise<string> {
    return this.analyticsService.exportCsv(companyId, query);
  }
}
