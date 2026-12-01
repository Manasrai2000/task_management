import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { DelayReviewsService } from './delay-reviews.service';
import {
  AcknowledgeDelayReasonDto,
  CreateDelayReasonDto,
  DelayReasonItemDto,
  DelayReviewQueueQueryDto,
  DelayReviewQueueResponseDto,
} from './dto/delay-review.dto';

@ApiTags('Delay Reviews')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId')
export class DelayReviewsController {
  constructor(private readonly delayReviewsService: DelayReviewsService) {}

  @Post('tasks/:taskId/delay-reasons')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Submit a delay reason for a delayed task or sub-task',
    description:
      'Allowed only when the task is DELAYED. Automatically routes to the assignee manager or falls back to Company Admins (Sec 3.5 & Sec 4.5).',
  })
  @ApiResponse({ status: 201, type: DelayReasonItemDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  async submitReason(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: CreateDelayReasonDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<DelayReasonItemDto> {
    return this.delayReviewsService.submitReason(companyId, taskId, dto, tenant);
  }

  @Get('delay-reviews')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Get manager & Company Admin delay reason review queue',
    description:
      'Returns pending and acknowledged delay reasons routed dynamically to the caller (with Company Admin fallback when no active manager exists), plus delayed tasks with no reason provided (Sec 3.5 & 4.5).',
  })
  @ApiResponse({ status: 200, type: DelayReviewQueueResponseDto })
  async getReviewQueue(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: DelayReviewQueueQueryDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<DelayReviewQueueResponseDto> {
    return this.delayReviewsService.getReviewQueue(companyId, query, tenant);
  }

  @Post('delay-reviews/:reasonId/acknowledge')
  @HttpCode(HttpStatus.OK)
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'reasonId', format: 'uuid' })
  @ApiOperation({
    summary: 'Acknowledge a delay reason with an optional manager comment',
    description:
      'Marks reviewStatus as ACKNOWLEDGED without modifying the task delayed classification for analytics (Sec 4.5).',
  })
  @ApiResponse({ status: 200, type: DelayReasonItemDto })
  async acknowledge(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('reasonId', ParseUUIDPipe) reasonId: string,
    @Body() dto: AcknowledgeDelayReasonDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<DelayReasonItemDto> {
    return this.delayReviewsService.acknowledge(companyId, reasonId, dto, tenant);
  }
}
