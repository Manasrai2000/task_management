import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { CompanyRole, RecordStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  ALL_CRM_PERMISSIONS,
  CRM_PRESET_PERMISSIONS,
  CrmAccessPreset,
} from '../common/constants/crm-permissions.constants';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import { MailService } from '../common/mail/mail.service';
import { generateStrongPassword } from '../common/utils/password.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberCrmAccessDto } from './dto/update-member-crm-access.dto';
import { UpdateMemberManagerDto } from './dto/update-member-manager.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';

const memberInclude = {
  user: {
    select: {
      id: true,
      email: true,
      fullName: true,
      timezone: true,
      status: true,
    },
  },
  manager: {
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          timezone: true,
          status: true,
        },
      },
    },
  },
};

@Injectable()
export class MembershipsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly mailService?: MailService,
  ) {}

  async addMember(
    companyId: string,
    dto: CreateMemberDto,
    actor: AuthenticatedUser,
  ) {
    const requestedRole = dto.role ?? CompanyRole.EMPLOYEE;

    // Sec 2: Only Super Admin can assign Company Admins
    if (requestedRole === CompanyRole.COMPANY_ADMIN && !actor.isSuperAdmin) {
      throw new ForbiddenException('Only a Super Admin can assign the Company Admin role');
    }

    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (dto.managerMembershipId) {
      await this.assertValidManager(companyId, dto.managerMembershipId);
    }

    const email = dto.email.trim().toLowerCase();
    let user = await this.prisma.user.findUnique({ where: { email } });
    let generatedPassword: string | undefined;
    let emailSent = false;

    if (!user) {
      if (!dto.fullName) {
        throw new BadRequestException(
          'fullName is required when inviting a brand-new user',
        );
      }
      const rawPassword = dto.password?.trim() || generateStrongPassword();
      if (!dto.password?.trim()) {
        generatedPassword = rawPassword;
      }
      const passwordHash = await bcrypt.hash(rawPassword, 10);
      user = await this.prisma.user.create({
        data: {
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          timezone: dto.timezone ?? 'Asia/Kolkata',
          status: RecordStatus.ACTIVE,
        },
      });

      if (this.mailService) {
        emailSent = await this.mailService.sendWelcomeCredentials({
          to: email,
          fullName: user.fullName,
          companyName: company.name,
          roleLabel:
            requestedRole === CompanyRole.COMPANY_ADMIN
              ? 'Company Admin'
              : 'Employee',
          password: rawPassword,
        });
      }
    }

    const existingMembership = await this.prisma.companyMembership.findUnique({
      where: { companyId_userId: { companyId, userId: user.id } },
    });

    if (existingMembership) {
      throw new ConflictException('User already has a membership in this company');
    }

    const created = await this.prisma.companyMembership.create({
      data: {
        companyId,
        userId: user.id,
        role: requestedRole,
        designation: dto.designation ?? null,
        managerMembershipId: dto.managerMembershipId ?? null,
        status: RecordStatus.ACTIVE,
      },
      include: memberInclude,
    });

    return {
      ...created,
      ...(generatedPassword ? { generatedPassword } : {}),
      emailSent,
    };
  }

  async listMembers(
    companyId: string,
    filters?: { status?: RecordStatus; role?: CompanyRole },
  ) {
    return this.prisma.companyMembership.findMany({
      where: {
        companyId,
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.role ? { role: filters.role } : {}),
      },
      include: memberInclude,
      orderBy: { joinedAt: 'asc' },
    });
  }

  async updateRole(
    companyId: string,
    membershipId: string,
    dto: UpdateMemberRoleDto,
  ) {
    const membership = await this.prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId },
    });

    if (!membership) {
      throw new NotFoundException('Company membership not found');
    }

    return this.prisma.companyMembership.update({
      where: { id: membershipId },
      data: { role: dto.role },
      include: memberInclude,
    });
  }

  async updateManager(
    companyId: string,
    membershipId: string,
    dto: UpdateMemberManagerDto,
  ) {
    const membership = await this.prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId },
    });

    if (!membership) {
      throw new NotFoundException('Company membership not found');
    }

    const nextManagerId = dto.managerMembershipId ?? null;
    if (nextManagerId === membershipId) {
      throw new BadRequestException('An employee cannot be their own manager');
    }

    if (nextManagerId) {
      await this.assertValidManager(companyId, nextManagerId);
    }

    return this.prisma.companyMembership.update({
      where: { id: membershipId },
      data: { managerMembershipId: nextManagerId },
      include: memberInclude,
    });
  }

  async updateStatus(
    companyId: string,
    membershipId: string,
    dto: UpdateMemberStatusDto,
  ) {
    const membership = await this.prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId },
      include: { user: true },
    });

    if (!membership) {
      throw new NotFoundException('Company membership not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.companyMembership.update({
        where: { id: membershipId },
        data: {
          status: dto.status,
          deactivatedAt: dto.status === RecordStatus.INACTIVE ? new Date() : null,
        },
        include: memberInclude,
      });

      // Sec 3.5: If a manager is deactivated, direct reports fall back to Company Admin
      if (dto.status === RecordStatus.INACTIVE) {
        await tx.companyMembership.updateMany({
          where: { companyId, managerMembershipId: membershipId },
          data: { managerMembershipId: null },
        });
      }

      return next;
    });

    // If user has no remaining active memberships (and isn't Super Admin), revoke active refresh tokens
    if (dto.status === RecordStatus.INACTIVE && !membership.user.isSuperAdmin) {
      const remainingActiveCount = await this.prisma.companyMembership.count({
        where: {
          userId: membership.userId,
          status: RecordStatus.ACTIVE,
          company: { status: RecordStatus.ACTIVE },
        },
      });

      if (remainingActiveCount === 0) {
        await this.prisma.refreshToken.updateMany({
          where: { userId: membership.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }

    return updated;
  }

  async updateCrmAccess(
    companyId: string,
    membershipId: string,
    dto: UpdateMemberCrmAccessDto,
  ) {
    const membership = await this.prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId },
    });

    if (!membership) {
      throw new NotFoundException('Membership not found in this company');
    }

    const allowed = new Set<string>(ALL_CRM_PERMISSIONS);
    let nextPermissions: string[] = [];
    let nextPreset: string = CrmAccessPreset.CUSTOM;

    if (dto.preset && dto.preset !== CrmAccessPreset.CUSTOM) {
      nextPreset = dto.preset;
      nextPermissions = [...CRM_PRESET_PERMISSIONS[dto.preset]];
    } else if (Array.isArray(dto.permissions)) {
      const unique = Array.from(
        new Set(dto.permissions.filter((p) => allowed.has(p))),
      );
      nextPermissions = unique;
      nextPreset =
        unique.length === 0 ? CrmAccessPreset.NONE : CrmAccessPreset.CUSTOM;
    } else {
      throw new BadRequestException(
        'Provide either a preset or a permissions array',
      );
    }

    return this.prisma.companyMembership.update({
      where: { id: membershipId },
      data: {
        crmPermissions: nextPermissions,
        crmPreset: nextPreset,
      },
      include: memberInclude,
    });
  }

  private async assertValidManager(companyId: string, managerMembershipId: string): Promise<void> {
    const manager = await this.prisma.companyMembership.findFirst({
      where: {
        id: managerMembershipId,
        companyId,
        status: RecordStatus.ACTIVE,
      },
    });

    if (!manager) {
      throw new BadRequestException(
        'Manager must be an active employee belonging to the same company',
      );
    }
  }
}
