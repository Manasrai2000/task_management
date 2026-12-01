import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { CreateTaskDto } from './dto/create-task.dto';
import {
  AddTaskCommentDto,
  BlockTaskDto,
  ExtendDeadlineDto,
  TaskDashboardQueryDto,
} from './dto/task-actions.dto';
import {
  TaskDashboardResponseDto,
  TaskItemDto,
} from './dto/task-response.dto';
import {
  AddTaskDependencyDto,
  ConfirmAttachmentDto,
  PresignAttachmentDto,
  PresignAttachmentResponseDto,
} from './dto/task-v2.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get('dashboard')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Unified Project Task Dashboard with summary counters & filters',
    description:
      'Returns summary counts (total, unassigned, inProgress, completed, delayed, blocked) and filtered tasks across accessible projects (Sec 7.3).',
  })
  @ApiResponse({ status: 200, type: TaskDashboardResponseDto })
  async getDashboard(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: TaskDashboardQueryDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskDashboardResponseDto> {
    return this.tasksService.getDashboard(companyId, query, tenant);
  }

  @Post()
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Create a task or sub-task inside a project',
    description:
      'Validates project membership for assignee and ensures sub-task deadline does not exceed parent task deadline (Sec 4.1, 4.2).',
  })
  @ApiResponse({ status: 201, type: TaskItemDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  async create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateTaskDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.create(companyId, dto, tenant);
  }

  @Get(':taskId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Get task details with sub-tasks, extensions, block history, and comments',
  })
  @ApiResponse({ status: 200, type: TaskItemDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  async findOne(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.findOne(companyId, taskId, tenant);
  }

  @Patch(':taskId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({ summary: 'Update task title, description, notes, or assignee' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  async update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: UpdateTaskDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.update(companyId, taskId, dto, tenant);
  }

  @Post(':taskId/complete')
  @HttpCode(HttpStatus.OK)
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Mark task completed (blocks if sub-tasks incomplete; preserves wasDelayed)',
  })
  @ApiResponse({ status: 200, type: TaskItemDto })
  async complete(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.complete(companyId, taskId, tenant);
  }

  @Post(':taskId/extensions')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Grant a deadline extension (Creator, Project Owner, Company Admin, Super Admin)',
    description:
      'Updates currentDeadline and records extension history without clearing originalDeadline or wasDelayed (Sec 4.4, FAQ #2).',
  })
  @ApiResponse({ status: 201, type: TaskItemDto })
  async grantExtension(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: ExtendDeadlineDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.grantExtension(companyId, taskId, dto, tenant);
  }

  @Post(':taskId/block')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Flag task as blocked with mandatory reason and blocking project member',
  })
  @ApiResponse({ status: 201, type: TaskItemDto })
  async block(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: BlockTaskDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.block(companyId, taskId, dto, tenant);
  }

  @Post(':taskId/unblock')
  @HttpCode(HttpStatus.OK)
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({ summary: 'Resolve active blocker on a task and close block period' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  async unblock(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.unblock(companyId, taskId, tenant);
  }

  @Post(':taskId/comments')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({ summary: 'Add a comment or threaded reply on a task' })
  @ApiResponse({ status: 201, type: TaskItemDto })
  async addComment(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: AddTaskCommentDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.addComment(companyId, taskId, dto, tenant);
  }

  @Post(':taskId/dependencies')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Add prerequisite task dependency (enforces DAG cycle detection)',
  })
  @ApiResponse({ status: 201, type: TaskItemDto })
  async addDependency(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: AddTaskDependencyDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.addDependency(companyId, taskId, dto, tenant);
  }

  @Delete(':taskId/dependencies/:dependencyId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiParam({ name: 'dependencyId', format: 'uuid' })
  @ApiOperation({ summary: 'Remove a task dependency link' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  async removeDependency(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('dependencyId', ParseUUIDPipe) dependencyId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.removeDependency(companyId, taskId, dependencyId, tenant);
  }

  @Post(':taskId/attachments/presign')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({
    summary: 'Request S3/R2 pre-signed PUT upload URL (or direct-link fallback)',
  })
  @ApiResponse({ status: 201, type: PresignAttachmentResponseDto })
  async presignAttachment(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: PresignAttachmentDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<PresignAttachmentResponseDto> {
    return this.tasksService.presignAttachment(companyId, taskId, dto, tenant);
  }

  @Post(':taskId/attachments/:attachmentId/confirm')
  @HttpCode(HttpStatus.OK)
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  @ApiOperation({ summary: 'Confirm uploaded attachment metadata & mark READY' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  async confirmAttachment(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Body() dto: ConfirmAttachmentDto,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.confirmAttachment(
      companyId,
      taskId,
      attachmentId,
      dto,
      tenant,
    );
  }

  @Delete(':taskId/attachments/:attachmentId')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  @ApiOperation({ summary: 'Remove a task or comment attachment' })
  @ApiResponse({ status: 200, type: TaskItemDto })
  async deleteAttachment(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentTenant() tenant: TenantContext,
  ): Promise<TaskItemDto> {
    return this.tasksService.deleteAttachment(companyId, taskId, attachmentId, tenant);
  }
}
