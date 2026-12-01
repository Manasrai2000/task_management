import { Injectable } from '@nestjs/common';
import { RecordStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TaskMemberSummaryDto } from '../tasks/dto/task-response.dto';
import { TasksService } from '../tasks/tasks.service';
import {
  AnalyticsFilterQueryDto,
  EmployeePerformanceItemDto,
  EmployeePerformanceResponseDto,
  LeaderboardEntryDto,
  LeaderboardResponseDto,
  OverdueEmployeeReportDto,
  OverduePendingResponseDto,
  OverdueTaskDetailDto,
  PerformanceSettingsMetaDto,
} from './dto/analytics.dto';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
  ) {}

  async getOverduePending(
    companyId: string,
    query: AnalyticsFilterQueryDto,
  ): Promise<OverduePendingResponseDto> {
    await this.tasksService.syncOverdueTasks(companyId);

    const tasks = await this.prisma.task.findMany({
      where: {
        companyId,
        status: TaskStatus.DELAYED,
        assigneeMembershipId: { not: null },
        ...(query.projectId ? { projectId: query.projectId } : {}),
        ...(query.from || query.to
          ? {
              originalDeadline: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        project: { select: { id: true, name: true } },
        assignee: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: { originalDeadline: 'asc' },
    });

    const now = new Date();
    const byEmployee = new Map<
      string,
      { employee: TaskMemberSummaryDto; tasks: OverdueTaskDetailDto[] }
    >();

    for (const task of tasks) {
      if (!task.assignee) continue;
      const empId = task.assignee.id;
      const daysOverdue = this.diffDays(task.originalDeadline, now);
      const detail: OverdueTaskDetailDto = {
        taskId: task.id,
        title: task.title,
        projectId: task.project.id,
        projectName: task.project.name,
        originalDeadline: task.originalDeadline,
        currentDeadline: task.currentDeadline,
        daysOverdue,
        isBlocked: task.isBlocked,
      };

      const entry = byEmployee.get(empId) ?? {
        employee: this.mapMember(task.assignee),
        tasks: [],
      };
      entry.tasks.push(detail);
      byEmployee.set(empId, entry);
    }

    const employees: OverdueEmployeeReportDto[] = Array.from(byEmployee.values())
      .map((entry) => {
        const sorted = [...entry.tasks].sort(
          (a, b) => a.originalDeadline.getTime() - b.originalDeadline.getTime(),
        );
        const totalDays = sorted.reduce((sum, t) => sum + t.daysOverdue, 0);
        return {
          employee: entry.employee,
          overdueCount: sorted.length,
          averageDaysOverdue: this.round2(totalDays / sorted.length),
          oldestOverdueTask: sorted[0],
          tasks: sorted,
        };
      })
      .sort(
        (a, b) =>
          b.overdueCount - a.overdueCount ||
          b.averageDaysOverdue - a.averageDaysOverdue,
      );

    return {
      totalOverdueTasks: tasks.length,
      employeesWithOverdue: employees.length,
      employees,
    };
  }

  async getPerformance(
    companyId: string,
    query: AnalyticsFilterQueryDto,
  ): Promise<EmployeePerformanceResponseDto> {
    await this.tasksService.syncOverdueTasks(companyId);
    const settings = await this.getSettingsMeta(companyId);
    const employees = await this.computeEmployeePerformance(companyId, query, settings, false);
    return { settings, employees };
  }

  async getLeaderboard(
    companyId: string,
    query: AnalyticsFilterQueryDto,
  ): Promise<LeaderboardResponseDto> {
    await this.tasksService.syncOverdueTasks(companyId);
    const settings = await this.getSettingsMeta(companyId);
    const activeEmployees = await this.computeEmployeePerformance(
      companyId,
      query,
      settings,
      true,
    );

    const scored: LeaderboardEntryDto[] = activeEmployees.map((item) => {
      const score = this.round2(
        item.pctBeforeTime * settings.weightBeforeTime +
          item.pctOnTime * settings.weightOnTime -
          item.pctDelayed * settings.weightDelayed,
      );
      return {
        ...item,
        rank: null,
        timelinessScore: score,
        meetsMinimumThreshold: item.totalTasks >= settings.minTasksForRanking,
      };
    });

    const ranked = scored
      .filter((e) => e.meetsMinimumThreshold)
      .sort(
        (a, b) =>
          b.timelinessScore - a.timelinessScore ||
          b.completedCount - a.completedCount ||
          a.currentlyOverdueCount - b.currentlyOverdueCount,
      )
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    const unranked = scored
      .filter((e) => !e.meetsMinimumThreshold)
      .sort((a, b) => b.totalTasks - a.totalTasks || b.timelinessScore - a.timelinessScore);

    return {
      settings,
      ranked,
      unranked,
    };
  }

  private async computeEmployeePerformance(
    companyId: string,
    query: AnalyticsFilterQueryDto,
    settings: PerformanceSettingsMetaDto,
    activeOnly: boolean,
  ): Promise<EmployeePerformanceItemDto[]> {
    const memberships = await this.prisma.companyMembership.findMany({
      where: {
        companyId,
        ...(activeOnly ? { status: RecordStatus.ACTIVE } : {}),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    const tasks = await this.prisma.task.findMany({
      where: {
        companyId,
        assigneeMembershipId: { not: null },
        status: { in: [TaskStatus.COMPLETED, TaskStatus.DELAYED] },
        ...(query.projectId ? { projectId: query.projectId } : {}),
        ...(query.from || query.to
          ? {
              originalDeadline: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        blocks: {
          select: { blockedAt: true, unblockedAt: true },
        },
      },
    });

    const earlyThresholdMs = settings.earlyCompletionHours * 60 * 60 * 1000;
    const now = new Date();

    const statsByMember = new Map<
      string,
      {
        early: number;
        onTime: number;
        delayed: number;
        completed: number;
        currentlyOverdue: number;
        delayedWithBlock: number;
        blockedMs: number;
      }
    >();

    for (const m of memberships) {
      statsByMember.set(m.id, {
        early: 0,
        onTime: 0,
        delayed: 0,
        completed: 0,
        currentlyOverdue: 0,
        delayedWithBlock: 0,
        blockedMs: 0,
      });
    }

    for (const task of tasks) {
      if (!task.assigneeMembershipId) continue;
      const bucket = statsByMember.get(task.assigneeMembershipId);
      if (!bucket) continue;

      const taskBlocks = Array.isArray(task.blocks) ? task.blocks : [];
      for (const b of taskBlocks) {
        const end = b.unblockedAt ?? now;
        bucket.blockedMs += Math.max(0, end.getTime() - b.blockedAt.getTime());
      }

      if (task.status === TaskStatus.COMPLETED) {
        bucket.completed += 1;
      } else if (task.status === TaskStatus.DELAYED) {
        bucket.currentlyOverdue += 1;
      }

      const isDelayedTask =
        task.wasDelayed ||
        task.status === TaskStatus.DELAYED ||
        (task.completedAt !== null && task.completedAt > task.originalDeadline);

      if (isDelayedTask) {
        bucket.delayed += 1;
        if (taskBlocks.length > 0) {
          bucket.delayedWithBlock += 1;
        }
      } else if (task.completedAt) {
        const earlyCutoff = new Date(
          task.originalDeadline.getTime() - earlyThresholdMs,
        );
        if (task.completedAt <= earlyCutoff) {
          bucket.early += 1;
        } else {
          bucket.onTime += 1;
        }
      }
    }

    return memberships
      .map((m) => {
        const s = statsByMember.get(m.id)!;
        const total = s.early + s.onTime + s.delayed;
        const pctBeforeTime = total > 0 ? this.round2((s.early / total) * 100) : 0;
        const pctOnTime = total > 0 ? this.round2((s.onTime / total) * 100) : 0;
        const pctDelayed =
          total > 0 ? this.round2(Math.max(0, 100 - pctBeforeTime - pctOnTime)) : 0;

        return {
          employee: this.mapMember(m),
          totalTasks: total,
          earlyCompletions: s.early,
          onTimeCompletions: s.onTime,
          delayedTasks: s.delayed,
          completedCount: s.completed,
          currentlyOverdueCount: s.currentlyOverdue,
          pctBeforeTime,
          pctOnTime,
          pctDelayed,
          delayedWithBlockCount: s.delayedWithBlock,
          totalBlockedHours: this.round2(s.blockedMs / (60 * 60 * 1000)),
        };
      })
      .sort((a, b) => b.totalTasks - a.totalTasks || b.pctDelayed - a.pctDelayed);
  }

  private escapeCsv(value: string | number | null | undefined): string {
    const raw = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(raw)) {
      return `"${raw.replaceAll('"', '""')}"`;
    }
    return raw;
  }

  async exportCsv(
    companyId: string,
    query: AnalyticsFilterQueryDto,
  ): Promise<string> {
    const [leaderboard, performance] = await Promise.all([
      this.getLeaderboard(companyId, query),
      this.getPerformance(companyId, query),
    ]);

    const rankByMember = new Map<
      string,
      { rank: number | null; score: number | null; eligible: boolean }
    >();
    for (const r of [...leaderboard.ranked, ...leaderboard.unranked]) {
      rankByMember.set(r.employee.membershipId, {
        rank: r.rank,
        score: r.timelinessScore,
        eligible: r.meetsMinimumThreshold,
      });
    }

    const headers = [
      'Rank',
      'EligibleForRanking',
      'Score',
      'EmployeeName',
      'Email',
      'Designation',
      'TotalTasks',
      'CompletedCount',
      'CurrentlyOverdueCount',
      'EarlyCompletions',
      'OnTimeCompletions',
      'DelayedTasks',
      'PctBeforeTime',
      'PctOnTime',
      'PctDelayed',
      'DelayedWithBlockCount',
      'TotalBlockedHours',
    ];

    const lines = [headers.join(',')];
    for (const row of performance.employees) {
      const rankInfo = rankByMember.get(row.employee.membershipId);
      const cols = [
        rankInfo?.rank ?? '',
        rankInfo ? (rankInfo.eligible ? 'YES' : 'NO') : 'NO',
        rankInfo?.score ?? '',
        row.employee.fullName,
        row.employee.email,
        row.employee.designation ?? '',
        row.totalTasks,
        row.completedCount,
        row.currentlyOverdueCount,
        row.earlyCompletions,
        row.onTimeCompletions,
        row.delayedTasks,
        row.pctBeforeTime,
        row.pctOnTime,
        row.pctDelayed,
        row.delayedWithBlockCount,
        row.totalBlockedHours,
      ];
      lines.push(cols.map((c) => this.escapeCsv(c)).join(','));
    }

    return `\uFEFF${lines.join('\r\n')}\r\n`;
  }

  private async getSettingsMeta(companyId: string): Promise<PerformanceSettingsMetaDto> {
    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId },
    });

    return {
      earlyCompletionHours: settings?.earlyCompletionHours ?? 24,
      weightBeforeTime: settings?.weightBeforeTime ?? 1.0,
      weightOnTime: settings?.weightOnTime ?? 0.7,
      weightDelayed: settings?.weightDelayed ?? 1.0,
      minTasksForRanking: settings?.minTasksForRanking ?? 5,
    };
  }

  private diffDays(from: Date, to: Date): number {
    const diffMs = Math.max(0, to.getTime() - from.getTime());
    return Math.max(1, this.round2(diffMs / (24 * 60 * 60 * 1000)));
  }

  private round2(num: number): number {
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }

  private mapMember(m: {
    id: string;
    designation: string | null;
    user: { id: string; fullName: string; email: string };
  }): TaskMemberSummaryDto {
    return {
      membershipId: m.id,
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      designation: m.designation,
    };
  }
}
