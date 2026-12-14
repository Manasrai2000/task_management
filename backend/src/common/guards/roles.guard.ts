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
import {
  ALL_CRM_PERMISSIONS,
  CrmPermission,
  resolveEffectiveCrmPermissions,
} from '../constants/crm-permissions.constants';
import { REQUIRED_COMPANY_ROLES_KEY } from '../decorators/require-company-roles.decorator';
import { REQUIRED_CRM_PERMISSIONS_KEY } from '../decorators/require-crm-permissions.decorator';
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

    const requiredCrmPermissions = this.reflector.getAllAndOverride<
      CrmPermission[]
    >(REQUIRED_CRM_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (
      !requireSuperAdmin &&
      !requiredCompanyRoles &&
      (!requiredCrmPermissions || requiredCrmPermissions.length === 0)
    ) {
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

    if (
      !requiredCompanyRoles &&
      (!requiredCrmPermissions || requiredCrmPermissions.length === 0)
    ) {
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
        crmPermissions: [...ALL_CRM_PERMISSIONS],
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
      requiredCompanyRoles &&
      requiredCompanyRoles.length > 0 &&
      !requiredCompanyRoles.includes(membership.role)
    ) {
      throw new ForbiddenException(
        `Insufficient company role. Required: ${requiredCompanyRoles.join(' or ')}`,
      );
    }

    const effectiveCrmPermissions = resolveEffectiveCrmPermissions({
      isSuperAdmin: user.isSuperAdmin,
      crmPermissions: membership.crmPermissions,
    });

    if (requiredCrmPermissions && requiredCrmPermissions.length > 0) {
      const grantedSet = new Set<string>(effectiveCrmPermissions);
      const missing = requiredCrmPermissions.filter((perm) => !grantedSet.has(perm));
      if (missing.length > 0) {
        throw new ForbiddenException(
          `CRM access not granted for this account (missing: ${missing.join(', ')})`,
        );
      }
    }

    const tenantContext: TenantContext = {
      companyId: membership.company.id,
      companyName: membership.company.name,
      companySlug: membership.company.slug,
      companyStatus: membership.company.status,
      membershipId: membership.id,
      companyRole: membership.role,
      isSuperAdminOverride: false,
      crmPermissions: effectiveCrmPermissions,
    };
    request.tenantContext = tenantContext;
    return true;
  }
}
