'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { CrmAccessGate } from '@/components/crm/crm-access-gate';
import { LeadStatusBadge } from '@/components/leads/lead-status-badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatCard,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api-client';
import { hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import type {
  CrmDashboardKpis,
  CrmReportsResponse,
  CrmTrendPoint,
  LeadStatus,
} from '@/types/api';

interface ActivityFeedItem {
  id: string;
  actorName: string;
  type: string;
  message: string;
  createdAt: string;
  lead: {
    id: string;
    name: string;
    companyName: string | null;
    status: LeadStatus;
  };
}

export default function LeadDashboardPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const canView = hasCrmPermission(user, 'report.view');

  const [range, setRange] = React.useState<'7d' | '30d' | '90d'>('30d');
  const [loading, setLoading] = React.useState(true);
  const [kpis, setKpis] = React.useState<CrmDashboardKpis | null>(null);
  const [trend, setTrend] = React.useState<CrmTrendPoint[]>([]);
  const [pipeline, setPipeline] = React.useState<CrmReportsResponse['pipeline']>([]);
  const [activity, setActivity] = React.useState<ActivityFeedItem[]>([]);

  const loadData = React.useCallback(async () => {
    if (!companyId || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [kpisRes, trendRes, reportsRes, activityRes] = await Promise.all([
        apiRequest<CrmDashboardKpis>(`/companies/${companyId}/crm/dashboard/kpis`),
        apiRequest<CrmTrendPoint[]>(
          `/companies/${companyId}/crm/dashboard/trend?range=${range}`,
        ),
        apiRequest<CrmReportsResponse>(`/companies/${companyId}/crm/reports`),
        apiRequest<ActivityFeedItem[]>(
          `/companies/${companyId}/crm/dashboard/activity`,
        ),
      ]);
      setKpis(kpisRes);
      setTrend(trendRes);
      setPipeline(reportsRes.pipeline);
      setActivity(activityRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load Lead Dashboard');
    } finally {
      setLoading(false);
    }
  }, [companyId, canView, range]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!canView) {
    return <CrmAccessGate moduleName="Lead Dashboard" />;
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight">Lead Dashboard</h1>
          <p className="text-[11px] text-muted-foreground">
            Pipeline KPIs, conversion trends, and recent CRM activity in{' '}
            {user?.activeCompany?.companyName ?? 'workspace'}.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {(['7d', '30d', '90d'] as const).map((r) => (
            <Button
              key={r}
              size="sm"
              variant={range === r ? 'default' : 'outline'}
              onClick={() => setRange(r)}
            >
              {r}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Leads"
            value={kpis?.totalLeads ?? 0}
            hint={`${kpis?.activeLeadTasks ?? 0} active linked tasks`}
            icon={Briefcase}
          />
          <StatCard
            label="Won Leads"
            value={kpis?.wonLeads ?? 0}
            hint={`${kpis?.conversionRate ?? 0}% conversion rate`}
            icon={CheckCircle2}
          />
          <StatCard
            label="Pipeline Value"
            value={`${kpis?.currency ?? 'INR'} ${(kpis?.pipelineValue ?? 0).toLocaleString()}`}
            hint="Open + Won active pipeline"
            icon={IndianRupee}
          />
          <StatCard
            label="Won Revenue"
            value={`${kpis?.currency ?? 'INR'} ${(kpis?.wonValue ?? 0).toLocaleString()}`}
            hint="Closed won deal value"
            icon={TrendingUp}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Lead Creation &amp; Win Trend ({range})</CardTitle>
            <CardDescription>Daily leads created vs closed won</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#2563eb"
                  fill="#2563eb"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="won"
                  name="Won"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Pipeline Stage Breakdown</CardTitle>
            <CardDescription>Lead volume across stages</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipeline}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Leads" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Activity className="size-4 text-primary" />
            Recent CRM Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No lead activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {activity.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium">{item.actorName}</span>{' '}
                    <span className="text-muted-foreground">{item.message}</span>{' '}
                    <Link
                      href={`/leads/${item.lead.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      ({item.lead.name})
                    </Link>
                  </div>
                  <div className="flex items-center gap-2">
                    <LeadStatusBadge status={item.lead.status} />
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
