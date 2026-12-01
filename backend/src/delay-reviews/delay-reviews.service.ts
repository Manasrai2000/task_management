import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  CompanyRole,
  DelayReviewStatus,
  NotificationType,
  RecordStatus,
  TaskStatus,
} from '@prisma/client';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { TaskMemberSummaryDto } from '../tasks/dto/task-response.dto';
import { TasksService } from '../tasks/tasks.service';
import {
  AcknowledgeDelayReasonDto,
  CreateDelayReasonDto,
  DelayReasonItemDto,
  DelayReviewQueueItemDto,
  DelayReviewQueueQueryDto,
  DelayReviewQueueResponseDto,
  UnexplainedDelayedTaskDto,
} from './dto/delay-review.dto';

const memberWithManagerInclude = {
  include: {
    user: {
      select: {
        id: true,
        fullName: true,
        email: true,
      },
    },
    manager: {
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    },
  },
};

const memberBasicInclude = {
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

@Injectable()
export class DelayReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async submitReason(
    companyId: string,
    taskId: string,
    dto: CreateDelayReasonDto,
    tenant: TenantContext,
  ): Promise<DelayReasonItemDto> {
    await this.tasksService.syncOverdueTasks(companyId);

    const task = await this.prisma.task.findFirst({
      where: { id: taskId, companyId },
      include: {
        assignee: memberWithManagerInclude,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    // Sec 4.5: A delay reason can only be added when a task is Delayed
    if (task.status !== TaskStatus.DELAYED) {
      throw new BadRequestException(
        'A delay reason can only be added when a task is in DELAYED status (Sec 4.5)',
      );
    }

    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;
    if (!isAdminOrSuper && task.assigneeMembershipId !== tenant.membershipId) {
      throw new ForbiddenException(
        'Only the task assignee (or an admin) can submit a delay reason',
      );
    }

    const submitterId = tenant.membershipId ?? task.assigneeMembershipId;
    if (!submitterId) {
      throw new BadRequestException('Cannot submit delay reason without an employee membership');
    }

    const created = await this.prisma.taskDelayReason.create({
      data: {
        companyId,
        taskId,
        submittedByMembershipId: submitterId,
        reason: dto.reason.trim(),
        reviewStatus: DelayReviewStatus.PENDING_REVIEW,
      },
      include: {
        submittedBy: memberWithManagerInclude,
        reviewedBy: memberBasicInclude,
      },
    });

    const routing = this.resolveRouting(created.submittedBy ?? task.assignee);

    if (this.notificationsService) {
      let recipientIds: string[] = [];
      if (routing.routedToType === 'MANAGER' && routing.assignedManager) {
        recipientIds = [routing.assignedManager.membershipId];
      } else {
        const admins = await this.prisma.companyMembership.findMany({
          where: {
            companyId,
            role: CompanyRole.COMPANY_ADMIN,
            status: RecordStatus.ACTIVE,
          },
          select: { id: true },
        });
        recipientIds = admins.map((a) => a.id);
      }

      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: recipientIds,
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.DELAY_REASON_SUBMITTED,
        entityType: 'delay_reason',
        entityId: created.id,
        title: `Delay reason submitted: ${task.title}`,
        body: dto.reason.trim(),
        payload: { taskId: task.id, reasonId: created.id },
      });
    }

    return {
      id: created.id,
      taskId: created.taskId,
      reason: created.reason,
      reviewStatus: created.reviewStatus,
      managerComment: created.managerComment,
      reviewedAt: created.reviewedAt,
      createdAt: created.createdAt,
      routedToType: routing.routedToType,
      assignedManager: routing.assignedManager,
      submittedBy: this.mapMember(created.submittedBy),
      reviewedBy: this.mapMember(created.reviewedBy),
    };
  }

  async getReviewQueue(
    companyId: string,
    query: DelayReviewQueueQueryDto,
    tenant: TenantContext,
  ): Promise<DelayReviewQueueResponseDto> {
    await this.tasksService.syncOverdueTasks(companyId);

    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;
    const scope = query.scope ?? 'my_queue';

    const reasons = await this.prisma.taskDelayReason.findMany({
      where: {
        companyId,
        ...(query.reviewStatus ? { reviewStatus: query.reviewStatus } : {}),
        ...(query.projectId ? { task: { projectId: query.projectId } } : {}),
      },
      include: {
        submittedBy: memberWithManagerInclude,
        reviewedBy: memberBasicInclude,
        task: {
          include: {
            project: { select: { id: true, name: true } },
            assignee: memberWithManagerInclude,
          },
        },
      },
      orderBy: [{ reviewStatus: 'asc' }, { createdAt: 'desc' }],
    });

    const allQueueItems: DelayReviewQueueItemDto[] = [];

    for (const row of reasons) {
      const employeeRecord = row.submittedBy ?? row.task.assignee;
      const routing = this.resolveRouting(employeeRecord);

      const isAssignedManager =
        Boolean(tenant.membershipId) &&
        routing.assignedManager?.membershipId === tenant.membershipId;

      const visibleToActor =
        isAdminOrSuper ||
        isAssignedManager ||
        employeeRecord?.id === tenant.membershipId;

      if (!visibleToActor) continue;

      if (scope === 'my_queue') {
        const inMyQueue =
          isAssignedManager ||
          (isAdminOrSuper && routing.routedToType === 'COMPANY_ADMIN_FALLBACK');
        if (!inMyQueue) continue;
      }

      allQueueItems.push({
        id: row.id,
        taskId: row.taskId,
        taskTitle: row.task.title,
        originalDeadline: row.task.originalDeadline,
        currentDeadline: row.task.currentDeadline,
        daysOverdue: this.calculateDaysOverdue(
          row.task.originalDeadline,
          row.task.completedAt,
        ),
        isBlocked: row.task.isBlocked,
        project: row.task.project,
        reason: row.reason,
        reviewStatus: row.reviewStatus,
        managerComment: row.managerComment,
        reviewedAt: row.reviewedAt,
        createdAt: row.createdAt,
        routedToType: routing.routedToType,
        assignedManager: routing.assignedManager,
        submittedBy: this.mapMember(row.submittedBy ?? row.task.assignee),
        reviewedBy: this.mapMember(row.reviewedBy),
      });
    }

    // Delayed tasks with no delay reason yet ("No reason provided" visibility per Sec 4.5)
    const delayedTasksWithoutReason = await this.prisma.task.findMany({
      where: {
        companyId,
        status: TaskStatus.DELAYED,
        ...(query.projectId ? { projectId: query.projectId } : {}),
        delayReasons: { none: {} },
      },
      include: {
        project: { select: { id: true, name: true } },
        assignee: memberWithManagerInclude,
      },
      orderBy: { originalDeadline: 'asc' },
    });

    const unexplainedTasks: UnexplainedDelayedTaskDto[] = [];
    for (const task of delayedTasksWithoutReason) {
      const routing = this.resolveRouting(task.assignee);
      const isAssignedManager =
        Boolean(tenant.membershipId) &&
        routing.assignedManager?.membershipId === tenant.membershipId;

      const includeTask =
        scope === 'all'
          ? isAdminOrSuper || isAssignedManager
          : isAssignedManager ||
            (isAdminOrSuper && routing.routedToType === 'COMPANY_ADMIN_FALLBACK');

      if (!includeTask) continue;

      unexplainedTasks.push({
        taskId: task.id,
        taskTitle: task.title,
        originalDeadline: task.originalDeadline,
        daysOverdue: this.calculateDaysOverdue(task.originalDeadline, task.completedAt),
        isBlocked: task.isBlocked,
        project: task.project,
        assignee: this.mapMember(task.assignee),
        routedToType: routing.routedToType,
      });
    }

    const summary = {
      pendingReview: allQueueItems.filter(
        (r) => r.reviewStatus === DelayReviewStatus.PENDING_REVIEW,
      ).length,
      acknowledged: allQueueItems.filter(
        (r) => r.reviewStatus === DelayReviewStatus.ACKNOWLEDGED,
      ).length,
      unexplainedDelayed: unexplainedTasks.length,
    };

    return {
      summary,
      reviews: allQueueItems,
      unexplainedTasks,
    };
  }

  async acknowledge(
    companyId: string,
    reasonId: string,
    dto: AcknowledgeDelayReasonDto,
    tenant: TenantContext,
  ): Promise<DelayReasonItemDto> {
    const existing = await this.prisma.taskDelayReason.findFirst({
      where: { id: reasonId, companyId },
      include: {
        submittedBy: memberWithManagerInclude,
        reviewedBy: memberBasicInclude,
        task: {
          include: {
            assignee: memberWithManagerInclude,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Delay reason not found');
    }

    if (existing.reviewStatus === DelayReviewStatus.ACKNOWLEDGED) {
      throw new BadRequestException('Delay reason has already been acknowledged');
    }

    const employeeRecord = existing.submittedBy ?? existing.task.assignee;
    const routing = this.resolveRouting(employeeRecord);

    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;
    const isAssignedManager =
      Boolean(tenant.membershipId) &&
      routing.assignedManager?.membershipId === tenant.membershipId;

    if (!isAdminOrSuper && !isAssignedManager) {
      throw new ForbiddenException(
        'Only the assigned manager (or Company Admin / Super Admin) can acknowledge this delay reason',
      );
    }

    const updated = await this.prisma.taskDelayReason.update({
      where: { id: reasonId },
      data: {
        reviewStatus: DelayReviewStatus.ACKNOWLEDGED,
        reviewedByMembershipId: tenant.membershipId,
        reviewedAt: new Date(),
        managerComment: dto.managerComment?.trim() || null,
      },
      include: {
        submittedBy: memberWithManagerInclude,
        reviewedBy: memberBasicInclude,
      },
    });

    if (this.notificationsService) {
      await this.notificationsService.createForRecipients({
        companyId,
        recipientMembershipIds: [
          updated.submittedByMembershipId,
          existing.task.assigneeMembershipId,
        ],
        excludeMembershipId: tenant.membershipId,
        type: NotificationType.DELAY_REASON_ACKNOWLEDGED,
        entityType: 'delay_reason',
        entityId: updated.id,
        title: 'Delay reason acknowledged',
        body: dto.managerComment?.trim() || 'Your manager acknowledged your delay reason.',
        payload: { taskId: updated.taskId, reasonId: updated.id },
      });
    }

    return {
      id: updated.id,
      taskId: updated.taskId,
      reason: updated.reason,
      reviewStatus: updated.reviewStatus,
      managerComment: updated.managerComment,
      reviewedAt: updated.reviewedAt,
      createdAt: updated.createdAt,
      routedToType: routing.routedToType,
      assignedManager: routing.assignedManager,
      submittedBy: this.mapMember(updated.submittedBy),
      reviewedBy: this.mapMember(updated.reviewedBy),
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private resolveRouting(employeeMembership?: any): {
    routedToType: 'MANAGER' | 'COMPANY_ADMIN_FALLBACK';
    assignedManager: TaskMemberSummaryDto | null;
  } {
    const manager = employeeMembership?.manager;
    if (manager && manager.status === RecordStatus.ACTIVE) {
      return {
        routedToType: 'MANAGER',
        assignedManager: this.mapMember(manager),
      };
    }

    return {
      routedToType: 'COMPANY_ADMIN_FALLBACK',
      assignedManager: null,
    };
  }

  private calculateDaysOverdue(originalDeadline: Date, completedAt: Date | null): number {
    const end = completedAt ?? new Date();
    const diffMs = Math.max(0, end.getTime() - originalDeadline.getTime());
    return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapMember(m?: any): TaskMemberSummaryDto | null {
    if (!m || !m.user) return null;
    return {
      membershipId: m.id,
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      designation: m.designation ?? null,
    };
  }
}
