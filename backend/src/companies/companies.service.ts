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
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import { MailService } from '../common/mail/mail.service';
import { generateStrongPassword } from '../common/utils/password.util';
import { PrismaService } from '../prisma/prisma.service';
import { AssignCompanyAdminDto } from './dto/assign-company-admin.dto';
import { CompanyResponseDto } from './dto/company-response.dto';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanySettingsDto } from './dto/update-company-settings.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly mailService?: MailService,
  ) {}

  async create(dto: CreateCompanyDto): Promise<CompanyResponseDto> {
    const slug = dto.slug ? dto.slug.trim().toLowerCase() : this.slugify(dto.name);

    const existing = await this.prisma.company.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException(`Company with slug "${slug}" already exists`);
    }

    return this.prisma.company.create({
      data: {
        name: dto.name.trim(),
        slug,
        status: RecordStatus.ACTIVE,
        settings: { create: {} },
      },
      include: { settings: true },
    });
  }

  async findAccessible(user: AuthenticatedUser): Promise<CompanyResponseDto[]> {
    if (user.isSuperAdmin) {
      const companies = await this.prisma.company.findMany({
        include: { settings: true },
        orderBy: { createdAt: 'asc' },
      });
      return companies.map((c) => ({ ...c, myRole: null }));
    }

    const memberships = await this.prisma.companyMembership.findMany({
      where: {
        userId: user.id,
        status: RecordStatus.ACTIVE,
        company: { status: RecordStatus.ACTIVE },
      },
      include: {
        company: {
          include: { settings: true },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return memberships.map((m) => ({
      ...m.company,
      myRole: m.role,
    }));
  }

  async findOne(companyId: string, user: AuthenticatedUser): Promise<CompanyResponseDto> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { settings: true },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (user.isSuperAdmin) {
      return { ...company, myRole: null };
    }

    const membership = await this.prisma.companyMembership.findUnique({
      where: { companyId_userId: { companyId, userId: user.id } },
    });

    if (!membership || membership.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('You do not have access to this company');
    }

    return { ...company, myRole: membership.role };
  }

  async update(companyId: string, dto: UpdateCompanyDto): Promise<CompanyResponseDto> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (dto.slug && dto.slug !== company.slug) {
      const slugTaken = await this.prisma.company.findUnique({ where: { slug: dto.slug } });
      if (slugTaken) {
        throw new ConflictException(`Company slug "${dto.slug}" is already taken`);
      }
    }

    return this.prisma.company.update({
      where: { id: companyId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.slug !== undefined ? { slug: dto.slug.trim().toLowerCase() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: { settings: true },
    });
  }

  async assignCompanyAdmin(companyId: string, dto: AssignCompanyAdminDto) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    const email = dto.email.trim().toLowerCase();
    let user = await this.prisma.user.findUnique({ where: { email } });
    let generatedPassword: string | undefined;
    let emailSent = false;

    if (!user) {
      if (!dto.fullName) {
        throw new BadRequestException(
          'fullName is required when creating a new user for Company Admin',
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
          timezone: 'Asia/Kolkata',
          status: RecordStatus.ACTIVE,
        },
      });

      if (this.mailService) {
        emailSent = await this.mailService.sendWelcomeCredentials({
          to: email,
          fullName: user.fullName,
          companyName: company.name,
          roleLabel: 'Company Admin',
          password: rawPassword,
        });
      }
    }

    const membership = await this.prisma.companyMembership.upsert({
      where: {
        companyId_userId: { companyId, userId: user.id },
      },
      update: {
        role: CompanyRole.COMPANY_ADMIN,
        status: RecordStatus.ACTIVE,
        deactivatedAt: null,
        ...(dto.designation !== undefined ? { designation: dto.designation } : {}),
      },
      create: {
        companyId,
        userId: user.id,
        role: CompanyRole.COMPANY_ADMIN,
        designation: dto.designation ?? 'Company Admin',
        status: RecordStatus.ACTIVE,
      },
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
    });

    return {
      ...membership,
      ...(generatedPassword ? { generatedPassword } : {}),
      emailSent,
    };
  }

  async getSettings(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { settings: true },
    });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (company.settings) {
      return company.settings;
    }

    return this.prisma.companySettings.create({
      data: { companyId },
    });
  }

  async updateSettings(companyId: string, dto: UpdateCompanySettingsDto) {
    await this.getSettings(companyId);

    return this.prisma.companySettings.update({
      where: { companyId },
      data: {
        ...(dto.earlyCompletionHours !== undefined
          ? { earlyCompletionHours: dto.earlyCompletionHours }
          : {}),
        ...(dto.weightBeforeTime !== undefined
          ? { weightBeforeTime: dto.weightBeforeTime }
          : {}),
        ...(dto.weightOnTime !== undefined ? { weightOnTime: dto.weightOnTime } : {}),
        ...(dto.weightDelayed !== undefined ? { weightDelayed: dto.weightDelayed } : {}),
        ...(dto.minTasksForRanking !== undefined
          ? { minTasksForRanking: dto.minTasksForRanking }
          : {}),
        ...(dto.allowProjectOwnersCreateProjects !== undefined
          ? { allowProjectOwnersCreateProjects: dto.allowProjectOwnersCreateProjects }
          : {}),
        ...(dto.defaultTimezone !== undefined
          ? { defaultTimezone: dto.defaultTimezone.trim() }
          : {}),
        ...(dto.dailySummaryHour !== undefined
          ? { dailySummaryHour: dto.dailySummaryHour }
          : {}),
        ...(dto.slackWebhookUrl !== undefined
          ? { slackWebhookUrl: dto.slackWebhookUrl?.trim() || null }
          : {}),
        ...(dto.emailDigestEnabled !== undefined
          ? { emailDigestEnabled: dto.emailDigestEnabled }
          : {}),
        ...(dto.currency !== undefined
          ? { currency: dto.currency.trim().toUpperCase() || 'INR' }
          : {}),
        ...(dto.leadAutoAssign !== undefined
          ? { leadAutoAssign: dto.leadAutoAssign }
          : {}),
        ...(dto.notifyOnLeadAssignment !== undefined
          ? { notifyOnLeadAssignment: dto.notifyOnLeadAssignment }
          : {}),
        ...(dto.defaultLeadProjectId !== undefined
          ? { defaultLeadProjectId: dto.defaultLeadProjectId || null }
          : {}),
      },
    });
  }

  async testSlackWebhook(
    companyId: string,
  ): Promise<{ delivered: boolean; message: string }> {
    const settings = await this.getSettings(companyId);
    const url = settings.slackWebhookUrl?.trim();
    if (!url) {
      return {
        delivered: false,
        message: 'No Slack webhook URL configured for this company',
      };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `TaskFlow test ping for company ${companyId}: Slack notifications are connected.`,
        }),
      });
      if (!response.ok) {
        return {
          delivered: false,
          message: `Slack responded with HTTP ${response.status}`,
        };
      }
      return { delivered: true, message: 'Slack webhook ping delivered' };
    } catch (err) {
      return {
        delivered: false,
        message:
          err instanceof Error ? err.message : 'Unable to reach Slack webhook URL',
      };
    }
  }

  private slugify(name: string): string {
    return name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }
}
