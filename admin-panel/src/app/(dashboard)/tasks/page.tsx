'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  CornerDownRight,
  Flame,
  GitBranch,
  Link2,
  ListTodo,
  MessageSquare,
  OctagonAlert,
  Paperclip,
  Play,
  Plus,
  Repeat,
  Search,
  Trash2,
  Unlock,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, StatCard } from '@/components/ui/card';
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
  PresignAttachmentResponse,
  Project,
  RecurrenceFrequency,
  TaskDashboardResponse,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskTemplateItem,
} from '@/types/api';

const ALL_VALUE = '__all__';
const UNASSIGNED_VALUE = '__unassigned__';

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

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
    case 'UNASSIGNED':
    default:
      return 'secondary';
  }
}

function PriorityBadge({
  priority,
  showNormal = false,
}: {
  priority?: TaskPriority;
  showNormal?: boolean;
}) {
  if (!priority || (priority === 'NORMAL' && !showNormal)) return null;
  if (priority === 'URGENT') {
    return (
      <Badge variant="destructive" className="gap-0.5">
        <Flame className="size-3" />
        URGENT
      </Badge>
    );
  }
  if (priority === 'HIGH') {
    return <Badge variant="warning">HIGH</Badge>;
  }
  if (priority === 'LOW') {
    return <Badge variant="secondary">LOW</Badge>;
  }
  return <Badge variant="outline">NORMAL</Badge>;
}

