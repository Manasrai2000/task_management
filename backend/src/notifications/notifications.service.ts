import {
  Injectable,
  MessageEvent,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  DelayReviewStatus,
  NotificationType,
  Prisma,
  RecordStatus,
  TaskStatus,
} from '@prisma/client';
import { Observable, Subject, filter, map } from 'rxjs';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import {
  NotificationItemDto,
  NotificationsListResponseDto,
  NotificationsQueryDto,
} from './dto/notification.dto';

export interface CreateNotificationInput {
  companyId: string;
  recipientMembershipIds: (string | null | undefined)[];
  excludeMembershipId?: string | null;
  type: NotificationType;
  entityType: string;
  entityId: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly stream$ = new Subject<NotificationItemDto>();
  private schedulerTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly pushService?: PushService,
  ) {}

  onModuleInit(): void {
    if (process.env.SCHEDULER_ENABLED === 'false') return;
    this.schedulerTimer = setInterval(() => {
      void this.runScheduledChecks().catch(() => {});
    }, 60_000);
    this.schedulerTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  async runScheduledChecks(): Promise<void> {
    await this.checkApproachingDeadlines();
    await this.runDailyTaskSummaryCheck();
    await this.pruneExpiredReadNotifications();
  }

  async pruneExpiredReadNotifications(): Promise<number> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const res = await this.prisma.notification.deleteMany({
      where: {
        isRead: true,
        OR: [
          { readAt: { lt: cutoff } },
          { readAt: null, createdAt: { lt: cutoff } },
        ],
      },
    });
    return res.count;
  }

  async createForRecipients(input: CreateNotificationInput): Promise<void> {
    const uniqueRecipients = Array.from(
      new Set(
        input.recipientMembershipIds.filter(
          (id): id is string =>
            Boolean(id) && id !== input.excludeMembershipId,
        ),
      ),
    );

    if (uniqueRecipients.length === 0) return;

    const created = await Promise.all(
      uniqueRecipients.map((recipientMembershipId) =>
        this.prisma.notification.create({
          data: {
            companyId: input.companyId,
            recipientMembershipId,
            type: input.type,
            entityType: input.entityType,
            entityId: input.entityId,
            title: input.title,
            body: input.body,
            payload: (input.payload ?? undefined) as
              | Prisma.InputJsonValue
              | undefined,
          },
        }),
      ),
    );

    for (const row of created) {
      this.stream$.next(this.mapNotification(row));
    }

    if (this.pushService) {
      void this.pushService
        .dispatchForRecipients({
          companyId: input.companyId,
          recipientMembershipIds: uniqueRecipients,
          type: input.type,
          entityType: input.entityType,
          entityId: input.entityId,
          title: input.title,
          body: input.body,
          payload: input.payload,
        })
        .catch(() => {});
    }

    const slackEligible =
      input.type === NotificationType.TASK_ASSIGNED ||
      input.type === NotificationType.TASK_URGENT ||
      input.type === NotificationType.TASK_DELAYED ||
      input.type === NotificationType.TASK_BLOCKED ||
      input.type === NotificationType.DAILY_TASK_SUMMARY;

    if (slackEligible) {
      void this.dispatchSlackIfConfigured(
        input.companyId,
        input.title,
        input.body,
      ).catch(() => {});
    }
  }

  private async dispatchSlackIfConfigured(
    companyId: string,
    title: string,
    body: string,
  ): Promise<void> {
    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId },
    });
    const webhookUrl = settings?.slackWebhookUrl?.trim();
    if (!webhookUrl) return;

    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `*${title}*\n${body}`,
      }),
    });
  }

  streamForRecipient(
    companyId: string,
    membershipId: string | null,
  ): Observable<MessageEvent> {
    return this.stream$.pipe(
      filter(
        (item) =>
          item.companyId === companyId &&
          Boolean(membershipId) &&
          item.recipientMembershipId === membershipId,
      ),
      map((item) => ({
        data: item,
        type: item.type,
      })),
    );
  }

  async list(
    companyId: string,
    tenant: TenantContext,
    query: NotificationsQueryDto,
  ): Promise<NotificationsListResponseDto> {
    if (!tenant.membershipId) {
      return { unreadCount: 0, items: [] };
    }

    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [unreadCount, rows] = await Promise.all([
      this.prisma.notification.count({
        where: {
          companyId,
          recipientMembershipId: tenant.membershipId,
          isRead: false,
        },
      }),
      this.prisma.notification.findMany({
        where: {
          companyId,
          recipientMembershipId: tenant.membershipId,
          ...(query.unreadOnly
            ? { isRead: false }
            : {
                OR: [
                  { isRead: false },
                  { readAt: { gte: cutoff } },
                  { readAt: null, createdAt: { gte: cutoff } },
                ],
              }),
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit ?? 30,
      }),
    ]);

    return {
      unreadCount,
      items: rows.map((r) => this.mapNotification(r)),
    };
  }

  async markRead(
    companyId: string,
    notificationId: string,
    tenant: TenantContext,
  ): Promise<NotificationItemDto> {
    if (!tenant.membershipId) {
      throw new NotFoundException('Notification not found');
    }

    const existing = await this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        companyId,
        recipientMembershipId: tenant.membershipId,
      },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    const updated = await this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        isRead: true,
        readAt: existing.readAt ?? new Date(),
      },
    });

    return this.mapNotification(updated);
  }

  async markAllRead(companyId: string, tenant: TenantContext): Promise<void> {
    if (!tenant.membershipId) return;

    await this.prisma.notification.updateMany({
      where: {
        companyId,
        recipientMembershipId: tenant.membershipId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async checkApproachingDeadlines(companyId?: string): Promise<number> {
    const now = new Date();
    const horizon = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const tasks = await this.prisma.task.findMany({
      where: {
        ...(companyId ? { companyId } : {}),
        status: TaskStatus.IN_PROGRESS,
        assigneeMembershipId: { not: null },
        currentDeadline: {
          gt: now,
          lte: horizon,
        },
      },
      include: {
        project: { select: { name: true } },
      },
    });

    let sent = 0;
    for (const task of tasks) {
      if (
        task.deadlineWarningSentFor &&
        task.deadlineWarningSentFor.getTime() === task.currentDeadline.getTime()
      ) {
        continue;
      }

      await this.createForRecipients({
        companyId: task.companyId,
        recipientMembershipIds: [task.assigneeMembershipId],
        type: NotificationType.DEADLINE_APPROACHING,
        entityType: 'task',
        entityId: task.id,
        title: `Deadline approaching: ${task.title}`,
        body: `Due within 24h (${task.project?.name ?? 'Project'})`,
        payload: { taskId: task.id, currentDeadline: task.currentDeadline },
      });

      await this.prisma.task.update({
        where: { id: task.id },
        data: { deadlineWarningSentFor: task.currentDeadline },
      });
      sent += 1;
    }

    return sent;
  }

  async runDailyTaskSummaryCheck(): Promise<number> {
    const companies = await this.prisma.company.findMany({
      where: { status: RecordStatus.ACTIVE },
      include: { settings: true },
    });

    let totalSent = 0;
    for (const company of companies) {
      const tz = company.settings?.defaultTimezone ?? 'Asia/Kolkata';
      const targetHour = company.settings?.dailySummaryHour ?? 8;
      const currentHour = this.getLocalHour(new Date(), tz);
      if (currentHour === targetHour) {
        totalSent += await this.sendDailySummaryForCompany(company.id, false);
      }
    }
    return totalSent;
  }

  async sendDailySummaryForCompany(
    companyId: string,
    force = false,
  ): Promise<number> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { settings: true },
    });
    if (!company || company.status !== RecordStatus.ACTIVE) {
      return 0;
    }

    const tz = company.settings?.defaultTimezone ?? 'Asia/Kolkata';
    const todayKey = this.formatLocalDateKey(new Date(), tz);

    const activeMembers = await this.prisma.companyMembership.findMany({
      where: { companyId, status: RecordStatus.ACTIVE },
    });

    const tasks = await this.prisma.task.findMany({
      where: {
        companyId,
        status: { in: [TaskStatus.IN_PROGRESS, TaskStatus.DELAYED] },
      },
    });

    const activeBlocks = await this.prisma.taskBlock.findMany({
      where: { companyId, unblockedAt: null },
    });

    const pendingReasons = await this.prisma.taskDelayReason.findMany({
      where: { companyId, reviewStatus: DelayReviewStatus.PENDING_REVIEW },
      include: { submittedBy: true },
    });

    let sentCount = 0;

    for (const member of activeMembers) {
      if (!force) {
        const alreadySentToday = await this.prisma.notification.findFirst({
          where: {
            companyId,
            recipientMembershipId: member.id,
            type: NotificationType.DAILY_TASK_SUMMARY,
            createdAt: {
              gte: new Date(Date.now() - 20 * 60 * 60 * 1000),
            },
          },
        });
        if (alreadySentToday) continue;
      }

      const myTasks = tasks.filter((t) => t.assigneeMembershipId === member.id);
      const dueTodayCount = myTasks.filter(
        (t) =>
          t.status === TaskStatus.IN_PROGRESS &&
          this.formatLocalDateKey(t.currentDeadline, tz) === todayKey,
      ).length;
      const overdueCount = myTasks.filter(
        (t) => t.status === TaskStatus.DELAYED,
      ).length;
      const blockingOthersCount = activeBlocks.filter(
        (b) => b.blockingMembershipId === member.id,
      ).length;
      const pendingReviewsCount = pendingReasons.filter(
        (r) => r.submittedBy?.managerMembershipId === member.id,
      ).length;

      const summaryParts = [
        `${dueTodayCount} due today`,
        `${overdueCount} overdue`,
        `${blockingOthersCount} blocking others`,
      ];
      if (pendingReviewsCount > 0) {
        summaryParts.push(`${pendingReviewsCount} pending delay review(s)`);
      }

      await this.createForRecipients({
        companyId,
        recipientMembershipIds: [member.id],
        type: NotificationType.DAILY_TASK_SUMMARY,
        entityType: 'daily_summary',
        entityId: companyId,
        title: `Daily Task Summary (${todayKey})`,
        body: summaryParts.join(' · '),
        payload: {
          dateKey: todayKey,
          dueTodayCount,
          overdueCount,
          blockingOthersCount,
          pendingReviewsCount,
        },
      });
      sentCount += 1;
    }

    return sentCount;
  }

  private getLocalHour(date: Date, timeZone: string): number {
    try {
      const hourStr = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        hour12: false,
      }).format(date);
      return Number(hourStr);
    } catch {
      return date.getUTCHours();
    }
  }

  private formatLocalDateKey(date: Date, timeZone: string): string {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(date);
    } catch {
      return date.toISOString().slice(0, 10);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapNotification(row: any): NotificationItemDto {
    return {
      id: row.id,
      companyId: row.companyId,
      recipientMembershipId: row.recipientMembershipId,
      type: row.type,
      entityType: row.entityType,
      entityId: row.entityId,
      title: row.title,
      body: row.body,
      payload: (row.payload as Record<string, unknown>) ?? null,
      isRead: row.isRead,
      readAt: row.readAt,
      createdAt: row.createdAt,
    };
  }
}
