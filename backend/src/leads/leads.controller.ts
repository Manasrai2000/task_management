import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import * as fs from 'fs';
import { CrmPermission } from '../common/constants/crm-permissions.constants';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequireCrmPermissions } from '../common/decorators/require-crm-permissions.decorator';
import { AuthenticatedUser, TenantContext } from '../common/interfaces/auth-context.interface';
import {
  AddLeadFollowUpDto,
  AddLeadMeetingNoteDto,
  AddLeadNoteDto,
  BulkImportLeadsDto,
  CoAssignLeadDto,
  CreateLeadDto,
  LeadsQueryDto,
  ToggleLeadFollowUpDto,
  TransferLeadDto,
  UpdateLeadDto,
} from './dto/leads.dto';
import { LeadsService } from './leads.service';

@ApiTags('CRM Leads')
@ApiBearerAuth('JWT-auth')
@Controller('companies/:companyId/leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  @RequireCrmPermissions(CrmPermission.LEAD_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'List leads (scoped by lead.view_all or owner/co-assignee/team)' })
  list(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentTenant() tenant: TenantContext,
    @Query() query: LeadsQueryDto,
  ) {
    return this.leadsService.list(companyId, tenant, query);
  }

  @Post()
  @RequireCrmPermissions(CrmPermission.LEAD_CREATE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Create a new lead' })
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateLeadDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.create(companyId, dto, actor, tenant);
  }

  @Post('bulk/preview')
  @RequireCrmPermissions(CrmPermission.LEAD_BULK_UPLOAD)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Preview parsed rows and validation errors from Excel/CSV upload' })
  bulkPreview(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Spreadsheet file (.xlsx or .csv) is required');
    }
    return this.leadsService.previewBulkFile(file.buffer);
  }

  @Post('bulk/import')
  @RequireCrmPermissions(CrmPermission.LEAD_BULK_UPLOAD)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Import validated lead rows into database' })
  bulkImport(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: BulkImportLeadsDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.importBulk(companyId, dto, actor, tenant);
  }

  @Get(':leadId')
  @RequireCrmPermissions(CrmPermission.LEAD_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Get full lead detail including notes, files, follow-ups, linked tasks & activity' })
  getById(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.getById(companyId, leadId, tenant);
  }

  @Patch(':leadId')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Update lead details or status' })
  update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: UpdateLeadDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.update(companyId, leadId, dto, actor, tenant);
  }

  @Post(':leadId/archive')
  @RequireCrmPermissions(CrmPermission.LEAD_ARCHIVE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Archive or restore a lead' })
  archive(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.archive(companyId, leadId, actor, tenant);
  }

  @Delete(':leadId')
  @RequireCrmPermissions(CrmPermission.LEAD_DELETE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Permanently delete a lead' })
  remove(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.remove(companyId, leadId, tenant);
  }

  @Post(':leadId/transfer')
  @RequireCrmPermissions(CrmPermission.LEAD_TRANSFER)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Transfer lead primary ownership to another member' })
  transfer(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: TransferLeadDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.transfer(companyId, leadId, dto, actor, tenant);
  }

  @Post(':leadId/co-assign')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Update co-assignees for a lead' })
  coAssign(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: CoAssignLeadDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.coAssign(companyId, leadId, dto, actor, tenant);
  }

  @Post(':leadId/notes')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Add timestamped note to lead' })
  addNote(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: AddLeadNoteDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.addNote(companyId, leadId, dto, actor, tenant);
  }

  @Post(':leadId/meeting-notes')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Add meeting note / transcript to lead' })
  addMeetingNote(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: AddLeadMeetingNoteDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.addMeetingNote(companyId, leadId, dto, actor, tenant);
  }

  @Post(':leadId/follow-ups')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Schedule a follow-up on a lead' })
  addFollowUp(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: AddLeadFollowUpDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.addFollowUp(companyId, leadId, dto, actor, tenant);
  }

  @Patch(':leadId/follow-ups/:followUpId')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiParam({ name: 'followUpId', format: 'uuid' })
  @ApiOperation({ summary: 'Mark a lead follow-up completed or reopened' })
  toggleFollowUp(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Param('followUpId', ParseUUIDPipe) followUpId: string,
    @Body() dto: ToggleLeadFollowUpDto,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.toggleFollowUp(
      companyId,
      leadId,
      followUpId,
      dto,
      actor,
      tenant,
    );
  }

  @Post(':leadId/files')
  @RequireCrmPermissions(CrmPermission.LEAD_EDIT)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiOperation({ summary: 'Upload an attachment file for a lead' })
  uploadFile(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: AuthenticatedUser,
    @CurrentTenant() tenant: TenantContext,
  ) {
    return this.leadsService.uploadFile(companyId, leadId, file, actor, tenant);
  }

  @Get(':leadId/files/:fileId/download')
  @RequireCrmPermissions(CrmPermission.LEAD_VIEW)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'leadId', format: 'uuid' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiOperation({ summary: 'Download a lead attachment file' })
  async downloadFile(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @CurrentTenant() tenant: TenantContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.leadsService.getFileForDownload(
      companyId,
      leadId,
      fileId,
      tenant,
    );
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(file.originalName)}"`,
    });
    return new StreamableFile(fs.createReadStream(file.storagePath));
  }
}
