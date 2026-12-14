'use client';

import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { CrmAccessGate } from '@/components/crm/crm-access-gate';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import { hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import type { CrmReportsResponse } from '@/types/api';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

export default function CrmReportsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const canView = hasCrmPermission(user, 'report.view');

  const [data, setData] = React.useState<CrmReportsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!companyId || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<CrmReportsResponse>(`/companies/${companyId}/crm/reports`)
      .then(setData)
      .catch((err) =>
        toast.error(err instanceof Error ? err.message : 'Failed to load reports'),
      )
      .finally(() => setLoading(false));
  }, [companyId, canView]);

  if (!canView) {
    return <CrmAccessGate moduleName="CRM Reports" />;
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div>
        <h1 className="text-[15px] font-semibold tracking-tight">CRM Reports</h1>
        <p className="text-[11px] text-muted-foreground">
          Pipeline funnel, source attribution, owner performance, and event conversion metrics.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Pipeline Funnel &amp; Value</CardTitle>
                <CardDescription>Deal count by stage</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.pipeline ?? []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Leads" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Lead Source Attribution</CardTitle>
                <CardDescription>Leads captured per acquisition channel</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.sources ?? []}
                      dataKey="count"
                      nameKey="source"
                      outerRadius={80}
                      label
                    >
                      {(data?.sources ?? []).map((_, index) => (
                        <Cell
                          key={index}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Team / Owner Performance</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Owner</TableHead>
                    <TableHead>Total Leads</TableHead>
                    <TableHead>Won</TableHead>
                    <TableHead>Win Rate</TableHead>
                    <TableHead className="text-right">Pipeline Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.teamPerformance ?? []).map((row) => (
                    <TableRow key={row.ownerMembershipId}>
                      <TableCell className="font-medium">{row.ownerName}</TableCell>
                      <TableCell>{row.total}</TableCell>
                      <TableCell>{row.won}</TableCell>
                      <TableCell>
                        {row.total > 0
                          ? `${((row.won / row.total) * 100).toFixed(1)}%`
                          : '0%'}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {row.value.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Event Conversion Metrics</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Attendees</TableHead>
                    <TableHead>Leads Captured</TableHead>
                    <TableHead>Finalized</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.eventConversion ?? []).map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="font-medium">{ev.name}</TableCell>
                      <TableCell>{ev.status}</TableCell>
                      <TableCell>{ev.attendees}</TableCell>
                      <TableCell>{ev.leadsCaptured}</TableCell>
                      <TableCell>{ev.finalizedCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
