import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  AttachmentStatus,
  CompanyRole,
  NotificationType,
  RecurrenceFrequency,
  RecordStatus,
  TaskPriority,
  TaskStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { buildPresignedPutUrl } from '../common/storage/s3-presigner';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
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
  TaskMemberSummaryDto,
} from './dto/task-response.dto';
import {
  AddTaskDependencyDto,
  ConfirmAttachmentDto,
  PresignAttachmentDto,
  PresignAttachmentResponseDto,
} from './dto/task-v2.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

const memberSelect = {
  include: {
    user: {
      select: {
        id: true,
        fullName: true,
        email: true,
      },
    },
  },
};

const taskDetailInclude = {
  project: {
    select: {
      id: true,
      name: true,
    },
  },
  assignee: memberSelect,
  createdBy: memberSelect,
  subTasks: {
    include: {
      project: { select: { id: true, name: true } },
      assignee: memberSelect,
      createdBy: memberSelect,
    },
    orderBy: { createdAt: 'asc' as const },
  },
  extensions: {
    include: {
      grantedBy: memberSelect,
    },
    orderBy: { createdAt: 'desc' as const },
  },
  blocks: {
    include: {
      blockedBy: memberSelect,
      blocking: memberSelect,
      resolvedBy: memberSelect,
    },
    orderBy: { blockedAt: 'desc' as const },
  },
  comments: {
    include: {
      author: memberSelect,
    },
    orderBy: { createdAt: 'asc' as const },
  },
  delayReasons: {
    include: {
      submittedBy: memberSelect,
      reviewedBy: memberSelect,
    },
    orderBy: { createdAt: 'desc' as const },
  },
  dependencies: {
    include: {
      dependsOn: {
        select: { id: true, title: true, status: true, currentDeadline: true },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  dependents: {
    include: {
      task: {
        select: { id: true, title: true, status: true, currentDeadline: true },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  attachments: {
    include: {
      uploadedBy: memberSelect,
    },
    orderBy: { createdAt: 'desc' as const },
  },
};

type MembershipWithUser = {
  id: string;
  designation: string | null;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
};

@Injectable()
export class TasksService implements OnModuleInit, OnModuleDestroy {
  private delaySweepTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  onModuleInit(): void {
    if (process.env.SCHEDULER_ENABLED === 'false') return;
    // Sweep every 60s so tasks automatically transition IN_PROGRESS -> DELAYED and recurring templates spawn
    this.delaySweepTimer = setInterval(() => {
      void Promise.all([
        this.syncOverdueTasks(),
        this.processDueRecurringTemplates(),
      ]).catch(() => {});
    }, 60_000);
    this.delaySweepTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.delaySweepTimer) {
      clearInterval(this.delaySweepTimer);
      this.delaySweepTimer = null;
    }
  }

  async syncOverdueTasks(companyId?: string): Promise<number> {
    const now = new Date();
    const overdueCandidates = this.notificationsService
      ? await this.prisma.task.findMany({
          where: {
            ...(companyId ? { companyId } : {}),
            status: TaskStatus.IN_PROGRESS,
            originalDeadline: { lt: now },
          },
          include: {
            project: {
              include: {
                owners: { select: { membershipId: true } },
              },
            },
          },
        })
      : [];

    const res = await this.prisma.task.updateMany({
      where: {
        ...(companyId ? { companyId } : {}),
        status: TaskStatus.IN_PROGRESS,
        originalDeadline: { lt: now },
      },
      data: {
        status: TaskStatus.DELAYED,
        wasDelayed: true,
        delayedAt: now,
      },
    });

    if (res.count > 0 && this.notificationsService) {
      for (const task of overdueCandidates) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ownerIds = ((task as any).project?.owners ?? []).map(
          (o: { membershipId: string }) => o.membershipId,
        );
        await this.notificationsService.createForRecipients({
          companyId: task.companyId,
          recipientMembershipIds: [task.assigneeMembershipId, ...ownerIds],
          type: NotificationType.TASK_DELAYED,
          entityType: 'task',
          entityId: task.id,
          title: `Task became Delayed: ${task.title}`,
          body: 'Original deadline has passed without completion.',
          payload: { taskId: task.id, projectId: task.projectId },
        });
      }
    }

    return res.count;
  }

  async create(
    companyId: string,
    dto: CreateTaskDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    await this.assertProjectParticipantOrAdmin(companyId, dto.projectId, tenant);

    const deadlineDate = new Date(dto.deadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      throw new BadRequestException('Invalid deadline timestamp');
    }

    if (dto.parentTaskId) {
      const parent = await this.prisma.task.findFirst({
        where: { id: dto.parentTaskId, companyId, projectId: dto.projectId },
      });
      if (!parent) {
        throw new NotFoundException('Parent task not found in this project');
      }
      if (parent.parentTaskId) {
        throw new BadRequestException('Nested sub-tasks beyond one level are not supported');
      }
      if (deadlineDate > parent.currentDeadline) {
        throw new BadRequestException(
          'Sub-task deadline cannot be later than its parent task deadline (Sec 4.2)',
        );
      }
    }

    if (dto.assigneeMembershipId) {
      await this.assertMemberInProject(
        companyId,
        dto.projectId,
        dto.assigneeMembershipId,
      );
    }

    if (dto.leadId) {
      const lead = await this.prisma.lead.findFirst({
        where: { id: dto.leadId, companyId },
        select: { id: true },
      });
      if (!lead) {
        throw new NotFoundException('Linked lead not found in this company');
      }
    }

    const now = new Date();
    const isPastOriginal = deadlineDate < now;
    const status = !dto.assigneeMembershipId
      ? TaskStatus.UNASSIGNED
      : isPastOriginal
        ? TaskStatus.DELAYED
        : TaskStatus.IN_PROGRESS;
    const priority = dto.priority ?? TaskPriority.NORMAL;

    const created = await this.prisma.task.create({
      data: {
        companyId,
        projectId: dto.projectId,
        parentTaskId: dto.parentTaskId ?? null,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        notes: dto.notes?.trim() || null,
        assigneeMembershipId: dto.assigneeMembershipId ?? null,
        createdByMembershipId: tenant.membershipId,
        leadId: dto.leadId ?? null,
        status,
        priority,
        originalDeadline: deadlineDate,
        currentDeadline: deadlineDate,
        wasDelayed: Boolean(dto.assigneeMembershipId && isPastOriginal),
        delayedAt: dto.assigneeMembershipId && isPastOriginal ? now : null,
      },
      include: taskDetailInclude,
    });

    if (created.assigneeMembershipId && this.notificationsService) {
      const actorName = await this.getActorName(tenant);
      const isUrgent = created.priority === TaskPriority.URGENT;
      const dueLabel = this.formatDeadlineLabel(created.currentDeadline);
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [created.assigneeMembershipId],
        excludeMembershipId: tenant.membershipId,
        type: isUrgent ? NotificationType.TASK_URGENT : NotificationType.TASK_ASSIGNED,
        entityType: 'task',
        entityId: created.id,
        title: isUrgent
          ? `[URGENT] Task assigned: ${created.title}`
          : `New task assigned: ${created.title}`,
        body: `Assigned by ${actorName} in ${created.project?.name ?? 'project'} · Due ${dueLabel}`,
        payload: {
          taskId: created.id,
          projectId: created.projectId,
          priority: created.priority,
          urgent: isUrgent,
          actorName,
          route: '/tasks',
        },
      });
    }

    return this.mapTask(created);
  }

  async getDashboard(
    companyId: string,
    query: TaskDashboardQueryDto,
    tenant: TenantContext,
  ): Promise<TaskDashboardResponseDto> {
    await this.syncOverdueTasks(companyId);

    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;

    const requestedProjectIds = query.projectId
      ? query.projectId
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean)
      : undefined;

    let allowedProjectIds: string[] | undefined = requestedProjectIds;

    if (!isAdminOrSuper) {
      const myProjects = await this.prisma.project.findMany({
        where: {
          companyId,
          OR: [
            { owners: { some: { membershipId: tenant.membershipId ?? '' } } },
            { members: { some: { membershipId: tenant.membershipId ?? '' } } },
          ],
        },
        select: { id: true },
      });
      const accessibleSet = new Set(myProjects.map((p) => p.id));
      allowedProjectIds = requestedProjectIds
        ? requestedProjectIds.filter((id) => accessibleSet.has(id))
        : Array.from(accessibleSet);
    }

    const includeSubtasks = query.includeSubtasks ?? true;

    const baseWhere: Record<string, unknown> = {
      companyId,
      ...(allowedProjectIds ? { projectId: { in: allowedProjectIds } } : {}),
      ...(!includeSubtasks ? { parentTaskId: null } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.blockedOnly ? { isBlocked: true } : {}),
      ...(query.delayedOnly ? { wasDelayed: true } : {}),
      ...(query.assigneeMembershipId
        ? { assigneeMembershipId: query.assigneeMembershipId }
        : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.dueFrom || query.dueTo
        ? {
            currentDeadline: {
              ...(query.dueFrom ? { gte: new Date(query.dueFrom) } : {}),
              ...(query.dueTo ? { lte: new Date(query.dueTo) } : {}),
            },
          }
        : {}),
    };

    const tasks = await this.prisma.task.findMany({
      where: baseWhere,
      include: taskDetailInclude,
      orderBy: [{ currentDeadline: 'asc' }, { createdAt: 'desc' }],
    });

    const summary = tasks.reduce(
      (acc, t) => {
        acc.total += 1;
        if (t.status === TaskStatus.UNASSIGNED) acc.unassigned += 1;
        if (t.status === TaskStatus.IN_PROGRESS) acc.inProgress += 1;
        if (t.status === TaskStatus.COMPLETED) acc.completed += 1;
        if (t.status === TaskStatus.DELAYED) acc.delayed += 1;
        if (t.isBlocked) acc.blocked += 1;
        return acc;
      },
      {
        total: 0,
        unassigned: 0,
        inProgress: 0,
        completed: 0,
        delayed: 0,
        blocked: 0,
      },
    );

    return {
      summary,
      tasks: tasks.map((t) => this.mapTask(t)),
    };
  }

  async findOne(
    companyId: string,
    taskId: string,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    await this.syncOverdueTasks(companyId);

    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
      include: taskDetailInclude,
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);
    return this.mapTask(task);
  }

  async update(
    companyId: string,
    taskId: string,
    dto: UpdateTaskDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    const isAdminOrOwner = await this.isAdminOrProjectOwner(
      companyId,
      task.projectId,
      tenant,
    );

    if (
      dto.notes !== undefined &&
      !isAdminOrOwner &&
      task.assigneeMembershipId !== tenant.membershipId &&
      task.createdByMembershipId !== tenant.membershipId
    ) {
      throw new ForbiddenException(
        'Notes can only be edited by the assignee, creator, project owner, or admin',
      );
    }

    let nextStatus = task.status;
    let nextWasDelayed = task.wasDelayed;
    let nextDelayedAt = task.delayedAt;

    if (dto.assigneeMembershipId !== undefined) {
      if (dto.assigneeMembershipId === null) {
        if (task.status !== TaskStatus.COMPLETED) {
          nextStatus = TaskStatus.UNASSIGNED;
        }
      } else {
        await this.assertMemberInProject(
          companyId,
          task.projectId,
          dto.assigneeMembershipId,
        );
        if (task.status === TaskStatus.UNASSIGNED) {
          const pastOriginal = task.originalDeadline < new Date();
          if (task.wasDelayed || pastOriginal) {
            nextStatus = TaskStatus.DELAYED;
            nextWasDelayed = true;
            nextDelayedAt = nextDelayedAt ?? new Date();
          } else {
            nextStatus = TaskStatus.IN_PROGRESS;
          }
        }
      }
    }

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes ?? null } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.assigneeMembershipId !== undefined
          ? { assigneeMembershipId: dto.assigneeMembershipId }
          : {}),
        status: nextStatus,
        wasDelayed: nextWasDelayed,
        delayedAt: nextDelayedAt,
        version: { increment: 1 },
      },
      include: taskDetailInclude,
    });

    if (this.notificationsService) {
      const assigneeChanged =
        dto.assigneeMembershipId !== undefined &&
        dto.assigneeMembershipId !== task.assigneeMembershipId;
      const escalatedUrgent =
        dto.priority === TaskPriority.URGENT &&
        task.priority !== TaskPriority.URGENT;

      if (assigneeChanged || escalatedUrgent) {
        const actorName = await this.getActorName(tenant);
        const isUrgent = updated.priority === TaskPriority.URGENT;
        const dueLabel = this.formatDeadlineLabel(updated.currentDeadline);

        if (assigneeChanged && dto.assigneeMembershipId) {
          await this.notificationsService.createForRecipients({
            companyId,
            recipientMembershipIds: [dto.assigneeMembershipId],
            excludeMembershipId: tenant.membershipId,
            type: isUrgent
              ? NotificationType.TASK_URGENT
              : NotificationType.TASK_ASSIGNED,
            entityType: 'task',
            entityId: updated.id,
            title: isUrgent
              ? `[URGENT] Task assigned: ${updated.title}`
              : `Task assigned to you: ${updated.title}`,
            body: `Assigned by ${actorName} in ${updated.project?.name ?? 'project'} · Due ${dueLabel}`,
            payload: {
              taskId: updated.id,
              projectId: updated.projectId,
              priority: updated.priority,
              urgent: isUrgent,
              actorName,
              route: '/tasks',
            },
          });
        } else if (escalatedUrgent && updated.assigneeMembershipId) {
          await this.notificationsService.createForRecipients({
            companyId,
            recipientMembershipIds: [updated.assigneeMembershipId],
            excludeMembershipId: tenant.membershipId,
            type: NotificationType.TASK_URGENT,
            entityType: 'task',
            entityId: updated.id,
            title: `[URGENT] Marked Urgent: ${updated.title}`,
            body: `Priority escalated by ${actorName} in ${updated.project?.name ?? 'project'}`,
            payload: {
              taskId: updated.id,
              projectId: updated.projectId,
              priority: updated.priority,
              urgent: true,
              actorName,
              route: '/tasks',
            },
          });
        }

        if (assigneeChanged && task.assigneeMembershipId) {
          await this.notificationsService.createForRecipients({
            companyId,
            recipientMembershipIds: [task.assigneeMembershipId],
            excludeMembershipId: tenant.membershipId,
            type: NotificationType.TASK_UNASSIGNED,
            entityType: 'task',
            entityId: updated.id,
            title: `Task reassigned: ${updated.title}`,
            body: `Reassigned by ${actorName} in ${updated.project?.name ?? 'project'}`,
            payload: {
              taskId: updated.id,
              projectId: updated.projectId,
              priority: updated.priority,
              actorName,
              route: '/tasks',
            },
          });
        }
      }
    }

    return this.mapTask(updated);
  }

  async complete(
    companyId: string,
    taskId: string,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
      include: {
        subTasks: { select: { id: true, status: true } },
        dependencies: {
          include: {
            dependsOn: { select: { id: true, title: true, status: true } },
          },
        },
      },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const isAdminOrOwner = await this.isAdminOrProjectOwner(
      companyId,
      task.projectId,
      tenant,
    );
    if (
      !isAdminOrOwner &&
      task.assigneeMembershipId !== tenant.membershipId &&
      task.createdByMembershipId !== tenant.membershipId
    ) {
      throw new ForbiddenException(
        'Only the assignee, creator, project owner, or admin can complete this task',
      );
    }

    if (task.status === TaskStatus.COMPLETED) {
      return this.findOne(companyId, taskId, tenant);
    }

    const incompleteSubtask = task.subTasks.find(
      (st) => st.status !== TaskStatus.COMPLETED,
    );
    if (incompleteSubtask) {
      throw new BadRequestException(
        'Cannot complete parent task until all sub-tasks are completed (Sec 4.2)',
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const incompleteDep = ((task as any).dependencies ?? []).find(
      (d: { dependsOn?: { status: TaskStatus; title: string } }) =>
        d.dependsOn && d.dependsOn.status !== TaskStatus.COMPLETED,
    );
    if (incompleteDep?.dependsOn) {
      throw new BadRequestException(
        `Complete prerequisite task "${incompleteDep.dependsOn.title}" before completing this task`,
      );
    }

    const now = new Date();
    const missedOriginal = task.originalDeadline < now;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (task.isBlocked) {
        await tx.taskBlock.updateMany({
          where: { taskId, unblockedAt: null },
          data: {
            unblockedAt: now,
            resolvedByMembershipId: tenant.membershipId,
          },
        });
      }

      return tx.task.update({
        where: { id: taskId },
        data: {
          status: TaskStatus.COMPLETED,
          completedAt: now,
          isBlocked: false,
          wasDelayed: task.wasDelayed || missedOriginal,
          delayedAt:
            task.delayedAt ?? (task.wasDelayed || missedOriginal ? now : null),
          version: { increment: 1 },
        },
        include: taskDetailInclude,
      });
    });

    if (this.notificationsService) {
      const [actorName, owners] = await Promise.all([
        this.getActorName(tenant),
        this.prisma.projectOwner.findMany({
          where: { projectId: task.projectId },
          select: { membershipId: true },
        }),
      ]);
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [
          updated.createdByMembershipId,
          updated.assigneeMembershipId,
          ...owners.map((o) => o.membershipId),
        ],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.TASK_COMPLETED,
        entityType: 'task',
        entityId: updated.id,
        title: `Task completed: ${updated.title}`,
        body: `Completed by ${actorName} in ${updated.project?.name ?? 'project'}`,
        payload: {
          taskId: updated.id,
          projectId: updated.projectId,
          priority: updated.priority,
          actorName,
          route: '/tasks',
        },
      });
    }

    return this.mapTask(updated);
  }

  async grantExtension(
    companyId: string,
    taskId: string,
    dto: ExtendDeadlineDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (task.status === TaskStatus.COMPLETED) {
      throw new BadRequestException('Cannot extend deadline on a completed task');
    }

    // Only Project Owner (Project Admin), Company Admin, or Super Admin can grant extensions
    const isAdminOrOwner = await this.isAdminOrProjectOwner(
      companyId,
      task.projectId,
      tenant,
    );

    if (!isAdminOrOwner) {
      throw new ForbiddenException(
        'Only a Project Owner (Project Admin), Company Admin, or Super Admin can grant deadline extensions',
      );
    }

    const newDeadline = new Date(dto.newDeadline);
    if (Number.isNaN(newDeadline.getTime()) || newDeadline <= task.currentDeadline) {
      throw new BadRequestException(
        'newDeadline must be a valid timestamp later than the current deadline',
      );
    }

    const now = new Date();
    const originalAlreadyPassed = task.originalDeadline < now;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.taskExtension.create({
        data: {
          companyId,
          taskId,
          previousDeadline: task.currentDeadline,
          newDeadline,
          grantedByMembershipId: tenant.membershipId,
          reason: dto.reason?.trim() || null,
        },
      });

      return tx.task.update({
        where: { id: taskId },
        data: {
          currentDeadline: newDeadline,
          // Sec 4.4 & 5.3: Extensions never remove delayed classification
          wasDelayed: task.wasDelayed || originalAlreadyPassed,
          delayedAt:
            task.delayedAt ?? (task.wasDelayed || originalAlreadyPassed ? now : null),
          status:
            task.wasDelayed || originalAlreadyPassed
              ? TaskStatus.DELAYED
              : task.status,
          version: { increment: 1 },
        },
        include: taskDetailInclude,
      });
    });

    if (this.notificationsService && updated.assigneeMembershipId) {
      const actorName = await this.getActorName(tenant);
      const dueLabel = this.formatDeadlineLabel(newDeadline);
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [updated.assigneeMembershipId],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.DEADLINE_EXTENDED,
        entityType: 'task',
        entityId: updated.id,
        title: `Deadline extended: ${updated.title}`,
        body: dto.reason?.trim()
          ? `Extended by ${actorName} to ${dueLabel}. Reason: ${dto.reason.trim()}`
          : `Extended by ${actorName} to ${dueLabel}.`,
        payload: {
          taskId: updated.id,
          projectId: updated.projectId,
          priority: updated.priority,
          newDeadline,
          actorName,
          route: '/tasks',
        },
      });
    }

    return this.mapTask(updated);
  }

  async block(
    companyId: string,
    taskId: string,
    dto: BlockTaskDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (task.status === TaskStatus.COMPLETED) {
      throw new BadRequestException('Cannot block a completed task');
    }

    if (task.isBlocked) {
      throw new BadRequestException('Task is already marked as blocked');
    }

    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);
    await this.assertMemberInProject(
      companyId,
      task.projectId,
      dto.blockingMembershipId,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.taskBlock.create({
        data: {
          companyId,
          taskId,
          blockedByMembershipId: tenant.membershipId,
          blockingMembershipId: dto.blockingMembershipId,
          reason: dto.reason.trim(),
        },
      });

      return tx.task.update({
        where: { id: taskId },
        data: {
          isBlocked: true,
          version: { increment: 1 },
        },
        include: taskDetailInclude,
      });
    });

    if (this.notificationsService) {
      const [actorName, owners] = await Promise.all([
        this.getActorName(tenant),
        this.prisma.projectOwner.findMany({
          where: { projectId: task.projectId },
          select: { membershipId: true },
        }),
      ]);
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [
          dto.blockingMembershipId,
          updated.createdByMembershipId,
          ...owners.map((o) => o.membershipId),
        ],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.TASK_BLOCKED,
        entityType: 'task',
        entityId: updated.id,
        title: `Task blocked: ${updated.title}`,
        body: `Flagged by ${actorName}: ${dto.reason.trim()}`,
        payload: {
          taskId: updated.id,
          projectId: updated.projectId,
          priority: updated.priority,
          urgent: true,
          blockingMembershipId: dto.blockingMembershipId,
          actorName,
          route: '/tasks',
        },
      });
    }

    return this.mapTask(updated);
  }

  async unblock(
    companyId: string,
    taskId: string,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
      include: {
        blocks: {
          where: { unblockedAt: null },
          orderBy: { blockedAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (!task.isBlocked) {
      throw new BadRequestException('Task is not currently blocked');
    }

    const activeBlock = task.blocks[0];
    const isAdminOrOwner = await this.isAdminOrProjectOwner(
      companyId,
      task.projectId,
      tenant,
    );
    const isBlockerOrAssignee =
      Boolean(tenant.membershipId) &&
      (task.assigneeMembershipId === tenant.membershipId ||
        activeBlock?.blockingMembershipId === tenant.membershipId ||
        activeBlock?.blockedByMembershipId === tenant.membershipId);

    if (!isAdminOrOwner && !isBlockerOrAssignee) {
      throw new ForbiddenException(
        'Only the blocking user, assignee, project owner, or admin can resolve this blocker',
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.taskBlock.updateMany({
        where: { taskId, unblockedAt: null },
        data: {
          unblockedAt: now,
          resolvedByMembershipId: tenant.membershipId,
        },
      });

      return tx.task.update({
        where: { id: taskId },
        data: {
          isBlocked: false,
          version: { increment: 1 },
        },
        include: taskDetailInclude,
      });
    });

    if (this.notificationsService && updated.assigneeMembershipId) {
      const actorName = await this.getActorName(tenant);
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [updated.assigneeMembershipId],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.BLOCKER_RESOLVED,
        entityType: 'task',
        entityId: updated.id,
        title: `Blocker resolved: ${updated.title}`,
        body: `Unblocked by ${actorName}. Ready to resume work.`,
        payload: {
          taskId: updated.id,
          projectId: updated.projectId,
          priority: updated.priority,
          actorName,
          route: '/tasks',
        },
      });
    }

    return this.mapTask(updated);
  }

  async addComment(
    companyId: string,
    taskId: string,
    dto: AddTaskCommentDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    if (dto.parentCommentId) {
      const parentComment = await this.prisma.taskComment.findFirst({
        where: { id: dto.parentCommentId, taskId },
      });
      if (!parentComment) {
        throw new BadRequestException('Parent comment not found on this task');
      }
    }

    await this.prisma.taskComment.create({
      data: {
        companyId,
        taskId,
        parentCommentId: dto.parentCommentId ?? null,
        authorMembershipId: tenant.membershipId,
        body: dto.body.trim(),
      },
    });

    if (this.notificationsService) {
      const actorName = await this.getActorName(tenant);
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [
          task.assigneeMembershipId,
          task.createdByMembershipId,
        ],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.COMMENT_ADDED,
        entityType: 'task',
        entityId: task.id,
        title: `New comment on: ${task.title}`,
        body: `${actorName}: ${dto.body.trim().slice(0, 110)}`,
        payload: {
          taskId: task.id,
          projectId: task.projectId,
          priority: task.priority,
          actorName,
          route: '/tasks',
        },
      });
    }

    return this.findOne(companyId, taskId, tenant);
  }

  async addDependency(
    companyId: string,
    taskId: string,
    dto: AddTaskDependencyDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    if (taskId === dto.dependsOnTaskId) {
      throw new BadRequestException('A task cannot depend on itself');
    }

    const [task, prereq] = await Promise.all([
      this.prisma.task.findFirst({ where: { id: taskId, companyId } }),
      this.prisma.task.findFirst({ where: { id: dto.dependsOnTaskId, companyId } }),
    ]);

    if (!task || !prereq) {
      throw new NotFoundException('Both tasks must exist within the company');
    }

    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    const existing = await this.prisma.taskDependency.findFirst({
      where: { taskId, dependsOnTaskId: dto.dependsOnTaskId },
    });
    if (existing) {
      return this.findOne(companyId, taskId, tenant);
    }

    // DAG cycle detection: verify taskId is not reachable downstream from dependsOnTaskId
    const edges = await this.prisma.taskDependency.findMany({
      where: { companyId },
      select: { taskId: true, dependsOnTaskId: true },
    });

    const prereqMap = new Map<string, string[]>();
    for (const edge of edges) {
      const list = prereqMap.get(edge.taskId) ?? [];
      list.push(edge.dependsOnTaskId);
      prereqMap.set(edge.taskId, list);
    }

    const visited = new Set<string>();
    const queue: string[] = [dto.dependsOnTaskId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === taskId) {
        throw new BadRequestException(
          'Circular task dependency detected in DAG',
        );
      }
      if (visited.has(current)) continue;
      visited.add(current);
      for (const nextId of prereqMap.get(current) ?? []) {
        if (!visited.has(nextId)) queue.push(nextId);
      }
    }

    await this.prisma.taskDependency.create({
      data: {
        companyId,
        taskId,
        dependsOnTaskId: dto.dependsOnTaskId,
        createdByMembershipId: tenant.membershipId,
      },
    });

    return this.findOne(companyId, taskId, tenant);
  }

  async removeDependency(
    companyId: string,
    taskId: string,
    dependencyId: string,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    await this.prisma.taskDependency.deleteMany({
      where: { id: dependencyId, taskId, companyId },
    });

    return this.findOne(companyId, taskId, tenant);
  }

  async presignAttachment(
    companyId: string,
    taskId: string,
    dto: PresignAttachmentDto,
    tenant: TenantContext,
  ): Promise<PresignAttachmentResponseDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    if (dto.commentId) {
      const comment = await this.prisma.taskComment.findFirst({
        where: { id: dto.commentId, taskId },
      });
      if (!comment) {
        throw new BadRequestException('Comment not found on this task');
      }
    }

    const safeName = dto.fileName.trim().replace(/[^a-zA-Z0-9._-]+/g, '_');
    const storageKey = `companies/${companyId}/tasks/${taskId}/${randomUUID()}-${safeName}`;
    const presigned = buildPresignedPutUrl({
      storageKey,
      mimeType: dto.mimeType.trim(),
    });

    const attachment = await this.prisma.taskAttachment.create({
      data: {
        companyId,
        taskId,
        commentId: dto.commentId ?? null,
        uploadedByMembershipId: tenant.membershipId,
        fileName: dto.fileName.trim(),
        mimeType: dto.mimeType.trim(),
        sizeBytes: dto.sizeBytes ?? 0,
        storageKey,
        url: presigned.objectUrl,
        status: AttachmentStatus.PENDING,
      },
    });

    return {
      mode: presigned.mode,
      uploadUrl: presigned.uploadUrl,
      objectUrl: presigned.objectUrl,
      headers: presigned.headers,
      attachment: {
        id: attachment.id,
        taskId: attachment.taskId,
        commentId: attachment.commentId,
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        storageKey: attachment.storageKey,
        url: attachment.url,
        status: attachment.status,
        createdAt: attachment.createdAt,
      },
    };
  }

  async confirmAttachment(
    companyId: string,
    taskId: string,
    attachmentId: string,
    dto: ConfirmAttachmentDto,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    const existing = await this.prisma.taskAttachment.findFirst({
      where: { id: attachmentId, taskId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Attachment not found');
    }

    await this.prisma.taskAttachment.update({
      where: { id: attachmentId },
      data: {
        status: AttachmentStatus.READY,
        url:
          dto.url?.trim() ||
          existing.url ||
          `attachment://${existing.storageKey}`,
      },
    });

    return this.findOne(companyId, taskId, tenant);
  }

  async deleteAttachment(
    companyId: string,
    taskId: string,
    attachmentId: string,
    tenant: TenantContext,
  ): Promise<TaskItemDto> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    await this.assertProjectParticipantOrAdmin(companyId, task.projectId, tenant);

    await this.prisma.taskAttachment.deleteMany({
      where: { id: attachmentId, taskId, companyId },
    });

    return this.findOne(companyId, taskId, tenant);
  }

  async processDueRecurringTemplates(): Promise<number> {
    const now = new Date();
    const due = await this.prisma.taskTemplate.findMany({
      where: {
        isActive: true,
        recurrenceFrequency: { not: RecurrenceFrequency.NONE },
        nextRunAt: { lte: now },
      },
    });

    let spawned = 0;
    for (const tpl of due) {
      const deadline = new Date(
        now.getTime() + tpl.dueOffsetDays * 24 * 60 * 60 * 1000,
      );
      const status = tpl.defaultAssigneeMembershipId
        ? TaskStatus.IN_PROGRESS
        : TaskStatus.UNASSIGNED;

      await this.prisma.task.create({
        data: {
          companyId: tpl.companyId,
          projectId: tpl.projectId,
          title: tpl.title,
          description: tpl.description,
          notes: tpl.notes,
          assigneeMembershipId: tpl.defaultAssigneeMembershipId,
          createdByMembershipId: tpl.createdByMembershipId,
          status,
          originalDeadline: deadline,
          currentDeadline: deadline,
        },
      });

      const nextRunAt = new Date(tpl.nextRunAt ?? now);
      if (tpl.recurrenceFrequency === RecurrenceFrequency.DAILY) {
        nextRunAt.setDate(nextRunAt.getDate() + 1);
      } else if (tpl.recurrenceFrequency === RecurrenceFrequency.WEEKLY) {
        nextRunAt.setDate(nextRunAt.getDate() + 7);
      } else if (tpl.recurrenceFrequency === RecurrenceFrequency.MONTHLY) {
        nextRunAt.setMonth(nextRunAt.getMonth() + 1);
      }

      await this.prisma.taskTemplate.update({
        where: { id: tpl.id },
        data: {
          lastRunAt: now,
          nextRunAt,
        },
      });
      spawned += 1;
    }

    return spawned;
  }

  private async isAdminOrProjectOwner(
    companyId: string,
    projectId: string,
    tenant: TenantContext,
  ): Promise<boolean> {
    if (
      tenant.isSuperAdminOverride ||
      tenant.companyRole === CompanyRole.COMPANY_ADMIN
    ) {
      return true;
    }
    if (!tenant.membershipId) return false;

    const owner = await this.prisma.projectOwner.findFirst({
      where: {
        projectId,
        membershipId: tenant.membershipId,
        project: { companyId },
      },
    });
    return Boolean(owner);
  }

  private async assertProjectParticipantOrAdmin(
    companyId: string,
    projectId: string,
    tenant: TenantContext,
  ): Promise<void> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, companyId },
    });
    if (!project) {
      throw new NotFoundException('Project not found in this company');
    }

    if (
      tenant.isSuperAdminOverride ||
      tenant.companyRole === CompanyRole.COMPANY_ADMIN
    ) {
      return;
    }

    if (!tenant.membershipId) {
      throw new ForbiddenException('Project membership required');
    }

    const [isOwner, isMember] = await Promise.all([
      this.prisma.projectOwner.findFirst({
        where: { projectId, membershipId: tenant.membershipId },
      }),
      this.prisma.projectMember.findFirst({
        where: { projectId, membershipId: tenant.membershipId },
      }),
    ]);

    if (!isOwner && !isMember) {
      throw new ForbiddenException('You must be a member of this project');
    }
  }

  private async assertMemberInProject(
    companyId: string,
    projectId: string,
    membershipId: string,
  ): Promise<void> {
    const membership = await this.prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId, status: RecordStatus.ACTIVE },
    });
    if (!membership) {
      throw new BadRequestException('Selected user is not an active employee in this company');
    }

    const [isOwner, isMember] = await Promise.all([
      this.prisma.projectOwner.findFirst({
        where: { projectId, membershipId },
      }),
      this.prisma.projectMember.findFirst({
        where: { projectId, membershipId },
      }),
    ]);

    if (!isOwner && !isMember) {
      throw new BadRequestException(
        'Selected employee must be a member of this project (Sec 3.4 & Sec 6.1)',
      );
    }
  }

  private async getActorName(tenant: TenantContext): Promise<string> {
    if (!tenant?.membershipId) {
      return tenant?.isSuperAdminOverride ? 'Super Admin' : 'A teammate';
    }
    const membership = await this.prisma.companyMembership.findUnique({
      where: { id: tenant.membershipId },
      include: { user: { select: { fullName: true } } },
    });
    return membership?.user?.fullName?.trim() || 'A teammate';
  }

  private formatDeadlineLabel(date: Date, timeZone = 'Asia/Kolkata'): string {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone,
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(date);
    } catch {
      return date.toISOString();
    }
  }

  private mapMember(m?: MembershipWithUser | null): TaskMemberSummaryDto | null {
    if (!m) return null;
    return {
      membershipId: m.id,
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      designation: m.designation,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapTask(task: any): TaskItemDto {
    return {
      id: task.id,
      companyId: task.companyId,
      projectId: task.projectId,
      parentTaskId: task.parentTaskId,
      title: task.title,
      description: task.description,
      notes: task.notes,
      status: task.status,
      priority: task.priority ?? TaskPriority.NORMAL,
      originalDeadline: task.originalDeadline,
      currentDeadline: task.currentDeadline,
      wasDelayed: task.wasDelayed,
      delayedAt: task.delayedAt,
      completedAt: task.completedAt,
      isBlocked: task.isBlocked,
      externalAssignmentId: task.externalAssignmentId ?? null,
      leadId: task.leadId ?? null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      project: task.project,
      assignee: this.mapMember(task.assignee),
      createdBy: this.mapMember(task.createdBy),
      ...(Array.isArray(task.subTasks)
        ? { subTasks: task.subTasks.map((st: unknown) => this.mapTask(st)) }
        : {}),
      ...(Array.isArray(task.extensions)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            extensions: task.extensions.map((ext: any) => ({
              id: ext.id,
              previousDeadline: ext.previousDeadline,
              newDeadline: ext.newDeadline,
              reason: ext.reason,
              createdAt: ext.createdAt,
              grantedBy: this.mapMember(ext.grantedBy),
            })),
          }
        : {}),
      ...(Array.isArray(task.blocks)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            blocks: task.blocks.map((b: any) => ({
              id: b.id,
              reason: b.reason,
              blockedAt: b.blockedAt,
              unblockedAt: b.unblockedAt,
              blockedBy: this.mapMember(b.blockedBy),
              blocking: this.mapMember(b.blocking),
              resolvedBy: this.mapMember(b.resolvedBy),
            })),
          }
        : {}),
      ...(Array.isArray(task.comments)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            comments: task.comments.map((c: any) => ({
              id: c.id,
              parentCommentId: c.parentCommentId,
              body: c.body,
              createdAt: c.createdAt,
              author: this.mapMember(c.author),
            })),
          }
        : {}),
      ...(Array.isArray(task.delayReasons)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            delayReasons: task.delayReasons.map((dr: any) => ({
              id: dr.id,
              reason: dr.reason,
              reviewStatus: dr.reviewStatus,
              managerComment: dr.managerComment,
              reviewedAt: dr.reviewedAt,
              createdAt: dr.createdAt,
              submittedBy: this.mapMember(dr.submittedBy),
              reviewedBy: this.mapMember(dr.reviewedBy),
            })),
          }
        : {}),
      ...(Array.isArray(task.dependencies)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            dependencies: task.dependencies.map((d: any) => ({
              id: d.id,
              taskId: d.taskId,
              dependsOnTaskId: d.dependsOnTaskId,
              createdAt: d.createdAt,
              relatedTask: d.dependsOn,
            })),
          }
        : {}),
      ...(Array.isArray(task.dependents)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            dependents: task.dependents.map((d: any) => ({
              id: d.id,
              taskId: d.taskId,
              dependsOnTaskId: d.dependsOnTaskId,
              createdAt: d.createdAt,
              relatedTask: d.task,
            })),
          }
        : {}),
      ...(Array.isArray(task.attachments)
        ? {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            attachments: task.attachments.map((att: any) => ({
              id: att.id,
              taskId: att.taskId,
              commentId: att.commentId,
              fileName: att.fileName,
              mimeType: att.mimeType,
              sizeBytes: att.sizeBytes,
              storageKey: att.storageKey,
              url: att.url,
              status: att.status,
              createdAt: att.createdAt,
              uploadedBy: this.mapMember(att.uploadedBy),
            })),
          }
        : {}),
    };
  }
}
