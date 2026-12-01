import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CompanyRole, ProjectStatus, RecordStatus } from '@prisma/client';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { AddProjectMembersDto, SetProjectOwnersDto } from './dto/manage-project-users.dto';
import { ProjectParticipantDto, ProjectResponseDto } from './dto/project-response.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

const projectInclude = {
  owners: {
    include: {
      membership: {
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
    orderBy: { assignedAt: 'asc' as const },
  },
  members: {
    include: {
      membership: {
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
    orderBy: { addedAt: 'asc' as const },
  },
};

type RawProjectWithRelations = NonNullable<
  Awaited<ReturnType<ProjectsService['fetchProjectRaw']>>
>;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    companyId: string,
    dto: CreateProjectDto,
    tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    await this.assertCanCreateProject(companyId, tenant);
    this.assertValidDates(dto.startDate, dto.endDate);

    const ownerIds = Array.from(new Set(dto.ownerMembershipIds));
    const allMemberIds = Array.from(
      new Set([...ownerIds, ...(dto.memberMembershipIds ?? [])]),
    );

    await this.assertActiveCompanyMembers(companyId, allMemberIds);

    const created = await this.prisma.project.create({
      data: {
        companyId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        status: ProjectStatus.ACTIVE,
        createdByMembershipId: tenant.membershipId,
        owners: {
          create: ownerIds.map((membershipId) => ({ membershipId })),
        },
        members: {
          create: allMemberIds.map((membershipId) => ({ membershipId })),
        },
      },
      include: projectInclude,
    });

    return this.toResponse(created);
  }

  async findAll(
    companyId: string,
    tenant: TenantContext,
    filters?: { status?: ProjectStatus; search?: string },
  ): Promise<ProjectResponseDto[]> {
    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;

    const projects = await this.prisma.project.findMany({
      where: {
        companyId,
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.search?.trim()
          ? {
              name: {
                contains: filters.search.trim(),
                mode: 'insensitive',
              },
            }
          : {}),
        ...(!isAdminOrSuper && tenant.membershipId
          ? {
              OR: [
                { owners: { some: { membershipId: tenant.membershipId } } },
                { members: { some: { membershipId: tenant.membershipId } } },
              ],
            }
          : {}),
      },
      include: projectInclude,
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => this.toResponse(p));
  }

  async findOne(
    companyId: string,
    projectId: string,
    tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    const project = await this.fetchProjectRaw(companyId, projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;

    if (!isAdminOrSuper) {
      const isParticipant =
        project.owners.some((o) => o.membershipId === tenant.membershipId) ||
        project.members.some((m) => m.membershipId === tenant.membershipId);
      if (!isParticipant) {
        throw new ForbiddenException('You do not have access to this project');
      }
    }

    return this.toResponse(project);
  }

  async update(
    companyId: string,
    projectId: string,
    dto: UpdateProjectDto,
    tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    const existing = await this.assertCanManageProject(companyId, projectId, tenant);

    const effectiveStart = dto.startDate ?? existing.startDate.toISOString();
    const effectiveEnd =
      dto.endDate === undefined
        ? existing.endDate?.toISOString() ?? null
        : dto.endDate;
    this.assertValidDates(effectiveStart, effectiveEnd);

    const updated = await this.prisma.project.update({
      where: { id: projectId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.startDate !== undefined ? { startDate: new Date(dto.startDate) } : {}),
        ...(dto.endDate !== undefined
          ? { endDate: dto.endDate ? new Date(dto.endDate) : null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: projectInclude,
    });

    return this.toResponse(updated);
  }

  async setOwners(
    companyId: string,
    projectId: string,
    dto: SetProjectOwnersDto,
    tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    await this.assertCanManageProject(companyId, projectId, tenant);
    const ownerIds = Array.from(new Set(dto.ownerMembershipIds));
    await this.assertActiveCompanyMembers(companyId, ownerIds);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.projectOwner.deleteMany({ where: { projectId } });
      await tx.projectOwner.createMany({
        data: ownerIds.map((membershipId) => ({ projectId, membershipId })),
      });

      // Ensure every project owner is also a project member
      await tx.projectMember.createMany({
        data: ownerIds.map((membershipId) => ({ projectId, membershipId })),
        skipDuplicates: true,
      });

      return tx.project.findFirst({
        where: { id: projectId, companyId },
        include: projectInclude,
      });
    });

    if (!updated) {
      throw new NotFoundException('Project not found');
    }

    return this.toResponse(updated);
  }

  async addMembers(
    companyId: string,
    projectId: string,
    dto: AddProjectMembersDto,
    tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    await this.assertCanManageProject(companyId, projectId, tenant);
    const memberIds = Array.from(new Set(dto.memberMembershipIds));
    await this.assertActiveCompanyMembers(companyId, memberIds);

    await this.prisma.projectMember.createMany({
      data: memberIds.map((membershipId) => ({ projectId, membershipId })),
      skipDuplicates: true,
    });

    const refreshed = await this.fetchProjectRaw(companyId, projectId);
    if (!refreshed) {
      throw new NotFoundException('Project not found');
    }

    return this.toResponse(refreshed);
  }

  async removeMember(
    companyId: string,
    projectId: string,
    membershipId: string,
    tenant: TenantContext,
  ): Promise<ProjectResponseDto> {
    const project = await this.assertCanManageProject(companyId, projectId, tenant);

    const isOwner = project.owners.some((o) => o.membershipId === membershipId);
    if (isOwner && project.owners.length <= 1) {
      throw new BadRequestException(
        'Cannot remove the sole Project Owner. Assign another owner first.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.projectOwner.deleteMany({
        where: { projectId, membershipId },
      }),
      this.prisma.projectMember.deleteMany({
        where: { projectId, membershipId },
      }),
    ]);

    const refreshed = await this.fetchProjectRaw(companyId, projectId);
    if (!refreshed) {
      throw new NotFoundException('Project not found');
    }

    return this.toResponse(refreshed);
  }

  private async fetchProjectRaw(companyId: string, projectId: string) {
    return this.prisma.project.findFirst({
      where: { id: projectId, companyId },
      include: projectInclude,
    });
  }

  private async assertCanCreateProject(
    companyId: string,
    tenant: TenantContext,
  ): Promise<void> {
    if (
      tenant.isSuperAdminOverride ||
      tenant.companyRole === CompanyRole.COMPANY_ADMIN
    ) {
      return;
    }

    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId },
    });

    if (!settings?.allowProjectOwnersCreateProjects || !tenant.membershipId) {
      throw new ForbiddenException(
        'Only Super Admin or Company Admin can create projects in this company',
      );
    }

    const ownsAnyProject = await this.prisma.projectOwner.findFirst({
      where: {
        membershipId: tenant.membershipId,
        project: { companyId },
      },
    });

    if (!ownsAnyProject) {
      throw new ForbiddenException(
        'Only existing Project Owners are permitted to create new projects',
      );
    }
  }

  private async assertCanManageProject(
    companyId: string,
    projectId: string,
    tenant: TenantContext,
  ): Promise<RawProjectWithRelations> {
    const project = await this.fetchProjectRaw(companyId, projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const isAdminOrSuper =
      tenant.isSuperAdminOverride || tenant.companyRole === CompanyRole.COMPANY_ADMIN;
    const isOwner = project.owners.some(
      (o) => o.membershipId === tenant.membershipId,
    );

    if (!isAdminOrSuper && !isOwner) {
      throw new ForbiddenException(
        'Only Super Admin, Company Admin, or a Project Owner can modify this project',
      );
    }

    return project;
  }

  private async assertActiveCompanyMembers(
    companyId: string,
    membershipIds: string[],
  ): Promise<void> {
    const found = await this.prisma.companyMembership.findMany({
      where: {
        companyId,
        id: { in: membershipIds },
        status: RecordStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (found.length !== membershipIds.length) {
      throw new BadRequestException(
        'All project owners and members must be active employees of this company',
      );
    }
  }

  private assertValidDates(startDate: string, endDate?: string | null): void {
    const start = new Date(startDate);
    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('Invalid startDate');
    }
    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime())) {
        throw new BadRequestException('Invalid endDate');
      }
      if (end < start) {
        throw new BadRequestException('endDate cannot be earlier than startDate');
      }
    }
  }

  private toResponse(project: RawProjectWithRelations): ProjectResponseDto {
    const mapParticipant = (p: {
      membership: RawProjectWithRelations['owners'][number]['membership'];
    }): ProjectParticipantDto => ({
      membershipId: p.membership.id,
      userId: p.membership.user.id,
      fullName: p.membership.user.fullName,
      email: p.membership.user.email,
      designation: p.membership.designation,
      companyRole: p.membership.role,
      membershipStatus: p.membership.status,
    });

    return {
      id: project.id,
      companyId: project.companyId,
      name: project.name,
      description: project.description,
      startDate: project.startDate,
      endDate: project.endDate,
      status: project.status,
      createdByMembershipId: project.createdByMembershipId,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      owners: project.owners.map(mapParticipant),
      members: project.members.map(mapParticipant),
    };
  }
}
