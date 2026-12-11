import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RecordStatus, TaskPriority, TaskStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { IntegrationAuthGuard } from '../../src/integrations/guards/integration-auth.guard';
import {
  getIntegrationAudience,
  getIntegrationJwtSecret,
  INTEGRATION_ISSUER,
  INTEGRATION_SCOPES,
  INTEGRATION_TOKEN_TYPE,
} from '../../src/integrations/integration.constants';
import { IntegrationsService } from '../../src/integrations/integrations.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('IntegrationsService & IntegrationAuthGuard', () => {
  const jwtService = new JwtService({});
  const reflector = new Reflector();

  const mockPrisma = {
    integrationClient: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      create: jest.fn(),
      findMany: jest.fn(),
    },
    company: {
      findFirst: jest.fn(),
    },
    companyMembership: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    project: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    projectMember: {
      upsert: jest.fn().mockResolvedValue({}),
    },
    task: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  const mockNotifications = {
    createForRecipients: jest.fn().mockResolvedValue(undefined),
  };

  const service = new IntegrationsService(
    mockPrisma as unknown as PrismaService,
    jwtService,
    mockNotifications as unknown as NotificationsService,
  );

  const guard = new IntegrationAuthGuard(
    reflector,
    jwtService,
    mockPrisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.INTEGRATION_JWT_SECRET = 'test-integration-secret-at-least-32chars';
    process.env.INTEGRATION_JWT_AUDIENCE = 'task-management-integrations';
    process.env.INTEGRATION_TOKEN_TTL_SECONDS = '300';
  });

  it('issues short-lived scoped tokens for valid client credentials and rejects bad secrets or unlisted scopes', async () => {
    const secretHash = await bcrypt.hash('super-secret-value', 10);
    mockPrisma.integrationClient.findUnique.mockResolvedValue({
      id: 'ic-1',
      clientId: 'lead-gen',
      name: 'Lead Generation',
      clientSecretHash: secretHash,
      companyId: 'comp-1',
      defaultProjectId: 'proj-1',
      allowedScopes: ['users:read', 'tasks:create'],
      audience: 'task-management-integrations',
      status: RecordStatus.ACTIVE,
      company: { id: 'comp-1', status: RecordStatus.ACTIVE },
    });

    const tokenRes = await service.issueToken({
      grant_type: 'client_credentials',
      client_id: 'lead-gen',
      client_secret: 'super-secret-value',
      scope: 'users:read tasks:create',
    });

    expect(tokenRes.token_type).toBe('Bearer');
    expect(tokenRes.expires_in).toBe(300);
    expect(tokenRes.workspaceId).toBe('comp-1');
    expect(tokenRes.scope).toBe('users:read tasks:create');

    await expect(
      service.issueToken({
        client_id: 'lead-gen',
        client_secret: 'wrong-secret',
      }),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      service.issueToken({
        client_id: 'lead-gen',
        client_secret: 'super-secret-value',
        scope: 'users:read admin:delete',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('validates token exp, aud, workspace, and scope in IntegrationAuthGuard', async () => {
    mockPrisma.integrationClient.findUnique.mockResolvedValue({
      id: 'ic-1',
      clientId: 'lead-gen',
      name: 'Lead Generation',
      companyId: 'comp-1',
      defaultProjectId: 'proj-1',
      allowedScopes: ['users:read'],
      audience: getIntegrationAudience(),
      status: RecordStatus.ACTIVE,
      company: { id: 'comp-1', status: RecordStatus.ACTIVE },
    });

    const validUsersReadToken = await jwtService.signAsync(
      {
        sub: 'lead-gen',
        clientRecordId: 'ic-1',
        companyId: 'comp-1',
        scopes: ['users:read'],
        tokenType: INTEGRATION_TOKEN_TYPE,
      },
      {
        secret: getIntegrationJwtSecret(),
        audience: getIntegrationAudience(),
        issuer: INTEGRATION_ISSUER,
        expiresIn: 120,
      },
    );

    const wrongAudToken = await jwtService.signAsync(
      {
        sub: 'lead-gen',
        clientRecordId: 'ic-1',
        companyId: 'comp-1',
        scopes: ['users:read'],
        tokenType: INTEGRATION_TOKEN_TYPE,
      },
      {
        secret: getIntegrationJwtSecret(),
        audience: 'wrong-audience',
        issuer: INTEGRATION_ISSUER,
        expiresIn: 120,
      },
    );

    const makeCtx = (token: string, requiredScopes: string[]) => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue(requiredScopes);
      const req: Record<string, unknown> = {
        headers: { authorization: `Bearer ${token}` },
      };
      return {
        req,
        ctx: {
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({ getRequest: () => req }),
        } as unknown as Parameters<IntegrationAuthGuard['canActivate']>[0],
      };
    };

    const { ctx: wrongAudCtx } = makeCtx(wrongAudToken, [
      INTEGRATION_SCOPES.USERS_READ,
    ]);
    await expect(guard.canActivate(wrongAudCtx)).rejects.toThrow(
      UnauthorizedException,
    );

    const { ctx: wrongScopeCtx } = makeCtx(validUsersReadToken, [
      INTEGRATION_SCOPES.TASKS_CREATE,
    ]);
    await expect(guard.canActivate(wrongScopeCtx)).rejects.toThrow(
      ForbiddenException,
    );

    const { ctx: okCtx, req: okReq } = makeCtx(validUsersReadToken, [
      INTEGRATION_SCOPES.USERS_READ,
    ]);
    await expect(guard.canActivate(okCtx)).resolves.toBe(true);
    expect(okReq.integrationClient).toMatchObject({
      clientId: 'lead-gen',
      companyId: 'comp-1',
    });
  });

  it('lists only active workspace users and rejects cross-workspace access', async () => {
    const client = {
      clientRecordId: 'ic-1',
      clientId: 'lead-gen',
      name: 'Lead Generation',
      companyId: 'comp-1',
      defaultProjectId: 'proj-1',
      scopes: ['users:read', 'tasks:create'],
      audience: 'task-management-integrations',
    };

    mockPrisma.companyMembership.findMany.mockResolvedValue([
      { user: { id: 'usr_1', fullName: 'Rahul Sharma' } },
      { user: { id: 'usr_2', fullName: 'Priya Verma' } },
    ]);

    const res = await service.listAssignableUsers(client);
    expect(res).toEqual({
      users: [
        { id: 'usr_1', name: 'Rahul Sharma' },
        { id: 'usr_2', name: 'Priya Verma' },
      ],
    });

    await expect(
      service.listAssignableUsers(client, 'comp-other'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('creates tasks assigned to active workspace users, validates inactive/outside users, and handles externalAssignmentId idempotently', async () => {
    const client = {
      clientRecordId: 'ic-1',
      clientId: 'lead-gen',
      name: 'Lead Generation',
      companyId: 'comp-1',
      defaultProjectId: 'proj-1',
      scopes: ['users:read', 'tasks:create'],
      audience: 'task-management-integrations',
    };

    // Idempotent hit returns existing taskId without creating duplicate
    mockPrisma.task.findUnique.mockResolvedValueOnce({
      id: 'task_existing_1',
      companyId: 'comp-1',
    });
    const replay = await service.createTaskIdempotent(client, {
      assigneeUserId: 'usr_1',
      title: 'Follow up with Acme Corp',
      description: 'Call lead regarding pricing proposal',
      dueDate: '2026-12-20T10:00:00.000Z',
      leadId: 'lead_98765',
      externalAssignmentId: 'assign_uuid_001',
    });
    expect(replay).toEqual({ taskId: 'task_existing_1', created: false });
    expect(mockPrisma.task.create).not.toHaveBeenCalled();

    // Reject inactive user in workspace
    mockPrisma.task.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_inactive',
      status: RecordStatus.INACTIVE,
      fullName: 'Inactive Dev',
    });
    mockPrisma.companyMembership.findUnique.mockResolvedValueOnce({
      id: 'mem_inactive',
      status: RecordStatus.ACTIVE,
    });
    await expect(
      service.createTaskIdempotent(client, {
        assigneeUserId: 'usr_inactive',
        title: 'Call Lead',
        dueDate: '2026-12-20T10:00:00.000Z',
        leadId: 'lead_1',
        externalAssignmentId: 'assign_inactive',
      }),
    ).rejects.toThrow(BadRequestException);

    // Reject user outside allowed workspace
    mockPrisma.task.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_outside',
      status: RecordStatus.ACTIVE,
      fullName: 'External User',
    });
    mockPrisma.companyMembership.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.createTaskIdempotent(client, {
        assigneeUserId: 'usr_outside',
        title: 'Call Lead',
        dueDate: '2026-12-20T10:00:00.000Z',
        leadId: 'lead_2',
        externalAssignmentId: 'assign_outside',
      }),
    ).rejects.toThrow(ForbiddenException);

    // Successful task creation + notification
    mockPrisma.task.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_1',
      status: RecordStatus.ACTIVE,
      fullName: 'Rahul Sharma',
    });
    mockPrisma.companyMembership.findUnique.mockResolvedValueOnce({
      id: 'mem_1',
      status: RecordStatus.ACTIVE,
    });
    mockPrisma.project.findFirst.mockResolvedValueOnce({
      id: 'proj-1',
      name: 'Lead Generation',
    });
    mockPrisma.task.create.mockResolvedValueOnce({ id: 'task_created_99' });

    const createdRes = await service.createTaskIdempotent(client, {
      assigneeUserId: 'usr_1',
      title: 'Follow up with Acme Corp',
      description: 'Call lead regarding pricing proposal',
      dueDate: '2026-12-20T10:00:00.000Z',
      leadId: 'lead_98765',
      externalAssignmentId: 'assign_uuid_new',
      priority: TaskPriority.URGENT,
    });

    expect(createdRes).toEqual({ taskId: 'task_created_99', created: true });
    expect(mockPrisma.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          companyId: 'comp-1',
          projectId: 'proj-1',
          assigneeMembershipId: 'mem_1',
          externalAssignmentId: 'assign_uuid_new',
          leadId: 'lead_98765',
          priority: TaskPriority.URGENT,
          status: TaskStatus.IN_PROGRESS,
        }),
      }),
    );
    expect(mockNotifications.createForRecipients).toHaveBeenCalled();
  });
});
