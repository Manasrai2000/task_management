import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DelayReviewStatus, RecordStatus, TaskStatus } from '@prisma/client';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlatformCompanyHealthDto,
  PlatformOverviewDto,
  PlatformUserItemDto,
  PlatformUsersQueryDto,
  UpdatePlatformUserDto,
} from './dto/platform.dto';

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(): Promise<PlatformOverviewDto> {
    const [companies, users, memberships, projects, tasks, pendingDelayReviews] =
      await Promise.all([
        this.prisma.company.findMany({ orderBy: { createdAt: 'asc' } }),
        this.prisma.user.findMany({ select: { id: true, status: true } }),
        this.prisma.companyMembership.findMany({
          where: { status: RecordStatus.ACTIVE },
          select: { companyId: true },
        }),
        this.prisma.project.findMany({ select: { id: true, companyId: true } }),
        this.prisma.task.findMany({
          select: {
            id: true,
            companyId: true,
            status: true,
            isBlocked: true,
          },
        }),
        this.prisma.taskDelayReason.count({
          where: { reviewStatus: DelayReviewStatus.PENDING_REVIEW },
        }),
      ]);

    const companyRows: PlatformCompanyHealthDto[] = companies.map((c) => {
      const compTasks = tasks.filter((t) => t.companyId === c.id);
      return {
        companyId: c.id,
        name: c.name,
        slug: c.slug,
        status: c.status,
        membersCount: memberships.filter((m) => m.companyId === c.id).length,
        projectsCount: projects.filter((p) => p.companyId === c.id).length,
        tasksCount: compTasks.length,
        delayedCount: compTasks.filter((t) => t.status === TaskStatus.DELAYED).length,
        blockedCount: compTasks.filter(
          (t) => t.isBlocked && t.status !== TaskStatus.COMPLETED,
        ).length,
      };
    });

    return {
      totalCompanies: companies.length,
      activeCompanies: companies.filter((c) => c.status === RecordStatus.ACTIVE).length,
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.status === RecordStatus.ACTIVE).length,
      totalProjects: projects.length,
      totalTasks: tasks.length,
      delayedTasks: tasks.filter((t) => t.status === TaskStatus.DELAYED).length,
      blockedTasks: tasks.filter(
        (t) => t.isBlocked && t.status !== TaskStatus.COMPLETED,
      ).length,
      pendingDelayReviews,
      companies: companyRows,
    };
  }

  async listUsers(query: PlatformUsersQueryDto): Promise<PlatformUserItemDto[]> {
    const users = await this.prisma.user.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.search?.trim()
          ? {
              OR: [
                { fullName: { contains: query.search.trim(), mode: 'insensitive' } },
                { email: { contains: query.search.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        memberships: {
          include: {
            company: { select: { id: true, name: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      timezone: u.timezone,
      isSuperAdmin: u.isSuperAdmin,
      status: u.status,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      memberships: u.memberships.map((m) => ({
        membershipId: m.id,
        companyId: m.companyId,
        companyName: m.company.name,
        role: m.role,
        status: m.status,
        crmPermissions: m.crmPermissions,
        crmPreset: m.crmPreset,
      })),
    }));
  }

  async updateUser(
    userId: string,
    dto: UpdatePlatformUserDto,
    actor: AuthenticatedUser,
  ): Promise<PlatformUserItemDto> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (userId === actor.id) {
      if (dto.status === RecordStatus.INACTIVE) {
        throw new BadRequestException('You cannot deactivate your own Super Admin account');
      }
      if (dto.isSuperAdmin === false) {
        throw new BadRequestException('You cannot revoke your own Super Admin privileges');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.isSuperAdmin !== undefined ? { isSuperAdmin: dto.isSuperAdmin } : {}),
      },
      include: {
        memberships: {
          include: {
            company: { select: { id: true, name: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (dto.status === RecordStatus.INACTIVE) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return {
      id: updated.id,
      email: updated.email,
      fullName: updated.fullName,
      timezone: updated.timezone,
      isSuperAdmin: updated.isSuperAdmin,
      status: updated.status,
      lastLoginAt: updated.lastLoginAt,
      createdAt: updated.createdAt,
      memberships: updated.memberships.map((m) => ({
        membershipId: m.id,
        companyId: m.companyId,
        companyName: m.company.name,
        role: m.role,
        status: m.status,
        crmPermissions: m.crmPermissions,
        crmPreset: m.crmPreset,
      })),
    };
  }

  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        database: 'up',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'degraded',
        database: 'down',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      };
    }
  }
}