export default function TasksPage() {
  const { user, switchCompany } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';

  const [projects, setProjects] = React.useState<Project[]>([]);
  const [dashboard, setDashboard] = React.useState<TaskDashboardResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  // Filters
  const [search, setSearch] = React.useState('');
  const [projectFilter, setProjectFilter] = React.useState<string>(ALL_VALUE);
  const [pendingDeepLink, setPendingDeepLink] = React.useState<{
    taskId: string;
    companyId?: string | null;
  } | null>(null);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const pid = params.get('projectId');
    const tid = params.get('taskId');
    const cid = params.get('companyId');
    if (pid) setProjectFilter(pid);
    if (tid) {
      setPendingDeepLink({ taskId: tid, companyId: cid });
    }
  }, []);
  const [statusFilter, setStatusFilter] = React.useState<string>(ALL_VALUE);
  const [priorityFilter, setPriorityFilter] = React.useState<string>(ALL_VALUE);
  const [assigneeFilter, setAssigneeFilter] = React.useState<string>(ALL_VALUE);
  const [blockedOnly, setBlockedOnly] = React.useState(false);
  const [delayedOnly, setDelayedOnly] = React.useState(false);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());

  // Create Task / Sub-task Modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [parentTaskForCreate, setParentTaskForCreate] = React.useState<TaskItem | null>(
    null,
  );
  const [createProjectId, setCreateProjectId] = React.useState('');
  const [createTitle, setCreateTitle] = React.useState('');
  const [createDesc, setCreateDesc] = React.useState('');
  const [createNotes, setCreateNotes] = React.useState('');
  const [createPriority, setCreatePriority] = React.useState<TaskPriority>('NORMAL');
  const [createAssigneeId, setCreateAssigneeId] = React.useState(UNASSIGNED_VALUE);
  const [createDeadline, setCreateDeadline] = React.useState(() =>
    toLocalDateTimeInput(),
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Detail Modal
  const [activeTask, setActiveTask] = React.useState<TaskItem | null>(null);
  const [notesDraft, setNotesDraft] = React.useState('');
  const [extendDeadlineVal, setExtendDeadlineVal] = React.useState('');
  const [extendReason, setExtendReason] = React.useState('');
  const [blockUserId, setBlockUserId] = React.useState('');
  const [blockReason, setBlockReason] = React.useState('');
  const [commentBody, setCommentBody] = React.useState('');
  const [delayReasonDraft, setDelayReasonDraft] = React.useState('');

  // V2: Dependencies, Attachments, Recurring Templates
  const [depTaskId, setDepTaskId] = React.useState('');
  const [attName, setAttName] = React.useState('');
  const [attUrl, setAttUrl] = React.useState('');
  const [templatesOpen, setTemplatesOpen] = React.useState(false);
  const [templates, setTemplates] = React.useState<TaskTemplateItem[]>([]);
  const [tplProjectId, setTplProjectId] = React.useState('');
  const [tplTitle, setTplTitle] = React.useState('');
  const [tplFreq, setTplFreq] = React.useState<RecurrenceFrequency>('WEEKLY');
  const [tplOffsetDays, setTplOffsetDays] = React.useState('3');

  const loadProjects = React.useCallback(async () => {
    if (!companyId) return;
    const list = await apiRequest<Project[]>(`/companies/${companyId}/projects`, {
      silentLoader: true,
    });
    setProjects(list);
    if (list.length > 0 && !createProjectId) {
      setCreateProjectId(list[0].id);
    }
  }, [companyId, createProjectId]);

  const loadDashboard = React.useCallback(async () => {
    if (!companyId) {
      setDashboard(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('includeSubtasks', 'true');
      if (projectFilter !== ALL_VALUE) params.set('projectId', projectFilter);
      if (statusFilter !== ALL_VALUE) params.set('status', statusFilter);
      if (priorityFilter !== ALL_VALUE) params.set('priority', priorityFilter);
      if (assigneeFilter !== ALL_VALUE) params.set('assigneeMembershipId', assigneeFilter);
      if (blockedOnly) params.set('blockedOnly', 'true');
      if (delayedOnly) params.set('delayedOnly', 'true');
      if (search.trim()) params.set('search', search.trim());

      const data = await apiRequest<TaskDashboardResponse>(
        `/companies/${companyId}/tasks/dashboard?${params.toString()}`,
      );
      setDashboard(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [
    companyId,
    projectFilter,
    statusFilter,
    priorityFilter,
    assigneeFilter,
    blockedOnly,
    delayedOnly,
    search,
  ]);

  React.useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const openTaskDetail = React.useCallback(
    async (taskId: string) => {
      if (!companyId) return;
      try {
        const detail = await apiRequest<TaskItem>(
          `/companies/${companyId}/tasks/${taskId}`,
        );
        setActiveTask(detail);
        setNotesDraft(detail.notes ?? '');
        setExtendDeadlineVal(toLocalDateTimeInput(detail.currentDeadline));
        setExtendReason('');
        setBlockReason('');
        const proj = projects.find((p) => p.id === detail.projectId);
        setBlockUserId(proj?.members[0]?.membershipId ?? '');
        setCommentBody('');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load task details');
      }
    },
    [companyId, projects],
  );

  React.useEffect(() => {
    if (!pendingDeepLink) return;
    if (pendingDeepLink.companyId && pendingDeepLink.companyId !== companyId) {
      void switchCompany(pendingDeepLink.companyId).catch(() => {
        setPendingDeepLink(null);
      });
      return;
    }
    if (!companyId) return;
    const tid = pendingDeepLink.taskId;
    setPendingDeepLink(null);
    void openTaskDetail(tid);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('taskId');
      nextUrl.searchParams.delete('companyId');
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
    }
  }, [pendingDeepLink, companyId, switchCompany, openTaskDetail]);

  function openCreateModal(parent?: TaskItem) {
    if (parent) {
      setParentTaskForCreate(parent);
      setCreateProjectId(parent.projectId);
      setCreateDeadline(toLocalDateTimeInput(parent.currentDeadline));
    } else {
      setParentTaskForCreate(null);
      setCreateProjectId(projects[0]?.id ?? '');
      setCreateDeadline(toLocalDateTimeInput());
    }
    setCreateTitle('');
    setCreateDesc('');
    setCreateNotes('');
    setCreatePriority('NORMAL');
    setCreateAssigneeId(UNASSIGNED_VALUE);
    setCreateOpen(true);
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !createProjectId) return;
    setSubmitting(true);
    try {
      await apiRequest(`/companies/${companyId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          projectId: createProjectId,
          ...(parentTaskForCreate ? { parentTaskId: parentTaskForCreate.id } : {}),
          title: createTitle.trim(),
          ...(createDesc.trim() ? { description: createDesc.trim() } : {}),
          ...(createNotes.trim() ? { notes: createNotes.trim() } : {}),
          priority: createPriority,
          assigneeMembershipId:
            createAssigneeId === UNASSIGNED_VALUE ? null : createAssigneeId,
          deadline: new Date(createDeadline).toISOString(),
        }),
      });
      toast.success(parentTaskForCreate ? 'Sub-task added' : 'Task created');
      setCreateOpen(false);
      await loadDashboard();
      if (parentTaskForCreate && activeTask?.id === parentTaskForCreate.id) {
        await openTaskDetail(parentTaskForCreate.id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteTask(taskId: string) {
    if (!companyId) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${taskId}/complete`,
        { method: 'POST' },
      );
      toast.success('Task marked completed');
      await loadDashboard();
      if (activeTask?.id === taskId) setActiveTask(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to complete task');
    }
  }

  async function handleReassign(taskId: string, val: string) {
    if (!companyId) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${taskId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            assigneeMembershipId: val === UNASSIGNED_VALUE ? null : val,
          }),
        },
      );
      toast.success('Assignee updated');
      setActiveTask(updated);
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update assignee');
    }
  }

  async function handleChangePriority(taskId: string, priority: TaskPriority) {
    if (!companyId) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${taskId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ priority }),
        },
      );
      toast.success(`Priority set to ${priority}`);
      setActiveTask(updated);
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update priority');
    }
  }

  async function handleSaveNotes() {
    if (!companyId || !activeTask) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ notes: notesDraft }),
        },
      );
      toast.success('Notes saved');
      setActiveTask(updated);
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save notes');
    }
  }

  async function handleExtendDeadline(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !activeTask) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/extensions`,
        {
          method: 'POST',
          body: JSON.stringify({
            newDeadline: new Date(extendDeadlineVal).toISOString(),
            ...(extendReason.trim() ? { reason: extendReason.trim() } : {}),
          }),
        },
      );
      toast.success('Deadline extended');
      setActiveTask(updated);
      setExtendReason('');
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to extend deadline');
    }
  }

  async function handleBlockTask(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !activeTask) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/block`,
        {
          method: 'POST',
          body: JSON.stringify({
            blockingMembershipId: blockUserId,
            reason: blockReason.trim(),
          }),
        },
      );
      toast.success('Task flagged as blocked');
      setActiveTask(updated);
      setBlockReason('');
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to block task');
    }
  }

  async function handleUnblockTask(taskId: string) {
    if (!companyId) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${taskId}/unblock`,
        { method: 'POST' },
      );
      toast.success('Blocker resolved');
      setActiveTask(updated);
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to unblock task');
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !activeTask || !commentBody.trim()) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ body: commentBody.trim() }),
        },
      );
      setActiveTask(updated);
      setCommentBody('');
      toast.success('Comment posted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to post comment');
    }
  }

  async function handleAddDelayReason(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !activeTask || !delayReasonDraft.trim()) return;
    try {
      await apiRequest(`/companies/${companyId}/tasks/${activeTask.id}/delay-reasons`, {
        method: 'POST',
        body: JSON.stringify({ reason: delayReasonDraft.trim() }),
      });
      setDelayReasonDraft('');
      toast.success('Delay reason sent for review');
      await openTaskDetail(activeTask.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit delay reason');
    }
  }

  async function handleAddDependency(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !activeTask || !depTaskId) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/dependencies`,
        {
          method: 'POST',
          body: JSON.stringify({ dependsOnTaskId: depTaskId }),
        },
      );
      setActiveTask(updated);
      setDepTaskId('');
      toast.success('Dependency added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to add dependency');
    }
  }

  async function handleRemoveDependency(dependencyId: string) {
    if (!companyId || !activeTask) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/dependencies/${dependencyId}`,
        { method: 'DELETE' },
      );
      setActiveTask(updated);
      toast.success('Dependency removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to remove dependency');
    }
  }

  async function handleAttachFile(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !activeTask || !attName.trim()) return;
    try {
      const presign = await apiRequest<PresignAttachmentResponse>(
        `/companies/${companyId}/tasks/${activeTask.id}/attachments/presign`,
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: attName.trim(),
            mimeType: 'application/octet-stream',
            sizeBytes: 0,
          }),
        },
      );
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/attachments/${presign.attachment.id}/confirm`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...(attUrl.trim() ? { url: attUrl.trim() } : {}),
          }),
        },
      );
      setActiveTask(updated);
      setAttName('');
      setAttUrl('');
      toast.success('Attachment added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add attachment');
    }
  }

  async function handleDeleteAttachment(attachmentId: string) {
    if (!companyId || !activeTask) return;
    try {
      const updated = await apiRequest<TaskItem>(
        `/companies/${companyId}/tasks/${activeTask.id}/attachments/${attachmentId}`,
        { method: 'DELETE' },
      );
      setActiveTask(updated);
      toast.success('Attachment removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove attachment');
    }
  }

  async function loadTemplates() {
    if (!companyId) return;
    try {
      const list = await apiRequest<TaskTemplateItem[]>(
        `/companies/${companyId}/task-templates`,
      );
      setTemplates(list);
      if (!tplProjectId && projects[0]) setTplProjectId(projects[0].id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load templates');
    }
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !tplProjectId || !tplTitle.trim()) return;
    try {
      await apiRequest<TaskTemplateItem>(
        `/companies/${companyId}/task-templates`,
        {
          method: 'POST',
          body: JSON.stringify({
            projectId: tplProjectId,
            title: tplTitle.trim(),
            recurrenceFrequency: tplFreq,
            dueOffsetDays: Number(tplOffsetDays) || 3,
          }),
        },
      );
      setTplTitle('');
      toast.success('Task template saved');
      await loadTemplates();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create template');
    }
  }

  async function handleSpawnTemplate(templateId: string) {
    if (!companyId) return;
    try {
      await apiRequest(
        `/companies/${companyId}/task-templates/${templateId}/instantiate`,
        { method: 'POST', body: JSON.stringify({}) },
      );
      toast.success('Task spawned from template');
      setTemplatesOpen(false);
      await loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to spawn task');
    }
  }

  async function handleDeleteTemplate(templateId: string) {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/task-templates/${templateId}`, {
        method: 'DELETE',
      });
      toast.success('Template deleted');
      await loadTemplates();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete template');
    }
  }

  const allTasks = React.useMemo(() => dashboard?.tasks ?? [], [dashboard]);
  const topLevelTasks = allTasks.filter((t) => !t.parentTaskId);
  const subTasksByParent = React.useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const t of allTasks) {
      if (t.parentTaskId) {
        const list = map.get(t.parentTaskId) ?? [];
        list.push(t);
        map.set(t.parentTaskId, list);
      }
    }
    return map;
  }, [allTasks]);

  const uniqueAssignees = React.useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const p of projects) {
      for (const m of p.members) {
        map.set(m.membershipId, { id: m.membershipId, name: m.fullName });
      }
    }
    return Array.from(map.values());
  }, [projects]);

  const createProjectMembers =
    projects.find((p) => p.id === createProjectId)?.members ?? [];
  const activeTaskProjectMembers =
    projects.find((p) => p.id === activeTask?.projectId)?.members ?? [];

  const summary = dashboard?.summary ?? {
    total: 0,
    unassigned: 0,
    inProgress: 0,
    completed: 0,
    delayed: 0,
    blocked: 0,
  };

  function renderTaskRow(task: TaskItem, isSubtask = false) {
    const children = subTasksByParent.get(task.id) ?? [];
    const expanded = expandedIds.has(task.id);
    const hasExtension = task.currentDeadline !== task.originalDeadline;

    return (
      <React.Fragment key={task.id}>
        <TableRow
          className={cn(
            'cursor-pointer',
            isSubtask && 'bg-secondary/20',
          )}
          onClick={() => void openTaskDetail(task.id)}
        >
          <TableCell>
            <div className={cn('flex items-center gap-1.5', isSubtask && 'pl-5')}>
              {!isSubtask && children.length > 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(task.id)) next.delete(task.id);
                      else next.add(task.id);
                      return next;
                    });
                  }}
                  className="inline-flex size-4 items-center justify-center rounded hover:bg-secondary"
                >
                  {expanded ? (
                    <ChevronDown className="size-3" />
                  ) : (
                    <ChevronRight className="size-3" />
                  )}
                </button>
              ) : isSubtask ? (
                <CornerDownRight className="size-3 text-muted-foreground shrink-0" />
              ) : (
                <span className="inline-block w-4 shrink-0" />
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-medium text-foreground">
                    {task.title}
                  </span>
                  <PriorityBadge priority={task.priority} />
                  {children.length > 0 && (
                    <Badge variant="secondary">{children.length} sub</Badge>
                  )}
                </div>
                {task.isBlocked && task.blocks?.[0] && (
                  <span className="block truncate text-[10px] text-amber-700">
                    Blocked by {task.blocks[0].blocking?.fullName ?? 'member'}:{' '}
                    {task.blocks[0].reason}
                  </span>
                )}
              </div>
            </div>
          </TableCell>
          <TableCell className="text-muted-foreground">{task.project.name}</TableCell>
          <TableCell>
            {task.assignee ? (
              <span>{task.assignee.fullName}</span>
            ) : (
              <span className="text-muted-foreground italic">Unassigned</span>
            )}
          </TableCell>
          <TableCell className="whitespace-nowrap">
            <div className="flex flex-col">
              <span>{formatDateTime(task.currentDeadline)}</span>
              {hasExtension && (
                <span className="text-[10px] text-muted-foreground">
                  Orig: {formatDateTime(task.originalDeadline)}
                </span>
              )}
            </div>
          </TableCell>
          <TableCell>
            <div className="flex flex-wrap items-center gap-1">
              <Badge variant={statusBadgeVariant(task.status)}>
                {task.status.replace('_', ' ')}
              </Badge>
              {task.wasDelayed && task.status === 'COMPLETED' && (
                <Badge variant="warning">Delayed History</Badge>
              )}
              {task.isBlocked && (
                <Badge variant="destructive">Blocked</Badge>
              )}
            </div>
          </TableCell>
          <TableCell className="text-right">
            {task.status !== 'COMPLETED' && (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleCompleteTask(task.id);
                }}
              >
                <CheckCircle2 className="size-3" />
                Complete
              </Button>
            )}
          </TableCell>
        </TableRow>
        {!isSubtask && expanded && children.map((sub) => renderTaskRow(sub, true))}
      </React.Fragment>
    );
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Project Task Dashboard
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Unified tasks, sub-tasks, extensions, and blockers across{' '}
            <strong>{companyName}</strong>.
          </p>
        </div>

        {companyId && projects.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              onClick={() => {
                setTemplatesOpen(true);
                void loadTemplates();
              }}
            >
              <Repeat className="size-3.5" />
              Templates
            </Button>
            <Button onClick={() => openCreateModal()}>
              <Plus className="size-3.5" />
              New Task
            </Button>
          </div>
        )}
      </div>

      {/* Summary Counters (Sec 7.3) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          label="Total"
          value={summary.total}
          icon={ListTodo}
          tone="primary"
          active={statusFilter === ALL_VALUE && !blockedOnly && !delayedOnly}
          onClick={() => {
            setStatusFilter(ALL_VALUE);
            setBlockedOnly(false);
            setDelayedOnly(false);
          }}
        />
        <StatCard
          label="Unassigned"
          value={summary.unassigned}
          icon={UserX}
          active={statusFilter === 'UNASSIGNED'}
          onClick={() => setStatusFilter('UNASSIGNED')}
        />
        <StatCard
          label="In Progress"
          value={summary.inProgress}
          icon={Clock}
          tone="primary"
          active={statusFilter === 'IN_PROGRESS'}
          onClick={() => setStatusFilter('IN_PROGRESS')}
        />
        <StatCard
          label="Completed"
          value={summary.completed}
          icon={CheckCircle2}
          tone="success"
          active={statusFilter === 'COMPLETED'}
          onClick={() => setStatusFilter('COMPLETED')}
        />
        <StatCard
          label="Delayed"
          value={summary.delayed}
          icon={AlertTriangle}
          tone={summary.delayed > 0 ? 'danger' : 'default'}
          active={delayedOnly}
          onClick={() => setDelayedOnly((v) => !v)}
        />
        <StatCard
          label="Blocked"
          value={summary.blocked}
          icon={OctagonAlert}
          tone={summary.blocked > 0 ? 'warning' : 'default'}
          active={blockedOnly}
          onClick={() => setBlockedOnly((v) => !v)}
        />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 pt-2.5">
          <div className="relative w-full sm:min-w-[190px] sm:max-w-[240px] sm:flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="pl-7"
            />
          </div>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-full sm:w-[165px]">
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

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[calc(50%-0.25rem)] sm:w-[140px]">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All Statuses</SelectItem>
              <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="DELAYED">Delayed</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[calc(50%-0.25rem)] sm:w-[130px]">
              <SelectValue placeholder="All Priorities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All Priorities</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="NORMAL">Normal</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="w-[calc(50%-0.25rem)] sm:w-[155px]">
              <SelectValue placeholder="All Assignees" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All Assignees</SelectItem>
              {uniqueAssignees.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            size="sm"
            variant={blockedOnly ? 'default' : 'outline'}
            onClick={() => setBlockedOnly((v) => !v)}
          >
            <OctagonAlert className="size-3" />
            Blocked Only
          </Button>

          <Button
            size="sm"
            variant={delayedOnly ? 'default' : 'outline'}
            onClick={() => setDelayedOnly((v) => !v)}
          >
            <AlertTriangle className="size-3" />
            Delayed Only
          </Button>
        </CardContent>
      </Card>

      {/* Tasks Table (Desktop) + Task Cards (Mobile) */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : topLevelTasks.length === 0 && allTasks.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-10 text-center">
              <CheckSquare className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No tasks match current filters</p>
              <p className="text-[11px] text-muted-foreground">
                Create a project task or adjust your filters above.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-border md:hidden">
                {(topLevelTasks.length > 0 ? topLevelTasks : allTasks).map((task) => {
                  const children = subTasksByParent.get(task.id) ?? [];
                  const expanded = expandedIds.has(task.id);
                  return (
                    <div key={task.id} className="space-y-2 p-3">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => void openTaskDetail(task.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            void openTaskDetail(task.id);
                          }
                        }}
                        className="space-y-1.5 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              {task.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {task.project.name} ·{' '}
                              {task.assignee ? task.assignee.fullName : 'Unassigned'}
                            </p>
                          </div>
                          <Badge
                            variant={statusBadgeVariant(task.status)}
                            className="shrink-0"
                          >
                            {task.status.replace('_', ' ')}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span>Due: {formatDateTime(task.currentDeadline)}</span>
                          <PriorityBadge priority={task.priority} />
                          {task.isBlocked && <Badge variant="destructive">Blocked</Badge>}
                          {children.length > 0 && (
                            <Badge variant="secondary">{children.length} sub</Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {children.length > 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setExpandedIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(task.id)) next.delete(task.id);
                                else next.add(task.id);
                                return next;
                              })
                            }
                          >
                            {expanded ? 'Hide' : 'Show'} {children.length} sub-task
                            {children.length === 1 ? '' : 's'}
                          </Button>
                        )}
                        {task.status !== 'COMPLETED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="ml-auto"
                            onClick={() => void handleCompleteTask(task.id)}
                          >
                            <CheckCircle2 className="size-3" />
                            Complete
                          </Button>
                        )}
                      </div>

                      {expanded && children.length > 0 && (
                        <div className="space-y-1 border-l-2 border-border pl-2.5">
                          {children.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => void openTaskDetail(sub.id)}
                              className="flex w-full items-center justify-between gap-2 rounded bg-secondary/40 px-2 py-1.5 text-left text-[11px]"
                            >
                              <span className="truncate font-medium">{sub.title}</span>
                              <Badge variant={statusBadgeVariant(sub.status)} className="shrink-0">
                                {sub.status.replace('_', ' ')}
                              </Badge>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>Assignee</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead>Status &amp; Flags</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(topLevelTasks.length > 0 ? topLevelTasks : allTasks).map((t) =>
                      renderTaskRow(t, Boolean(t.parentTaskId)),
                    )}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Task / Sub-task Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>
              {parentTaskForCreate ? 'Add Sub-task' : 'Create Task'}
            </DialogTitle>
            <DialogDescription>
              {parentTaskForCreate
                ? `Child of "${parentTaskForCreate.title}" (deadline must be ≤ parent deadline).`
                : 'Only project members can be assigned tasks.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-2.5">
            {!parentTaskForCreate && (
              <div className="space-y-1">
                <Label>Project</Label>
                <Select
                  value={createProjectId}
                  onValueChange={(val) => {
                    setCreateProjectId(val);
                    setCreateAssigneeId(UNASSIGNED_VALUE);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="t-title">Title</Label>
              <Input
                id="t-title"
                required
                placeholder="Implement API validation"
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="t-desc">Description</Label>
              <Input
                id="t-desc"
                placeholder="Optional work details"
                value={createDesc}
                onChange={(e) => setCreateDesc(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Assignee</Label>
                <Select value={createAssigneeId} onValueChange={setCreateAssigneeId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNASSIGNED_VALUE}>Unassigned</SelectItem>
                    {createProjectMembers.map((m) => (
                      <SelectItem key={m.membershipId} value={m.membershipId}>
                        {m.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="t-deadline">Deadline (Date &amp; Time)</Label>
                <Input
                  id="t-deadline"
                  type="datetime-local"
                  required
                  value={createDeadline}
                  onChange={(e) => setCreateDeadline(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Priority</Label>
                <Select
                  value={createPriority}
                  onValueChange={(v) => setCreatePriority(v as TaskPriority)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="NORMAL">Normal</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="URGENT">Urgent (High-Priority Push)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="t-notes">Notes (optional)</Label>
                <Input
                  id="t-notes"
                  placeholder="Initial implementation notes"
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Task Detail Modal */}
      <Dialog
        open={Boolean(activeTask)}
        onOpenChange={(open) => !open && setActiveTask(null)}
      >
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[660px]">
          {activeTask && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-1.5 pr-6">
                  <Badge variant={statusBadgeVariant(activeTask.status)}>
                    {activeTask.status.replace('_', ' ')}
                  </Badge>
                  <PriorityBadge priority={activeTask.priority} showNormal />
                  {activeTask.wasDelayed && (
                    <Badge variant="warning">Delayed Classification</Badge>
                  )}
                  {activeTask.isBlocked && (
                    <Badge variant="destructive">Blocked</Badge>
                  )}
                  {activeTask.leadId && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      Lead: {activeTask.leadId}
                    </Badge>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {activeTask.project.name}
                  </span>
                </div>
                <DialogTitle className="pt-1 text-base">
                  {activeTask.title}
                </DialogTitle>
                {activeTask.description && (
                  <DialogDescription>{activeTask.description}</DialogDescription>
                )}
              </DialogHeader>

              <div className="space-y-3 text-xs">
                {/* Active Blocker Alert */}
                {activeTask.isBlocked && activeTask.blocks?.[0] && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--ds-radius)] border border-red-200 bg-red-50 px-2.5 py-2 text-red-800">
                    <div className="min-w-0">
                      <p className="font-medium">
                        Blocked waiting on{' '}
                        {activeTask.blocks[0].blocking?.fullName ?? 'member'}
                      </p>
                      <p className="text-[11px]">{activeTask.blocks[0].reason}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleUnblockTask(activeTask.id)}
                    >
                      <Unlock className="size-3" />
                      Resolve
                    </Button>
                  </div>
                )}

                {/* Meta & Quick Controls */}
                <div className="grid gap-2.5 rounded-[var(--ds-radius)] border border-border bg-secondary/30 p-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                    <Label>Assignee</Label>
                    <Select
                      value={activeTask.assignee?.membershipId ?? UNASSIGNED_VALUE}
                      onValueChange={(val) => void handleReassign(activeTask.id, val)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={UNASSIGNED_VALUE}>Unassigned</SelectItem>
                        {activeTaskProjectMembers.map((m) => (
                          <SelectItem key={m.membershipId} value={m.membershipId}>
                            {m.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label>Priority</Label>
                    <Select
                      value={activeTask.priority ?? 'NORMAL'}
                      onValueChange={(val) =>
                        void handleChangePriority(activeTask.id, val as TaskPriority)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="NORMAL">Normal</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-0.5">
                    <Label>Original Deadline</Label>
                    <p className="pt-1 font-medium">
                      {formatDateTime(activeTask.originalDeadline)}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <Label>Current Deadline</Label>
                    <p className="pt-1 font-medium">
                      {formatDateTime(activeTask.currentDeadline)}
                    </p>
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-1">
                  <Label htmlFor="detail-notes">Notes</Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Input
                      id="detail-notes"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Add implementation notes..."
                      className="min-w-0 flex-1 basis-full sm:basis-auto"
                    />
                    <Button variant="outline" onClick={() => void handleSaveNotes()}>
                      Save Notes
                    </Button>
                    {activeTask.status !== 'COMPLETED' && (
                      <Button onClick={() => void handleCompleteTask(activeTask.id)}>
                        <CheckCircle2 className="size-3.5" />
                        Complete
                      </Button>
                    )}
                  </div>
                </div>

                {/* Sub-tasks */}
                {!activeTask.parentTaskId && (
                  <div className="space-y-1.5 border-t border-border pt-2.5">
                    <div className="flex items-center justify-between">
                      <Label>Sub-tasks ({activeTask.subTasks?.length ?? 0})</Label>
                      {activeTask.status !== 'COMPLETED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openCreateModal(activeTask)}
                        >
                          <Plus className="size-3" />
                          Add Sub-task
                        </Button>
                      )}
                    </div>
                    {(activeTask.subTasks?.length ?? 0) > 0 && (
                      <div className="space-y-1">
                        {activeTask.subTasks!.map((st) => (
                          <div
                            key={st.id}
                            className="flex flex-wrap items-center justify-between gap-1.5 rounded-[var(--ds-radius-sm)] border border-border px-2 py-1.5"
                          >
                            <div className="min-w-0">
                              <span className="font-medium">{st.title}</span>
                              <span className="ml-2 text-[10px] text-muted-foreground">
                                {st.assignee?.fullName ?? 'Unassigned'} ·{' '}
                                {formatDateTime(st.currentDeadline)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Badge variant={statusBadgeVariant(st.status)}>
                                {st.status.replace('_', ' ')}
                              </Badge>
                              {st.status !== 'COMPLETED' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => void handleCompleteTask(st.id)}
                                >
                                  Done
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Extend Deadline (Project Admin Only) & Flag Blocked */}
                {activeTask.status !== 'COMPLETED' && (() => {
                  const activeProj = projects.find((p) => p.id === activeTask.projectId);
                  const canGrantExtension =
                    Boolean(user?.isSuperAdmin) ||
                    user?.activeCompany?.role === 'COMPANY_ADMIN' ||
                    Boolean(
                      activeProj?.owners.some(
                        (o) => o.membershipId === user?.activeCompany?.membershipId,
                      ),
                    );
                  return (
                    <div
                      className={cn(
                        'grid gap-3 border-t border-border pt-2.5',
                        canGrantExtension && !activeTask.isBlocked && 'sm:grid-cols-2',
                      )}
                    >
                      {canGrantExtension && (
                        <form onSubmit={handleExtendDeadline} className="space-y-1.5">
                          <Label className="flex items-center gap-1">
                            <CalendarClock className="size-3.5 text-primary" />
                            Grant Deadline Extension
                          </Label>
                          <Input
                            type="datetime-local"
                            required
                            value={extendDeadlineVal}
                            onChange={(e) => setExtendDeadlineVal(e.target.value)}
                          />
                          <div className="flex gap-1.5">
                            <Input
                              placeholder="Reason (optional)"
                              value={extendReason}
                              onChange={(e) => setExtendReason(e.target.value)}
                            />
                            <Button type="submit" size="sm" variant="outline">
                              Extend
                            </Button>
                          </div>
                        </form>
                      )}

                      {!activeTask.isBlocked && (
                        <form onSubmit={handleBlockTask} className="space-y-1.5">
                        <Label className="flex items-center gap-1">
                          <OctagonAlert className="size-3 text-amber-600" />
                          Mark as Blocked
                        </Label>
                        <Select value={blockUserId} onValueChange={setBlockUserId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Tag blocking member" />
                          </SelectTrigger>
                          <SelectContent>
                            {activeTaskProjectMembers.map((m) => (
                              <SelectItem key={m.membershipId} value={m.membershipId}>
                                {m.fullName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="flex gap-1.5">
                          <Input
                            required
                            placeholder="Blocking reason..."
                            value={blockReason}
                            onChange={(e) => setBlockReason(e.target.value)}
                          />
                          <Button type="submit" size="sm" variant="outline">
                            Block
                          </Button>
                        </div>
                      </form>
                    )}
                    </div>
                  );
                })()}

                {/* Extension & Block History */}
                {((activeTask.extensions?.length ?? 0) > 0 ||
                  (activeTask.blocks?.length ?? 0) > 0) && (
                  <div className="space-y-1.5 border-t border-border pt-2.5 text-[11px]">
                    <Label className="flex items-center gap-1">
                      <Clock className="size-3" />
                      Extension &amp; Block History
                    </Label>
                    {activeTask.extensions?.map((ext) => (
                      <div
                        key={ext.id}
                        className="rounded border border-border/70 bg-background px-2 py-1 text-muted-foreground"
                      >
                        Extended to{' '}
                        <strong className="text-foreground">
                          {formatDateTime(ext.newDeadline)}
                        </strong>{' '}
                        by {ext.grantedBy?.fullName ?? 'Admin'}
                        {ext.reason ? ` — "${ext.reason}"` : ''}
                      </div>
                    ))}
                    {activeTask.blocks?.map((b) => (
                      <div
                        key={b.id}
                        className="rounded border border-border/70 bg-background px-2 py-1 text-muted-foreground"
                      >
                        Blocked on{' '}
                        <strong className="text-foreground">
                          {b.blocking?.fullName ?? 'member'}
                        </strong>
                        : &ldquo;{b.reason}&rdquo; (
                        {b.unblockedAt
                          ? `Resolved ${formatDateTime(b.unblockedAt)}`
                          : 'Active'}
                        )
                      </div>
                    ))}
                  </div>
                )}

                {/* Delay Reasons & Manager Review */}
                {(activeTask.status === 'DELAYED' ||
                  (activeTask.delayReasons?.length ?? 0) > 0) && (
                  <div className="space-y-1.5 border-t border-border pt-2.5">
                    <Label className="flex items-center gap-1 text-red-700">
                      <AlertTriangle className="size-3" />
                      Delay Reasons ({activeTask.delayReasons?.length ?? 0})
                    </Label>
                    {(activeTask.delayReasons?.length ?? 0) > 0 && (
                      <div className="space-y-1">
                        {activeTask.delayReasons!.map((dr) => (
                          <div
                            key={dr.id}
                            className="rounded border border-border bg-background px-2 py-1.5 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-foreground">
                                {dr.submittedBy?.fullName ?? 'Assignee'}
                              </span>
                              <Badge
                                variant={
                                  dr.reviewStatus === 'ACKNOWLEDGED' ? 'success' : 'warning'
                                }
                              >
                                {dr.reviewStatus === 'ACKNOWLEDGED'
                                  ? 'Acknowledged'
                                  : 'Pending Review'}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-xs">{dr.reason}</p>
                            {dr.managerComment && (
                              <p className="mt-0.5 text-[10px] text-primary">
                                Manager ({dr.reviewedBy?.fullName ?? 'Reviewer'}): &ldquo;
                                {dr.managerComment}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {activeTask.status === 'DELAYED' && (
                      <form onSubmit={handleAddDelayReason} className="flex gap-1.5">
                        <Input
                          required
                          placeholder="Add delay reason for manager review..."
                          value={delayReasonDraft}
                          onChange={(e) => setDelayReasonDraft(e.target.value)}
                        />
                        <Button type="submit" size="sm" variant="outline">
                          Submit Reason
                        </Button>
                      </form>
                    )}
                  </div>
                )}

                {/* Comments */}
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <Label className="flex items-center gap-1">
                    <MessageSquare className="size-3" />
                    Comments ({activeTask.comments?.length ?? 0})
                  </Label>
                  <div className="max-h-32 space-y-1 overflow-y-auto">
                    {activeTask.comments?.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-[var(--ds-radius-sm)] bg-secondary/50 px-2 py-1"
                      >
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {c.author?.fullName ?? 'Member'}
                          </span>
                          <span>{formatDateTime(c.createdAt)}</span>
                        </div>
                        <p className="text-xs">{c.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddComment} className="flex gap-1.5">
                    <Input
                      placeholder="Write a comment..."
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                    />
                    <Button type="submit" size="sm">
                      Post
                    </Button>
                  </form>
                </div>

                {/* V2 Dependencies (DAG) */}
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <Label className="flex items-center gap-1">
                    <GitBranch className="size-3 text-primary" />
                    Dependencies / Prerequisites ({activeTask.dependencies?.length ?? 0})
                  </Label>
                  {(activeTask.dependencies?.length ?? 0) > 0 && (
                    <div className="space-y-1">
                      {activeTask.dependencies!.map((dep) => (
                        <div
                          key={dep.id}
                          className="flex items-center justify-between gap-2 rounded-[var(--ds-radius-sm)] border border-border px-2 py-1"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate font-medium">
                              {dep.relatedTask.title}
                            </span>
                            <Badge variant={statusBadgeVariant(dep.relatedTask.status)}>
                              {dep.relatedTask.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => void handleRemoveDependency(dep.id)}
                            aria-label="Remove dependency"
                          >
                            <Trash2 className="size-3 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <form onSubmit={handleAddDependency} className="flex flex-wrap gap-1.5">
                    <Select value={depTaskId} onValueChange={setDepTaskId}>
                      <SelectTrigger className="min-w-0 flex-1">
                        <SelectValue placeholder="Add prerequisite task..." />
                      </SelectTrigger>
                      <SelectContent>
                        {allTasks
                          .filter(
                            (t) =>
                              t.id !== activeTask.id &&
                              !(activeTask.dependencies ?? []).some(
                                (d) => d.dependsOnTaskId === t.id,
                              ),
                          )
                          .map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.title}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" size="sm" variant="outline" disabled={!depTaskId}>
                      <Link2 className="size-3" />
                      Link Prerequisite
                    </Button>
                  </form>
                </div>

                {/* V2 Attachments */}
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <Label className="flex items-center gap-1">
                    <Paperclip className="size-3 text-primary" />
                    Attachments ({activeTask.attachments?.length ?? 0})
                  </Label>
                  {(activeTask.attachments?.length ?? 0) > 0 && (
                    <div className="space-y-1">
                      {activeTask.attachments!.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-2 rounded-[var(--ds-radius-sm)] border border-border px-2 py-1"
                        >
                          <div className="min-w-0">
                            {att.url && att.url.startsWith('http') ? (
                              <a
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                className="truncate font-medium text-primary hover:underline"
                              >
                                {att.fileName}
                              </a>
                            ) : (
                              <span className="truncate font-medium">{att.fileName}</span>
                            )}
                          </div>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => void handleDeleteAttachment(att.id)}
                            aria-label="Delete attachment"
                          >
                            <Trash2 className="size-3 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <form onSubmit={handleAttachFile} className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    <Input
                      required
                      placeholder="File name (e.g. spec.pdf)"
                      value={attName}
                      onChange={(e) => setAttName(e.target.value)}
                    />
                    <Input
                      placeholder="Link URL (optional)"
                      value={attUrl}
                      onChange={(e) => setAttUrl(e.target.value)}
                    />
                    <Button type="submit" size="sm" variant="outline">
                      <Paperclip className="size-3" />
                      Attach File
                    </Button>
                  </form>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reusable & Recurring Task Templates Dialog */}
      <Dialog open={templatesOpen} onOpenChange={setTemplatesOpen}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>Recurring Tasks &amp; Reusable Templates</DialogTitle>
            <DialogDescription>
              Create reusable checklists or recurring schedules and spawn tasks in one click.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <form onSubmit={handleCreateTemplate} className="space-y-2 rounded-[var(--ds-radius)] border border-border bg-secondary/30 p-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Select value={tplProjectId} onValueChange={setTplProjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  required
                  placeholder="Template title..."
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={tplFreq}
                  onValueChange={(v) => setTplFreq(v as RecurrenceFrequency)}
                >
                  <SelectTrigger className="w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Manual Only</SelectItem>
                    <SelectItem value="DAILY">Daily</SelectItem>
                    <SelectItem value="WEEKLY">Weekly</SelectItem>
                    <SelectItem value="MONTHLY">Monthly</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={tplOffsetDays}
                  onChange={(e) => setTplOffsetDays(e.target.value)}
                  className="w-[95px]"
                  aria-label="Due offset days"
                />
                <span className="text-[11px] text-muted-foreground">days due</span>
                <Button type="submit" size="sm" className="ml-auto">
                  <Plus className="size-3" />
                  Save Template
                </Button>
              </div>
            </form>

            {templates.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">
                No templates saved yet.
              </p>
            ) : (
              <div className="max-h-60 space-y-1.5 overflow-y-auto">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--ds-radius)] border border-border px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{tpl.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {tpl.projectName} · {tpl.recurrenceFrequency} · +{tpl.dueOffsetDays}d
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleSpawnTemplate(tpl.id)}
                      >
                        <Play className="size-3" />
                        Spawn
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleDeleteTemplate(tpl.id)}
                        aria-label="Delete template"
                      >
                        <Trash2 className="size-3 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
