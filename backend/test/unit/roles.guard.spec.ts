import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CompanyRole, RecordStatus } from '@prisma/client';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const mockPrisma = {
    company: { findUnique: jest.fn() },
    companyMembership: { findUnique: jest.fn() },
  };
  const guard = new RolesGuard(reflector, mockPrisma as unknown as PrismaService);

  function makeContext(params: {
    user?: Record<string, unknown>;
    headers?: Record<string, string>;
    routeParams?: Record<string, string>;
    requireSuperAdmin?: boolean;
    requiredCompanyRoles?: CompanyRole[];
  }): { ctx: ExecutionContext; req: Record<string, unknown> } {
    const req: Record<string, unknown> = {
      user: params.user,
      headers: params.headers ?? {},
      params: params.routeParams ?? {},
    };

    jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      if (key === 'requireSuperAdmin') return params.requireSuperAdmin;
      if (key === 'requiredCompanyRoles') return params.requiredCompanyRoles;
      return undefined;
    });

    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    return { ctx, req };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects non-super-admin on @RequireSuperAdmin routes', async () => {
    const { ctx } = makeContext({
      user: { id: 'u1', isSuperAdmin: false },
      requireSuperAdmin: true,
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('requires companyId header or param on company-scoped routes', async () => {
    const { ctx } = makeContext({
      user: { id: 'u1', isSuperAdmin: false, tokenCompanyId: null },
      requiredCompanyRoles: [CompanyRole.COMPANY_ADMIN],
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  it('attaches tenantContext when membership role satisfies requirement', async () => {
    mockPrisma.companyMembership.findUnique.mockResolvedValue({
      id: 'm1',
      role: CompanyRole.COMPANY_ADMIN,
      status: RecordStatus.ACTIVE,
      company: {
        id: 'c1',
        name: 'Acme',
        slug: 'acme',
        status: RecordStatus.ACTIVE,
      },
    });

    const { ctx, req } = makeContext({
      user: { id: 'u1', isSuperAdmin: false },
      headers: { 'x-company-id': 'c1' },
      requiredCompanyRoles: [CompanyRole.COMPANY_ADMIN],
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.tenantContext).toMatchObject({
      companyId: 'c1',
      membershipId: 'm1',
      companyRole: CompanyRole.COMPANY_ADMIN,
      isSuperAdminOverride: false,
    });
  });
});
