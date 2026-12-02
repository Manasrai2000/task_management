import {
  AttachmentStatus,
  CompanyRole,
  DelayReviewStatus,
  NotificationType,
  ProjectStatus,
  RecurrenceFrequency,
  RecordStatus,
  TaskStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';

interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  avatarUrl: string | null;
  timezone: string;
  isSuperAdmin: boolean;
  status: RecordStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface CompanySettingsRow {
  id: string;
  companyId: string;
  earlyCompletionHours: number;
  weightBeforeTime: number;
  weightOnTime: number;
  weightDelayed: number;
  minTasksForRanking: number;
  allowProjectOwnersCreateProjects: boolean;
  defaultTimezone: string;
  dailySummaryHour: number;
  slackWebhookUrl: string | null;
  emailDigestEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface MembershipRow {
  id: string;
  companyId: string;
  userId: string;
  role: CompanyRole;
  designation: string | null;
  managerMembershipId: string | null;
  status: RecordStatus;
  joinedAt: Date;
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface RefreshTokenRow {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
  createdAt: Date;
}

interface ProjectRow {
  id: string;
  companyId: string;
  name: string;
  description: string | null;
  startDate: Date;
  endDate: Date | null;
  status: ProjectStatus;
  createdByMembershipId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ProjectOwnerRow {
  id: string;
  projectId: string;
  membershipId: string;
  assignedAt: Date;
}

interface ProjectMemberRow {
  id: string;
  projectId: string;
  membershipId: string;
  addedAt: Date;
}

interface TaskRow {
  id: string;
  companyId: string;
  projectId: string;
  parentTaskId: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  assigneeMembershipId: string | null;
  createdByMembershipId: string | null;
  status: TaskStatus;
  originalDeadline: Date;
  currentDeadline: Date;
  wasDelayed: boolean;
  delayedAt: Date | null;
  completedAt: Date | null;
  isBlocked: boolean;
  deadlineWarningSentFor: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

interface TaskExtensionRow {
  id: string;
  companyId: string;
  taskId: string;
  previousDeadline: Date;
  newDeadline: Date;
  grantedByMembershipId: string | null;
  reason: string | null;
  createdAt: Date;
}

interface TaskBlockRow {
  id: string;
  companyId: string;
  taskId: string;
  blockedByMembershipId: string | null;
  blockingMembershipId: string | null;
  reason: string;
  blockedAt: Date;
  unblockedAt: Date | null;
  resolvedByMembershipId: string | null;
}

interface TaskCommentRow {
  id: string;
  companyId: string;
  taskId: string;
  parentCommentId: string | null;
  authorMembershipId: string | null;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

interface TaskDelayReasonRow {
  id: string;
  companyId: string;
  taskId: string;
  submittedByMembershipId: string | null;
  reason: string;
  reviewStatus: DelayReviewStatus;
  reviewedByMembershipId: string | null;
  reviewedAt: Date | null;
  managerComment: string | null;
  createdAt: Date;
}

interface NotificationRow {
  id: string;
  companyId: string;
  recipientMembershipId: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  title: string;
  body: string;
  payload: unknown;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export class InMemoryPrismaService {
  public users: UserRow[] = [];
  public companies: CompanyRow[] = [];
  public companySettingsRows: CompanySettingsRow[] = [];
  public memberships: MembershipRow[] = [];
  public refreshTokens: RefreshTokenRow[] = [];
  public projects: ProjectRow[] = [];
  public projectOwners: ProjectOwnerRow[] = [];
  public projectMembers: ProjectMemberRow[] = [];
  public tasks: TaskRow[] = [];
  public taskExtensions: TaskExtensionRow[] = [];
  public taskBlocks: TaskBlockRow[] = [];
  public taskComments: TaskCommentRow[] = [];
  public taskDelayReasons: TaskDelayReasonRow[] = [];
  public notifications: NotificationRow[] = [];
  public taskDependencies: {
    id: string;
    companyId: string;
    taskId: string;
    dependsOnTaskId: string;
    createdByMembershipId: string | null;
    createdAt: Date;
  }[] = [];
  public taskTemplates: {
    id: string;
    companyId: string;
    projectId: string;
    createdByMembershipId: string | null;
    defaultAssigneeMembershipId: string | null;
    title: string;
    description: string | null;
    notes: string | null;
    recurrenceFrequency: RecurrenceFrequency;
    dueOffsetDays: number;
    nextRunAt: Date | null;
    lastRunAt: Date | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }[] = [];
  public taskAttachments: {
    id: string;
    companyId: string;
    taskId: string;
    commentId: string | null;
    uploadedByMembershipId: string | null;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
    url: string | null;
    status: AttachmentStatus;
    createdAt: Date;
  }[] = [];

  async $connect(): Promise<void> {}
  async $disconnect(): Promise<void> {}
  async $queryRaw(): Promise<unknown> {
    return [{ '?column?': 1 }];
  }

  async $transaction<T>(input: Promise<T>[] | ((tx: this) => Promise<T>)): Promise<T | T[]> {
    if (typeof input === 'function') {
      return input(this);
    }
    return Promise.all(input);
  }

  private hydrateMembership(m: MembershipRow, include?: Record<string, unknown>) {
    const result: Record<string, unknown> = { ...m };
    if (include?.company) {
      const company = this.companies.find((c) => c.id === m.companyId) ?? null;
      if (company && typeof include.company === 'object' && (include.company as Record<string, unknown>).include) {
        const settings = this.companySettingsRows.find((s) => s.companyId === company.id) ?? null;
        result.company = { ...company, settings };
      } else {
        result.company = company;
      }
    }
    if (include?.user) {
      const user = this.users.find((u) => u.id === m.userId) ?? null;
      result.user = user ? { ...user } : null;
    }
    if (include?.manager) {
      const mgr = m.managerMembershipId
        ? this.memberships.find((x) => x.id === m.managerMembershipId) ?? null
        : null;
      if (mgr) {
        const mgrInclude =
          typeof include.manager === 'object'
            ? ((include.manager as Record<string, unknown>).include as Record<string, unknown>)
            : undefined;
        result.manager = this.hydrateMembership(mgr, mgrInclude);
      } else {
        result.manager = null;
      }
    }
    return result;
  }

  user = {
    findMany: async ({
      where,
      include,
    }: {
      where?: {
        status?: RecordStatus;
        OR?: { fullName?: { contains: string }; email?: { contains: string } }[];
      };
      include?: Record<string, unknown>;
    } = {}) => {
      return this.users
        .filter((u) => {
          if (where?.status && u.status !== where.status) return false;
          if (where?.OR) {
            const matches = where.OR.some((clause) => {
              if (clause.fullName?.contains) {
                return u.fullName
                  .toLowerCase()
                  .includes(clause.fullName.contains.toLowerCase());
              }
              if (clause.email?.contains) {
                return u.email
                  .toLowerCase()
                  .includes(clause.email.contains.toLowerCase());
              }
              return false;
            });
            if (!matches) return false;
          }
          return true;
        })
        .map((u) => {
          const result: Record<string, unknown> = { ...u };
          if (include?.memberships) {
            const memInclude = (include.memberships as Record<string, unknown>)
              .include as Record<string, unknown> | undefined;
            result.memberships = this.memberships
              .filter((m) => m.userId === u.id)
              .map((m) => this.hydrateMembership(m, memInclude));
          }
          return result;
        });
    },
    findUnique: async ({ where, include }: { where: { id?: string; email?: string }; include?: Record<string, unknown> }) => {
      const found = this.users.find((u) =>
        where.id ? u.id === where.id : where.email ? u.email === where.email : false,
      );
      if (!found) return null;
      const result: Record<string, unknown> = { ...found };
      if (include?.memberships) {
        const memInclude = (include.memberships as Record<string, unknown>).include as Record<string, unknown> | undefined;
        result.memberships = this.memberships
          .filter((m) => m.userId === found.id)
          .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
          .map((m) => this.hydrateMembership(m, memInclude));
      }
      return result;
    },
    create: async ({ data }: { data: Partial<UserRow> & { email: string; passwordHash: string; fullName: string } }) => {
      const now = new Date();
      const row: UserRow = {
        id: data.id ?? randomUUID(),
        email: data.email,
        passwordHash: data.passwordHash,
        fullName: data.fullName,
        avatarUrl: data.avatarUrl ?? null,
        timezone: data.timezone ?? 'Asia/Kolkata',
        isSuperAdmin: data.isSuperAdmin ?? false,
        status: data.status ?? RecordStatus.ACTIVE,
        lastLoginAt: data.lastLoginAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.users.push(row);
      return { ...row };
    },
    update: async ({ where, data, include }: { where: { id: string }; data: Partial<UserRow>; include?: Record<string, unknown> }) => {
      const idx = this.users.findIndex((u) => u.id === where.id);
      if (idx === -1) throw new Error('User not found');
      this.users[idx] = { ...this.users[idx], ...data, updatedAt: new Date() };
      const result: Record<string, unknown> = { ...this.users[idx] };
      if (include?.memberships) {
        const memInclude = (include.memberships as Record<string, unknown>).include as
          | Record<string, unknown>
          | undefined;
        result.memberships = this.memberships
          .filter((m) => m.userId === where.id)
          .map((m) => this.hydrateMembership(m, memInclude));
      }
      return result;
    },
  };

  company = {
    findUnique: async ({ where, include }: { where: { id?: string; slug?: string }; include?: Record<string, unknown> }) => {
      const found = this.companies.find((c) =>
        where.id ? c.id === where.id : where.slug ? c.slug === where.slug : false,
      );
      if (!found) return null;
      const res: Record<string, unknown> = { ...found };
      if (include?.settings) {
        res.settings = this.companySettingsRows.find((s) => s.companyId === found.id) ?? null;
      }
      return res;
    },
    findFirst: async ({ where }: { where?: { status?: RecordStatus } }) => {
      const found = this.companies.find((c) => (where?.status ? c.status === where.status : true));
      return found ? { ...found } : null;
    },
    findMany: async ({ include }: { include?: Record<string, unknown> } = {}) => {
      return this.companies.map((c) => ({
        ...c,
        ...(include?.settings
          ? { settings: this.companySettingsRows.find((s) => s.companyId === c.id) ?? null }
          : {}),
      }));
    },
    create: async ({
      data,
      include,
    }: {
      data: { name: string; slug: string; status?: RecordStatus; settings?: { create: Record<string, unknown> } };
      include?: Record<string, unknown>;
    }) => {
      const now = new Date();
      const row: CompanyRow = {
        id: randomUUID(),
        name: data.name,
        slug: data.slug,
        status: data.status ?? RecordStatus.ACTIVE,
        createdAt: now,
        updatedAt: now,
      };
      this.companies.push(row);
      const settings: CompanySettingsRow = {
        id: randomUUID(),
        companyId: row.id,
        earlyCompletionHours: 24,
        weightBeforeTime: 1.0,
        weightOnTime: 0.7,
        weightDelayed: 1.0,
        minTasksForRanking: 5,
        allowProjectOwnersCreateProjects: false,
        defaultTimezone: 'Asia/Kolkata',
        dailySummaryHour: 8,
        slackWebhookUrl: null,
        emailDigestEnabled: false,
        createdAt: now,
        updatedAt: now,
      };
      this.companySettingsRows.push(settings);
      return {
        ...row,
        ...(include?.settings ? { settings } : {}),
      };
    },
    update: async ({
      where,
      data,
      include,
    }: {
      where: { id: string };
      data: Partial<CompanyRow>;
      include?: Record<string, unknown>;
    }) => {
      const idx = this.companies.findIndex((c) => c.id === where.id);
      if (idx === -1) throw new Error('Company not found');
      this.companies[idx] = { ...this.companies[idx], ...data, updatedAt: new Date() };
      const settings = this.companySettingsRows.find((s) => s.companyId === where.id) ?? null;
      return {
        ...this.companies[idx],
        ...(include?.settings ? { settings } : {}),
      };
    },
  };

  companyMembership = {
    findUnique: async ({
      where,
      include,
    }: {
      where: { id?: string; companyId_userId?: { companyId: string; userId: string } };
      include?: Record<string, unknown>;
    }) => {
      const found = this.memberships.find((m) =>
        where.id
          ? m.id === where.id
          : where.companyId_userId
            ? m.companyId === where.companyId_userId.companyId &&
              m.userId === where.companyId_userId.userId
            : false,
      );
      if (!found) return null;
      return this.hydrateMembership(found, include);
    },
    findFirst: async ({
      where,
      include,
    }: {
      where: { id?: string; companyId?: string; status?: RecordStatus };
      include?: Record<string, unknown>;
    }) => {
      const found = this.memberships.find(
        (m) =>
          (where.id ? m.id === where.id : true) &&
          (where.companyId ? m.companyId === where.companyId : true) &&
          (where.status ? m.status === where.status : true),
      );
      if (!found) return null;
      return this.hydrateMembership(found, include);
    },
    findMany: async ({
      where,
      include,
    }: {
      where?: {
        userId?: string;
        companyId?: string;
        id?: { in?: string[] };
        status?: RecordStatus;
        role?: CompanyRole;
        company?: { status?: RecordStatus };
      };
      include?: Record<string, unknown>;
    }) => {
      const filtered = this.memberships.filter((m) => {
        if (where?.userId && m.userId !== where.userId) return false;
        if (where?.companyId && m.companyId !== where.companyId) return false;
        if (where?.id?.in && !where.id.in.includes(m.id)) return false;
        if (where?.status && m.status !== where.status) return false;
        if (where?.role && m.role !== where.role) return false;
        if (where?.company?.status) {
          const comp = this.companies.find((c) => c.id === m.companyId);
          if (!comp || comp.status !== where.company.status) return false;
        }
        return true;
      });
      return filtered.map((m) => this.hydrateMembership(m, include));
    },
    count: async ({
      where,
    }: {
      where?: { userId?: string; status?: RecordStatus; company?: { status?: RecordStatus } };
    }) => {
      return this.memberships.filter((m) => {
        if (where?.userId && m.userId !== where.userId) return false;
        if (where?.status && m.status !== where.status) return false;
        if (where?.company?.status) {
          const comp = this.companies.find((c) => c.id === m.companyId);
          if (!comp || comp.status !== where.company.status) return false;
        }
        return true;
      }).length;
    },
    create: async ({
      data,
      include,
    }: {
      data: Partial<MembershipRow> & { companyId: string; userId: string };
      include?: Record<string, unknown>;
    }) => {
      const now = new Date();
      const row: MembershipRow = {
        id: data.id ?? randomUUID(),
        companyId: data.companyId,
        userId: data.userId,
        role: data.role ?? CompanyRole.EMPLOYEE,
        designation: data.designation ?? null,
        managerMembershipId: data.managerMembershipId ?? null,
        status: data.status ?? RecordStatus.ACTIVE,
        joinedAt: now,
        deactivatedAt: data.deactivatedAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      this.memberships.push(row);
      return this.hydrateMembership(row, include);
    },
    upsert: async ({
      where,
      update,
      create,
      include,
    }: {
      where: { companyId_userId: { companyId: string; userId: string } };
      update: Partial<MembershipRow>;
      create: Partial<MembershipRow> & { companyId: string; userId: string };
      include?: Record<string, unknown>;
    }) => {
      const idx = this.memberships.findIndex(
        (m) =>
          m.companyId === where.companyId_userId.companyId &&
          m.userId === where.companyId_userId.userId,
      );
      if (idx >= 0) {
        this.memberships[idx] = {
          ...this.memberships[idx],
          ...update,
          updatedAt: new Date(),
        };
        return this.hydrateMembership(this.memberships[idx], include);
      }
      return this.companyMembership.create({ data: create, include });
    },
    update: async ({
      where,
      data,
      include,
    }: {
      where: { id: string };
      data: Partial<MembershipRow>;
      include?: Record<string, unknown>;
    }) => {
      const idx = this.memberships.findIndex((m) => m.id === where.id);
      if (idx === -1) throw new Error('Membership not found');
      this.memberships[idx] = { ...this.memberships[idx], ...data, updatedAt: new Date() };
      return this.hydrateMembership(this.memberships[idx], include);
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { companyId?: string; managerMembershipId?: string };
      data: Partial<MembershipRow>;
    }) => {
      let count = 0;
      this.memberships = this.memberships.map((m) => {
        const match =
          (where.companyId ? m.companyId === where.companyId : true) &&
          (where.managerMembershipId !== undefined
            ? m.managerMembershipId === where.managerMembershipId
            : true);
        if (match) {
          count += 1;
          return { ...m, ...data, updatedAt: new Date() };
        }
        return m;
      });
      return { count };
    },
  };

  refreshToken = {
    findUnique: async ({ where, include }: { where: { tokenHash: string }; include?: { user?: boolean } }) => {
      const found = this.refreshTokens.find((t) => t.tokenHash === where.tokenHash);
      if (!found) return null;
      const result: Record<string, unknown> = { ...found };
      if (include?.user) {
        result.user = this.users.find((u) => u.id === found.userId) ?? null;
      }
      return result;
    },
    create: async ({ data }: { data: Omit<RefreshTokenRow, 'createdAt' | 'revokedAt' | 'replacedByTokenId'> }) => {
      const row: RefreshTokenRow = {
        ...data,
        revokedAt: null,
        replacedByTokenId: null,
        createdAt: new Date(),
      };
      this.refreshTokens.push(row);
      return { ...row };
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<RefreshTokenRow> }) => {
      const idx = this.refreshTokens.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Refresh token not found');
      this.refreshTokens[idx] = { ...this.refreshTokens[idx], ...data };
      return { ...this.refreshTokens[idx] };
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { userId?: string; familyId?: string; revokedAt?: null };
      data: Partial<RefreshTokenRow>;
    }) => {
      let count = 0;
      this.refreshTokens = this.refreshTokens.map((t) => {
        const match =
          (where.userId ? t.userId === where.userId : true) &&
          (where.familyId ? t.familyId === where.familyId : true) &&
          (where.revokedAt === null ? t.revokedAt === null : true);
        if (match) {
          count += 1;
          return { ...t, ...data };
        }
        return t;
      });
      return { count };
    },
  };

  companySettings = {
    findUnique: async ({ where }: { where: { companyId: string } }) => {
      return this.companySettingsRows.find((s) => s.companyId === where.companyId) ?? null;
    },
    create: async ({ data }: { data: { companyId: string } }) => {
      const now = new Date();
      const row: CompanySettingsRow = {
        id: randomUUID(),
        companyId: data.companyId,
        earlyCompletionHours: 24,
        weightBeforeTime: 1.0,
        weightOnTime: 0.7,
        weightDelayed: 1.0,
        minTasksForRanking: 5,
        allowProjectOwnersCreateProjects: false,
        defaultTimezone: 'Asia/Kolkata',
        dailySummaryHour: 8,
        slackWebhookUrl: null,
        emailDigestEnabled: false,
        createdAt: now,
        updatedAt: now,
      };
      this.companySettingsRows.push(row);
      return { ...row };
    },
    update: async ({
      where,
      data,
    }: {
      where: { companyId: string };
      data: Partial<CompanySettingsRow>;
    }) => {
      const idx = this.companySettingsRows.findIndex((s) => s.companyId === where.companyId);
      if (idx === -1) throw new Error('Settings not found');
      this.companySettingsRows[idx] = {
        ...this.companySettingsRows[idx],
        ...data,
        updatedAt: new Date(),
      };
      return { ...this.companySettingsRows[idx] };
    },
  };

  private hydrateProject(p: ProjectRow) {
    const owners = this.projectOwners
      .filter((o) => o.projectId === p.id)
      .map((o) => {
        const mem = this.memberships.find((m) => m.id === o.membershipId)!;
        const user = this.users.find((u) => u.id === mem.userId)!;
        return { ...o, membership: { ...mem, user } };
      });
    const members = this.projectMembers
      .filter((pm) => pm.projectId === p.id)
      .map((pm) => {
        const mem = this.memberships.find((m) => m.id === pm.membershipId)!;
        const user = this.users.find((u) => u.id === mem.userId)!;
        return { ...pm, membership: { ...mem, user } };
      });
    return { ...p, owners, members };
  }

  project = {
    create: async ({
      data,
    }: {
      data: {
        companyId: string;
        name: string;
        description: string | null;
        startDate: Date;
        endDate: Date | null;
        status: ProjectStatus;
        createdByMembershipId: string | null;
        owners?: { create: { membershipId: string }[] };
        members?: { create: { membershipId: string }[] };
      };
    }) => {
      const now = new Date();
      const row: ProjectRow = {
        id: randomUUID(),
        companyId: data.companyId,
        name: data.name,
        description: data.description,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status,
        createdByMembershipId: data.createdByMembershipId,
        createdAt: now,
        updatedAt: now,
      };
      this.projects.push(row);
      for (const o of data.owners?.create ?? []) {
        this.projectOwners.push({
          id: randomUUID(),
          projectId: row.id,
          membershipId: o.membershipId,
          assignedAt: now,
        });
      }
      for (const m of data.members?.create ?? []) {
        this.projectMembers.push({
          id: randomUUID(),
          projectId: row.id,
          membershipId: m.membershipId,
          addedAt: now,
        });
      }
      return this.hydrateProject(row);
    },
    findFirst: async ({
      where,
    }: {
      where: { id?: string; companyId?: string };
    }) => {
      const found = this.projects.find(
        (p) =>
          (where.id ? p.id === where.id : true) &&
          (where.companyId ? p.companyId === where.companyId : true),
      );
      return found ? this.hydrateProject(found) : null;
    },
    findMany: async ({
      where,
    }: {
      where?: {
        companyId?: string;
        status?: ProjectStatus;
        name?: { contains: string };
        OR?: {
          owners?: { some: { membershipId: string } };
          members?: { some: { membershipId: string } };
        }[];
      };
    } = {}) => {
      const filtered = this.projects.filter((p) => {
        if (where?.companyId && p.companyId !== where.companyId) return false;
        if (where?.status && p.status !== where.status) return false;
        if (
          where?.name?.contains &&
          !p.name.toLowerCase().includes(where.name.contains.toLowerCase())
        ) {
          return false;
        }
        if (where?.OR) {
          const matchesOr = where.OR.some((clause) => {
            if (clause.owners?.some) {
              return this.projectOwners.some(
                (o) =>
                  o.projectId === p.id &&
                  o.membershipId === clause.owners!.some.membershipId,
              );
            }
            if (clause.members?.some) {
              return this.projectMembers.some(
                (m) =>
                  m.projectId === p.id &&
                  m.membershipId === clause.members!.some.membershipId,
              );
            }
            return false;
          });
          if (!matchesOr) return false;
        }
        return true;
      });
      return filtered.map((p) => this.hydrateProject(p));
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<ProjectRow>;
    }) => {
      const idx = this.projects.findIndex((p) => p.id === where.id);
      if (idx === -1) throw new Error('Project not found');
      this.projects[idx] = { ...this.projects[idx], ...data, updatedAt: new Date() };
      return this.hydrateProject(this.projects[idx]);
    },
  };

  projectOwner = {
    findMany: async ({ where }: { where: { projectId: string } }) => {
      return this.projectOwners.filter((o) => o.projectId === where.projectId);
    },
    findFirst: async ({
      where,
    }: {
      where: { projectId?: string; membershipId: string; project?: { companyId: string } };
    }) => {
      return (
        this.projectOwners.find((o) => {
          if (where.projectId && o.projectId !== where.projectId) return false;
          if (o.membershipId !== where.membershipId) return false;
          if (where.project?.companyId) {
            const proj = this.projects.find((p) => p.id === o.projectId);
            if (!proj || proj.companyId !== where.project.companyId) return false;
          }
          return true;
        }) ?? null
      );
    },
    deleteMany: async ({
      where,
    }: {
      where: { projectId: string; membershipId?: string };
    }) => {
      const before = this.projectOwners.length;
      this.projectOwners = this.projectOwners.filter(
        (o) =>
          !(
            o.projectId === where.projectId &&
            (where.membershipId ? o.membershipId === where.membershipId : true)
          ),
      );
      return { count: before - this.projectOwners.length };
    },
    createMany: async ({
      data,
    }: {
      data: { projectId: string; membershipId: string }[];
    }) => {
      const now = new Date();
      for (const item of data) {
        this.projectOwners.push({
          id: randomUUID(),
          projectId: item.projectId,
          membershipId: item.membershipId,
          assignedAt: now,
        });
      }
      return { count: data.length };
    },
  };

  projectMember = {
    findFirst: async ({
      where,
    }: {
      where: { projectId: string; membershipId: string };
    }) => {
      return (
        this.projectMembers.find(
          (m) => m.projectId === where.projectId && m.membershipId === where.membershipId,
        ) ?? null
      );
    },
    createMany: async ({
      data,
    }: {
      data: { projectId: string; membershipId: string }[];
    }) => {
      const now = new Date();
      let count = 0;
      for (const item of data) {
        const exists = this.projectMembers.some(
          (m) => m.projectId === item.projectId && m.membershipId === item.membershipId,
        );
        if (!exists) {
          this.projectMembers.push({
            id: randomUUID(),
            projectId: item.projectId,
            membershipId: item.membershipId,
            addedAt: now,
          });
          count += 1;
        }
      }
      return { count };
    },
    deleteMany: async ({
      where,
    }: {
      where: { projectId: string; membershipId: string };
    }) => {
      const before = this.projectMembers.length;
      this.projectMembers = this.projectMembers.filter(
        (m) => !(m.projectId === where.projectId && m.membershipId === where.membershipId),
      );
      return { count: before - this.projectMembers.length };
    },
  };

  private hydrateMembershipMini(membershipId: string | null) {
    if (!membershipId) return null;
    const mem = this.memberships.find((m) => m.id === membershipId);
    if (!mem) return null;
    const user = this.users.find((u) => u.id === mem.userId)!;
    const mgr = mem.managerMembershipId
      ? this.memberships.find((m) => m.id === mem.managerMembershipId) ?? null
      : null;
    const mgrUser = mgr ? this.users.find((u) => u.id === mgr.userId)! : null;
    return {
      ...mem,
      user,
      manager: mgr && mgrUser ? { ...mgr, user: mgrUser } : null,
    };
  }

  private hydrateTask(t: TaskRow) {
    const project = this.projects.find((p) => p.id === t.projectId)!;
    const subTasks = this.tasks
      .filter((st) => st.parentTaskId === t.id)
      .map((st) => ({
        ...st,
        project: { id: project.id, name: project.name },
        assignee: this.hydrateMembershipMini(st.assigneeMembershipId),
        createdBy: this.hydrateMembershipMini(st.createdByMembershipId),
      }));
    const extensions = this.taskExtensions
      .filter((e) => e.taskId === t.id)
      .map((e) => ({ ...e, grantedBy: this.hydrateMembershipMini(e.grantedByMembershipId) }));
    const blocks = this.taskBlocks
      .filter((b) => b.taskId === t.id)
      .map((b) => ({
        ...b,
        blockedBy: this.hydrateMembershipMini(b.blockedByMembershipId),
        blocking: this.hydrateMembershipMini(b.blockingMembershipId),
        resolvedBy: this.hydrateMembershipMini(b.resolvedByMembershipId),
      }));
    const comments = this.taskComments
      .filter((c) => c.taskId === t.id)
      .map((c) => ({ ...c, author: this.hydrateMembershipMini(c.authorMembershipId) }));
    const delayReasons = this.taskDelayReasons
      .filter((dr) => dr.taskId === t.id)
      .map((dr) => ({
        ...dr,
        submittedBy: this.hydrateMembershipMini(dr.submittedByMembershipId),
        reviewedBy: this.hydrateMembershipMini(dr.reviewedByMembershipId),
      }));
    const dependencies = this.taskDependencies
      .filter((d) => d.taskId === t.id)
      .map((d) => {
        const prereq = this.tasks.find((x) => x.id === d.dependsOnTaskId)!;
        return {
          ...d,
          dependsOn: {
            id: prereq.id,
            title: prereq.title,
            status: prereq.status,
            currentDeadline: prereq.currentDeadline,
          },
        };
      });
    const dependents = this.taskDependencies
      .filter((d) => d.dependsOnTaskId === t.id)
      .map((d) => {
        const dep = this.tasks.find((x) => x.id === d.taskId)!;
        return {
          ...d,
          task: {
            id: dep.id,
            title: dep.title,
            status: dep.status,
            currentDeadline: dep.currentDeadline,
          },
        };
      });
    const attachments = this.taskAttachments
      .filter((a) => a.taskId === t.id)
      .map((a) => ({
        ...a,
        uploadedBy: this.hydrateMembershipMini(a.uploadedByMembershipId),
      }));

    return {
      ...t,
      project: { id: project.id, name: project.name },
      assignee: this.hydrateMembershipMini(t.assigneeMembershipId),
      createdBy: this.hydrateMembershipMini(t.createdByMembershipId),
      subTasks,
      extensions,
      blocks,
      comments,
      delayReasons,
      dependencies,
      dependents,
      attachments,
    };
  }

  task = {
    create: async ({ data }: { data: Partial<TaskRow> & { companyId: string; projectId: string; title: string; originalDeadline: Date; currentDeadline: Date } }) => {
      const now = new Date();
      const row: TaskRow = {
        id: randomUUID(),
        companyId: data.companyId,
        projectId: data.projectId,
        parentTaskId: data.parentTaskId ?? null,
        title: data.title,
        description: data.description ?? null,
        notes: data.notes ?? null,
        assigneeMembershipId: data.assigneeMembershipId ?? null,
        createdByMembershipId: data.createdByMembershipId ?? null,
        status: data.status ?? TaskStatus.UNASSIGNED,
        originalDeadline: data.originalDeadline,
        currentDeadline: data.currentDeadline,
        wasDelayed: data.wasDelayed ?? false,
        delayedAt: data.delayedAt ?? null,
        completedAt: data.completedAt ?? null,
        isBlocked: data.isBlocked ?? false,
        deadlineWarningSentFor: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      this.tasks.push(row);
      return this.hydrateTask(row);
    },
    findFirst: async ({ where }: { where: { id?: string; companyId?: string; projectId?: string } }) => {
      const found = this.tasks.find(
        (t) =>
          (where.id ? t.id === where.id : true) &&
          (where.companyId ? t.companyId === where.companyId : true) &&
          (where.projectId ? t.projectId === where.projectId : true),
      );
      return found ? this.hydrateTask(found) : null;
    },
    findMany: async ({ where = {} }: { where?: Record<string, unknown> } = {}) => {
      const filtered = this.tasks.filter((t) => {
        if (where.companyId && t.companyId !== where.companyId) return false;
        if (where.parentTaskId === null && t.parentTaskId !== null) return false;
        if (where.status) {
          if (typeof where.status === 'object' && 'in' in (where.status as Record<string, unknown>)) {
            const statuses = (where.status as { in: TaskStatus[] }).in;
            if (!statuses.includes(t.status)) return false;
          } else if (t.status !== where.status) {
            return false;
          }
        }
        if (where.isBlocked !== undefined && t.isBlocked !== where.isBlocked) return false;
        if (where.wasDelayed !== undefined && t.wasDelayed !== where.wasDelayed) return false;
        if (where.assigneeMembershipId) {
          if (
            typeof where.assigneeMembershipId === 'object' &&
            'not' in (where.assigneeMembershipId as Record<string, unknown>)
          ) {
            if (t.assigneeMembershipId === (where.assigneeMembershipId as { not: null }).not) {
              return false;
            }
          } else if (t.assigneeMembershipId !== where.assigneeMembershipId) {
            return false;
          }
        }
        if (where.delayReasons && typeof where.delayReasons === 'object' && 'none' in (where.delayReasons as Record<string, unknown>)) {
          const hasAny = this.taskDelayReasons.some((dr) => dr.taskId === t.id);
          if (hasAny) return false;
        }
        if (where.projectId && typeof where.projectId === 'object' && 'in' in (where.projectId as Record<string, unknown>)) {
          const ids = (where.projectId as { in: string[] }).in;
          if (!ids.includes(t.projectId)) return false;
        }
        if (where.currentDeadline && typeof where.currentDeadline === 'object') {
          const range = where.currentDeadline as { gt?: Date; gte?: Date; lte?: Date };
          if (range.gt && t.currentDeadline <= range.gt) return false;
          if (range.gte && t.currentDeadline < range.gte) return false;
          if (range.lte && t.currentDeadline > range.lte) return false;
        }
        return true;
      });
      return filtered.map((t) => this.hydrateTask(t));
    },
    update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
      const idx = this.tasks.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Task not found');
      const next = { ...this.tasks[idx] };
      for (const [k, v] of Object.entries(data)) {
        if (k === 'version' && typeof v === 'object' && v && 'increment' in v) {
          next.version += (v as { increment: number }).increment;
        } else {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (next as any)[k] = v;
        }
      }
      next.updatedAt = new Date();
      this.tasks[idx] = next;
      return this.hydrateTask(next);
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { companyId?: string; status?: TaskStatus; originalDeadline?: { lt: Date } };
      data: Partial<TaskRow>;
    }) => {
      let count = 0;
      this.tasks = this.tasks.map((t) => {
        const match =
          (where.companyId ? t.companyId === where.companyId : true) &&
          (where.status ? t.status === where.status : true) &&
          (where.originalDeadline?.lt ? t.originalDeadline < where.originalDeadline.lt : true);
        if (match) {
          count += 1;
          return { ...t, ...data };
        }
        return t;
      });
      return { count };
    },
  };

  taskExtension = {
    create: async ({ data }: { data: Omit<TaskExtensionRow, 'id' | 'createdAt'> }) => {
      const row: TaskExtensionRow = {
        id: randomUUID(),
        ...data,
        createdAt: new Date(),
      };
      this.taskExtensions.push(row);
      return row;
    },
  };

  taskBlock = {
    findMany: async ({
      where,
    }: {
      where: {
        companyId?: string;
        blockingMembershipId?: string;
        unblockedAt?: null;
      };
    }) => {
      return this.taskBlocks
        .filter(
          (b) =>
            (where.companyId ? b.companyId === where.companyId : true) &&
            (where.blockingMembershipId
              ? b.blockingMembershipId === where.blockingMembershipId
              : true) &&
            (where.unblockedAt === null ? b.unblockedAt === null : true),
        )
        .map((b) => {
          const task = this.tasks.find((t) => t.id === b.taskId)!;
          const project = this.projects.find((p) => p.id === task.projectId)!;
          return {
            ...b,
            blockedBy: this.hydrateMembershipMini(b.blockedByMembershipId),
            blocking: this.hydrateMembershipMini(b.blockingMembershipId),
            task: {
              ...task,
              project: { id: project.id, name: project.name },
              assignee: this.hydrateMembershipMini(task.assigneeMembershipId),
            },
          };
        });
    },
    create: async ({ data }: { data: Omit<TaskBlockRow, 'id' | 'blockedAt' | 'unblockedAt' | 'resolvedByMembershipId'> }) => {
      const row: TaskBlockRow = {
        id: randomUUID(),
        ...data,
        blockedAt: new Date(),
        unblockedAt: null,
        resolvedByMembershipId: null,
      };
      this.taskBlocks.push(row);
      return row;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { taskId: string; unblockedAt: null };
      data: Partial<TaskBlockRow>;
    }) => {
      let count = 0;
      this.taskBlocks = this.taskBlocks.map((b) => {
        if (b.taskId === where.taskId && b.unblockedAt === null) {
          count += 1;
          return { ...b, ...data };
        }
        return b;
      });
      return { count };
    },
  };

  taskComment = {
    findFirst: async ({ where }: { where: { id: string; taskId: string } }) => {
      return this.taskComments.find((c) => c.id === where.id && c.taskId === where.taskId) ?? null;
    },
    create: async ({ data }: { data: Omit<TaskCommentRow, 'id' | 'createdAt' | 'updatedAt'> }) => {
      const now = new Date();
      const row: TaskCommentRow = {
        id: randomUUID(),
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      this.taskComments.push(row);
      return row;
    },
  };

  private hydrateDelayReason(dr: TaskDelayReasonRow) {
    const task = this.tasks.find((t) => t.id === dr.taskId)!;
    const project = this.projects.find((p) => p.id === task.projectId)!;
    return {
      ...dr,
      submittedBy: this.hydrateMembershipMini(dr.submittedByMembershipId),
      reviewedBy: this.hydrateMembershipMini(dr.reviewedByMembershipId),
      task: {
        ...task,
        project: { id: project.id, name: project.name },
        assignee: this.hydrateMembershipMini(task.assigneeMembershipId),
      },
    };
  }

  taskDelayReason = {
    count: async ({
      where,
    }: {
      where?: { companyId?: string; reviewStatus?: DelayReviewStatus };
    } = {}) => {
      return this.taskDelayReasons.filter(
        (r) =>
          (where?.companyId ? r.companyId === where.companyId : true) &&
          (where?.reviewStatus ? r.reviewStatus === where.reviewStatus : true),
      ).length;
    },
    create: async ({
      data,
    }: {
      data: {
        companyId: string;
        taskId: string;
        submittedByMembershipId: string | null;
        reason: string;
        reviewStatus: DelayReviewStatus;
      };
    }) => {
      const row: TaskDelayReasonRow = {
        id: randomUUID(),
        companyId: data.companyId,
        taskId: data.taskId,
        submittedByMembershipId: data.submittedByMembershipId,
        reason: data.reason,
        reviewStatus: data.reviewStatus,
        reviewedByMembershipId: null,
        reviewedAt: null,
        managerComment: null,
        createdAt: new Date(),
      };
      this.taskDelayReasons.push(row);
      return this.hydrateDelayReason(row);
    },
    findFirst: async ({
      where,
    }: {
      where: { id: string; companyId: string };
    }) => {
      const found = this.taskDelayReasons.find(
        (r) => r.id === where.id && r.companyId === where.companyId,
      );
      return found ? this.hydrateDelayReason(found) : null;
    },
    findMany: async ({
      where,
    }: {
      where: {
        companyId: string;
        reviewStatus?: DelayReviewStatus;
        task?: { projectId?: string };
      };
    }) => {
      const filtered = this.taskDelayReasons.filter((r) => {
        if (r.companyId !== where.companyId) return false;
        if (where.reviewStatus && r.reviewStatus !== where.reviewStatus) return false;
        if (where.task?.projectId) {
          const t = this.tasks.find((x) => x.id === r.taskId);
          if (!t || t.projectId !== where.task.projectId) return false;
        }
        return true;
      });
      return filtered.map((r) => this.hydrateDelayReason(r));
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<TaskDelayReasonRow>;
    }) => {
      const idx = this.taskDelayReasons.findIndex((r) => r.id === where.id);
      if (idx === -1) throw new Error('Delay reason not found');
      this.taskDelayReasons[idx] = { ...this.taskDelayReasons[idx], ...data };
      return this.hydrateDelayReason(this.taskDelayReasons[idx]);
    },
  };

  notification = {
    create: async ({
      data,
    }: {
      data: {
        companyId: string;
        recipientMembershipId: string;
        type: NotificationType;
        entityType: string;
        entityId: string;
        title: string;
        body: string;
        payload?: unknown;
      };
    }) => {
      const row: NotificationRow = {
        id: randomUUID(),
        companyId: data.companyId,
        recipientMembershipId: data.recipientMembershipId,
        type: data.type,
        entityType: data.entityType,
        entityId: data.entityId,
        title: data.title,
        body: data.body,
        payload: data.payload ?? null,
        isRead: false,
        readAt: null,
        createdAt: new Date(),
      };
      this.notifications.push(row);
      return { ...row };
    },
    count: async ({
      where,
    }: {
      where: { companyId: string; recipientMembershipId: string; isRead?: boolean };
    }) => {
      return this.notifications.filter(
        (n) =>
          n.companyId === where.companyId &&
          n.recipientMembershipId === where.recipientMembershipId &&
          (where.isRead !== undefined ? n.isRead === where.isRead : true),
      ).length;
    },
    findFirst: async ({
      where,
    }: {
      where: {
        id?: string;
        companyId: string;
        recipientMembershipId: string;
        type?: NotificationType;
      };
    }) => {
      return (
        this.notifications.find(
          (n) =>
            (where.id ? n.id === where.id : true) &&
            n.companyId === where.companyId &&
            n.recipientMembershipId === where.recipientMembershipId &&
            (where.type ? n.type === where.type : true),
        ) ?? null
      );
    },
    findMany: async ({
      where,
      take,
    }: {
      where: {
        companyId: string;
        recipientMembershipId: string;
        isRead?: boolean;
        OR?: {
          isRead?: boolean;
          readAt?: { gte?: Date } | null;
          createdAt?: { gte?: Date };
        }[];
      };
      take?: number;
    }) => {
      const filtered = this.notifications
        .filter((n) => {
          if (n.companyId !== where.companyId) return false;
          if (n.recipientMembershipId !== where.recipientMembershipId) return false;
          if (where.isRead !== undefined && n.isRead !== where.isRead) return false;
          if (where.OR) {
            const ok = where.OR.some((clause) => {
              if (clause.isRead === false && !n.isRead) return true;
              if (clause.readAt && typeof clause.readAt === 'object' && clause.readAt.gte) {
                return n.readAt !== null && n.readAt >= clause.readAt.gte;
              }
              if (clause.readAt === null && clause.createdAt?.gte) {
                return n.readAt === null && n.createdAt >= clause.createdAt.gte;
              }
              return false;
            });
            if (!ok) return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      return take ? filtered.slice(0, take) : filtered;
    },
    deleteMany: async ({
      where,
    }: {
      where: {
        isRead?: boolean;
        OR?: {
          readAt?: { lt?: Date } | null;
          createdAt?: { lt?: Date };
        }[];
      };
    }) => {
      const before = this.notifications.length;
      this.notifications = this.notifications.filter((n) => {
        if (where.isRead !== undefined && n.isRead !== where.isRead) return true;
        if (where.OR) {
          const expired = where.OR.some((clause) => {
            if (clause.readAt && typeof clause.readAt === 'object' && clause.readAt.lt) {
              return n.readAt !== null && n.readAt < clause.readAt.lt;
            }
            if (clause.readAt === null && clause.createdAt?.lt) {
              return n.readAt === null && n.createdAt < clause.createdAt.lt;
            }
            return false;
          });
          return !expired;
        }
        return false;
      });
      return { count: before - this.notifications.length };
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<NotificationRow> }) => {
      const idx = this.notifications.findIndex((n) => n.id === where.id);
      if (idx === -1) throw new Error('Notification not found');
      this.notifications[idx] = { ...this.notifications[idx], ...data };
      return { ...this.notifications[idx] };
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { companyId: string; recipientMembershipId: string; isRead?: boolean };
      data: Partial<NotificationRow>;
    }) => {
      let count = 0;
      this.notifications = this.notifications.map((n) => {
        if (
          n.companyId === where.companyId &&
          n.recipientMembershipId === where.recipientMembershipId &&
          (where.isRead !== undefined ? n.isRead === where.isRead : true)
        ) {
          count += 1;
          return { ...n, ...data };
        }
        return n;
      });
      return { count };
    },
  };

  taskDependency = {
    findFirst: async ({
      where,
    }: {
      where: { taskId: string; dependsOnTaskId: string };
    }) => {
      return (
        this.taskDependencies.find(
          (d) =>
            d.taskId === where.taskId && d.dependsOnTaskId === where.dependsOnTaskId,
        ) ?? null
      );
    },
    findMany: async ({ where }: { where: { companyId: string } }) => {
      return this.taskDependencies.filter((d) => d.companyId === where.companyId);
    },
    create: async ({
      data,
    }: {
      data: {
        companyId: string;
        taskId: string;
        dependsOnTaskId: string;
        createdByMembershipId: string | null;
      };
    }) => {
      const row = { id: randomUUID(), ...data, createdAt: new Date() };
      this.taskDependencies.push(row);
      return { ...row };
    },
    deleteMany: async ({
      where,
    }: {
      where: { id: string; taskId: string; companyId: string };
    }) => {
      const before = this.taskDependencies.length;
      this.taskDependencies = this.taskDependencies.filter(
        (d) =>
          !(
            d.id === where.id &&
            d.taskId === where.taskId &&
            d.companyId === where.companyId
          ),
      );
      return { count: before - this.taskDependencies.length };
    },
  };

  taskTemplate = {
    findMany: async ({ where }: { where?: { companyId?: string; isActive?: boolean } } = {}) => {
      return this.taskTemplates
        .filter(
          (t) =>
            (where?.companyId ? t.companyId === where.companyId : true) &&
            (where?.isActive !== undefined ? t.isActive === where.isActive : true),
        )
        .map((t) => ({
          ...t,
          project: this.projects.find((p) => p.id === t.projectId) ?? {
            id: t.projectId,
            name: 'Project',
          },
          defaultAssignee: this.hydrateMembershipMini(t.defaultAssigneeMembershipId),
        }));
    },
    findFirst: async ({ where }: { where: { id: string; companyId: string } }) => {
      return (
        this.taskTemplates.find(
          (t) => t.id === where.id && t.companyId === where.companyId,
        ) ?? null
      );
    },
    create: async ({
      data,
    }: {
      data: {
        companyId: string;
        projectId: string;
        createdByMembershipId: string | null;
        defaultAssigneeMembershipId: string | null;
        title: string;
        description: string | null;
        notes: string | null;
        recurrenceFrequency: RecurrenceFrequency;
        dueOffsetDays: number;
        nextRunAt: Date | null;
      };
    }) => {
      const now = new Date();
      const row = {
        id: randomUUID(),
        ...data,
        lastRunAt: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      this.taskTemplates.push(row);
      return {
        ...row,
        project: this.projects.find((p) => p.id === row.projectId) ?? {
          id: row.projectId,
          name: 'Project',
        },
        defaultAssignee: this.hydrateMembershipMini(row.defaultAssigneeMembershipId),
      };
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => {
      const idx = this.taskTemplates.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Template not found');
      this.taskTemplates[idx] = {
        ...this.taskTemplates[idx],
        ...data,
        updatedAt: new Date(),
      };
      const row = this.taskTemplates[idx];
      return {
        ...row,
        project: this.projects.find((p) => p.id === row.projectId) ?? {
          id: row.projectId,
          name: 'Project',
        },
        defaultAssignee: this.hydrateMembershipMini(row.defaultAssigneeMembershipId),
      };
    },
    delete: async ({ where }: { where: { id: string } }) => {
      const idx = this.taskTemplates.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Template not found');
      const [removed] = this.taskTemplates.splice(idx, 1);
      return removed;
    },
  };

  taskAttachment = {
    create: async ({
      data,
    }: {
      data: {
        companyId: string;
        taskId: string;
        commentId: string | null;
        uploadedByMembershipId: string | null;
        fileName: string;
        mimeType: string;
        sizeBytes: number;
        storageKey: string;
        url: string | null;
        status: AttachmentStatus;
      };
    }) => {
      const row = { id: randomUUID(), ...data, createdAt: new Date() };
      this.taskAttachments.push(row);
      return { ...row };
    },
    findFirst: async ({
      where,
    }: {
      where: { id: string; taskId: string; companyId: string };
    }) => {
      return (
        this.taskAttachments.find(
          (a) =>
            a.id === where.id &&
            a.taskId === where.taskId &&
            a.companyId === where.companyId,
        ) ?? null
      );
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: { status?: AttachmentStatus; url?: string };
    }) => {
      const idx = this.taskAttachments.findIndex((a) => a.id === where.id);
      if (idx === -1) throw new Error('Attachment not found');
      this.taskAttachments[idx] = { ...this.taskAttachments[idx], ...data };
      return { ...this.taskAttachments[idx] };
    },
    deleteMany: async ({
      where,
    }: {
      where: { id: string; taskId: string; companyId: string };
    }) => {
      const before = this.taskAttachments.length;
      this.taskAttachments = this.taskAttachments.filter(
        (a) =>
          !(
            a.id === where.id &&
            a.taskId === where.taskId &&
            a.companyId === where.companyId
          ),
      );
      return { count: before - this.taskAttachments.length };
    },
  };
}
