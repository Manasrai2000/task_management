import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { CurrentIntegrationClient } from './decorators/current-integration-client.decorator';
import { RequireIntegrationScopes } from './decorators/require-integration-scopes.decorator';
import {
  IntegrationCreateTaskDto,
  IntegrationCreateTaskResponseDto,
  IntegrationTokenResponseDto,
  IntegrationUsersQueryDto,
  IntegrationUsersResponseDto,
  IssueIntegrationTokenDto,
} from './dto/integrations.dto';
import { IntegrationAuthGuard } from './guards/integration-auth.guard';
import {
  INTEGRATION_SCOPES,
  IntegrationAuthContext,
} from './integration.constants';
import { IntegrationsService } from './integrations.service';

@ApiTags('Integrations (Internal)')
@Public()
@Controller(['internal/integrations', 'api/v1/internal/integrations'])
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Post('token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Issue short-lived scoped OAuth access token for service integrations',
  })
  @ApiResponse({ status: 200, type: IntegrationTokenResponseDto })
  async issueToken(
    @Body() dto: IssueIntegrationTokenDto,
    @Headers('authorization') authorization?: string,
  ): Promise<IntegrationTokenResponseDto> {
    return this.integrationsService.issueToken(dto, authorization);
  }

  @Get('users')
  @UseGuards(IntegrationAuthGuard)
  @RequireIntegrationScopes(INTEGRATION_SCOPES.USERS_READ)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Fetch active assignable users within the integration client allowed workspace',
  })
  @ApiResponse({ status: 200, type: IntegrationUsersResponseDto })
  async listAssignableUsers(
    @CurrentIntegrationClient() client: IntegrationAuthContext,
    @Query() query: IntegrationUsersQueryDto,
    @Headers('x-workspace-id') headerWorkspaceId?: string,
    @Headers('x-company-id') headerCompanyId?: string,
  ): Promise<IntegrationUsersResponseDto> {
    return this.integrationsService.listAssignableUsers(
      client,
      query.workspaceId ?? query.companyId,
      headerWorkspaceId ?? headerCompanyId,
    );
  }

  @Post('tasks')
  @UseGuards(IntegrationAuthGuard)
  @RequireIntegrationScopes(INTEGRATION_SCOPES.TASKS_CREATE)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Create an idempotent task assigned to an active workspace user (200 OK if externalAssignmentId already exists)',
  })
  @ApiResponse({ status: 201, type: IntegrationCreateTaskResponseDto })
  @ApiResponse({ status: 200, type: IntegrationCreateTaskResponseDto })
  async createTask(
    @CurrentIntegrationClient() client: IntegrationAuthContext,
    @Body() dto: IntegrationCreateTaskDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-workspace-id') headerWorkspaceId?: string,
    @Headers('x-company-id') headerCompanyId?: string,
  ): Promise<IntegrationCreateTaskResponseDto> {
    const result = await this.integrationsService.createTaskIdempotent(
      client,
      dto,
      headerWorkspaceId ?? headerCompanyId,
    );
    res.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
    return { taskId: result.taskId };
  }
}
