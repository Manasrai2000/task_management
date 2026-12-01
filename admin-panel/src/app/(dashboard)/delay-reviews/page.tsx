'use client';

import * as React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  OctagonAlert,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  DelayReviewQueueItem,
  DelayReviewQueueResponse,
  DelayReviewStatus,
  Project,
} from '@/types/api';

const ALL_VALUE = '__all__';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DelayReviewsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';
  const isAdminOrSuper =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';

  const [projects, setProjects] = React.useState<Project[]>([]);
  const [data, setData] = React.useState<DelayReviewQueueResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [statusFilter, setStatusFilter] = React.useState<'ALL' | DelayReviewStatus>('ALL');
  const [scope, setScope] = React.useState<'my_queue' | 'all'>(
    isAdminOrSuper ? 'all' : 'my_queue',
  );
  const [projectFilter, setProjectFilter] = React.useState<string>(ALL_VALUE);

  const [ackTarget, setAckTarget] = React.useState<DelayReviewQueueItem | null>(null);
  const [managerComment, setManagerComment] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const loadProjects = React.useCallback(async () => {
    if (!companyId) return;
    try {
      const list = await apiRequest<Project[]>(`/companies/${companyId}/projects`, {
        silentLoader: true,
      });
      setProjects(list);
    } catch {
      // Ignore secondary filter failure
    }
  }, [companyId]);

  const loadQueue = React.useCallback(async () => {
    if (!companyId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('scope', scope);
      if (statusFilter !== 'ALL') params.set('reviewStatus', statusFilter);
      if (projectFilter !== ALL_VALUE) params.set('projectId', projectFilter);

      const res = await apiRequest<DelayReviewQueueResponse>(
        `/companies/${companyId}/delay-reviews?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load delay reviews');
    } finally {
      setLoading(false);
    }
  }, [companyId, scope, statusFilter, projectFilter]);

  React.useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  React.useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  async function handleAcknowledge(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !ackTarget) return;
    setSubmitting(true);
    try {
      await apiRequest(`/companies/${companyId}/delay-reviews/${ackTarget.id}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify({
          ...(managerComment.trim() ? { managerComment: managerComment.trim() } : {}),
        }),
      });
      toast.success('Delay reason acknowledged');
      setAckTarget(null);
      setManagerComment('');
      await loadQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to acknowledge reason');
    } finally {
      setSubmitting(false);
    }
  }

  const summary = data?.summary ?? {
    pendingReview: 0,
    acknowledged: 0,
    unexplainedDelayed: 0,
  };

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Delay Reasons &amp; Review Queue
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Review employee delay explanations for <strong>{companyName}</strong>. Unassigned
            reports fall back to Company Admins automatically.
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Card
          onClick={() => setStatusFilter('PENDING_REVIEW')}
          className="cursor-pointer transition-colors hover:border-primary/50"
        >
          <CardHeader className="pb-1">
            <CardDescription>Pending Review</CardDescription>
            <CardTitle
              className={cn('text-base', summary.pendingReview > 0 && 'text-amber-600')}
            >
              {summary.pendingReview}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card
          onClick={() => setStatusFilter('ACKNOWLEDGED')}
          className="cursor-pointer transition-colors hover:border-primary/50"
        >
          <CardHeader className="pb-1">
            <CardDescription>Acknowledged</CardDescription>
            <CardTitle className="text-base text-emerald-700">
              {summary.acknowledged}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Delayed Without Reason</CardDescription>
            <CardTitle
              className={cn(
                'text-base',
                summary.unexplainedDelayed > 0 && 'text-red-600',
              )}
            >
              {summary.unexplainedDelayed}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {(['ALL', 'PENDING_REVIEW', 'ACKNOWLEDGED'] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'ALL' ? 'All' : st.replace('_', ' ')}
              </Button>
            ))}

            {isAdminOrSuper && (
              <div className="inline-flex flex-wrap rounded-[var(--ds-radius)] border border-border bg-background p-0.5 sm:ml-2">
                <Button
                  size="sm"
                  variant={scope === 'my_queue' ? 'default' : 'ghost'}
                  onClick={() => setScope('my_queue')}
                >
                  My / Fallback Queue
                </Button>
                <Button
                  size="sm"
                  variant={scope === 'all' ? 'default' : 'ghost'}
                  onClick={() => setScope('all')}
                >
                  All Company
                </Button>
              </div>
            )}
          </div>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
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
        </CardContent>
      </Card>

      {/* Reviews Table */}
      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Submitted Delay Reasons</CardTitle>
          <CardDescription>
            Acknowledging a reason adds guidance without removing the task&apos;s delayed analytics flag.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : !data || data.reviews.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <ClipboardCheck className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No delay reasons in this view</p>
              <p className="text-[11px] text-muted-foreground">
                Delayed task submissions from your direct reports or fallback queue appear here.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Task &amp; Project</TableHead>
                  <TableHead>Overdue</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Routing</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.reviews.map((item) => {
                  const canAck =
                    item.reviewStatus === 'PENDING_REVIEW' &&
                    (isAdminOrSuper ||
                      item.assignedManager?.membershipId ===
                        user?.activeCompany?.membershipId);

                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {item.submittedBy?.fullName ?? 'Employee'}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {item.submittedBy?.designation ?? item.submittedBy?.email ?? ''}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{item.taskTitle}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {item.project.name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-medium text-red-600">
                            {item.daysOverdue}d overdue
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            Due {formatDate(item.originalDeadline)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <p className="text-xs">{item.reason}</p>
                        {item.managerComment && (
                          <p className="mt-0.5 text-[10px] text-primary">
                            Manager: &ldquo;{item.managerComment}&rdquo;
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant={
                              item.routedToType === 'COMPANY_ADMIN_FALLBACK'
                                ? 'warning'
                                : 'secondary'
                            }
                          >
                            {item.routedToType === 'COMPANY_ADMIN_FALLBACK'
                              ? 'Admin Fallback'
                              : item.assignedManager?.fullName ?? 'Manager'}
                          </Badge>
                          {item.isBlocked && (
                            <Badge variant="destructive">
                              <OctagonAlert className="mr-1 size-2.5" />
                              Blocked
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            item.reviewStatus === 'ACKNOWLEDGED' ? 'success' : 'warning'
                          }
                        >
                          {item.reviewStatus === 'ACKNOWLEDGED'
                            ? 'Acknowledged'
                            : 'Pending Review'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {canAck && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setAckTarget(item);
                              setManagerComment('');
                            }}
                          >
                            <CheckCircle2 className="size-3" />
                            Acknowledge
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Delayed Tasks Without Reason */}
      {(data?.unexplainedTasks.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-1.5">
              <AlertCircle className="size-3.5 text-amber-600" />
              Delayed Tasks — No Reason Provided
            </CardTitle>
            <CardDescription>
              Overdue tasks where the assignee has not submitted a delay explanation yet.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Task</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Overdue</TableHead>
                  <TableHead>Flags</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data!.unexplainedTasks.map((t) => (
                  <TableRow key={t.taskId}>
                    <TableCell className="font-medium">
                      {t.assignee?.fullName ?? 'Unassigned'}
                    </TableCell>
                    <TableCell>{t.taskTitle}</TableCell>
                    <TableCell className="text-muted-foreground">{t.project.name}</TableCell>
                    <TableCell className="text-red-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {t.daysOverdue}d overdue
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant="secondary">No reason provided</Badge>
                        {t.isBlocked && <Badge variant="destructive">Blocked</Badge>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Acknowledge Dialog */}
      <Dialog
        open={Boolean(ackTarget)}
        onOpenChange={(open) => !open && setAckTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Acknowledge Delay Reason</DialogTitle>
            <DialogDescription>
              Task: <strong>{ackTarget?.taskTitle}</strong> — submitted by{' '}
              <strong>{ackTarget?.submittedBy?.fullName ?? 'Employee'}</strong>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAcknowledge} className="space-y-3">
            <div className="rounded-[var(--ds-radius)] border border-border bg-secondary/40 px-2.5 py-2 text-xs">
              &ldquo;{ackTarget?.reason}&rdquo;
            </div>

            <div className="space-y-1">
              <Label htmlFor="mgr-comment">Manager Comment (optional)</Label>
              <Input
                id="mgr-comment"
                placeholder="Guidance, follow-up date, or acknowledgement note..."
                value={managerComment}
                onChange={(e) => setManagerComment(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAckTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Confirm Acknowledge'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
