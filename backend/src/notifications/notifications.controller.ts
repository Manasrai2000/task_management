import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { Observable } from 'rxjs';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import {
  NotificationItemDto,
  NotificationsListResponseDto,
  NotificationsQueryDto,
  TriggerDailySummaryResponseDto,
} from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'List in-app notifications & unread count for current user' })
  @ApiResponse({ status: 200, type: NotificationsListResponseDto })
  async list(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: NotificationsQueryDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<NotificationsListResponseDto> {
    return this.notificationsService.list(companyId, tenant, query);
  }

  @Sse('stream')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Real-time SSE stream for incoming in-app notifications' })
  stream(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Observable<MessageEvent> {
    return this.notificationsService.streamForRecipient(
      companyId,
      tenant.membershipId,
    );
  }

  @Patch(':notificationId/read')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'notificationId', format: 'uuid' })
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiResponse({ status: 200, type: NotificationItemDto })
  async markRead(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<NotificationItemDto> {
    return this.notificationsService.markRead(companyId, notificationId, tenant);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Mark all notifications in the company as read' })
  @ApiResponse({ status: 200 })
  async markAllRead(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
  ) {
    await this.notificationsService.markAllRead(companyId, tenant);
    return { message: 'All notifications marked as read' };
  }

  @Post('daily-summary/trigger')
  @HttpCode(HttpStatus.OK)
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Trigger Daily Task Summary Report notifications for all active employees (Admin only)',
  })
  @ApiResponse({ status: 200, type: TriggerDailySummaryResponseDto })
  async triggerDailySummary(
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ): Promise<TriggerDailySummaryResponseDto> {
    const sentCount = await this.notificationsService.sendDailySummaryForCompany(
      companyId,
      true,
    );
    return { sentCount };
  }
}
