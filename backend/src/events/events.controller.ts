import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CrmPermission } from '../common/constants/crm-permissions.constants';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { RequireCrmPermissions } from '../common/decorators/require-crm-permissions.decorator';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { CreateEventDto, EventsQueryDto, UpdateEventDto } from './dto/events.dto';
import { EventsService } from './events.service';

@ApiTags('CRM Events')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @RequireCrmPermissions(CrmPermission.EVENT_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'List marketing & sales events with captured lead counts' })
  list(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: EventsQueryDto,
  ) {
    return this.eventsService.list(companyId, query);
  }

  @Get('analytics')
  @RequireCrmPermissions(CrmPermission.EVENT_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Get event ROI & lead conversion analytics' })
  analytics(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.eventsService.getAnalytics(companyId);
  }

  @Post()
  @RequireCrmPermissions(CrmPermission.EVENT_MANAGE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Create a marketing/sales event' })
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateEventDto,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.eventsService.create(companyId, dto, tenant);
  }

  @Patch(':eventId')
  @RequireCrmPermissions(CrmPermission.EVENT_MANAGE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  @ApiOperation({ summary: 'Update an event' })
  update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: UpdateEventDto,
  ) {
    return this.eventsService.update(companyId, eventId, dto);
  }

  @Delete(':eventId')
  @RequireCrmPermissions(CrmPermission.EVENT_MANAGE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  @ApiOperation({ summary: 'Delete an event' })
  remove(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ) {
    return this.eventsService.remove(companyId, eventId);
  }
}
