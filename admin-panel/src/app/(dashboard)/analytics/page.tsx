'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Clock,
  Download,
  Eye,
  OctagonAlert,
  Printer,
  Settings2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { API_BASE_URL, apiRequest } from '@/lib/api-client';
import { authStorage } from '@/lib/auth-storage';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  EmployeePerformanceResponse,
  LeaderboardResponse,
  OverdueEmployeeReport,
  OverduePendingResponse,
  Project,
} from '@/types/api';

const ALL_VALUE = '__all__';
type PresetRange = 'all' | '30d' | 'quarter' | 'year' | 'custom';
type AnalyticsTab = 'leaderboard' | 'performance' | 'overdue';

function computePresetDates(preset: PresetRange): { from?: string; to?: string } {
  if (preset === 'all' || preset === 'custom') return {};
  const now = new Date();
  const days = preset === '30d' ? 30 : preset === 'quarter' ? 90 : 365;
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return {
    from: from.toISOString(),
    to: now.toISOString(),
  };
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';
  const canViewAnalytics =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';

  const [projects, setProjects] = React.useState<Project[]>([]);
  const [projectId, setProjectId] = React.useState<string>(ALL_VALUE);
  const [preset, setPreset] = React.useState<PresetRange>('all');
  const [customFrom, setCustomFrom] = React.useState('');
  const [customTo, setCustomTo] = React.useState('');
  const [tab, setTab] = React.useState<AnalyticsTab>('leaderboard');

  const [loading, setLoading] = React.useState(true);
  const [overdue, setOverdue] = React.useState<OverduePendingResponse | null>(null);
  const [performance, setPerformance] =
    React.useState<EmployeePerformanceResponse | null>(null);
  const [leaderboard, setLeaderboard] = React.useState<LeaderboardResponse | null>(null);
  const [drilldown, setDrilldown] = React.useState<OverdueEmployeeReport | null>(null);
  const [exportingCsv, setExportingCsv] = React.useState(false);

  React.useEffect(() => {
    if (!companyId || !canViewAnalytics) return;
    apiRequest<Project[]>(`/companies/${companyId}/projects`, { silentLoader: true })
      .then(setProjects)
      .catch(() => {});
  }, [companyId, canViewAnalytics]);

  const loadAnalytics = React.useCallback(async () => {
    if (!companyId || !canViewAnalytics) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (projectId !== ALL_VALUE) params.set('projectId', projectId);

      if (preset === 'custom') {
        if (customFrom) params.set('from', new Date(`${customFrom}T00:00:00.000Z`).toISOString());
        if (customTo) params.set('to', new Date(`${customTo}T23:59:59.000Z`).toISOString());
      } else {
        const range = computePresetDates(preset);
        if (range.from) params.set('from', range.from);
        if (range.to) params.set('to', range.to);
      }

      const qs = params.toString() ? `?${params.toString()}` : '';
      const [overdueRes, perfRes, lbRes] = await Promise.all([
        apiRequest<OverduePendingResponse>(
          `/companies/${companyId}/analytics/overdue-pending${qs}`,
        ),
        apiRequest<EmployeePerformanceResponse>(
          `/companies/${companyId}/analytics/performance${qs}`,
        ),
        apiRequest<LeaderboardResponse>(
          `/companies/${companyId}/analytics/leaderboard${qs}`,
        ),
      ]);

      setOverdue(overdueRes);
      setPerformance(perfRes);
      setLeaderboard(lbRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [companyId, canViewAnalytics, projectId, preset, customFrom, customTo]);

  React.useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  async function handleExportCsv() {
    if (!companyId) return;
    setExportingCsv(true);
    try {
      const params = new URLSearchParams();
      if (projectId !== ALL_VALUE) params.set('projectId', projectId);
      if (preset === 'custom') {
        if (customFrom) params.set('from', new Date(`${customFrom}T00:00:00.000Z`).toISOString());
        if (customTo) params.set('to', new Date(`${customTo}T23:59:59.000Z`).toISOString());
      } else {
        const range = computePresetDates(preset);
        if (range.from) params.set('from', range.from);
        if (range.to) params.set('to', range.to);
      }
      const qs = params.toString() ? `?${params.toString()}` : '';
      const token = authStorage.getAccessToken();
      const res = await fetch(
        `${API_BASE_URL}/companies/${companyId}/analytics/export${qs}`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'x-company-id': companyId,
          },
        },
      );
      if (!res.ok) throw new Error('Failed to export analytics CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `analytics-${companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Analytics CSV downloaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExportingCsv(false);
    }
  }

  if (!canViewAnalytics) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Admin Access Restricted</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Delivery analytics and employee rankings are restricted to Super Admins and Company
          Admins (FAQ #4).
        </CardContent>
      </Card>
    );
  }

  const meta = leaderboard?.settings ?? performance?.settings;

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Analytics &amp; Employee Ranking
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Delivery timeliness, overdue reports, and blocked-work attribution for{' '}
            <strong>{companyName}</strong> (based on immutable original deadlines).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 print:hidden">
          <Button
            size="sm"
            variant="outline"
            disabled={exportingCsv || !companyId}
            onClick={() => void handleExportCsv()}
          >
            <Download className="size-3" />
            {exportingCsv ? 'Exporting...' : 'Export CSV'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
          >
            <Printer className="size-3" />
            Print / PDF
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/company-settings">
              <Settings2 className="size-3" />
              Configure Weights
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <div className="flex w-full flex-wrap items-center gap-1.5">
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="All Projects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>All Projects</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="inline-flex max-w-full flex-wrap rounded-[var(--ds-radius)] border border-border bg-background p-0.5">
              {(
                [
                  ['all', 'All Time'],
                  ['30d', '30 Days'],
                  ['quarter', 'Quarter'],
                  ['year', 'Year'],
                  ['custom', 'Custom'],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  size="sm"
                  variant={preset === key ? 'default' : 'ghost'}
                  onClick={() => setPreset(key)}
                >
                  {label}
                </Button>
              ))}
            </div>

            {preset === 'custom' && (
              <div className="flex w-full items-center gap-1.5 sm:w-auto">
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="min-w-0 flex-1 sm:w-[135px] sm:flex-none"
                />
                <span className="shrink-0 text-[11px] text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="min-w-0 flex-1 sm:w-[135px] sm:flex-none"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['leaderboard', 'Leaderboard'],
                ['performance', 'Performance %'],
                ['overdue', 'Overdue Pending'],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                size="sm"
                variant={tab === key ? 'default' : 'outline'}
                onClick={() => setTab(key)}
              >
                {label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Overdue Pending Tasks</CardDescription>
            <CardTitle
              className={cn(
                'text-base',
                (overdue?.totalOverdueTasks ?? 0) > 0 && 'text-red-600',
              )}
            >
              {overdue?.totalOverdueTasks ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            Across {overdue?.employeesWithOverdue ?? 0} employee(s)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Ranked Employees</CardDescription>
            <CardTitle className="text-base">
              {leaderboard?.ranked.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            Min {meta?.minTasksForRanking ?? 5} evaluated tasks required
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Early Threshold</CardDescription>
            <CardTitle className="text-base">
              {meta?.earlyCompletionHours ?? 24}h before due
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            Extensions keep delayed flag
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Active Score Weights</CardDescription>
            <CardTitle className="font-mono text-xs">
              +{meta?.weightBeforeTime ?? 1} / +{meta?.weightOnTime ?? 0.7} / -
              {meta?.weightDelayed ?? 1}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            Early / On-Time / Delayed
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : tab === 'leaderboard' ? (
        <div className="space-y-3">
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-1.5">
                <Award className="size-3.5 text-primary" />
                Overall Employee Ranking
              </CardTitle>
              <CardDescription>
                Sorted by Timeliness Score, then completed tasks, then fewest currently overdue.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {(leaderboard?.ranked.length ?? 0) === 0 ? (
                <div className="flex flex-col items-center gap-1 py-8 text-center">
                  <BarChart3 className="size-5 text-muted-foreground" />
                  <p className="text-xs font-medium">
                    No employees meet the {meta?.minTasksForRanking ?? 5}-task ranking minimum yet
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Employees below the minimum threshold are listed below.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rank</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Before Time</TableHead>
                      <TableHead>On Time</TableHead>
                      <TableHead>Delayed</TableHead>
                      <TableHead>Tasks (Done / Overdue)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaderboard!.ranked.map((entry) => (
                      <TableRow key={entry.employee.membershipId}>
                        <TableCell>
                          <Badge variant={entry.rank === 1 ? 'default' : 'secondary'}>
                            #{entry.rank}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{entry.employee.fullName}</span>
                            <span className="text-[10px] text-muted-foreground">
                              {entry.employee.designation ?? entry.employee.email}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono font-semibold text-primary">
                          {entry.timelinessScore.toFixed(1)}
                        </TableCell>
                        <TableCell className="text-emerald-700">
                          {entry.pctBeforeTime}%
                        </TableCell>
                        <TableCell className="text-primary">{entry.pctOnTime}%</TableCell>
                        <TableCell className="text-red-600">{entry.pctDelayed}%</TableCell>
                        <TableCell className="text-muted-foreground">
                          {entry.totalTasks} ({entry.completedCount} done ·{' '}
                          {entry.currentlyOverdueCount} overdue)
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {(leaderboard?.unranked.length ?? 0) > 0 && (
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Below Minimum Task Threshold (&lt; {meta?.minTasksForRanking})</CardTitle>
                <CardDescription>
                  Tracked for visibility until they reach the minimum task count for ranking.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Evaluated Tasks</TableHead>
                      <TableHead>Score Preview</TableHead>
                      <TableHead>Before / On-Time / Delayed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaderboard!.unranked.map((entry) => (
                      <TableRow key={entry.employee.membershipId}>
                        <TableCell className="font-medium">
                          {entry.employee.fullName}
                        </TableCell>
                        <TableCell>{entry.totalTasks}</TableCell>
                        <TableCell className="font-mono">
                          {entry.timelinessScore.toFixed(1)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {entry.pctBeforeTime}% / {entry.pctOnTime}% / {entry.pctDelayed}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      ) : tab === 'performance' ? (
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle>Employee Performance Breakdown</CardTitle>
            <CardDescription>
              Early vs On-Time vs Delayed percentages (always add up to 100%) with blocked-time
              attribution.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead className="min-w-[200px]">Delivery Distribution</TableHead>
                  <TableHead>Before / On / Delayed</TableHead>
                  <TableHead>Blocked Context</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {performance?.employees.map((item) => (
                  <TableRow key={item.employee.membershipId}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{item.employee.fullName}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {item.employee.designation ?? item.employee.email}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{item.totalTasks}</TableCell>
                    <TableCell>
                      {item.totalTasks === 0 ? (
                        <span className="text-[11px] text-muted-foreground">No tasks yet</span>
                      ) : (
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            style={{ width: `${item.pctBeforeTime}%` }}
                            className="bg-emerald-500"
                            title={`Before Time: ${item.pctBeforeTime}%`}
                          />
                          <div
                            style={{ width: `${item.pctOnTime}%` }}
                            className="bg-primary"
                            title={`On Time: ${item.pctOnTime}%`}
                          />
                          <div
                            style={{ width: `${item.pctDelayed}%` }}
                            className="bg-red-500"
                            title={`Delayed: ${item.pctDelayed}%`}
                          />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-[11px]">
                      <span className="text-emerald-700">{item.pctBeforeTime}%</span> /{' '}
                      <span className="text-primary">{item.pctOnTime}%</span> /{' '}
                      <span className="text-red-600">{item.pctDelayed}%</span>
                    </TableCell>
                    <TableCell>
                      {item.totalBlockedHours > 0 || item.delayedWithBlockCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                          <OctagonAlert className="size-3" />
                          {item.delayedWithBlockCount} delayed w/ block ·{' '}
                          {item.totalBlockedHours}h blocked
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">None</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-1.5">
              <AlertTriangle className="size-3.5 text-red-600" />
              Overdue Pending Tasks Report
            </CardTitle>
            <CardDescription>
              Employees with pending tasks past their original deadline (highest overdue count
              first).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {(overdue?.employees.length ?? 0) === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No overdue pending tasks found for the selected filter.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Overdue Count</TableHead>
                    <TableHead>Oldest Overdue Task</TableHead>
                    <TableHead>Avg Days Overdue</TableHead>
                    <TableHead className="text-right">Drill-Down</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overdue!.employees.map((row) => (
                    <TableRow key={row.employee.membershipId}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{row.employee.fullName}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {row.employee.designation ?? row.employee.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="destructive">{row.overdueCount}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{row.oldestOverdueTask.title}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {row.oldestOverdueTask.projectName} · Orig{' '}
                            {formatDate(row.oldestOverdueTask.originalDeadline)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium text-red-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          {row.averageDaysOverdue}d
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDrilldown(row)}
                        >
                          <Eye className="size-3" />
                          View Tasks ({row.tasks.length})
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Overdue Tasks Click-Through Modal */}
      <Dialog
        open={Boolean(drilldown)}
        onOpenChange={(open) => !open && setDrilldown(null)}
      >
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>
              Overdue Pending Tasks — {drilldown?.employee.fullName}
            </DialogTitle>
            <DialogDescription>
              {drilldown?.overdueCount} overdue pending task(s) (original deadlines).
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 overflow-y-auto rounded-[var(--ds-radius)] border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Original Due</TableHead>
                  <TableHead>Overdue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drilldown?.tasks.map((t) => (
                  <TableRow key={t.taskId}>
                    <TableCell className="font-medium">
                      {t.title}
                      {t.isBlocked && (
                        <Badge variant="destructive" className="ml-1.5">
                          Blocked
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t.projectName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(t.originalDeadline)}
                    </TableCell>
                    <TableCell className="font-medium text-red-600">
                      {t.daysOverdue}d
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
