import { Injectable } from '@nestjs/common';
import { LeadStatus, Prisma, RecordStatus, TaskStatus } from '@prisma/client';
import { CrmPermission } from '../common/constants/crm-permissions.constants';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CrmReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getLeadScopeWhere(
    companyId: string,
    tenant: TenantContext,
  ): Promise<Prisma.LeadWhereInput> {
    if (
      tenant.isSuperAdminOverride ||
      tenant.crmPermissions.includes(CrmPermission.REPORT_VIEW_ALL) ||
      tenant.crmPermissions.includes(CrmPermission.LEAD_VIEW_ALL)
    ) {
      return { companyId, isArchived: false };
    }

    if (!tenant.membershipId) {
      return { companyId, id: '__none__' };
    }

    const directReports = await this.prisma.companyMembership.findMany({
      where: {
        companyId,
        managerMembershipId: tenant.membershipId,
        status: RecordStatus.ACTIVE,
      },
      select: { id: true },
    });
    const visibleIds = [tenant.membershipId, ...directReports.map((r) => r.id)];

    return {
      companyId,
      isArchived: false,
      OR: [
        { ownerMembershipId: { in: visibleIds } },
        { coAssignees: { some: { membershipId: { in: visibleIds } } } },
      ],
    };
  }

  async getDashboardKpis(companyId: string, tenant: TenantContext) {
    const scopeWhere = await this.getLeadScopeWhere(companyId, tenant);
    const leads = await this.prisma.lead.findMany({
      where: scopeWhere,
      select: { id: true, status: true, value: true },
    });

    const totalLeads = leads.length;
    const wonLeads = leads.filter((l) => l.status === LeadStatus.WON).length;
    const pipelineValue = leads
      .filter((l) => l.status !== LeadStatus.LOST && l.status !== LeadStatus.ARCHIVED)
      .reduce((sum, l) => sum + (l.value !== null ? Number(l.value) : 0), 0);
    const wonValue = leads
      .filter((l) => l.status === LeadStatus.WON)
      .reduce((sum, l) => sum + (l.value !== null ? Number(l.value) : 0), 0);
    const conversionRate =
      totalLeads > 0 ? Number(((wonLeads / totalLeads) * 100).toFixed(1)) : 0;

    const activeLeadTasks = await this.prisma.task.count({
      where: {
        companyId,
        leadId: { in: leads.map((l) => l.id) },
        status: { not: TaskStatus.COMPLETED },
      },
    });

    const settings = await this.prisma.companySettings.findUnique({
      where: { companyId },
      select: { currency: true },
    });

    return {
      totalLeads,
      wonLeads,
      pipelineValue,
      wonValue,
      conversionRate,
      activeLeadTasks,
      currency: settings?.currency ?? 'INR',
    };
  }

  async getDashboardTrend(
    companyId: string,
    tenant: TenantContext,
    range: '7d' | '30d' | '90d' = '30d',
  ) {
    const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const scopeWhere = await this.getLeadScopeWhere(companyId, tenant);

    const leads = await this.prisma.lead.findMany({
      where: { ...scopeWhere, createdAt: { gte: since } },
      select: { createdAt: true, status: true, value: true },
      orderBy: { createdAt: 'asc' },
    });

    const buckets = new Map<
      string,
      { date: string; created: number; won: number; value: number }
    >();
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      buckets.set(key, { date: key, created: 0, won: 0, value: 0 });
    }

    for (const lead of leads) {
      const key = lead.createdAt.toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.created += 1;
        if (lead.status === LeadStatus.WON) bucket.won += 1;
        bucket.value += lead.value !== null ? Number(lead.value) : 0;
      }
    }

    return Array.from(buckets.values());
  }

  async getDashboardActivity(companyId: string, tenant: TenantContext) {
    const scopeWhere = await this.getLeadScopeWhere(companyId, tenant);
    const leads = await this.prisma.lead.findMany({
      where: scopeWhere,
      select: { id: true },
    });

    return this.prisma.leadActivity.findMany({
      where: { leadId: { in: leads.map((l) => l.id) } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        lead: { select: { id: true, name: true, companyName: true, status: true } },
      },
    });
  }

  async getReports(companyId: string, tenant: TenantContext) {
    const scopeWhere = await this.getLeadScopeWhere(companyId, tenant);
    const leads = await this.prisma.lead.findMany({
      where: scopeWhere,
      include: {
        owner: {
          select: {
            id: true,
            user: { select: { fullName: true, email: true } },
          },
        },
      },
    });

    const stageMap = new Map<string, { status: string; count: number; value: number }>();
    const sourceMap = new Map<string, { source: string; count: number; won: number; value: number }>();
    const ownerMap = new Map<
      string,
      { ownerMembershipId: string; ownerName: string; total: number; won: number; value: number }
    >();

    for (const lead of leads) {
      const val = lead.value !== null ? Number(lead.value) : 0;

      const stage = stageMap.get(lead.status) ?? { status: lead.status, count: 0, value: 0 };
      stage.count += 1;
      stage.value += val;
      stageMap.set(lead.status, stage);

      const src = sourceMap.get(lead.source) ?? {
        source: lead.source,
        count: 0,
        won: 0,
        value: 0,
      };
      src.count += 1;
      if (lead.status === LeadStatus.WON) src.won += 1;
      src.value += val;
      sourceMap.set(lead.source, src);

      const ownerKey = lead.ownerMembershipId ?? 'unassigned';
      const ownerName = lead.owner?.user.fullName ?? 'Unassigned';
      const ownerEntry = ownerMap.get(ownerKey) ?? {
        ownerMembershipId: ownerKey,
        ownerName,
        total: 0,
        won: 0,
        value: 0,
      };
      ownerEntry.total += 1;
      if (lead.status === LeadStatus.WON) ownerEntry.won += 1;
      ownerEntry.value += val;
      ownerMap.set(ownerKey, ownerEntry);
    }

    const events = await this.prisma.event.findMany({
      where: { companyId },
      include: { _count: { select: { leads: true } } },
      orderBy: { startsAt: 'desc' },
      take: 15,
    });

    return {
      pipeline: Array.from(stageMap.values()),
      sources: Array.from(sourceMap.values()),
      teamPerformance: Array.from(ownerMap.values()).sort((a, b) => b.value - a.value),
      eventConversion: events.map((e) => ({
        id: e.id,
        name: e.name,
        status: e.status,
        attendees: e.attendees,
        leadsCaptured: e._count.leads,
        interestedCount: e.interestedCount,
        finalizedCount: e.finalizedCount,
      })),
    };
  }

  async globalSearch(companyId: string, tenant: TenantContext, queryText: string) {
    const q = queryText.trim();
    if (!q) {
      return { leads: [], tasks: [], users: [] };
    }

    const canSearchLeads =
      tenant.isSuperAdminOverride ||
      tenant.crmPermissions.includes(CrmPermission.LEAD_VIEW);

    const leadPromise = canSearchLeads
      ? this.getLeadScopeWhere(companyId, tenant).then((scopeWhere) =>
          this.prisma.lead.findMany({
            where: {
              AND: [
                scopeWhere,
                {
                  OR: [
                    { name: { contains: q, mode: 'insensitive' } },
                    { email: { contains: q, mode: 'insensitive' } },
                    { companyName: { contains: q, mode: 'insensitive' } },
                  ],
                },
              ],
            },
            take: 6,
            select: {
              id: true,
              name: true,
              companyName: true,
              status: true,
              value: true,
              currency: true,
            },
          }),
        )
      : Promise.resolve([]);

    const tasksPromise = this.prisma.task.findMany({
      where: {
        companyId,
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 6,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        project: { select: { name: true } },
      },
    });

    const usersPromise = this.prisma.companyMembership.findMany({
      where: {
        companyId,
        status: RecordStatus.ACTIVE,
        user: {
          OR: [
            { fullName: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
      },
      take: 6,
      select: {
        id: true,
        role: true,
        designation: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    const [leads, tasks, users] = await Promise.all([
      leadPromise,
      tasksPromise,
      usersPromise,
    ]);

    return {
      leads: leads.map((l) => ({
        ...l,
        value: l.value !== null ? Number(l.value) : null,
      })),
      tasks,
      users,
    };
  }
}
