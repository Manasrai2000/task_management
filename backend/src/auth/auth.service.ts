import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CompanyRole, RecordStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { resolveEffectiveCrmPermissions } from '../common/constants/crm-permissions.constants';
import { resolveCompanyCapabilities } from '../common/constants/roles.constants';
import { AuthenticatedUser, JwtPayload } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActiveCompanyContextDto,
  AuthResponseDto,
  AuthTokensDto,
  SwitchCompanyResponseDto,
  UserMembershipProfileDto,
  UserProfileDto,
} from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { SwitchCompanyDto } from './dto/switch-company.dto';

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: LoginDto, meta: RequestMeta = {}): Promise<AuthResponseDto> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException('Your user account has been deactivated');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const profile = await this.buildUserProfile(user.id, dto.companyId);

    if (!user.isSuperAdmin && profile.memberships.filter((m) => m.status === RecordStatus.ACTIVE && m.companyStatus === RecordStatus.ACTIVE).length === 0) {
      throw new UnauthorizedException(
        'Your account has no active company memberships. Please contact your Company Admin.',
      );
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const refreshedProfile = await this.buildUserProfile(
      user.id,
      profile.activeCompany?.companyId ?? dto.companyId,
    );

    const tokens = await this.issueTokenPair(
      {
        id: user.id,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        companyId: refreshedProfile.activeCompany?.companyId ?? null,
      },
      randomUUID(),
      meta,
    );

    return {
      tokens,
      user: refreshedProfile,
    };
  }

  async refresh(refreshToken: string, meta: RequestMeta = {}): Promise<AuthResponseDto> {
    const payload = await this.verifyRefreshJwt(refreshToken);
    const tokenHash = this.hashToken(refreshToken);

    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    // Reuse detection: if token was already revoked or unknown, revoke the entire token family.
    if (!existing) {
      throw new UnauthorizedException('Invalid or unknown refresh token');
    }

    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected; session revoked');
    }

    if (existing.expiresAt <= new Date()) {
      await this.prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = existing.user;
    if (!user || user.status !== RecordStatus.ACTIVE || user.id !== payload.sub) {
      throw new UnauthorizedException('User account is inactive');
    }

    const profile = await this.buildUserProfile(user.id, payload.companyId ?? undefined);
    const hasActiveMembership = profile.memberships.some(
      (m) => m.status === RecordStatus.ACTIVE && m.companyStatus === RecordStatus.ACTIVE,
    );

    if (!user.isSuperAdmin && !hasActiveMembership) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('All company memberships are inactive');
    }

    const newTokens = await this.rotateRefreshToken(
      existing.id,
      existing.familyId,
      {
        id: user.id,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        companyId: profile.activeCompany?.companyId ?? null,
      },
      meta,
    );

    return {
      tokens: newTokens,
      user: profile,
    };
  }

  async logout(refreshToken: string, userId: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (existing && existing.userId === userId && !existing.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
    }
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(user: AuthenticatedUser, headerCompanyId?: string): Promise<UserProfileDto> {
    const preferredCompanyId = headerCompanyId || user.tokenCompanyId || undefined;
    return this.buildUserProfile(user.id, preferredCompanyId);
  }

  async switchCompany(
    user: AuthenticatedUser,
    dto: SwitchCompanyDto,
  ): Promise<SwitchCompanyResponseDto> {
    const profile = await this.buildUserProfile(user.id, dto.companyId, true);

    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    const accessToken = await this.signAccessToken({
      sub: user.id,
      email: user.email,
      isSuperAdmin: user.isSuperAdmin,
      companyId: dto.companyId,
      type: 'access',
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: accessExpiresIn,
      user: profile,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async buildUserProfile(
    userId: string,
    requestedCompanyId?: string,
    strictRequestedCompany = false,
  ): Promise<UserProfileDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            company: true,
            manager: {
              include: {
                user: true,
              },
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const memberships: UserMembershipProfileDto[] = user.memberships.map((m) => ({
      membershipId: m.id,
      companyId: m.companyId,
      companyName: m.company.name,
      companySlug: m.company.slug,
      companyStatus: m.company.status,
      role: m.role,
      designation: m.designation,
      status: m.status,
      joinedAt: m.joinedAt,
      crmPermissions: resolveEffectiveCrmPermissions({
        isSuperAdmin: user.isSuperAdmin,
        crmPermissions: m.crmPermissions,
      }),
      crmPreset: m.crmPreset,
      manager: m.manager
        ? {
            membershipId: m.manager.id,
            userId: m.manager.userId,
            fullName: m.manager.user.fullName,
            email: m.manager.user.email,
            designation: m.manager.designation,
          }
        : null,
    }));

    const activeCompany = await this.resolveActiveCompanyContext(
      user.isSuperAdmin,
      memberships,
      requestedCompanyId,
      strictRequestedCompany,
    );

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone,
      isSuperAdmin: user.isSuperAdmin,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      activeCompany,
      memberships,
    };
  }

  private async resolveActiveCompanyContext(
    isSuperAdmin: boolean,
    memberships: UserMembershipProfileDto[],
    requestedCompanyId?: string,
    strictRequestedCompany = false,
  ): Promise<ActiveCompanyContextDto | null> {
    const activeMemberships = memberships.filter(
      (m) => m.status === RecordStatus.ACTIVE && m.companyStatus === RecordStatus.ACTIVE,
    );

    if (requestedCompanyId) {
      const matched = activeMemberships.find((m) => m.companyId === requestedCompanyId);
      if (matched) {
        return {
          companyId: matched.companyId,
          companyName: matched.companyName,
          companySlug: matched.companySlug,
          companyStatus: matched.companyStatus,
          membershipId: matched.membershipId,
          role: matched.role,
          designation: matched.designation,
          isSuperAdminOverride: false,
          capabilities: resolveCompanyCapabilities({
            isSuperAdmin,
            companyRole: matched.role,
          }),
          crmPermissions: resolveEffectiveCrmPermissions({
            isSuperAdmin,
            crmPermissions: matched.crmPermissions,
          }),
          crmPreset: isSuperAdmin ? 'ADMIN' : matched.crmPreset ?? null,
        };
      }

      if (isSuperAdmin) {
        const company = await this.prisma.company.findUnique({
          where: { id: requestedCompanyId },
        });
        if (!company) {
          throw new ForbiddenException('Selected company does not exist');
        }
        return {
          companyId: company.id,
          companyName: company.name,
          companySlug: company.slug,
          companyStatus: company.status,
          membershipId: null,
          role: null,
          designation: null,
          isSuperAdminOverride: true,
          capabilities: resolveCompanyCapabilities({ isSuperAdmin: true }),
          crmPermissions: resolveEffectiveCrmPermissions({ isSuperAdmin: true }),
          crmPreset: 'ADMIN',
        };
      }

      if (strictRequestedCompany) {
        throw new ForbiddenException('You do not have active access to the requested company');
      }
    }

    if (activeMemberships.length > 0) {
      const primary = activeMemberships[0];
      return {
        companyId: primary.companyId,
        companyName: primary.companyName,
        companySlug: primary.companySlug,
        companyStatus: primary.companyStatus,
        membershipId: primary.membershipId,
        role: primary.role,
        designation: primary.designation,
        isSuperAdminOverride: false,
        capabilities: resolveCompanyCapabilities({
          isSuperAdmin,
          companyRole: primary.role,
        }),
        crmPermissions: resolveEffectiveCrmPermissions({
          isSuperAdmin,
          crmPermissions: primary.crmPermissions,
        }),
        crmPreset: isSuperAdmin ? 'ADMIN' : primary.crmPreset ?? null,
      };
    }

    if (isSuperAdmin) {
      const firstActiveCompany = await this.prisma.company.findFirst({
        where: { status: RecordStatus.ACTIVE },
        orderBy: { createdAt: 'asc' },
      });
      if (!firstActiveCompany) {
        return null;
      }
      return {
        companyId: firstActiveCompany.id,
        companyName: firstActiveCompany.name,
        companySlug: firstActiveCompany.slug,
        companyStatus: firstActiveCompany.status,
        membershipId: null,
        role: null,
        designation: null,
        isSuperAdminOverride: true,
        capabilities: resolveCompanyCapabilities({ isSuperAdmin: true }),
        crmPermissions: resolveEffectiveCrmPermissions({ isSuperAdmin: true }),
        crmPreset: 'ADMIN',
      };
    }

    return null;
  }

  private async issueTokenPair(
    subject: {
      id: string;
      email: string;
      isSuperAdmin: boolean;
      companyId: string | null;
    },
    familyId: string,
    meta: RequestMeta,
  ): Promise<AuthTokensDto> {
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    const tokenId = randomUUID();

    const accessToken = await this.signAccessToken({
      sub: subject.id,
      email: subject.email,
      isSuperAdmin: subject.isSuperAdmin,
      companyId: subject.companyId,
      type: 'access',
    });

    const refreshToken = await this.signRefreshToken({
      sub: subject.id,
      email: subject.email,
      isSuperAdmin: subject.isSuperAdmin,
      companyId: subject.companyId,
      type: 'refresh',
      jti: tokenId,
    });

    await this.prisma.refreshToken.create({
      data: {
        id: tokenId,
        userId: subject.id,
        familyId,
        tokenHash: this.hashToken(refreshToken),
        userAgent: meta.userAgent ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt: this.calculateExpiryDate(refreshExpiresIn),
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: accessExpiresIn,
      refreshExpiresIn,
    };
  }

  private async rotateRefreshToken(
    previousTokenId: string,
    familyId: string,
    subject: {
      id: string;
      email: string;
      isSuperAdmin: boolean;
      companyId: string | null;
    },
    meta: RequestMeta,
  ): Promise<AuthTokensDto> {
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    const newTokenId = randomUUID();

    const accessToken = await this.signAccessToken({
      sub: subject.id,
      email: subject.email,
      isSuperAdmin: subject.isSuperAdmin,
      companyId: subject.companyId,
      type: 'access',
    });

    const refreshToken = await this.signRefreshToken({
      sub: subject.id,
      email: subject.email,
      isSuperAdmin: subject.isSuperAdmin,
      companyId: subject.companyId,
      type: 'refresh',
      jti: newTokenId,
    });

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: previousTokenId },
        data: {
          revokedAt: new Date(),
          replacedByTokenId: newTokenId,
        },
      }),
      this.prisma.refreshToken.create({
        data: {
          id: newTokenId,
          userId: subject.id,
          familyId,
          tokenHash: this.hashToken(refreshToken),
          userAgent: meta.userAgent ?? null,
          ipAddress: meta.ipAddress ?? null,
          expiresAt: this.calculateExpiryDate(refreshExpiresIn),
        },
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: accessExpiresIn,
      refreshExpiresIn,
    };
  }

  private async signAccessToken(payload: JwtPayload): Promise<string> {
    const secret = this.configService.get<string>('JWT_ACCESS_SECRET')!;
    const expiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    return this.jwtService.signAsync(payload as unknown as Record<string, unknown>, {
      secret,
      expiresIn: expiresIn as never,
    });
  }

  private async signRefreshToken(payload: JwtPayload): Promise<string> {
    const secret = this.configService.get<string>('JWT_REFRESH_SECRET')!;
    const expiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    return this.jwtService.signAsync(payload as unknown as Record<string, unknown>, {
      secret,
      expiresIn: expiresIn as never,
    });
  }

  private async verifyRefreshJwt(token: string): Promise<JwtPayload> {
    try {
      const secret = this.configService.get<string>('JWT_REFRESH_SECRET')!;
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, { secret });
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid refresh token type');
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private calculateExpiryDate(duration: string): Date {
    const match = /^(\d+)([smhd])$/.exec(duration.trim());
    const now = Date.now();
    if (!match) {
      return new Date(now + 7 * 24 * 60 * 60 * 1000);
    }
    const value = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return new Date(now + value * multipliers[unit]);
  }
}
