import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CompanyRole, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { REQUIRED_COMPANY_ROLES_KEY } from '../decorators/require-company-roles.decorator';
import { REQUIRE_SUPER_ADMIN_KEY } from '../decorators/require-super-admin.decorator';
import { AuthenticatedUser, TenantContext } from '../interfaces/auth-context.interface';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requireSuperAdmin = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_SUPER_ADMIN_KEY,
      [context.getHandler(), context.getClass()],
    );

    const requiredCompanyRoles = this.reflector.getAllAndOverride<CompanyRole[]>(
      REQUIRED_COMPANY_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requireSuperAdmin && !requiredCompanyRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication context is missing');
    }

    if (requireSuperAdmin && !user.isSuperAdmin) {
      throw new ForbiddenException('Super Admin privileges are required');
    }

    if (!requiredCompanyRoles) {
      return true;
    }

    const rawHeaderCompanyId = request.headers['x-company-id'];
    const headerCompanyId = Array.isArray(rawHeaderCompanyId)
      ? rawHeaderCompanyId[0]
      : rawHeaderCompanyId;
    const companyId: string | undefined =
      request.params?.companyId || headerCompanyId || user.tokenCompanyId || undefined;

    if (!companyId) {
      throw new BadRequestException(
        'Company context is required via :companyId route param or x-company-id header',
      );
    }

    if (user.isSuperAdmin) {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
      });

      if (!company) {
        throw new ForbiddenException('Target company does not exist');
      }

      const tenantContext: TenantContext = {
        companyId: company.id,
        companyName: company.name,
        companySlug: company.slug,
        companyStatus: company.status,
        membershipId: null,
        companyRole: null,
        isSuperAdminOverride: true,
      };
      request.tenantContext = tenantContext;
      return true;
    }

    const membership = await this.prisma.companyMembership.findUnique({
      where: {
        companyId_userId: {
          companyId,
          userId: user.id,
        },
      },
      include: {
        company: true,
      },
    });

    if (!membership || membership.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('You do not have an active membership in this company');
    }

    if (membership.company.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('This company is currently inactive');
    }

    if (
      requiredCompanyRoles.length > 0 &&
      !requiredCompanyRoles.includes(membership.role)
    ) {
      throw new ForbiddenException(
        `Insufficient company role. Required: ${requiredCompanyRoles.join(' or ')}`,
      );
    }

    const tenantContext: TenantContext = {
      companyId: membership.company.id,
      companyName: membership.company.name,
      companySlug: membership.company.slug,
      companyStatus: membership.company.status,
      membershipId: membership.id,
      companyRole: membership.role,
      isSuperAdminOverride: false,
    };
    request.tenantContext = tenantContext;
    return true;
  }
}
