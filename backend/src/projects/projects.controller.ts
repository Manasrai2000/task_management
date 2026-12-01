import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole, ProjectStatus } from '@prisma/client';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { CreateProjectDto } from './dto/create-project.dto';
import { AddProjectMembersDto, SetProjectOwnersDto } from './dto/manage-project-users.dto';
import { ProjectResponseDto } from './dto/project-response.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Create a project with multiple owners and initial members',
    description:
      'Allowed for Super Admin, Company Admin, or Project Owners when company_settings.allowProjectOwnersCreateProjects is enabled (Sec 2, Sec 3.4, FAQ #3).',
  })
  @ApiResponse({ status: 201, type: ProjectResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateProjectDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    return this.projectsService.create(companyId, dto, tenant);
  }

  @Get()
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiQuery({ name: 'status', required: false, enum: ProjectStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiOperation({
    summary: 'List projects in a company',
    description:
      'Super Admin & Company Admin see all company projects; Employees see projects they belong to or own.',
  })
  @ApiResponse({ status: 200, type: [ProjectResponseDto] })
  async findAll(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
    @Query('status') status?: ProjectStatus,
    @Query('search') search?: string,
  ): Promise<ProjectResponseDto[]> {
    return this.projectsService.findAll(companyId, tenant, { status, search });
  }

  @Get(':projectId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'projectId', format: 'uuid' })
  @ApiOperation({ summary: 'Get project details with owners & members' })
  @ApiResponse({ status: 200, type: ProjectResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  async findOne(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    return this.projectsService.findOne(companyId, projectId, tenant);
  }

  @Patch(':projectId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'projectId', format: 'uuid' })
  @ApiOperation({
    summary: 'Update project details or status (Super Admin / Company Admin / Project Owner)',
  })
  @ApiResponse({ status: 200, type: ProjectResponseDto })
  async update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UpdateProjectDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    return this.projectsService.update(companyId, projectId, dto, tenant);
  }

  @Put(':projectId/owners')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'projectId', format: 'uuid' })
  @ApiOperation({
    summary: 'Replace project owners list (supports multiple owners per FAQ #3)',
    description:
      'Automatically ensures all assigned Project Owners are also members of the project.',
  })
  @ApiResponse({ status: 200, type: ProjectResponseDto })
  async setOwners(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: SetProjectOwnersDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    return this.projectsService.setOwners(companyId, projectId, dto, tenant);
  }

  @Post(':projectId/members')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'projectId', format: 'uuid' })
  @ApiOperation({
    summary: 'Add company employees to a project (Super Admin / Company Admin / Project Owner)',
  })
  @ApiResponse({ status: 201, type: ProjectResponseDto })
  async addMembers(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: AddProjectMembersDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    return this.projectsService.addMembers(companyId, projectId, dto, tenant);
  }

  @Delete(':projectId/members/:membershipId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'projectId', format: 'uuid' })
  @ApiParam({ name: 'membershipId', format: 'uuid' })
  @ApiOperation({
    summary: 'Remove an employee from a project (cannot remove sole Project Owner)',
  })
  @ApiResponse({ status: 200, type: ProjectResponseDto })
  async removeMember(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    return this.projectsService.removeMember(companyId, projectId, membershipId, tenant);
  }
}
