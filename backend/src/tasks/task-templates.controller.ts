import {
  Body,
  Controller,
  Delete,
  Get,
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
import { CompanyRole } from '@prisma/client';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { TaskItemDto } from './dto/task-response.dto';
import {
  CreateTaskTemplateDto,
  InstantiateTemplateDto,
  TaskTemplateItemDto,
  UpdateTaskTemplateDto,
} from './dto/task-v2.dto';
import { TaskTemplatesService } from './task-templates.service';

@ApiTags('Tasks')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/task-templates')
export class TaskTemplatesController {
  constructor(private readonly templatesService: TaskTemplatesService) {}

  @Get()
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'List reusable & recurring task templates in a company' })
  @ApiResponse({ status: 200, type: [TaskTemplateItemDto] })
  async list(
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ): Promise<TaskTemplateItemDto[]> {
    return this.templatesService.list(companyId);
  }

  @Post()
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Create a reusable or recurring task template' })
  @ApiResponse({ status: 201, type: TaskTemplateItemDto })
  async create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateTaskTemplateDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskTemplateItemDto> {
    return this.templatesService.create(companyId, dto, tenant);
  }

  @Patch(':templateId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'templateId', format: 'uuid' })
  @ApiOperation({ summary: 'Update or pause/resume a recurring task template' })
  @ApiResponse({ status: 200, type: TaskTemplateItemDto })
  async update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body() dto: UpdateTaskTemplateDto,
  ): Promise<TaskTemplateItemDto> {
    return this.templatesService.update(companyId, templateId, dto);
  }

  @Delete(':templateId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'templateId', format: 'uuid' })
  @ApiOperation({ summary: 'Delete a task template' })
  async remove(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
  ): Promise<{ deleted: true }> {
    return this.templatesService.remove(companyId, templateId);
  }

  @Post(':templateId/instantiate')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'templateId', format: 'uuid' })
  @ApiOperation({ summary: 'Spawn a live task from this template now' })
  @ApiResponse({ status: 201, type: TaskItemDto })
  async instantiate(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body() dto: InstantiateTemplateDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.templatesService.instantiate(companyId, templateId, dto, tenant);
  }
}
