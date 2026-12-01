import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RecurrenceFrequency } from '@prisma/client';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import { TaskItemDto } from './dto/task-response.dto';
import {
  CreateTaskTemplateDto,
  InstantiateTemplateDto,
  TaskTemplateItemDto,
  UpdateTaskTemplateDto,
} from './dto/task-v2.dto';
import { TasksService } from './tasks.service';

@Injectable()
export class TaskTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
  ) {}

  async list(companyId: string): Promise<TaskTemplateItemDto[]> {
    const rows = await this.prisma.taskTemplate.findMany({
      where: { companyId },
      include: {
        project: { select: { id: true, name: true } },
        defaultAssignee: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => this.mapTemplate(row));
  }

  async create(
    companyId: string,
    dto: CreateTaskTemplateDto,
    tenant: TenantContext,
  ): Promise<TaskTemplateItemDto> {
    const project = await this.prisma.project.findFirst({
      where: { id: dto.projectId, companyId },
    });
    if (!project) {
      throw new NotFoundException('Project not found in company');
    }

    const frequency = dto.recurrenceFrequency ?? RecurrenceFrequency.NONE;
    let nextRunAt: Date | null = null;
    if (dto.nextRunAt) {
      nextRunAt = new Date(dto.nextRunAt);
      if (Number.isNaN(nextRunAt.getTime())) {
        throw new BadRequestException('Invalid nextRunAt timestamp');
      }
    } else if (frequency !== RecurrenceFrequency.NONE) {
      nextRunAt = new Date();
      if (frequency === RecurrenceFrequency.DAILY) nextRunAt.setDate(nextRunAt.getDate() + 1);
      else if (frequency === RecurrenceFrequency.WEEKLY) nextRunAt.setDate(nextRunAt.getDate() + 7);
      else if (frequency === RecurrenceFrequency.MONTHLY) nextRunAt.setMonth(nextRunAt.getMonth() + 1);
    }

    const created = await this.prisma.taskTemplate.create({
      data: {
        companyId,
        projectId: dto.projectId,
        createdByMembershipId: tenant.membershipId,
        defaultAssigneeMembershipId: dto.defaultAssigneeMembershipId ?? null,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        notes: dto.notes?.trim() || null,
        recurrenceFrequency: frequency,
        dueOffsetDays: dto.dueOffsetDays ?? 3,
        nextRunAt,
      },
      include: {
        project: { select: { id: true, name: true } },
        defaultAssignee: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    return this.mapTemplate(created);
  }

  async update(
    companyId: string,
    templateId: string,
    dto: UpdateTaskTemplateDto,
  ): Promise<TaskTemplateItemDto> {
    const existing = await this.prisma.taskTemplate.findFirst({
      where: { id: templateId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Task template not found');
    }

    const updated = await this.prisma.taskTemplate.update({
      where: { id: templateId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.recurrenceFrequency !== undefined
          ? { recurrenceFrequency: dto.recurrenceFrequency }
          : {}),
        ...(dto.dueOffsetDays !== undefined ? { dueOffsetDays: dto.dueOffsetDays } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: {
        project: { select: { id: true, name: true } },
        defaultAssignee: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    return this.mapTemplate(updated);
  }

  async remove(companyId: string, templateId: string): Promise<{ deleted: true }> {
    const existing = await this.prisma.taskTemplate.findFirst({
      where: { id: templateId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Task template not found');
    }

    await this.prisma.taskTemplate.delete({ where: { id: templateId } });
    return { deleted: true };
  }

  async instantiate(
    companyId: string,
    templateId: string,
    dto: InstantiateTemplateDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const tpl = await this.prisma.taskTemplate.findFirst({
      where: { id: templateId, companyId },
    });
    if (!tpl) {
      throw new NotFoundException('Task template not found');
    }

    const deadline = dto.deadline
      ? new Date(dto.deadline)
      : new Date(Date.now() + tpl.dueOffsetDays * 24 * 60 * 60 * 1000);

    const created = await this.tasksService.create(
      companyId,
      {
        projectId: tpl.projectId,
        title: tpl.title,
        description: tpl.description ?? undefined,
        notes: tpl.notes ?? undefined,
        assigneeMembershipId:
          dto.assigneeMembershipId !== undefined
            ? (dto.assigneeMembershipId ?? undefined)
            : (tpl.defaultAssigneeMembershipId ?? undefined),
        deadline: deadline.toISOString(),
      },
      tenant,
    );

    await this.prisma.taskTemplate.update({
      where: { id: tpl.id },
      data: { lastRunAt: new Date() },
    });

    return created;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapTemplate(row: any): TaskTemplateItemDto {
    return {
      id: row.id,
      companyId: row.companyId,
      projectId: row.projectId,
      projectName: row.project?.name ?? 'Project',
      title: row.title,
      description: row.description,
      notes: row.notes,
      recurrenceFrequency: row.recurrenceFrequency,
      dueOffsetDays: row.dueOffsetDays,
      nextRunAt: row.nextRunAt,
      lastRunAt: row.lastRunAt,
      isActive: row.isActive,
      createdAt: row.createdAt,
      defaultAssignee: row.defaultAssignee
        ? {
            membershipId: row.defaultAssignee.id,
            userId: row.defaultAssignee.user.id,
            fullName: row.defaultAssignee.user.fullName,
            email: row.defaultAssignee.user.email,
            designation: row.defaultAssignee.designation,
          }
        : null,
    };
  }
}
