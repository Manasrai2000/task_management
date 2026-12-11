import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  NotificationType,
  Prisma,
  ProjectStatus,
  RecordStatus,
  TaskPriority,
  TaskStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateIntegrationClientDto,
  IntegrationClientCredentialsDto,
  IntegrationClientSummaryDto,
  IntegrationCreateTaskDto,
  IntegrationTokenResponseDto,
  IntegrationUsersResponseDto,
  IssueIntegrationTokenDto,
  UpdateIntegrationClientDto,
} from './dto/integrations.dto';
import {
  ALL_INTEGRATION_SCOPES,
  getIntegrationAudience,
  getIntegrationJwtSecret,
  getIntegrationTokenTtlSeconds,
  INTEGRATION_ISSUER,
  INTEGRATION_TOKEN_TYPE,
  IntegrationAuthContext,
} from './integration.constants';

@Injectable()
export class IntegrationsService implements OnModuleInit {
  private readonly logger = new Logger(IntegrationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.syncEnvConfiguredLeadGenClient().catch((err) => {
      this.logger.warn(
        `Skipping LEAD_GEN env client sync: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    });
  }

  private async syncEnvConfiguredLeadGenClient(): Promise<void> {
    const clientId = process.env.LEAD_GEN_CLIENT_ID?.trim();
    const clientSecret = process.env.LEAD_GEN_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return;

    const configuredCompanyId = process.env.LEAD_GEN_WORKSPACE_ID?.trim();
    const company = configuredCompanyId
      ? await this.prisma.company.findFirst({
          where: { id: configuredCompanyId, status: RecordStatus.ACTIVE },
        })
      : await this.prisma.company.findFirst({
          where: { status: RecordStatus.ACTIVE },
          orderBy: { createdAt: 'asc' },
        });

    if (!company) {
      this.logger.warn(
        'LEAD_GEN_CLIENT_ID set, but no active company workspace found to bind it.',
      );
      return;
    }

    const configuredProjectId = process.env.LEAD_GEN_DEFAULT_PROJECT_ID?.trim();
    const defaultProject = configuredProjectId
      ? await this.prisma.project.findFirst({
          where: {
            id: configuredProjectId,
            companyId: company.id,
            status: ProjectStatus.ACTIVE,
          },
        })
      : null;

    const existing = await this.prisma.integrationClient.findUnique({
      where: { clientId },
    });

    if (existing) {
      const secretMatches = await bcrypt.compare(
        clientSecret,
        existing.clientSecretHash,
      );
      if (
        !secretMatches ||
        existing.companyId !== company.id ||
        (defaultProject && existing.defaultProjectId !== defaultProject.id)
      ) {
        await this.prisma.integrationClient.update({
          where: { id: existing.id },
          data: {
            companyId: company.id,
            ...(defaultProject ? { defaultProjectId: defaultProject.id } : {}),
            ...(secretMatches
              ? {}
              : { clientSecretHash: await bcrypt.hash(clientSecret, 10) }),
          },
        });
      }
      return;
    }

    await this.prisma.integrationClient.create({
      data: {
        clientId,
        name: 'Lead Generation Service',
        clientSecretHash: await bcrypt.hash(clientSecret, 10),
        companyId: company.id,
        defaultProjectId: defaultProject?.id ?? null,
        allowedScopes: [...ALL_INTEGRATION_SCOPES],
        audience: getIntegrationAudience(),
        status: RecordStatus.ACTIVE,
      },
    });
    this.logger.log(
      `Provisioned Lead Generation integration client "${clientId}" for workspace "${company.name}"`,
    );
  }

  async issueToken(
    dto: IssueIntegrationTokenDto,
    authHeader?: string,
  ): Promise<IntegrationTokenResponseDto> {
    const grantType = dto.grant_type ?? dto.grantType ?? 'client_credentials';
    if (grantType !== 'client_credentials') {
      throw new BadRequestException(
        'Only grant_type="client_credentials" is supported',
      );
    }

    let clientId = (dto.client_id ?? dto.clientId)?.trim();
    let clientSecret = (dto.client_secret ?? dto.clientSecret)?.trim();

    if ((!clientId || !clientSecret) && authHeader?.startsWith('Basic ')) {
      try {
        const decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString(
          'utf8',
        );
        const colonIdx = decoded.indexOf(':');
        if (colonIdx > 0) {
          clientId = clientId || decoded.slice(0, colonIdx).trim();
          clientSecret = clientSecret || decoded.slice(colonIdx + 1).trim();
        }
      } catch {
        throw new UnauthorizedException('Malformed Basic authorization header');
      }
    }

    if (!clientId || !clientSecret) {
      throw new UnauthorizedException('Client credentials are required');
    }

    const client = await this.prisma.integrationClient.findUnique({
      where: { clientId },
      include: { company: { select: { id: true, status: true } } },
    });

    if (!client || client.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException('Invalid or inactive integration client');
    }

    if (client.company.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('Bound workspace is inactive');
    }

    const secretValid = await bcrypt.compare(clientSecret, client.clientSecretHash);
    if (!secretValid) {
      throw new UnauthorizedException('Invalid client credentials');
    }

    const requestedScopes = Array.isArray(dto.scopes)
      ? dto.scopes.map((s) => s.trim()).filter(Boolean)
      : typeof dto.scope === 'string'
        ? dto.scope.split(/\s+/).filter(Boolean)
        : [];

    const grantedScopes =
      requestedScopes.length > 0 ? requestedScopes : client.allowedScopes;

    const disallowedScope = grantedScopes.find(
      (s) => !client.allowedScopes.includes(s),
    );
    if (disallowedScope) {
      throw new ForbiddenException(
        `Scope "${disallowedScope}" is not permitted for this integration client`,
      );
    }

    const expiresIn = getIntegrationTokenTtlSeconds();
    const audience = client.audience || getIntegrationAudience();

    const accessToken = await this.jwtService.signAsync(
      {
        sub: client.clientId,
        clientRecordId: client.id,
        companyId: client.companyId,
        scopes: grantedScopes,
        scope: grantedScopes.join(' '),
        tokenType: INTEGRATION_TOKEN_TYPE,
      },
      {
        secret: getIntegrationJwtSecret(),
        expiresIn,
        audience,
        issuer: INTEGRATION_ISSUER,
      },
    );

    await this.prisma.integrationClient.update({
      where: { id: client.id },
      data: { lastUsedAt: new Date() },
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresIn,
      scope: grantedScopes.join(' '),
      audience,
      workspaceId: client.companyId,
    };
  }

  async listAssignableUsers(
    client: IntegrationAuthContext,
    requestedWorkspaceId?: string,
    headerWorkspaceId?: string,
  ): Promise<IntegrationUsersResponseDto> {
    this.assertWorkspaceScope(client, requestedWorkspaceId, headerWorkspaceId);

    const memberships = await this.prisma.companyMembership.findMany({
      where: {
        companyId: client.companyId,
        status: RecordStatus.ACTIVE,
        user: { status: RecordStatus.ACTIVE },
      },
      include: {
        user: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: {
        user: { fullName: 'asc' },
      },
    });

    return {
      users: memberships.map((m) => ({
        id: m.user.id,
        name: m.user.fullName,
      })),
    };
  }

  async createTaskIdempotent(
    client: IntegrationAuthContext,
    dto: IntegrationCreateTaskDto,
    headerWorkspaceId?: string,
  ): Promise<{ taskId: string; created: boolean }> {
    this.assertWorkspaceScope(
      client,
      dto.workspaceId ?? dto.companyId,
      headerWorkspaceId,
    );

    const externalAssignmentId = dto.externalAssignmentId.trim();
    const existing = await this.prisma.task.findUnique({
      where: { externalAssignmentId },
      select: { id: true, companyId: true },
    });

    if (existing) {
      if (existing.companyId !== client.companyId) {
        throw new ForbiddenException(
          'externalAssignmentId is bound to another workspace',
        );
      }
      return { taskId: existing.id, created: false };
    }

    const dueDate = new Date(dto.dueDate);
    if (Number.isNaN(dueDate.getTime())) {
      throw new BadRequestException('dueDate must be a valid ISO-8601 timestamp');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: dto.assigneeUserId.trim() },
      select: { id: true, status: true, fullName: true },
    });

    if (!user) {
      throw new NotFoundException('Assignee user not found');
    }

    const membership = await this.prisma.companyMembership.findUnique({
      where: {
        companyId_userId: {
          companyId: client.companyId,
          userId: user.id,
        },
      },
      select: { id: true, status: true },
    });

    if (!membership) {
      throw new ForbiddenException(
        'Assignee user does not belong to the allowed workspace',
      );
    }

    if (
      user.status !== RecordStatus.ACTIVE ||
      membership.status !== RecordStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'Assignee user is inactive and cannot be assigned tasks',
      );
    }

    const project = await this.resolveOrCreateIntegrationProject(client);

    // Guarantee assignee can open Task Detail & see task inside Tasks/My Tasks
    await this.prisma.projectMember.upsert({
      where: {
        projectId_membershipId: {
          projectId: project.id,
          membershipId: membership.id,
        },
      },
      create: {
        projectId: project.id,
        membershipId: membership.id,
      },
      update: {},
    });

    const now = new Date();
    const isPastOriginal = dueDate < now;
    const priority = dto.priority ?? TaskPriority.NORMAL;

    let createdTask: { id: string };
    try {
      createdTask = await this.prisma.task.create({
        data: {
          companyId: client.companyId,
          projectId: project.id,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          notes: `Lead ID: ${dto.leadId.trim()}`,
          assigneeMembershipId: membership.id,
          createdByMembershipId: null,
          status: isPastOriginal ? TaskStatus.DELAYED : TaskStatus.IN_PROGRESS,
          priority,
          originalDeadline: dueDate,
          currentDeadline: dueDate,
          wasDelayed: isPastOriginal,
          delayedAt: isPastOriginal ? now : null,
          externalAssignmentId,
          leadId: dto.leadId.trim(),
        },
        select: { id: true },
      });
    } catch (err) {
      // Concurrency-safe idempotency if two identical requests race on unique key
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const raced = await this.prisma.task.findUnique({
          where: { externalAssignmentId },
          select: { id: true, companyId: true },
        });
        if (raced && raced.companyId === client.companyId) {
          return { taskId: raced.id, created: false };
        }
      }
      throw err;
    }

    if (this.notificationsService) {
      const isUrgent = priority === TaskPriority.URGENT;
      const dueLabel = this.formatDeadlineIst(dueDate);
      await this.notificationsService
        .createForRecipients({
          companyId: client.companyId,
          recipientMembershipIds: [membership.id],
          type: isUrgent
            ? NotificationType.TASK_URGENT
            : NotificationType.TASK_ASSIGNED,
          entityType: 'task',
          entityId: createdTask.id,
          title: isUrgent
            ? `[URGENT] Lead task assigned: ${dto.title.trim()}`
            : `New lead task assigned: ${dto.title.trim()}`,
          body: `Assigned via ${client.name} in ${project.name} · Due ${dueLabel}`,
          payload: {
            taskId: createdTask.id,
            projectId: project.id,
            leadId: dto.leadId.trim(),
            externalAssignmentId,
            priority,
            urgent: isUrgent,
            actorName: client.name,
            route: '/tasks',
          },
        })
        .catch(() => {});
    }

    return { taskId: createdTask.id, created: true };
  }

  // =========================================================================
  // Super Admin Integration Client Management
  // =========================================================================

  async listClients(): Promise<IntegrationClientSummaryDto[]> {
    const clients = await this.prisma.integrationClient.findMany({
      include: { company: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return clients.map((c) => this.mapClientSummary(c));
  }

  async createClient(
    dto: CreateIntegrationClientDto,
  ): Promise<IntegrationClientCredentialsDto> {
    const company = await this.prisma.company.findFirst({
      where: { id: dto.companyId, status: RecordStatus.ACTIVE },
    });
    if (!company) {
      throw new NotFoundException('Active company workspace not found');
    }

    if (dto.defaultProjectId) {
      const project = await this.prisma.project.findFirst({
        where: {
          id: dto.defaultProjectId,
          companyId: company.id,
          status: ProjectStatus.ACTIVE,
        },
      });
      if (!project) {
        throw new BadRequestException(
          'defaultProjectId must be an active project inside the specified workspace',
        );
      }
    }

    const clientId =
      dto.clientId?.trim() ||
      `svc_${dto.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')}_${randomBytes(3).toString('hex')}`;

    const existing = await this.prisma.integrationClient.findUnique({
      where: { clientId },
    });
    if (existing) {
      throw new BadRequestException(`Client ID "${clientId}" already exists`);
    }

    const allowedScopes =
      dto.allowedScopes && dto.allowedScopes.length > 0
        ? Array.from(new Set(dto.allowedScopes.map((s) => s.trim())))
        : [...ALL_INTEGRATION_SCOPES];

    const invalidScope = allowedScopes.find(
      (s) => !(ALL_INTEGRATION_SCOPES as readonly string[]).includes(s),
    );
    if (invalidScope) {
      throw new BadRequestException(`Unsupported integration scope "${invalidScope}"`);
    }

    const plainSecret = `tm_int_${randomBytes(24).toString('hex')}`;
    const secretHash = await bcrypt.hash(plainSecret, 10);

    const created = await this.prisma.integrationClient.create({
      data: {
        clientId,
        name: dto.name.trim(),
        clientSecretHash: secretHash,
        companyId: company.id,
        defaultProjectId: dto.defaultProjectId ?? null,
        allowedScopes,
        audience: getIntegrationAudience(),
        status: RecordStatus.ACTIVE,
      },
      include: { company: { select: { name: true } } },
    });

    return {
      ...this.mapClientSummary(created),
      clientSecret: plainSecret,
      tokenEndpoint: this.buildTokenEndpointUrl(),
    };
  }

  async rotateSecret(id: string): Promise<IntegrationClientCredentialsDto> {
    const existing = await this.prisma.integrationClient.findUnique({
      where: { id },
      include: { company: { select: { name: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Integration client not found');
    }

    const plainSecret = `tm_int_${randomBytes(24).toString('hex')}`;
    const updated = await this.prisma.integrationClient.update({
      where: { id },
      data: { clientSecretHash: await bcrypt.hash(plainSecret, 10) },
      include: { company: { select: { name: true } } },
    });

    return {
      ...this.mapClientSummary(updated),
      clientSecret: plainSecret,
      tokenEndpoint: this.buildTokenEndpointUrl(),
    };
  }

  async updateClient(
    id: string,
    dto: UpdateIntegrationClientDto,
  ): Promise<IntegrationClientSummaryDto> {
    const existing = await this.prisma.integrationClient.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Integration client not found');
    }

    if (dto.defaultProjectId) {
      const project = await this.prisma.project.findFirst({
        where: {
          id: dto.defaultProjectId,
          companyId: existing.companyId,
          status: ProjectStatus.ACTIVE,
        },
      });
      if (!project) {
        throw new BadRequestException(
          'defaultProjectId must belong to the client workspace',
        );
      }
    }

    if (dto.allowedScopes) {
      const invalidScope = dto.allowedScopes.find(
        (s) => !(ALL_INTEGRATION_SCOPES as readonly string[]).includes(s),
      );
      if (invalidScope) {
        throw new BadRequestException(
          `Unsupported integration scope "${invalidScope}"`,
        );
      }
    }

    const updated = await this.prisma.integrationClient.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.defaultProjectId !== undefined
          ? { defaultProjectId: dto.defaultProjectId }
          : {}),
        ...(dto.allowedScopes !== undefined
          ? { allowedScopes: Array.from(new Set(dto.allowedScopes)) }
          : {}),
      },
      include: { company: { select: { name: true } } },
    });

    return this.mapClientSummary(updated);
  }

  private assertWorkspaceScope(
    client: IntegrationAuthContext,
    requestedWorkspaceId?: string,
    headerWorkspaceId?: string,
  ): void {
    const candidate = requestedWorkspaceId?.trim() || headerWorkspaceId?.trim();
    if (candidate && candidate !== client.companyId) {
      throw new ForbiddenException(
        'Requested workspace is outside integration client allowed workspace',
      );
    }
  }

  private async resolveOrCreateIntegrationProject(
    client: IntegrationAuthContext,
  ): Promise<{ id: string; name: string }> {
    if (client.defaultProjectId) {
      const bound = await this.prisma.project.findFirst({
        where: {
          id: client.defaultProjectId,
          companyId: client.companyId,
          status: ProjectStatus.ACTIVE,
        },
        select: { id: true, name: true },
      });
      if (bound) return bound;
    }

    const namedProject = await this.prisma.project.findFirst({
      where: {
        companyId: client.companyId,
        name: { equals: 'Lead Generation', mode: 'insensitive' },
        status: ProjectStatus.ACTIVE,
      },
      select: { id: true, name: true },
    });

    const project =
      namedProject ??
      (await this.prisma.project.create({
        data: {
          companyId: client.companyId,
          name: 'Lead Generation',
          description:
            'Automated tasks synchronized from the Lead Generation platform.',
          startDate: new Date(),
          status: ProjectStatus.ACTIVE,
        },
        select: { id: true, name: true },
      }));

    await this.prisma.integrationClient
      .update({
        where: { id: client.clientRecordId },
        data: { defaultProjectId: project.id },
      })
      .catch(() => {});

    return project;
  }

  private formatDeadlineIst(date: Date): string {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(date);
    } catch {
      return date.toISOString();
    }
  }

  private buildTokenEndpointUrl(): string {
    const base =
      process.env.APP_PUBLIC_URL?.trim().replace(/\/+$/, '') ||
      'http://localhost:3000';
    return `${base}/internal/integrations/token`;
  }

  private mapClientSummary(client: {
    id: string;
    clientId: string;
    name: string;
    companyId: string;
    company?: { name: string };
    defaultProjectId: string | null;
    allowedScopes: string[];
    audience: string;
    status: RecordStatus;
    lastUsedAt: Date | null;
    createdAt: Date;
  }): IntegrationClientSummaryDto {
    return {
      id: client.id,
      clientId: client.clientId,
      name: client.name,
      companyId: client.companyId,
      companyName: client.company?.name,
      defaultProjectId: client.defaultProjectId,
      allowedScopes: client.allowedScopes,
      audience: client.audience,
      status: client.status,
      lastUsedAt: client.lastUsedAt,
      createdAt: client.createdAt,
    };
  }
}
