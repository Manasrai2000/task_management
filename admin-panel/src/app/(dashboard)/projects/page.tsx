'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  Crown,
  ExternalLink,
  FolderKanban,
  ListTodo,
  OctagonAlert,
  Pencil,
  Plus,
  Search,
  UserX,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { useAuth } from '@/providers/auth-provider';
import {
  CompanyMembershipItem,
  EmployeePerformanceResponse,
  Project,
  ProjectStatus,
  TaskDashboardResponse,
} from '@/types/api';

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

function formatDate(iso?: string | null): string {
  if (!iso) return 'Ongoing';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ProjectsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';
  const isAdminOrSuper =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';

  const [projects, setProjects] = React.useState<Project[]>([]);
  const [members, setMembers] = React.useState<CompanyMembershipItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | ProjectStatus>('ALL');

  // Create Project Dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [startDate, setStartDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = React.useState('');
  const [ownerIds, setOwnerIds] = React.useState<string[]>([]);
  const [memberIds, setMemberIds] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);

  // Edit Project Dialog
  const [editTarget, setEditTarget] = React.useState<Project | null>(null);
  const [editName, setEditName] = React.useState('');
  const [editDesc, setEditDesc] = React.useState('');
  const [editStart, setEditStart] = React.useState('');
  const [editEnd, setEditEnd] = React.useState('');
  const [editStatus, setEditStatus] = React.useState<ProjectStatus>('ACTIVE');

  // Manage Owners & Members Dialog
  const [teamTarget, setTeamTarget] = React.useState<Project | null>(null);
  const [teamOwnerIds, setTeamOwnerIds] = React.useState<string[]>([]);
  const [teamMemberIds, setTeamMemberIds] = React.useState<string[]>([]);

  // Project Detail (Tasks + Analytics) Dialog
  const [detailProject, setDetailProject] = React.useState<Project | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [projectTasks, setProjectTasks] = React.useState<TaskDashboardResponse | null>(
    null,
  );
  const [projectPerf, setProjectPerf] =
    React.useState<EmployeePerformanceResponse | null>(null);

  async function openProjectDetail(project: Project) {
    if (!companyId) return;
    setDetailProject(project);
    setDetailLoading(true);
    setProjectTasks(null);
    setProjectPerf(null);
    try {
      const [tasksRes, perfRes] = await Promise.all([
        apiRequest<TaskDashboardResponse>(
          `/companies/${companyId}/tasks/dashboard?projectId=${project.id}&includeSubtasks=true`,
        ),
        isAdminOrSuper
          ? apiRequest<EmployeePerformanceResponse>(
              `/companies/${companyId}/analytics/performance?projectId=${project.id}`,
            ).catch(() => null)
          : Promise.resolve(null),
      ]);
      setProjectTasks(tasksRes);
      setProjectPerf(perfRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load project workspace');
    } finally {
      setDetailLoading(false);
    }
  }

  const loadData = React.useCallback(async () => {
    if (!companyId) {
      setProjects([]);
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [projList, memberList] = await Promise.all([
        apiRequest<Project[]>(`/companies/${companyId}/projects`),
        apiRequest<CompanyMembershipItem[]>(
          `/companies/${companyId}/members?status=ACTIVE`,
        ),
      ]);
      setProjects(projList);
      setMembers(memberList);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  function toggleInList(
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    if (ownerIds.length === 0) {
      toast.error('Select at least one Project Owner');
      return;
    }
    setSaving(true);
    try {
      await apiRequest<Project>(`/companies/${companyId}/projects`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          startDate: new Date(`${startDate}T00:00:00.000Z`).toISOString(),
          ...(endDate
            ? { endDate: new Date(`${endDate}T23:59:59.000Z`).toISOString() }
            : {}),
          ownerMembershipIds: ownerIds,
          memberMembershipIds: memberIds,
        }),
      });
      toast.success('Project created');
      setCreateOpen(false);
      setName('');
      setDescription('');
      setEndDate('');
      setOwnerIds([]);
      setMemberIds([]);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !editTarget) return;
    setSaving(true);
    try {
      await apiRequest<Project>(`/companies/${companyId}/projects/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim() || null,
          startDate: new Date(`${editStart}T00:00:00.000Z`).toISOString(),
          endDate: editEnd
            ? new Date(`${editEnd}T23:59:59.000Z`).toISOString()
            : null,
          status: editStatus,
        }),
      });
      toast.success('Project updated');
      setEditTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update project');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !teamTarget) return;
    if (teamOwnerIds.length === 0) {
      toast.error('A project must have at least one Project Owner');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/companies/${companyId}/projects/${teamTarget.id}/owners`, {
        method: 'PUT',
        body: JSON.stringify({ ownerMembershipIds: teamOwnerIds }),
      });

      const currentMemberIds = new Set(teamTarget.members.map((m) => m.membershipId));
      const toAdd = teamMemberIds.filter((id) => !currentMemberIds.has(id));
      const toRemove = Array.from(currentMemberIds).filter(
        (id) => !teamMemberIds.includes(id) && !teamOwnerIds.includes(id),
      );

      if (toAdd.length > 0) {
        await apiRequest(`/companies/${companyId}/projects/${teamTarget.id}/members`, {
          method: 'POST',
          body: JSON.stringify({ memberMembershipIds: toAdd }),
        });
      }

      for (const remId of toRemove) {
        await apiRequest(
          `/companies/${companyId}/projects/${teamTarget.id}/members/${remId}`,
          { method: 'DELETE' },
        );
      }

      toast.success('Project owners and members updated');
      setTeamTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update project team');
    } finally {
      setSaving(false);
    }
  }

  const filteredProjects = projects.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false) ||
        p.owners.some((o) => o.fullName.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const canManageProject = (p: Project) =>
    isAdminOrSuper ||
    p.owners.some((o) => o.membershipId === user?.activeCompany?.membershipId);

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Projects
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Manage projects, multiple Project Owners, and project member rosters in{' '}
            <strong>{companyName}</strong>.
          </p>
        </div>

        {companyId && (
          <Button
            onClick={() => {
              const myMemId = user?.activeCompany?.membershipId;
              setOwnerIds(myMemId ? [myMemId] : members[0] ? [members[0].id] : []);
              setMemberIds([]);
              setCreateOpen(true);
            }}
          >
            <Plus className="size-3.5" />
            New Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <div className="relative w-full sm:min-w-[200px] sm:max-w-[280px] sm:flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects or owners..."
              className="pl-7"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['ALL', 'ACTIVE', 'COMPLETED', 'ARCHIVED'] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'ALL' ? 'All' : st}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : !companyId || filteredProjects.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <FolderKanban className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No projects found</p>
              <p className="text-[11px] text-muted-foreground">
                Create a project and assign one or more Project Owners to begin tracking tasks.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Project Owners</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Timeline</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProjects.map((p) => (
                  <TableRow
                    key={p.id}
                    onClick={() => void openProjectDetail(p)}
                    className="cursor-pointer active:scale-[0.995]"
                  >
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-primary hover:underline">
                          {p.name}
                        </span>
                        {p.description && (
                          <span className="max-w-[260px] truncate text-[11px] text-muted-foreground">
                            {p.description}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {p.owners.map((owner) => (
                          <Badge key={owner.membershipId} variant="default">
                            <Crown className="mr-1 size-2.5" />
                            {owner.fullName}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Users className="size-3.5" />
                        {p.members.length}
                      </span>
                    </TableCell>
                    <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3.5" />
                        {formatDate(p.startDate)} → {formatDate(p.endDate)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.status === 'ACTIVE'
                            ? 'success'
                            : p.status === 'COMPLETED'
                              ? 'default'
                              : 'secondary'
                        }
                      >
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canManageProject(p) && (
                        <div
                          className="inline-flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setTeamTarget(p);
                              setTeamOwnerIds(p.owners.map((o) => o.membershipId));
                              setTeamMemberIds(p.members.map((m) => m.membershipId));
                            }}
                          >
                            <Users className="size-3.5" />
                            Team
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditTarget(p);
                              setEditName(p.name);
                              setEditDesc(p.description ?? '');
                              setEditStart(toDateInputValue(p.startDate));
                              setEditEnd(toDateInputValue(p.endDate));
                              setEditStatus(p.status);
                            }}
                          >
                            <Pencil className="size-3.5" />
                            Edit
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Project Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Create Project</DialogTitle>
            <DialogDescription>
              Assign one or more Project Owners and add members from {companyName}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="p-name">Project Name</Label>
              <Input
                id="p-name"
                required
                placeholder="Q4 Platform Rollout"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="p-desc">Description</Label>
              <Input
                id="p-desc"
                placeholder="Optional project scope"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="p-start">Start Date</Label>
                <Input
                  id="p-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="p-end">End Date (optional)</Label>
                <Input
                  id="p-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Project Owners (1+ required)</Label>
                <div className="max-h-32 space-y-1 overflow-y-auto rounded-[var(--ds-radius)] border border-border p-1.5">
                  {members.map((m) => (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-[11px] hover:bg-secondary"
                    >
                      <input
                        type="checkbox"
                        checked={ownerIds.includes(m.id)}
                        onChange={() => toggleInList(m.id, setOwnerIds)}
                        className="accent-primary"
                      />
                      <span className="truncate">{m.user.fullName}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label>Project Members</Label>
                <div className="max-h-32 space-y-1 overflow-y-auto rounded-[var(--ds-radius)] border border-border p-1.5">
                  {members.map((m) => {
                    const isOwner = ownerIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-[11px] hover:bg-secondary"
                      >
                        <input
                          type="checkbox"
                          checked={isOwner || memberIds.includes(m.id)}
                          disabled={isOwner}
                          onChange={() => toggleInList(m.id, setMemberIds)}
                          className="accent-primary"
                        />
                        <span className="truncate">{m.user.fullName}</span>
                      </label>
                    );
                  })}
                </div>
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
              <Button type="submit" disabled={saving}>
                {saving ? 'Creating...' : 'Create Project'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Project Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
            <DialogDescription>Update project metadata, dates, or status.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateProject} className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="ep-name">Project Name</Label>
              <Input
                id="ep-name"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ep-desc">Description</Label>
              <Input
                id="ep-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="ep-start">Start Date</Label>
                <Input
                  id="ep-start"
                  type="date"
                  required
                  value={editStart}
                  onChange={(e) => setEditStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ep-end">End Date</Label>
                <Input
                  id="ep-end"
                  type="date"
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={editStatus}
                onValueChange={(v) => setEditStatus(v as ProjectStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                  <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manage Project Owners & Members Dialog */}
      <Dialog
        open={Boolean(teamTarget)}
        onOpenChange={(open) => !open && setTeamTarget(null)}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Manage Project Team</DialogTitle>
            <DialogDescription>
              Configure owners (multi-owner supported) and members for{' '}
              <strong>{teamTarget?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTeam} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Project Owners</Label>
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-[var(--ds-radius)] border border-border p-1.5">
                  {members.map((m) => (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-[11px] hover:bg-secondary"
                    >
                      <input
                        type="checkbox"
                        checked={teamOwnerIds.includes(m.id)}
                        onChange={() => toggleInList(m.id, setTeamOwnerIds)}
                        className="accent-primary"
                      />
                      <span className="truncate">{m.user.fullName}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label>Project Members</Label>
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-[var(--ds-radius)] border border-border p-1.5">
                  {members.map((m) => {
                    const isOwner = teamOwnerIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-[11px] hover:bg-secondary"
                      >
                        <input
                          type="checkbox"
                          checked={isOwner || teamMemberIds.includes(m.id)}
                          disabled={isOwner}
                          onChange={() => toggleInList(m.id, setTeamMemberIds)}
                          className="accent-primary"
                        />
                        <span className="truncate">{m.user.fullName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTeamTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Team'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Project Workspace: Tasks & Project Analytics */}
      <Dialog
        open={Boolean(detailProject)}
        onOpenChange={(open) => !open && setDetailProject(null)}
      >
        <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-[740px]">
          {detailProject && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-1.5 pr-6">
                  <Badge
                    variant={
                      detailProject.status === 'ACTIVE'
                        ? 'success'
                        : detailProject.status === 'COMPLETED'
                          ? 'default'
                          : 'secondary'
                    }
                  >
                    {detailProject.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(detailProject.startDate)} → {formatDate(detailProject.endDate)}
                  </span>
                </div>
                <DialogTitle className="pt-1 text-base">{detailProject.name}</DialogTitle>
                {detailProject.description && (
                  <DialogDescription>{detailProject.description}</DialogDescription>
                )}
              </DialogHeader>

              {detailLoading ? (
                <div className="space-y-2 py-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  {/* Project Analytics Summary */}
                  {projectTasks && (
                    <div className="space-y-2 rounded-[var(--ds-radius)] border border-border bg-secondary/30 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          <BarChart3 className="size-4 text-primary" />
                          Project Analytics Summary
                        </span>
                        <span className="font-mono text-xs font-semibold text-primary">
                          {projectTasks.summary.total > 0
                            ? Math.round(
                                (projectTasks.summary.completed /
                                  projectTasks.summary.total) *
                                  100,
                              )
                            : 0}
                          % Completed
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                        {[
                          { label: 'Total', val: projectTasks.summary.total, icon: ListTodo, color: 'text-primary' },
                          { label: 'Unassigned', val: projectTasks.summary.unassigned, icon: UserX, color: 'text-muted-foreground' },
                          { label: 'In Progress', val: projectTasks.summary.inProgress, icon: Clock, color: 'text-primary' },
                          { label: 'Completed', val: projectTasks.summary.completed, icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400' },
                          { label: 'Delayed', val: projectTasks.summary.delayed, icon: AlertTriangle, color: 'text-red-600 dark:text-red-400' },
                          { label: 'Blocked', val: projectTasks.summary.blocked, icon: OctagonAlert, color: 'text-amber-600 dark:text-amber-400' },
                        ].map((stat) => {
                          const Icon = stat.icon;
                          return (
                            <div
                              key={stat.label}
                              className="flex items-center justify-between gap-1.5 rounded-[var(--ds-radius)] border border-border bg-card px-2.5 py-1.5"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-[10px] text-muted-foreground">
                                  {stat.label}
                                </div>
                                <div className="text-sm font-semibold">{stat.val}</div>
                              </div>
                              <Icon className={`size-3.5 shrink-0 ${stat.color}`} />
                            </div>
                          );
                        })}
                      </div>

                      {projectTasks.summary.total > 0 && (
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className="bg-emerald-500"
                            style={{
                              width: `${(projectTasks.summary.completed / projectTasks.summary.total) * 100}%`,
                            }}
                          />
                          <div
                            className="bg-primary"
                            style={{
                              width: `${(projectTasks.summary.inProgress / projectTasks.summary.total) * 100}%`,
                            }}
                          />
                          <div
                            className="bg-red-500"
                            style={{
                              width: `${(projectTasks.summary.delayed / projectTasks.summary.total) * 100}%`,
                            }}
                          />
                        </div>
                      )}

                      {isAdminOrSuper &&
                        projectPerf &&
                        projectPerf.employees.filter((e) => e.totalTasks > 0).length > 0 && (
                          <div className="pt-1">
                            <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                              Team Delivery Breakdown (Project-Scoped)
                            </p>
                            <div className="space-y-1">
                              {projectPerf.employees
                                .filter((e) => e.totalTasks > 0)
                                .map((emp) => (
                                  <div
                                    key={emp.employee.membershipId}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-card px-2.5 py-1.5"
                                  >
                                    <span className="font-medium">
                                      {emp.employee.fullName}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                      <span>{emp.totalTasks} tasks</span>
                                      <span className="text-emerald-700">
                                        {emp.pctBeforeTime + emp.pctOnTime}% timely
                                      </span>
                                      <span className="text-red-700">
                                        {emp.pctDelayed}% delayed
                                      </span>
                                      {emp.totalBlockedHours > 0 && (
                                        <span className="text-amber-700">
                                          {emp.totalBlockedHours}h blocked
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Tasks Under Project */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <CheckSquare className="size-4 text-primary" />
                        Project Tasks ({projectTasks?.tasks.length ?? 0})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/tasks?projectId=${detailProject.id}`}>
                            <ExternalLink className="size-3.5" />
                            Open in Tasks
                          </Link>
                        </Button>
                        {isAdminOrSuper && (
                          <Button asChild size="sm" variant="outline">
                            <Link href="/analytics">
                              <BarChart3 className="size-3.5" />
                              Full Analytics
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>

                    {!projectTasks || projectTasks.tasks.length === 0 ? (
                      <p className="rounded border border-border py-6 text-center text-muted-foreground">
                        No tasks created in this project yet.
                      </p>
                    ) : (
                      <div className="max-h-72 space-y-1.5 overflow-y-auto">
                        {projectTasks.tasks.map((t) => (
                          <Link
                            key={t.id}
                            href={`/tasks?projectId=${detailProject.id}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--ds-radius)] border border-border bg-card px-3 py-2 transition-colors hover:bg-secondary/40"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {t.parentTaskId ? `↳ ${t.title}` : t.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {t.assignee ? t.assignee.fullName : 'Unassigned'} · Due{' '}
                                {new Date(t.currentDeadline).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <Badge
                                variant={
                                  t.status === 'COMPLETED'
                                    ? 'success'
                                    : t.status === 'DELAYED'
                                      ? 'destructive'
                                      : t.status === 'IN_PROGRESS'
                                        ? 'default'
                                        : 'secondary'
                                }
                              >
                                {t.status.replace('_', ' ')}
                              </Badge>
                              {t.isBlocked && (
                                <Badge variant="destructive">Blocked</Badge>
                              )}
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
