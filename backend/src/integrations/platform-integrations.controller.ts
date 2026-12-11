import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RequireSuperAdmin } from '../common/decorators/require-super-admin.decorator';
import {
  CreateIntegrationClientDto,
  IntegrationClientCredentialsDto,
  IntegrationClientSummaryDto,
  UpdateIntegrationClientDto,
} from './dto/integrations.dto';
import { IntegrationsService } from './integrations.service';

@ApiTags('Platform (Super Admin)')
@ApiBearerAuth('JWT-auth')
@RequireSuperAdmin()
@Controller('platform/integration-clients')
export class PlatformIntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get()
  @ApiOperation({
    summary: 'List configured service integration clients (Super Admin only)',
  })
  @ApiResponse({ status: 200, type: [IntegrationClientSummaryDto] })
  async listClients(): Promise<IntegrationClientSummaryDto[]> {
    return this.integrationsService.listClients();
  }

  @Post()
  @ApiOperation({
    summary: 'Create a scoped OAuth service client bound to a workspace (Super Admin only)',
  })
  @ApiResponse({ status: 201, type: IntegrationClientCredentialsDto })
  async createClient(
    @Body() dto: CreateIntegrationClientDto,
  ): Promise<IntegrationClientCredentialsDto> {
    return this.integrationsService.createClient(dto);
  }

  @Post(':clientId/rotate-secret')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'clientId', format: 'uuid' })
  @ApiOperation({ summary: 'Rotate service client secret (Super Admin only)' })
  @ApiResponse({ status: 200, type: IntegrationClientCredentialsDto })
  async rotateSecret(
    @Param('clientId', ParseUUIDPipe) id: string,
  ): Promise<IntegrationClientCredentialsDto> {
    return this.integrationsService.rotateSecret(id);
  }

  @Patch(':clientId')
  @ApiParam({ name: 'clientId', format: 'uuid' })
  @ApiOperation({
    summary: 'Activate/deactivate an integration client or update its default project/scopes',
  })
  @ApiResponse({ status: 200, type: IntegrationClientSummaryDto })
  async updateClient(
    @Param('clientId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIntegrationClientDto,
  ): Promise<IntegrationClientSummaryDto> {
    return this.integrationsService.updateClient(id, dto);
  }
}
