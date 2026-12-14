import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  LeadSource,
  LeadStatus,
  NotificationType,
  Prisma,
  RecordStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { CrmPermission } from '../common/constants/crm-permissions.constants';
import {
  AuthenticatedUser,
  TenantContext,
} from '../common/interfaces/auth-context.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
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

const leadOwnerSelect = {
  id: true,
  designation: true,
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
};

const VALID_SOURCES = new Set<string>(Object.values(LeadSource));
const VALID_STATUSES = new Set<string>(Object.values(LeadStatus));

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  private async getVisibleMembershipIds(
    companyId: string,
    tenant: TenantContext,
  ): Promise<string[] | null> {
    if (
      tenant.isSuperAdminOverride ||
      tenant.crmPermissions.includes(CrmPermission.LEAD_VIEW_ALL)
    ) {
      return null;
    }
    if (!tenant.membershipId) {
      return [];
    }
    const directReports = await this.prisma.companyMembership.findMany({
      where: {
        companyId,
        managerMembershipId: tenant.membershipId,
        status: RecordStatus.ACTIVE,
      },
      select: { id: true },
    });
    return [tenant.membershipId, ...directReports.map((r) => r.id)];
  }

  private async assertLeadAccess(
    companyId: string,
    leadId: string,
    tenant: TenantContext,
  ) {
    const visibleIds = await this.getVisibleMembershipIds(companyId, tenant);
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, companyId },
      include: {
        owner: { select: leadOwnerSelect },
        coAssignees: {
          include: {
            membership: { select: leadOwnerSelect },
          },
        },
        event: { select: { id: true, name: true, status: true } },
      },
    });
    if (!lead) {
      throw new NotFoundException('Lead not found in this company');
    }
    if (visibleIds !== null) {
      const idSet = new Set(visibleIds);
      const isOwner = Boolean(lead.ownerMembershipId && idSet.has(lead.ownerMembershipId));
      const isCoAssignee = lead.coAssignees.some((c) => idSet.has(c.membershipId));
      if (!isOwner && !isCoAssignee) {
        throw new ForbiddenException('You do not have access to this lead');
      }
    }
    return lead;
  }

  private async resolveDefaultOwner(
    companyId: string,
    requestedOwnerId: string | undefined,
    actorMembershipId: string | null,
  ): Promise<string | null> {
    if (requestedOwnerId) {
      const member = await this.prisma.companyMembership.findFirst({
        where: { id: requestedOwnerId, companyId, status: RecordStatus.ACTIVE },
        select: { id: true },
      });
      if (!member) {
        throw new BadRequestException('Selected lead owner is not an active company member');
      }
      return member.id;
    }

    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId },
      select: { leadAutoAssign: true },
    });

    if (settings?.leadAutoAssign) {
      const candidates = await this.prisma.companyMembership.findMany({
        where: {
          companyId,
          status: RecordStatus.ACTIVE,
          crmPermissions: { has: CrmPermission.LEAD_VIEW },
        },
        select: {
          id: true,
          _count: { select: { ownedLeads: true } },
        },
        orderBy: { joinedAt: 'asc' },
      });
      if (candidates.length > 0) {
        candidates.sort((a, b) => a._count.ownedLeads - b._count.ownedLeads);
        return candidates[0].id;
      }
    }

    return actorMembershipId;
  }

  private async logActivity(params: {
    leadId: string;
    actor: AuthenticatedUser;
    tenant: TenantContext;
    type: string;
    message: string;
    meta?: Record<string, unknown>;
  }) {
    await this.prisma.leadActivity.create({
      data: {
        leadId: params.leadId,
        actorMembershipId: params.tenant.membershipId,
        actorName: params.actor.fullName,
        type: params.type,
        message: params.message,
        meta: (params.meta ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  private async notifyLeadUsers(params: {
    companyId: string;
    recipientMembershipIds: (string | null | undefined)[];
    excludeMembershipId?: string | null;
    type: NotificationType;
    leadId: string;
    title: string;
    body: string;
  }) {
    if (!this.notificationsService) return;
    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId: params.companyId },
      select: { notifyOnLeadAssignment: true },
    });
    if (settings && !settings.notifyOnLeadAssignment) return;

    await this.notificationsService.createForRecipients({
      companyId: params.companyId,
      recipientMembershipIds: params.recipientMembershipIds,
      excludeMembershipId: params.excludeMembershipId,
      type: params.type,
      entityType: 'lead',
      entityId: params.leadId,
      title: params.title,
      body: params.body,
      payload: { leadId: params.leadId },
    });
  }

  async list(companyId: string, tenant: TenantContext, query: LeadsQueryDto) {
    const visibleIds = await this.getVisibleMembershipIds(companyId, tenant);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const archived = query.archived ?? false;

    const where: Prisma.LeadWhereInput = {
      companyId,
      isArchived: archived,
      ...(query.status ? { status: query.status } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(query.ownerMembershipId ? { ownerMembershipId: query.ownerMembershipId } : {}),
    };

    const andConditions: Prisma.LeadWhereInput[] = [];
    if (visibleIds !== null) {
      andConditions.push({
        OR: [
          { ownerMembershipId: { in: visibleIds } },
          { coAssignees: { some: { membershipId: { in: visibleIds } } } },
        ],
      });
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      andConditions.push({
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { companyName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
          { owner: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
        ],
      });
    }
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const orderBy: Prisma.LeadOrderByWithRelationInput = { [sortBy]: sortOrder };

    const [total, items] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          owner: { select: leadOwnerSelect },
          coAssignees: { include: { membership: { select: leadOwnerSelect } } },
          event: { select: { id: true, name: true } },
          _count: { select: { tasks: true, notes: true, followUps: true } },
        },
      }),
    ]);

    return {
      items: items.map((item) => ({
        ...item,
        value: item.value !== null ? Number(item.value) : null,
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getById(companyId: string, leadId: string, tenant: TenantContext) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        owner: { select: leadOwnerSelect },
        coAssignees: { include: { membership: { select: leadOwnerSelect } } },
        event: { select: { id: true, name: true, status: true, startsAt: true } },
        notes: {
          orderBy: { createdAt: 'desc' },
          include: { author: { select: leadOwnerSelect } },
        },
        meetingNotes: {
          orderBy: { heldAt: 'desc' },
          include: { author: { select: leadOwnerSelect } },
        },
        files: {
          orderBy: { createdAt: 'desc' },
          include: { uploadedBy: { select: leadOwnerSelect } },
        },
        followUps: {
          orderBy: { scheduledAt: 'asc' },
          include: { createdBy: { select: leadOwnerSelect } },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        tasks: {
          orderBy: { currentDeadline: 'asc' },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            currentDeadline: true,
            isBlocked: true,
            project: { select: { id: true, name: true } },
            assignee: { select: leadOwnerSelect },
          },
        },
      },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    return {
      ...lead,
      value: lead.value !== null ? Number(lead.value) : null,
    };
  }

  async create(
    companyId: string,
    dto: CreateLeadDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    const ownerMembershipId = await this.resolveDefaultOwner(
      companyId,
      dto.ownerMembershipId,
      tenant.membershipId,
    );

    let eventName = dto.eventName?.trim() || null;
    if (dto.eventId) {
      const ev = await this.prisma.event.findFirst({
        where: { id: dto.eventId, companyId },
        select: { id: true, name: true },
      });
      if (!ev) throw new BadRequestException('Selected event not found in company');
      if (!eventName) eventName = ev.name;
    }

    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId },
      select: { currency: true },
    });

    const created = await this.prisma.lead.create({
      data: {
        companyId,
        name: dto.name.trim(),
        email: dto.email?.trim().toLowerCase() || null,
        phone: dto.phone?.trim() || null,
        countryCode: dto.countryCode?.trim() || null,
        country: dto.country?.trim() || null,
        state: dto.state?.trim() || null,
        companyName: dto.companyName?.trim() || null,
        eventId: dto.eventId || null,
        eventName,
        source: dto.source ?? LeadSource.WEB,
        status: dto.status ?? LeadStatus.NEW,
        value: dto.value !== undefined ? new Prisma.Decimal(dto.value) : null,
        currency: dto.currency?.trim().toUpperCase() || settings?.currency || 'INR',
        ownerMembershipId,
        alternativeContact: (dto.alternativeContact ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
      },
      include: { owner: { select: leadOwnerSelect } },
    });

    await this.logActivity({
      leadId: created.id,
      actor,
      tenant,
      type: 'created',
      message: `Created lead "${created.name}"`,
    });

    if (ownerMembershipId) {
      await this.notifyLeadUsers({
        companyId,
        recipientMembershipIds: [ownerMembershipId],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.LEAD_ASSIGNED,
        leadId: created.id,
        title: `New Lead Assigned: ${created.name}`,
        body: `${actor.fullName} assigned lead "${created.name}" to you.`,
      });
    }

    return {
      ...created,
      value: created.value !== null ? Number(created.value) : null,
    };
  }

  async update(
    companyId: string,
    leadId: string,
    dto: UpdateLeadDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    const existing = await this.assertLeadAccess(companyId, leadId, tenant);

    const updated = await this.prisma.lead.update({
      where: { id: leadId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.email !== undefined
          ? { email: dto.email?.trim().toLowerCase() || null }
          : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.countryCode !== undefined
          ? { countryCode: dto.countryCode?.trim() || null }
          : {}),
        ...(dto.country !== undefined ? { country: dto.country?.trim() || null } : {}),
        ...(dto.state !== undefined ? { state: dto.state?.trim() || null } : {}),
        ...(dto.companyName !== undefined
          ? { companyName: dto.companyName?.trim() || null }
          : {}),
        ...(dto.eventName !== undefined
          ? { eventName: dto.eventName?.trim() || null }
          : {}),
        ...(dto.eventId !== undefined ? { eventId: dto.eventId || null } : {}),
        ...(dto.source !== undefined ? { source: dto.source } : {}),
        ...(dto.status !== undefined
          ? {
              status: dto.status,
              isArchived: dto.status === LeadStatus.ARCHIVED ? true : existing.isArchived,
            }
          : {}),
        ...(dto.value !== undefined
          ? { value: dto.value === null ? null : new Prisma.Decimal(dto.value) }
          : {}),
        ...(dto.currency !== undefined
          ? { currency: dto.currency.trim().toUpperCase() }
          : {}),
        ...(dto.alternativeContact !== undefined
          ? {
              alternativeContact:
                dto.alternativeContact === null
                  ? Prisma.DbNull
                  : (dto.alternativeContact as Prisma.InputJsonValue),
            }
          : {}),
      },
    });

    const statusChanged = dto.status && dto.status !== existing.status;
    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: statusChanged ? 'status' : 'updated',
      message: statusChanged
        ? `Status changed from ${existing.status} to ${dto.status}`
        : 'Updated lead details',
    });

    if (statusChanged) {
      await this.notifyLeadUsers({
        companyId,
        recipientMembershipIds: [
          existing.ownerMembershipId,
          ...existing.coAssignees.map((c) => c.membershipId),
        ],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.LEAD_STATUS_CHANGED,
        leadId,
        title: `Lead Status Updated: ${updated.name}`,
        body: `${actor.fullName} moved "${updated.name}" to ${dto.status}.`,
      });
    }

    return {
      ...updated,
      value: updated.value !== null ? Number(updated.value) : null,
    };
  }

  async archive(
    companyId: string,
    leadId: string,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    const existing = await this.assertLeadAccess(companyId, leadId, tenant);
    const nextArchived = !existing.isArchived;
    const updated = await this.prisma.lead.update({
      where: { id: leadId },
      data: {
        isArchived: nextArchived,
        status: nextArchived
          ? LeadStatus.ARCHIVED
          : existing.status === LeadStatus.ARCHIVED
            ? LeadStatus.NEW
            : existing.status,
      },
    });
    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'archived',
      message: nextArchived ? 'Archived lead' : 'Restored lead from archive',
    });
    return updated;
  }

  async remove(companyId: string, leadId: string, tenant: TenantContext) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    await this.prisma.lead.delete({ where: { id: leadId } });
    return { deleted: true, id: leadId };
  }

  async transfer(
    companyId: string,
    leadId: string,
    dto: TransferLeadDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const target = await this.prisma.companyMembership.findFirst({
      where: { id: dto.targetMembershipId, companyId, status: RecordStatus.ACTIVE },
      include: { user: { select: { fullName: true } } },
    });
    if (!target) {
      throw new BadRequestException('Target owner must be an active company member');
    }

    const updated = await this.prisma.lead.update({
      where: { id: leadId },
      data: { ownerMembershipId: target.id },
      include: { owner: { select: leadOwnerSelect } },
    });

    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'transferred',
      message: `Transferred ownership to ${target.user.fullName}`,
      meta: { targetMembershipId: target.id },
    });

    await this.notifyLeadUsers({
      companyId,
      recipientMembershipIds: [target.id],
      excludeMembershipId: tenant.membershipId,
      type: NotificationType.LEAD_TRANSFERRED,
      leadId,
      title: `Lead Transferred: ${updated.name}`,
      body: `${actor.fullName} transferred lead "${updated.name}" to you.`,
    });

    return updated;
  }

  async coAssign(
    companyId: string,
    leadId: string,
    dto: CoAssignLeadDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const uniqueIds = Array.from(new Set(dto.membershipIds));

    if (uniqueIds.length > 0) {
      const count = await this.prisma.companyMembership.count({
        where: { id: { in: uniqueIds }, companyId, status: RecordStatus.ACTIVE },
      });
      if (count !== uniqueIds.length) {
        throw new BadRequestException('All co-assignees must be active company members');
      }
    }

    await this.prisma.$transaction([
      this.prisma.leadCoAssignee.deleteMany({ where: { leadId } }),
      ...(uniqueIds.length > 0
        ? [
            this.prisma.leadCoAssignee.createMany({
              data: uniqueIds.map((membershipId) => ({ leadId, membershipId })),
            }),
          ]
        : []),
    ]);

    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'co_assigned',
      message: `Updated co-assignees (${uniqueIds.length} member${uniqueIds.length === 1 ? '' : 's'})`,
    });

    if (uniqueIds.length > 0) {
      const lead = await this.prisma.lead.findUnique({
        where: { id: leadId },
        select: { name: true },
      });
      await this.notifyLeadUsers({
        companyId,
        recipientMembershipIds: uniqueIds,
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.LEAD_CO_ASSIGNED,
        leadId,
        title: `Co-Assigned to Lead: ${lead?.name ?? 'Lead'}`,
        body: `${actor.fullName} co-assigned you on "${lead?.name ?? 'Lead'}".`,
      });
    }

    return this.getById(companyId, leadId, tenant);
  }

  async addNote(
    companyId: string,
    leadId: string,
    dto: AddLeadNoteDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const note = await this.prisma.leadNote.create({
      data: {
        leadId,
        authorMembershipId: tenant.membershipId,
        text: dto.text.trim(),
      },
      include: { author: { select: leadOwnerSelect } },
    });
    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'note',
      message: 'Added a lead note',
    });
    return note;
  }

  async addMeetingNote(
    companyId: string,
    leadId: string,
    dto: AddLeadMeetingNoteDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const note = await this.prisma.leadMeetingNote.create({
      data: {
        leadId,
        authorMembershipId: tenant.membershipId,
        title: dto.title.trim(),
        transcript: dto.transcript.trim(),
        heldAt: dto.heldAt ? new Date(dto.heldAt) : new Date(),
      },
      include: { author: { select: leadOwnerSelect } },
    });
    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'meeting_note',
      message: `Added meeting note: ${note.title}`,
    });
    return note;
  }

  async addFollowUp(
    companyId: string,
    leadId: string,
    dto: AddLeadFollowUpDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const followUp = await this.prisma.leadFollowUp.create({
      data: {
        leadId,
        createdByMembershipId: tenant.membershipId,
        scheduledAt: new Date(dto.scheduledAt),
        note: dto.note.trim(),
      },
      include: { createdBy: { select: leadOwnerSelect } },
    });
    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'follow_up',
      message: `Scheduled follow-up: ${followUp.note}`,
    });
    return followUp;
  }

  async toggleFollowUp(
    companyId: string,
    leadId: string,
    followUpId: string,
    dto: ToggleLeadFollowUpDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const existing = await this.prisma.leadFollowUp.findFirst({
      where: { id: followUpId, leadId },
    });
    if (!existing) throw new NotFoundException('Follow-up not found');

    const updated = await this.prisma.leadFollowUp.update({
      where: { id: followUpId },
      data: { completedAt: dto.completed ? new Date() : null },
    });
    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'follow_up',
      message: dto.completed
        ? `Completed follow-up: ${existing.note}`
        : `Reopened follow-up: ${existing.note}`,
    });
    return updated;
  }

  async uploadFile(
    companyId: string,
    leadId: string,
    file: Express.Multer.File,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    if (!file) throw new BadRequestException('File is required');

    const uploadDir = path.resolve(process.cwd(), 'uploads', 'leads', companyId, leadId);
    await fs.mkdir(uploadDir, { recursive: true });
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
    const storedName = `${randomUUID()}${safeExt}`;
    const fullPath = path.join(uploadDir, storedName);
    await fs.writeFile(fullPath, file.buffer);

    const record = await this.prisma.leadFile.create({
      data: {
        companyId,
        leadId,
        uploadedByMembershipId: tenant.membershipId,
        fileName: storedName,
        originalName: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        sizeBytes: file.size,
        storagePath: fullPath,
      },
      include: { uploadedBy: { select: leadOwnerSelect } },
    });

    await this.logActivity({
      leadId,
      actor,
      tenant,
      type: 'file_uploaded',
      message: `Uploaded file "${file.originalname}"`,
    });

    return record;
  }

  async getFileForDownload(
    companyId: string,
    leadId: string,
    fileId: string,
    tenant: TenantContext,
  ) {
    await this.assertLeadAccess(companyId, leadId, tenant);
    const file = await this.prisma.leadFile.findFirst({
      where: { id: fileId, leadId, companyId },
    });
    if (!file) throw new NotFoundException('Lead file not found');
    return file;
  }

  previewBulkFile(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new BadRequestException('Uploaded spreadsheet has no sheets');
    }
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[sheetName],
      { defval: '' },
    );

    const parsedRows: Array<{
      rowNumber: number;
      valid: boolean;
      errors: string[];
      data: CreateLeadDto;
    }> = [];

    rawRows.slice(0, 500).forEach((raw, idx) => {
      const normalized: Record<string, string> = {};
      Object.entries(raw).forEach(([k, v]) => {
        normalized[k.trim().toLowerCase()] = String(v ?? '').trim();
      });

      const name = normalized.name || normalized['full name'] || normalized['lead name'] || '';
      const email = normalized.email || undefined;
      const phone = normalized.phone || normalized.mobile || undefined;
      const companyName = normalized.company || normalized.companyname || normalized['company name'] || undefined;
      const eventName = normalized.event || normalized.eventname || undefined;
      const country = normalized.country || undefined;
      const state = normalized.state || undefined;
      const countryCode = normalized.countrycode || normalized['country code'] || undefined;
      const currency = (normalized.currency || 'INR').toUpperCase();
      const rawSource = (normalized.source || 'WEB').toUpperCase();
      const rawStatus = (normalized.status || 'NEW').toUpperCase();
      const rawValue = normalized.value ? Number(normalized.value) : undefined;

      const errors: string[] = [];
      if (!name) errors.push('Missing lead name');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push(`Invalid email: ${email}`);
      }
      if (rawValue !== undefined && Number.isNaN(rawValue)) {
        errors.push(`Invalid numeric value: ${normalized.value}`);
      }

      const source = VALID_SOURCES.has(rawSource)
        ? (rawSource as LeadSource)
        : LeadSource.OTHER;
      const status = VALID_STATUSES.has(rawStatus)
        ? (rawStatus as LeadStatus)
        : LeadStatus.NEW;

      parsedRows.push({
        rowNumber: idx + 2,
        valid: errors.length === 0,
        errors,
        data: {
          name,
          email,
          phone,
          countryCode,
          country,
          state,
          companyName,
          eventName,
          source,
          status,
          value: rawValue !== undefined && !Number.isNaN(rawValue) ? rawValue : undefined,
          currency,
        },
      });
    });

    return {
      totalRows: parsedRows.length,
      validCount: parsedRows.filter((r) => r.valid).length,
      errorCount: parsedRows.filter((r) => !r.valid).length,
      rows: parsedRows,
    };
  }

  async importBulk(
    companyId: string,
    dto: BulkImportLeadsDto,
    actor: AuthenticatedUser,
    tenant: TenantContext,
  ) {
    if (!dto.rows.length) {
      throw new BadRequestException('No rows provided for import');
    }

    const createdIds: string[] = [];
    for (const row of dto.rows) {
      if (!row.name?.trim()) continue;
      const created = await this.create(companyId, row, actor, tenant);
      createdIds.push(created.id);
    }

    return {
      importedCount: createdIds.length,
      leadIds: createdIds,
    };
  }
}
