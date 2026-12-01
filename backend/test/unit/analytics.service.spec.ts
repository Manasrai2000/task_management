import { TaskStatus } from '@prisma/client';
import { AnalyticsService } from '../../src/analytics/analytics.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { TasksService } from '../../src/tasks/tasks.service';

describe('AnalyticsService', () => {
  const mockPrisma = {
    companySettings: { findUnique: jest.fn() },
    companyMembership: { findMany: jest.fn() },
    task: { findMany: jest.fn() },
  };

  const mockTasksService = {
    syncOverdueTasks: jest.fn().mockResolvedValue(0),
  };

  const service = new AnalyticsService(
    mockPrisma as unknown as PrismaService,
    mockTasksService as unknown as TasksService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('computes early, on-time, delayed percentages summing to 100%, preserves delayed flag across extensions, and ranks with tie-breakers', async () => {
    const base = new Date('2026-12-10T12:00:00.000Z').getTime();
    const hour = 60 * 60 * 1000;

    mockPrisma.companySettings.findUnique.mockResolvedValue({
      earlyCompletionHours: 24,
      weightBeforeTime: 1.0,
      weightOnTime: 0.7,
      weightDelayed: 1.0,
      minTasksForRanking: 2,
    });

    mockPrisma.companyMembership.findMany.mockResolvedValue([
      {
        id: 'm-alice',
        designation: 'Lead',
        user: { id: 'u1', fullName: 'Alice', email: 'alice@co.test' },
      },
      {
        id: 'm-bob',
        designation: 'Engineer',
        user: { id: 'u2', fullName: 'Bob', email: 'bob@co.test' },
      },
      {
        id: 'm-new',
        designation: 'Intern',
        user: { id: 'u3', fullName: 'Newbie', email: 'new@co.test' },
      },
    ]);

    mockPrisma.task.findMany.mockResolvedValue([
      // Alice: 1 early (30h before), 1 on-time (6h before), 1 delayed-but-completed-with-extension => 33.33% / 33.33% / 33.34%
      {
        id: 't1',
        assigneeMembershipId: 'm-alice',
        status: TaskStatus.COMPLETED,
        wasDelayed: false,
        originalDeadline: new Date(base),
        completedAt: new Date(base - 30 * hour),
        blocks: [],
      },
      {
        id: 't2',
        assigneeMembershipId: 'm-alice',
        status: TaskStatus.COMPLETED,
        wasDelayed: false,
        originalDeadline: new Date(base),
        completedAt: new Date(base - 6 * hour),
        blocks: [],
      },
      {
        id: 't3',
        assigneeMembershipId: 'm-alice',
        status: TaskStatus.COMPLETED,
        wasDelayed: true,
        originalDeadline: new Date(base),
        completedAt: new Date(base + 12 * hour),
        blocks: [{ blockedAt: new Date(base - 10 * hour), unblockedAt: new Date(base - 6 * hour) }],
      },
      // Bob: 2 early => 100% before time -> Score = 100
      {
        id: 't4',
        assigneeMembershipId: 'm-bob',
        status: TaskStatus.COMPLETED,
        wasDelayed: false,
        originalDeadline: new Date(base),
        completedAt: new Date(base - 48 * hour),
        blocks: [],
      },
      {
        id: 't5',
        assigneeMembershipId: 'm-bob',
        status: TaskStatus.COMPLETED,
        wasDelayed: false,
        originalDeadline: new Date(base),
        completedAt: new Date(base - 25 * hour),
        blocks: [],
      },
      // Newbie: 1 task (< minTasksForRanking=2) -> placed in unranked
      {
        id: 't6',
        assigneeMembershipId: 'm-new',
        status: TaskStatus.COMPLETED,
        wasDelayed: false,
        originalDeadline: new Date(base),
        completedAt: new Date(base - 30 * hour),
        blocks: [],
      },
    ]);

    const leaderboard = await service.getLeaderboard('c1', {});

    expect(leaderboard.ranked).toHaveLength(2);
    expect(leaderboard.unranked).toHaveLength(1);
    expect(leaderboard.unranked[0].employee.membershipId).toBe('m-new');

    expect(leaderboard.ranked[0].employee.membershipId).toBe('m-bob');
    expect(leaderboard.ranked[0].rank).toBe(1);
    expect(leaderboard.ranked[0].timelinessScore).toBe(100);

    const alice = leaderboard.ranked[1];
    expect(alice.employee.membershipId).toBe('m-alice');
    expect(alice.rank).toBe(2);
    expect(alice.pctBeforeTime + alice.pctOnTime + alice.pctDelayed).toBeCloseTo(100, 2);
    expect(alice.delayedTasks).toBe(1);
    expect(alice.delayedWithBlockCount).toBe(1);
    expect(alice.totalBlockedHours).toBe(4);
  });
});
