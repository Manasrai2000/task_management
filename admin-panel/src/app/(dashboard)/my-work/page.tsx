'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  OctagonAlert,
  Unlock,
  UserCheck,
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
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  MeDashboardResponse,
  Project,
  TaskStatus,
} from '@/types/api';

const ALL_VALUE = '__all__';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusBadgeVariant(status: TaskStatus) {
  switch (status) {
    case 'COMPLETED':
      return 'success';
    case 'DELAYED':
      return 'destructive';
    case 'IN_PROGRESS':
      return 'default';
    default:
      return 'secondary';
  }
}

export default function MyWorkPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';
  const browserTz = React.useMemo(
    () =>
      user?.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      'Asia/Kolkata',
    [user?.timezone],
  );

  const [projects, setProjects] = React.useState<Project[]>([]);
  const [data, setData] = React.useState<MeDashboardResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [projectId, setProjectId] = React.useState<string>(ALL_VALUE);
  const [status, setStatus] = React.useState<string>(ALL_VALUE);
  const [dueFrom, setDueFrom] = React.useState('');
  const [dueTo, setDueTo] = React.useState('');
  const [upcomingTab, setUpcomingTab] = React.useState<'today' | 'thisWeek' | 'later'>(
    'today',
  );

  React.useEffect(() => {
    if (!companyId) return;
    apiRequest<Project[]>(`/companies/${companyId}/projects`, { silentLoader: true })
      .then(setProjects)
      .catch(() => {});
  }, [companyId]);

  const loadDashboard = React.useCallback(async () => {
    if (!companyId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('tz', browserTz);
      if (projectId !== ALL_VALUE) params.set('projectId', projectId);
      if (status !== ALL_VALUE) params.set('status', status);
      if (dueFrom) params.set('dueFrom', new Date(`${dueFrom}T00:00:00.000Z`).toISOString());
      if (dueTo) params.set('dueTo', new Date(`${dueTo}T23:59:59.000Z`).toISOString());

      const res = await apiRequest<MeDashboardResponse>(
        `/companies/${companyId}/me/dashboard?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load personal dashboard');
    } finally {
      setLoading(false);
    }
  }, [companyId, browserTz, projectId, status, dueFrom, dueTo]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleComplete(taskId: string) {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/tasks/${taskId}/complete`, {
        method: 'POST',
      });
      toast.success('Task completed');
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to complete task');
    }
  }

  async function handleResolveBlocker(taskId: string) {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/tasks/${taskId}/unblock`, {
        method: 'POST',
      });
      toast.success('Blocker resolved');
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to resolve blocker');
    }
  }

  const summary = data?.summary ?? {
    myTotal: 0,
    overdueCount: 0,
    dueTodayCount: 0,
    dueThisWeekCount: 0,
    blockingOthersCount: 0,
    myBlockedCount: 0,
  };

  const upcomingList =
    upcomingTab === 'today'
      ? data?.upcomingDeadlines.today ?? []
      : upcomingTab === 'thisWeek'
        ? data?.upcomingDeadlines.thisWeek ?? []
        : data?.upcomingDeadlines.later ?? [];

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            My Work Dashboard
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Personal tasks, upcoming deadlines, and blockers in <strong>{companyName}</strong>{' '}
            ({data?.timezone ?? browserTz}).
          </p>
        </div>

        <Button asChild variant="outline">
          <Link href="/calendar">
            <CalendarDays className="size-3.5" />
            Open Calendar
          </Link>
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>My Tasks</CardDescription>
            <CardTitle className="text-base">{summary.myTotal}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Overdue</CardDescription>
            <CardTitle
              className={cn('text-base', summary.overdueCount > 0 && 'text-red-600')}
            >
              {summary.overdueCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Due Today</CardDescription>
            <CardTitle className="text-base text-primary">{summary.dueTodayCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>This Week</CardDescription>
            <CardTitle className="text-base">{summary.dueThisWeekCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Blocking Others</CardDescription>
            <CardTitle
              className={cn(
                'text-base',
                summary.blockingOthersCount > 0 && 'text-amber-600',
              )}
            >
              {summary.blockingOthersCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>My Blocked</CardDescription>
            <CardTitle className="text-base">{summary.myBlockedCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 pt-2.5">
          <Select value={projectId} onValueChange={setProjectId}>
            <SelectTrigger className="w-full sm:w-[175px]">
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

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-[145px]">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All Statuses</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="DELAYED">Delayed</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex w-full items-center gap-1.5 sm:w-auto">
            <Input
              type="date"
              value={dueFrom}
              onChange={(e) => setDueFrom(e.target.value)}
              className="min-w-0 flex-1 sm:w-[135px] sm:flex-none"
              aria-label="Due from"
            />
            <span className="shrink-0 text-[11px] text-muted-foreground">to</span>
            <Input
              type="date"
              value={dueTo}
              onChange={(e) => setDueTo(e.target.value)}
              className="min-w-0 flex-1 sm:w-[135px] sm:flex-none"
              aria-label="Due to"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-[var(--ds-gap-section)]">
          {/* Overdue / Delayed Highlighted Top */}
          {(data?.overdueTasks.length ?? 0) > 0 && (
            <Card className="border-red-200 bg-red-50/40">
              <CardHeader className="border-b border-red-200/80">
                <CardTitle className="flex items-center gap-1.5 text-red-700">
                  <AlertTriangle className="size-3.5" />
                  Overdue / Delayed Tasks ({data!.overdueTasks.length})
                </CardTitle>
                <CardDescription>
                  Tasks past their original deadline that still need completion.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-red-200/70 md:hidden">
                  {data!.overdueTasks.map((t) => (
                    <div key={t.id} className="space-y-1.5 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">{t.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {t.project.name} · Due {formatDateTime(t.originalDeadline)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge variant="destructive">DELAYED</Badge>
                          {t.isBlocked && <Badge variant="warning">Blocked</Badge>}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => void handleComplete(t.id)}
                      >
                        <CheckCircle2 className="size-3" />
                        Mark Completed
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block">
                  <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>Original Due</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.overdueTasks.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.title}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {t.project.name}
                        </TableCell>
                        <TableCell className="text-red-700">
                          {formatDateTime(t.originalDeadline)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge variant="destructive">DELAYED</Badge>
                            {t.isBlocked && <Badge variant="warning">Blocked</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleComplete(t.id)}
                          >
                            <CheckCircle2 className="size-3" />
                            Complete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Blocking Others & My Blocked Tasks */}
          <div className="grid gap-[var(--ds-gap-section)] lg:grid-cols-2">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle className="flex items-center gap-1.5">
                  <OctagonAlert className="size-3.5 text-amber-600" />
                  Blocking Others ({data?.blockingOthers.length ?? 0})
                </CardTitle>
                <CardDescription>
                  Teammates waiting on you to unblock their tasks (Sec 6.2).
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {(data?.blockingOthers.length ?? 0) === 0 ? (
                  <p className="px-3.5 py-6 text-center text-xs text-muted-foreground">
                    No teammates are currently blocked on you.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Task &amp; Waiting</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data!.blockingOthers.map((b) => (
                        <TableRow key={b.blockId}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium">{b.taskTitle}</span>
                              <span className="text-[10px] text-muted-foreground">
                                {b.waitingUser?.fullName ?? 'Teammate'} · {b.project.name}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-amber-800">{b.reason}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleResolveBlocker(b.taskId)}
                            >
                              <Unlock className="size-3" />
                              Resolve
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>My Blocked Tasks ({data?.myBlockedTasks.length ?? 0})</CardTitle>
                <CardDescription>
                  Your own tasks currently flagged as blocked on dependencies.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {(data?.myBlockedTasks.length ?? 0) === 0 ? (
                  <p className="px-3.5 py-6 text-center text-xs text-muted-foreground">
                    None of your tasks are currently blocked.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Task</TableHead>
                        <TableHead>Waiting On</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data!.myBlockedTasks.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium">{t.title}</span>
                              <span className="text-[10px] text-muted-foreground">
                                {t.activeBlockReason ?? 'Blocked'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {t.blockingUser?.fullName ?? 'Member'}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleResolveBlocker(t.id)}
                            >
                              <Unlock className="size-3" />
                              Unblock
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Upcoming Deadlines */}
          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Upcoming Deadlines</CardTitle>
                  <CardDescription>
                    Grouped by Today, This Week, and Later in {data?.timezone ?? browserTz}.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    size="sm"
                    variant={upcomingTab === 'today' ? 'default' : 'outline'}
                    onClick={() => setUpcomingTab('today')}
                  >
                    Today ({data?.upcomingDeadlines.today.length ?? 0})
                  </Button>
                  <Button
                    size="sm"
                    variant={upcomingTab === 'thisWeek' ? 'default' : 'outline'}
                    onClick={() => setUpcomingTab('thisWeek')}
                  >
                    This Week ({data?.upcomingDeadlines.thisWeek.length ?? 0})
                  </Button>
                  <Button
                    size="sm"
                    variant={upcomingTab === 'later' ? 'default' : 'outline'}
                    onClick={() => setUpcomingTab('later')}
                  >
                    Later ({data?.upcomingDeadlines.later.length ?? 0})
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {upcomingList.length === 0 ? (
                <p className="px-3.5 py-6 text-center text-xs text-muted-foreground">
                  No upcoming tasks in this bucket.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-border md:hidden">
                    {upcomingList.map((t) => (
                      <div key={t.id} className="space-y-1.5 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold">{t.title}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {t.project.name} · {formatDateTime(t.currentDeadline)}
                            </p>
                          </div>
                          <Badge variant={statusBadgeVariant(t.status)} className="shrink-0">
                            {t.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          onClick={() => void handleComplete(t.id)}
                        >
                          <CheckCircle2 className="size-3" />
                          Complete
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Task</TableHead>
                          <TableHead>Project</TableHead>
                          <TableHead>Deadline</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {upcomingList.map((t) => (
                          <TableRow key={t.id}>
                            <TableCell className="font-medium">{t.title}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {t.project.name}
                            </TableCell>
                            <TableCell>{formatDateTime(t.currentDeadline)}</TableCell>
                            <TableCell>
                              <Badge variant={statusBadgeVariant(t.status)}>
                                {t.status.replace('_', ' ')}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleComplete(t.id)}
                              >
                                <CheckCircle2 className="size-3" />
                                Complete
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* All My Tasks */}
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-1.5">
                <UserCheck className="size-3.5 text-primary" />
                All My Tasks ({data?.myTasks.length ?? 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {(data?.myTasks.length ?? 0) === 0 ? (
                <p className="px-3.5 py-6 text-center text-xs text-muted-foreground">
                  No tasks assigned to your membership in {companyName}.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.myTasks.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.title}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {t.project.name}
                        </TableCell>
                        <TableCell>{formatDateTime(t.currentDeadline)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge variant={statusBadgeVariant(t.status)}>
                              {t.status.replace('_', ' ')}
                            </Badge>
                            {t.isBlocked && <Badge variant="destructive">Blocked</Badge>}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
