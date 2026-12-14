'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Download,
  FileUp,
  History,
  Mail,
  MapPin,
  MessageSquarePlus,
  Phone,
  Plus,
  Send,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { CrmAccessGate } from '@/components/crm/crm-access-gate';
import { LeadStatusBadge } from '@/components/leads/lead-status-badge';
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
import { API_BASE_URL, apiRequest } from '@/lib/api-client';
import { authStorage } from '@/lib/auth-storage';
import { hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import type {
  CompanyMembershipItem,
  LeadDetailResponse,
  LeadStatus,
  Project,
  TaskPriority,
} from '@/types/api';

const LEAD_STAGES: LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL',
  'WON',
  'LOST',
];

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const leadId = params?.id;

  const canView = hasCrmPermission(user, 'lead.view');
  const canEdit = hasCrmPermission(user, 'lead.edit');
  const canTransfer = hasCrmPermission(user, 'lead.transfer');
  const canArchive = hasCrmPermission(user, 'lead.archive');
  const canDelete = hasCrmPermission(user, 'lead.delete');

  const [lead, setLead] = React.useState<LeadDetailResponse | null>(null);
  const [members, setMembers] = React.useState<CompanyMembershipItem[]>([]);
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [noteText, setNoteText] = React.useState('');
  const [meetingTitle, setMeetingTitle] = React.useState('');
  const [meetingTranscript, setMeetingTranscript] = React.useState('');
  const [followUpAt, setFollowUpAt] = React.useState('');
  const [followUpNote, setFollowUpNote] = React.useState('');
  const [transferTargetId, setTransferTargetId] = React.useState('');
  const [coAssigneeIds, setCoAssigneeIds] = React.useState<string[]>([]);

  const [taskModalOpen, setTaskModalOpen] = React.useState(false);
  const [taskProjectId, setTaskProjectId] = React.useState('');
  const [taskTitle, setTaskTitle] = React.useState('');
  const [taskDescription, setTaskDescription] = React.useState('');
  const [taskPriority, setTaskPriority] = React.useState<TaskPriority>('NORMAL');
  const [taskAssigneeId, setTaskAssigneeId] = React.useState('__none__');
  const [taskDeadline, setTaskDeadline] = React.useState('');
  const [savingTask, setSavingTask] = React.useState(false);

  const loadDetail = React.useCallback(async () => {
    if (!companyId || !leadId || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [detail, memberList, projectList] = await Promise.all([
        apiRequest<LeadDetailResponse>(`/companies/${companyId}/leads/${leadId}`),
        apiRequest<CompanyMembershipItem[]>(`/companies/${companyId}/members`, {
          silentLoader: true,
        }),
        apiRequest<Project[]>(`/companies/${companyId}/projects`, {
          silentLoader: true,
        }).catch(() => []),
      ]);
      setLead(detail);
      setMembers(memberList.filter((m) => m.status === 'ACTIVE'));
      setProjects(projectList.filter((p) => p.status === 'ACTIVE'));
      setTransferTargetId(detail.ownerMembershipId ?? '');
      setCoAssigneeIds(detail.coAssignees.map((c) => c.membershipId));
      if (!taskProjectId && projectList.length > 0) {
        setTaskProjectId(projectList[0].id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load lead');
    } finally {
      setLoading(false);
    }
  }, [companyId, leadId, canView, taskProjectId]);

  React.useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (!canView) {
    return <CrmAccessGate moduleName="Lead Detail" />;
  }

  async function handleStatusChange(nextStatus: LeadStatus) {
    if (!companyId || !lead) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`Status updated to ${nextStatus}`);
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !lead || !noteText.trim()) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ text: noteText.trim() }),
      });
      setNoteText('');
      toast.success('Note added');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add note');
    }
  }

  async function handleAddMeetingNote(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !lead || !meetingTitle.trim() || !meetingTranscript.trim()) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/meeting-notes`, {
        method: 'POST',
        body: JSON.stringify({
          title: meetingTitle.trim(),
          transcript: meetingTranscript.trim(),
        }),
      });
      setMeetingTitle('');
      setMeetingTranscript('');
      toast.success('Meeting note saved');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save meeting note');
    }
  }

  async function handleAddFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !lead || !followUpAt || !followUpNote.trim()) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/follow-ups`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledAt: new Date(followUpAt).toISOString(),
          note: followUpNote.trim(),
        }),
      });
      setFollowUpAt('');
      setFollowUpNote('');
      toast.success('Follow-up scheduled');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to schedule follow-up');
    }
  }

  async function handleToggleFollowUp(followUpId: string, completed: boolean) {
    if (!companyId || !lead) return;
    try {
      await apiRequest(
        `/companies/${companyId}/leads/${lead.id}/follow-ups/${followUpId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ completed }),
        },
      );
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update follow-up');
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !companyId || !lead) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const token = authStorage.getAccessToken();
      const res = await fetch(
        `${API_BASE_URL}/companies/${companyId}/leads/${lead.id}/files`,
        {
          method: 'POST',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'x-company-id': companyId,
          },
          body: fd,
        },
      );
      if (!res.ok) throw new Error('File upload failed');
      toast.success(`Uploaded "${file.name}"`);
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    }
  }

  async function handleDownloadFile(fileId: string, originalName: string) {
    if (!companyId || !lead) return;
    try {
      const token = authStorage.getAccessToken();
      const res = await fetch(
        `${API_BASE_URL}/companies/${companyId}/leads/${lead.id}/files/${fileId}/download`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'x-company-id': companyId,
          },
        },
      );
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed');
    }
  }

  async function handleTransfer() {
    if (!companyId || !lead || !transferTargetId) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/transfer`, {
        method: 'POST',
        body: JSON.stringify({ targetMembershipId: transferTargetId }),
      });
      toast.success('Lead ownership transferred');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer failed');
    }
  }

  async function handleSaveCoAssignees() {
    if (!companyId || !lead) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/co-assign`, {
        method: 'POST',
        body: JSON.stringify({ membershipIds: coAssigneeIds }),
      });
      toast.success('Updated co-assignees');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Co-assign failed');
    }
  }

  async function handleCreateLinkedTask(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !lead || !taskProjectId || !taskTitle.trim() || !taskDeadline) return;
    setSavingTask(true);
    try {
      await apiRequest(`/companies/${companyId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          projectId: taskProjectId,
          leadId: lead.id,
          title: taskTitle.trim(),
          description: taskDescription.trim() || undefined,
          priority: taskPriority,
          assigneeMembershipId:
            taskAssigneeId !== '__none__' ? taskAssigneeId : undefined,
          deadline: new Date(taskDeadline).toISOString(),
        }),
      });
      toast.success('Linked task created');
      setTaskModalOpen(false);
      setTaskTitle('');
      setTaskDescription('');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setSavingTask(false);
    }
  }

  async function handleArchive() {
    if (!companyId || !lead) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/archive`, {
        method: 'POST',
      });
      toast.success(lead.isArchived ? 'Lead restored' : 'Lead archived');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Archive failed');
    }
  }

  async function handleDelete() {
    if (!companyId || !lead) return;
    if (!window.confirm(`Delete lead "${lead.name}" permanently?`)) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}`, {
        method: 'DELETE',
      });
      toast.success('Lead deleted');
      router.push('/leads');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!lead) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-xs text-muted-foreground">
          Lead not found or you do not have permission to view it.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/leads">
              <ArrowLeft className="size-3.5" />
              Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold tracking-tight">
                {lead.name}
              </h1>
              <LeadStatusBadge status={lead.status} />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {lead.companyName ?? 'No company'} · Source: {lead.source}
              {lead.value !== null && lead.value !== undefined
                ? ` · ${lead.currency} ${lead.value.toLocaleString()}`
                : ''}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left / Main Column */}
        <div className="space-y-4 lg:col-span-2">
          {/* Lead Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Lead Overview</CardTitle>
              <CardDescription>Contact profile &amp; quick stage switcher</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="size-3.5" />
                  <span>{lead.email ?? 'No email'}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="size-3.5" />
                  <span>
                    {lead.phone ? `${lead.countryCode ?? ''}${lead.phone}` : 'No phone'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-3.5" />
                  <span>
                    {[lead.state, lead.country].filter(Boolean).join(', ') || 'No location'}
                  </span>
                </div>
                {lead.alternativeContact?.name && (
                  <div className="text-muted-foreground">
                    Alt: {lead.alternativeContact.name}{' '}
                    {lead.alternativeContact.phone
                      ? `(${lead.alternativeContact.phone})`
                      : ''}
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap gap-1.5 border-t border-border pt-2.5">
                  {LEAD_STAGES.map((stage) => (
                    <Button
                      key={stage}
                      size="sm"
                      variant={lead.status === stage ? 'default' : 'outline'}
                      onClick={() => void handleStatusChange(stage)}
                    >
                      {stage}
                    </Button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notes & Meeting Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <MessageSquarePlus className="size-4 text-primary" />
                Notes &amp; Meeting Transcripts
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {canEdit && (
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <Input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add a quick timestamped note..."
                  />
                  <Button type="submit" size="sm">
                    <Send className="size-3.5" />
                    Add
                  </Button>
                </form>
              )}

              <div className="space-y-2">
                {lead.notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-md border border-border bg-muted/20 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {n.author?.user.fullName ?? 'System'}
                      </span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap">{n.text}</p>
                  </div>
                ))}
              </div>

              {canEdit && (
                <form
                  onSubmit={handleAddMeetingNote}
                  className="space-y-2 border-t border-border pt-3"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Add Meeting Note
                  </div>
                  <Input
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    placeholder="Meeting title (e.g. Discovery Call)"
                  />
                  <textarea
                    value={meetingTranscript}
                    onChange={(e) => setMeetingTranscript(e.target.value)}
                    placeholder="Meeting notes or transcript..."
                    rows={3}
                    className="w-full rounded-[var(--ds-radius-control)] border border-input bg-background px-3 py-2 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Save Meeting Note
                  </Button>
                </form>
              )}

              {lead.meetingNotes.length > 0 && (
                <div className="space-y-2">
                  {lead.meetingNotes.map((mn) => (
                    <div
                      key={mn.id}
                      className="rounded-md border border-border p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>{mn.title}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(mn.heldAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                        {mn.transcript}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Files */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FileUp className="size-4 text-primary" />
                  Files &amp; Attachments
                </CardTitle>
              </div>
              {canEdit && (
                <label className="cursor-pointer">
                  <input type="file" className="hidden" onChange={handleFileUpload} />
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-[var(--ds-radius-control)] border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted">
                    <Plus className="size-3.5" />
                    Upload File
                  </span>
                </label>
              )}
            </CardHeader>
            <CardContent>
              {lead.files.length === 0 ? (
                <div className="text-xs text-muted-foreground">
                  No files uploaded yet.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {lead.files.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <div>
                        <div className="font-medium">{f.originalName}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {Math.round(f.sizeBytes / 1024)} KB ·{' '}
                          {new Date(f.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDownloadFile(f.id, f.originalName)}
                      >
                        <Download className="size-3.5" />
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Linked Tasks */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CheckSquare className="size-4 text-primary" />
                  Linked Tasks ({lead.tasks.length})
                </CardTitle>
                <CardDescription>
                  Native TaskFlow tasks linked to this lead
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                <Plus className="size-3.5" />
                New Task
              </Button>
            </CardHeader>
            <CardContent>
              {lead.tasks.length === 0 ? (
                <div className="text-xs text-muted-foreground">
                  No tasks linked to this lead yet.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {lead.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <div>
                        <Link
                          href={`/tasks?taskId=${t.id}`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {t.title}
                        </Link>
                        <div className="text-[10px] text-muted-foreground">
                          {t.project?.name ?? 'Project'} ·{' '}
                          {t.assignee?.user.fullName ?? 'Unassigned'} · Due{' '}
                          {new Date(t.currentDeadline).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline">{t.priority}</Badge>
                        <Badge variant="secondary">{t.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <History className="size-4 text-primary" />
                Activity Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {lead.activities.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between border-b border-border/60 pb-1.5 text-xs last:border-0"
                >
                  <div>
                    <span className="font-medium">{a.actorName}</span>{' '}
                    <span className="text-muted-foreground">{a.message}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right / Side Column */}
        <div className="space-y-4">
          {/* Ownership & Assignment */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <UserCheck className="size-4 text-primary" />
                Ownership &amp; Assignment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label>Primary Owner</Label>
                <div className="text-xs font-medium">
                  {lead.owner?.user.fullName ?? 'Unassigned'}
                </div>
                {canTransfer && (
                  <div className="flex gap-1.5 pt-1">
                    <Select
                      value={transferTargetId}
                      onValueChange={setTransferTargetId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select new owner" />
                      </SelectTrigger>
                      <SelectContent>
                        {members.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.user.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="outline" onClick={handleTransfer}>
                      Transfer
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 border-t border-border pt-3">
                <Label className="flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  Co-Assignees
                </Label>
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-border p-2">
                  {members.map((m) => (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center gap-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={coAssigneeIds.includes(m.id)}
                        onChange={(e) =>
                          setCoAssigneeIds((prev) =>
                            e.target.checked
                              ? [...prev, m.id]
                              : prev.filter((id) => id !== m.id),
                          )
                        }
                        className="size-3.5 accent-primary"
                      />
                      <span>{m.user.fullName}</span>
                    </label>
                  ))}
                </div>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={handleSaveCoAssignees}
                  >
                    Save Co-Assignees
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Follow-ups */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CalendarClock className="size-4 text-primary" />
                Follow-ups
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {canEdit && (
                <form onSubmit={handleAddFollowUp} className="space-y-2">
                  <Input
                    type="datetime-local"
                    required
                    value={followUpAt}
                    onChange={(e) => setFollowUpAt(e.target.value)}
                  />
                  <Input
                    required
                    value={followUpNote}
                    onChange={(e) => setFollowUpNote(e.target.value)}
                    placeholder="Follow-up action..."
                  />
                  <Button type="submit" size="sm" className="w-full">
                    Schedule Follow-up
                  </Button>
                </form>
              )}

              <div className="space-y-2">
                {lead.followUps.map((fu) => (
                  <div
                    key={fu.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-border p-2 text-xs"
                  >
                    <div>
                      <div
                        className={
                          fu.completedAt
                            ? 'line-through text-muted-foreground'
                            : 'font-medium'
                        }
                      >
                        {fu.note}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {new Date(fu.scheduledAt).toLocaleString()}
                      </div>
                    </div>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void handleToggleFollowUp(fu.id, !fu.completedAt)
                        }
                      >
                        <CheckCircle2
                          className={`size-4 ${
                            fu.completedAt ? 'text-emerald-500' : 'text-muted-foreground'
                          }`}
                        />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Lifecycle */}
          {(canArchive || canDelete) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Lifecycle Actions</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {canArchive && (
                  <Button variant="outline" size="sm" onClick={handleArchive}>
                    <Archive className="size-3.5" />
                    {lead.isArchived ? 'Restore Lead' : 'Archive Lead'}
                  </Button>
                )}
                {canDelete && (
                  <Button variant="destructive" size="sm" onClick={handleDelete}>
                    <Trash2 className="size-3.5" />
                    Delete Permanently
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Create Linked Task Dialog */}
      <Dialog open={taskModalOpen} onOpenChange={setTaskModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Task for {lead.name}</DialogTitle>
            <DialogDescription>
              Creates a native TaskFlow task pre-linked to this lead.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateLinkedTask} className="space-y-3">
            <div className="space-y-1">
              <Label>Project *</Label>
              <Select value={taskProjectId} onValueChange={setTaskProjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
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
            <div className="space-y-1">
              <Label>Title *</Label>
              <Input
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={`Follow up with ${lead.name}`}
              />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                placeholder="Context for assignee..."
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Priority</Label>
                <Select
                  value={taskPriority}
                  onValueChange={(v) => setTaskPriority(v as TaskPriority)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">LOW</SelectItem>
                    <SelectItem value="NORMAL">NORMAL</SelectItem>
                    <SelectItem value="HIGH">HIGH</SelectItem>
                    <SelectItem value="URGENT">URGENT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Assignee</Label>
                <Select value={taskAssigneeId} onValueChange={setTaskAssigneeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Optional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Unassigned</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.user.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Deadline *</Label>
              <Input
                type="datetime-local"
                required
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTaskModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingTask}>
                {savingTask ? 'Creating...' : 'Create Linked Task'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
