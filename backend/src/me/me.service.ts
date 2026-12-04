import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { CompanyRole, TaskStatus } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'crypto';
import { AuthenticatedUser, TenantContext } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import { TaskMemberSummaryDto } from '../tasks/dto/task-response.dto';
import { TasksService } from '../tasks/tasks.service';
import {
  BlockingOtherItemDto,
  CalendarTaskItemDto,
  MeCalendarQueryDto,
  MeCalendarResponseDto,
  MeDashboardQueryDto,
  MeDashboardResponseDto,
  PersonalTaskCardDto,
} from './dto/me-dashboard.dto';

const memberInclude = {
  include: {
    user: { select: { id: true, fullName: true, email: true } },
  },
};

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
  ) {}

  async getDashboard(
    companyId: string,
    query: MeDashboardQueryDto,
    user: AuthenticatedUser,
    tenant: TenantContext,
  ): Promise<MeDashboardResponseDto> {
    await this.tasksService.syncOverdueTasks(companyId);
    const timezone = this.resolveTimezone(query.tz ?? user.timezone);

    if (!tenant.membershipId) {
      return {
        timezone,
        summary: {
          myTotal: 0,
          overdueCount: 0,
          dueTodayCount: 0,
          dueThisWeekCount: 0,
          blockingOthersCount: 0,
          myBlockedCount: 0,
        },
        myTasks: [],
        upcomingDeadlines: { today: [], thisWeek: [], later: [] },
        overdueTasks: [],
        blockingOthers: [],
        myBlockedTasks: [],
      };
    }

    const myRawTasks = await this.prisma.task.findMany({
      where: {
        companyId,
        assigneeMembershipId: tenant.membershipId,
        ...(query.projectId ? { projectId: query.projectId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.dueFrom || query.dueTo
          ? {
              currentDeadline: {
                ...(query.dueFrom ? { gte: new Date(query.dueFrom) } : {}),
                ...(query.dueTo ? { lte: new Date(query.dueTo) } : {}),
              },
            }
          : {}),
      },
      include: {
        project: { select: { id: true, name: true } },
        blocks: {
          where: { unblockedAt: null },
          include: { blocking: memberInclude },
          orderBy: { blockedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ currentDeadline: 'asc' }, { createdAt: 'desc' }],
    });

    const myTasks: PersonalTaskCardDto[] = myRawTasks.map((t) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const activeBlock = Array.isArray((t as any).blocks)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? (t as any).blocks.find((b: { unblockedAt: Date | null }) => b.unblockedAt === null)
        : null;

      return {
        id: t.id,
        projectId: t.projectId,
        parentTaskId: t.parentTaskId,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        originalDeadline: t.originalDeadline,
        currentDeadline: t.currentDeadline,
        wasDelayed: t.wasDelayed,
        isBlocked: t.isBlocked,
        activeBlockReason: activeBlock?.reason ?? null,
        blockingUser: this.mapMember(activeBlock?.blocking),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        project: (t as any).project,
      };
    });

    const overdueTasks = myTasks.filter((t) => t.status === TaskStatus.DELAYED);
    const myBlockedTasks = myTasks.filter(
      (t) => t.isBlocked && t.status !== TaskStatus.COMPLETED,
    );

    const todayKey = this.formatLocalDateKey(new Date(), timezone);
    const weekEndKey = this.formatLocalDateKey(
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      timezone,
    );

    const today: PersonalTaskCardDto[] = [];
    const thisWeek: PersonalTaskCardDto[] = [];
    const later: PersonalTaskCardDto[] = [];

    for (const task of myTasks) {
      if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.DELAYED) {
        continue;
      }
      const key = this.formatLocalDateKey(task.currentDeadline, timezone);
      if (key <= todayKey) {
        today.push(task);
      } else if (key <= weekEndKey) {
        thisWeek.push(task);
      } else {
        later.push(task);
      }
    }

    const activeBlocksOnMe = await this.prisma.taskBlock.findMany({
      where: {
        companyId,
        blockingMembershipId: tenant.membershipId,
        unblockedAt: null,
      },
      include: {
        blockedBy: memberInclude,
        task: {
          include: {
            project: { select: { id: true, name: true } },
            assignee: memberInclude,
          },
        },
      },
      orderBy: { blockedAt: 'desc' },
    });

    const blockingOthers: BlockingOtherItemDto[] = activeBlocksOnMe
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((b: any) => b.task && b.task.status !== TaskStatus.COMPLETED)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((b: any) => ({
        blockId: b.id,
        taskId: b.task.id,
        taskTitle: b.task.title,
        taskStatus: b.task.status,
        currentDeadline: b.task.currentDeadline,
        reason: b.reason,
        blockedAt: b.blockedAt,
        project: b.task.project,
        waitingUser: this.mapMember(b.task.assignee ?? b.blockedBy),
      }));

    return {
      timezone,
      summary: {
        myTotal: myTasks.length,
        overdueCount: overdueTasks.length,
        dueTodayCount: today.length,
        dueThisWeekCount: thisWeek.length,
        blockingOthersCount: blockingOthers.length,
        myBlockedCount: myBlockedTasks.length,
      },
      myTasks,
      upcomingDeadlines: { today, thisWeek, later },
      overdueTasks,
      blockingOthers,
      myBlockedTasks,
    };
  }

  async getCalendar(
    companyId: string,
    query: MeCalendarQueryDto,
    user: AuthenticatedUser,
    tenant: TenantContext,
  ): Promise<MeCalendarResponseDto> {
    await this.tasksService.syncOverdueTasks(companyId);

    const fromDate = new Date(query.from);
    const toDate = new Date(query.to);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      throw new BadRequestException('Invalid calendar from/to date range');
    }

    const timezone = this.resolveTimezone(query.tz ?? user.timezone);
    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;
    const showCompanyWide = Boolean(query.includeCompanyWide && isAdminOrSuper);

    if (!showCompanyWide && !tenant.membershipId) {
      return { timezone, items: [] };
    }

    const tasks = await this.prisma.task.findMany({
      where: {
        companyId,
        ...(!showCompanyWide && tenant.membershipId
          ? { assigneeMembershipId: tenant.membershipId }
          : {}),
        ...(query.projectId ? { projectId: query.projectId } : {}),
        currentDeadline: {
          gte: fromDate,
          lte: toDate,
        },
      },
      include: {
        project: { select: { id: true, name: true } },
        assignee: memberInclude,
        blocks: {
          where: { unblockedAt: null },
          orderBy: { blockedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { currentDeadline: 'asc' },
    });

    const items: CalendarTaskItemDto[] = tasks.map((t) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const activeBlock = Array.isArray((t as any).blocks)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? (t as any).blocks.find((b: { unblockedAt: Date | null }) => b.unblockedAt === null)
        : null;

      return {
        id: t.id,
        projectId: t.projectId,
        parentTaskId: t.parentTaskId,
        title: t.title,
        status: t.status,
        priority: t.priority,
        isBlocked: t.isBlocked,
        wasDelayed: t.wasDelayed,
        currentDeadline: t.currentDeadline,
        originalDeadline: t.originalDeadline,
        localDateKey: this.formatLocalDateKey(t.currentDeadline, timezone),
        localTimeLabel: this.formatLocalTime(t.currentDeadline, timezone),
        activeBlockReason: activeBlock?.reason ?? null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        project: (t as any).project,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        assignee: this.mapMember((t as any).assignee),
      };
    });

    return {
      timezone,
      items,
    };
  }

  private resolveTimezone(tz?: string): string {
    const candidate = tz?.trim() || 'Asia/Kolkata';
    try {
      Intl.DateTimeFormat('en-US', { timeZone: candidate });
      return candidate;
    } catch {
      return 'Asia/Kolkata';
    }
  }

  private formatLocalDateKey(date: Date, timeZone: string): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  private formatLocalTime(date: Date, timeZone: string): string {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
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

  private getFeedSecret(): string {
    return (
      process.env.JWT_ACCESS_SECRET?.trim() ||
      process.env.JWT_REFRESH_SECRET?.trim() ||
      'taskflow-ical-feed-dev-secret'
    );
  }

  getIcalFeedToken(
    companyId: string,
    user: AuthenticatedUser,
    tenant: TenantContext,
    includeCompanyWide = false,
  ): { token: string; feedPath: string } {
    const isAdminOrSuper =
      user.isSuperAdmin ||
      tenant.isSuperAdminOverride ||
      tenant.companyRole === CompanyRole.COMPANY_ADMIN;

    const payload = JSON.stringify({
      c: companyId,
      m: tenant.membershipId,
      w: Boolean(includeCompanyWide && isAdminOrSuper),
    });
    const encoded = Buffer.from(payload, 'utf8').toString('base64url');
    const sig = createHmac('sha256', this.getFeedSecret())
      .update(encoded)
      .digest('base64url');
    const token = `${encoded}.${sig}`;

    return {
      token,
      feedPath: `/api/v1/calendar/feed.ics?token=${encodeURIComponent(token)}`,
    };
  }

  async buildIcalFromToken(token: string): Promise<string> {
    if (!token || !token.includes('.')) {
      throw new UnauthorizedException('Invalid calendar feed token');
    }
    const [encoded, sig] = token.split('.', 2);
    const expectedSig = createHmac('sha256', this.getFeedSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException('Invalid calendar feed signature');
    }

    let parsed: { c: string; m: string | null; w: boolean };
    try {
      parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('Malformed calendar feed token');
    }

    return this.buildIcalFeed(parsed.c, parsed.m, parsed.w);
  }

  async buildIcalFeed(
    companyId: string,
    membershipId: string | null,
    includeCompanyWide: boolean,
  ): Promise<string> {
    if (!includeCompanyWide && !membershipId) {
      return this.wrapIcal([]);
    }

    const tasks = await this.prisma.task.findMany({
      where: {
        companyId,
        ...(!includeCompanyWide && membershipId
          ? { assigneeMembershipId: membershipId }
          : {}),
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      orderBy: { currentDeadline: 'asc' },
    });

    const events = tasks.map((t) => {
      const start = new Date(t.currentDeadline.getTime() - 30 * 60 * 1000);
      const end = t.currentDeadline;
      const summary = this.escapeIcalText(
        `[${t.project?.name ?? 'Task'}] ${t.title}${t.isBlocked ? ' (BLOCKED)' : ''}`,
      );
      const description = this.escapeIcalText(
        [
          `Status: ${t.status}`,
          t.description ? `Details: ${t.description}` : '',
          `Original Deadline: ${t.originalDeadline.toISOString()}`,
        ]
          .filter(Boolean)
          .join('\n'),
      );

      return [
        'BEGIN:VEVENT',
        `UID:${t.id}@taskflow`,
        `DTSTAMP:${this.formatIcalDate(t.updatedAt ?? t.createdAt)}`,
        `DTSTART:${this.formatIcalDate(start)}`,
        `DTEND:${this.formatIcalDate(end)}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${description}`,
        `STATUS:${t.status === TaskStatus.COMPLETED ? 'COMPLETED' : 'CONFIRMED'}`,
        'END:VEVENT',
      ].join('\r\n');
    });

    return this.wrapIcal(events);
  }

  private wrapIcal(events: string[]): string {
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TaskFlow//Workspace Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:TaskFlow Deadlines',
      ...events,
      'END:VCALENDAR',
      '',
    ].join('\r\n');
  }

  private formatIcalDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  private escapeIcalText(value: string): string {
    return value
      .replaceAll('\\', '\\\\')
      .replaceAll('\n', '\\n')
      .replaceAll(';', '\\;')
      .replaceAll(',', '\\,');
  }
}
