'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  OctagonAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { API_BASE_URL, apiRequest } from '@/lib/api-client';
import { authStorage } from '@/lib/auth-storage';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  CalendarTaskItem,
  MeCalendarResponse,
  Project,
  TaskStatus,
} from '@/types/api';

type CalendarViewMode = 'month' | 'week' | 'day';
const ALL_VALUE = '__all__';

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthGridDays(anchor: Date): Date[] {
  const startOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const startDay = startOfMonth.getDay(); // 0=Sun
  const gridStart = new Date(startOfMonth);
  gridStart.setDate(startOfMonth.getDate() - startDay);

  const days: Date[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    days.push(d);
  }
  return days;
}

function getWeekDays(anchor: Date): Date[] {
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - anchor.getDay());
  const days: Date[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}

function statusPillClasses(status: TaskStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'DELAYED':
      return 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300';
    case 'IN_PROGRESS':
      return 'border-[#bfd4ff] bg-[#eff4ff] text-[#0158ff] dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300';
    default:
      return 'border-border bg-secondary text-foreground';
  }
}

export default function CalendarPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const isAdminOrSuper =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';
  const timezone = React.useMemo(
    () =>
      user?.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      'Asia/Kolkata',
    [user?.timezone],
  );

  const [mode, setMode] = React.useState<CalendarViewMode>('month');
  const [anchor, setAnchor] = React.useState<Date>(() => new Date());
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [projectId, setProjectId] = React.useState<string>(ALL_VALUE);
  const [includeCompanyWide, setIncludeCompanyWide] = React.useState(isAdminOrSuper);

  const [items, setItems] = React.useState<CalendarTaskItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedItem, setSelectedItem] = React.useState<CalendarTaskItem | null>(null);
  const [selectedDateKey, setSelectedDateKey] = React.useState<string>(() =>
    toDateKey(new Date()),
  );
  const [icalOpen, setIcalOpen] = React.useState(false);
  const [icalFeedUrl, setIcalFeedUrl] = React.useState('');

  React.useEffect(() => {
    if (!companyId) return;
    apiRequest<Project[]>(`/companies/${companyId}/projects`, { silentLoader: true })
      .then(setProjects)
      .catch(() => {});
  }, [companyId]);

  const visibleDays = React.useMemo(() => {
    if (mode === 'month') return getMonthGridDays(anchor);
    if (mode === 'week') return getWeekDays(anchor);
    return [new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())];
  }, [mode, anchor]);

  const loadCalendar = React.useCallback(async () => {
    if (!companyId || visibleDays.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const from = new Date(visibleDays[0]);
      from.setHours(0, 0, 0, 0);
      const to = new Date(visibleDays[visibleDays.length - 1]);
      to.setHours(23, 59, 59, 999);

      const params = new URLSearchParams();
      params.set('from', from.toISOString());
      params.set('to', to.toISOString());
      params.set('tz', timezone);
      if (projectId !== ALL_VALUE) params.set('projectId', projectId);
      if (includeCompanyWide && isAdminOrSuper) {
        params.set('includeCompanyWide', 'true');
      }

      const res = await apiRequest<MeCalendarResponse>(
        `/companies/${companyId}/me/calendar?${params.toString()}`,
      );
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load calendar');
    } finally {
      setLoading(false);
    }
  }, [companyId, visibleDays, timezone, projectId, includeCompanyWide, isAdminOrSuper]);

  React.useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  function shiftDate(step: number) {
    const next = new Date(anchor);
    if (mode === 'month') next.setMonth(next.getMonth() + step);
    else if (mode === 'week') next.setDate(next.getDate() + step * 7);
    else next.setDate(next.getDate() + step);
    setAnchor(next);
    setSelectedDateKey(toDateKey(next));
  }

  async function handleComplete(taskId: string) {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/tasks/${taskId}/complete`, {
        method: 'POST',
      });
      toast.success('Task completed');
      setSelectedItem(null);
      await loadCalendar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to complete task');
    }
  }

  async function handleOpenIcal() {
    if (!companyId) return;
    setIcalOpen(true);
    try {
      const res = await apiRequest<{ token: string; feedPath: string }>(
        `/companies/${companyId}/me/calendar/feed-url?includeCompanyWide=${includeCompanyWide && isAdminOrSuper}`,
      );
      const apiOrigin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
      setIcalFeedUrl(`${apiOrigin}${res.feedPath}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to build iCal feed');
    }
  }

  async function handleDownloadIcs() {
    if (!companyId) return;
    try {
      const token = authStorage.getAccessToken();
      const res = await fetch(
        `${API_BASE_URL}/companies/${companyId}/me/calendar.ics?includeCompanyWide=${includeCompanyWide && isAdminOrSuper}`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'x-company-id': companyId,
          },
        },
      );
      if (!res.ok) throw new Error('Failed to download .ics file');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'taskflow-deadlines.ics';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Downloaded .ics calendar file');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed');
    }
  }

  const itemsByDate = React.useMemo(() => {
    const map = new Map<string, CalendarTaskItem[]>();
    for (const item of items) {
      const list = map.get(item.localDateKey) ?? [];
      list.push(item);
      map.set(item.localDateKey, list);
    }
    return map;
  }, [items]);

  const todayKey = toDateKey(new Date());
  const headerLabel =
    mode === 'month'
      ? anchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : mode === 'week'
        ? `Week of ${visibleDays[0].toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })}`
        : anchor.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Calendar View
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Task &amp; sub-task deadlines in <strong>{timezone}</strong>. Extended deadlines
            appear on their current due date.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleOpenIcal()}
            disabled={!companyId}
          >
            <CalendarPlus className="size-3" />
            iCal Feed
          </Button>
          <span className="rounded border border-[#bfd4ff] bg-[#eff4ff] px-1.5 py-0.5 text-[#0158ff]">
            In Progress
          </span>
          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
            Completed
          </span>
          <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-red-800">
            Delayed
          </span>
          <span className="inline-flex items-center gap-0.5 rounded border border-border bg-card px-1.5 py-0.5 text-amber-700">
            <OctagonAlert className="size-2.5" />
            Blocked
          </span>
        </div>
      </div>

      {/* Controls */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <div className="flex items-center gap-1.5">
            <Button size="icon" variant="outline" onClick={() => shiftDate(-1)}>
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const now = new Date();
                setAnchor(now);
                setSelectedDateKey(toDateKey(now));
              }}
            >
              Today
            </Button>
            <Button size="icon" variant="outline" onClick={() => shiftDate(1)}>
              <ChevronRight className="size-3.5" />
            </Button>
            <span className="ml-1 text-xs font-semibold">{headerLabel}</span>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <Select value={projectId} onValueChange={setProjectId}>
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

            {isAdminOrSuper && (
              <Button
                size="sm"
                variant={includeCompanyWide ? 'default' : 'outline'}
                onClick={() => setIncludeCompanyWide((v) => !v)}
              >
                {includeCompanyWide ? 'Company Calendar' : 'My Tasks Only'}
              </Button>
            )}

            <div className="inline-flex rounded-[var(--ds-radius)] border border-border bg-background p-0.5">
              {(['month', 'week', 'day'] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={mode === m ? 'default' : 'ghost'}
                  onClick={() => setMode(m)}
                  className="capitalize"
                >
                  {m}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grid */}
      {loading ? (
        <Skeleton className="h-[460px] w-full" />
      ) : mode === 'day' ? (
        <Card>
          <CardContent className="space-y-1.5 pt-3">
            {(itemsByDate.get(toDateKey(visibleDays[0])) ?? []).length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                No deadlines scheduled on this day.
              </p>
            ) : (
              (itemsByDate.get(toDateKey(visibleDays[0])) ?? []).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className={cn(
                    'flex w-full cursor-pointer flex-col gap-1 rounded-[var(--ds-radius)] border px-3 py-2 text-left transition-opacity hover:opacity-90 sm:flex-row sm:items-center sm:justify-between',
                    statusPillClasses(item.status),
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-mono text-[11px] font-semibold">
                      {item.localTimeLabel}
                    </span>
                    <span className="truncate text-xs font-medium">{item.title}</span>
                    {item.isBlocked && <OctagonAlert className="size-3.5 shrink-0 text-amber-700" />}
                  </div>
                  <span className="text-[11px] opacity-80">
                    {item.project.name}
                    {item.assignee ? ` · ${item.assignee.fullName}` : ''}
                  </span>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile Month Dot Grid + Selected Day Agenda */}
          {mode === 'month' && (
            <div className="space-y-2.5 md:hidden">
              <Card className="overflow-hidden">
                <div className="grid grid-cols-7 border-b border-border bg-secondary/40 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                    <div key={`${d}-${idx}`} className="py-1.5">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {visibleDays.map((day) => {
                    const key = toDateKey(day);
                    const dayItems = itemsByDate.get(key) ?? [];
                    const inCurrentMonth = day.getMonth() === anchor.getMonth();
                    const isToday = key === todayKey;
                    const isSelected = key === selectedDateKey;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedDateKey(key)}
                        className={cn(
                          'flex min-h-[52px] flex-col items-center justify-between border-b border-r border-border/60 py-1.5 transition-colors',
                          !inCurrentMonth && 'bg-secondary/20 text-muted-foreground',
                          isSelected && 'bg-accent/70 ring-1 ring-inset ring-primary/40',
                        )}
                      >
                        <span
                          className={cn(
                            'inline-flex size-6 items-center justify-center rounded-full text-[11px] font-medium',
                            isToday && 'bg-primary text-primary-foreground',
                            isSelected && !isToday && 'bg-foreground text-background',
                          )}
                        >
                          {day.getDate()}
                        </span>
                        <div className="flex h-2 items-center gap-0.5">
                          {dayItems.slice(0, 3).map((item) => (
                            <span
                              key={item.id}
                              className={cn(
                                'size-1.5 rounded-full',
                                item.status === 'DELAYED'
                                  ? 'bg-red-500'
                                  : item.status === 'COMPLETED'
                                    ? 'bg-emerald-500'
                                    : item.isBlocked
                                      ? 'bg-amber-500'
                                      : 'bg-primary',
                              )}
                            />
                          ))}
                          {dayItems.length > 3 && (
                            <span className="text-[8px] font-semibold text-muted-foreground">
                              +
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <CardContent className="space-y-1.5 pt-3">
                  <div className="flex items-center justify-between border-b border-border pb-1.5">
                    <span className="text-xs font-semibold">
                      {new Date(`${selectedDateKey}T12:00:00`).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {(itemsByDate.get(selectedDateKey) ?? []).length} deadline
                      {(itemsByDate.get(selectedDateKey) ?? []).length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {(itemsByDate.get(selectedDateKey) ?? []).length === 0 ? (
                    <p className="py-5 text-center text-xs text-muted-foreground">
                      No deadlines scheduled on this date.
                    </p>
                  ) : (
                    (itemsByDate.get(selectedDateKey) ?? []).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className={cn(
                          'flex w-full flex-col gap-0.5 rounded-[var(--ds-radius)] border px-2.5 py-2 text-left',
                          statusPillClasses(item.status),
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold">{item.title}</span>
                          <span className="shrink-0 font-mono text-[10px]">
                            {item.localTimeLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] opacity-80">
                          {item.isBlocked && <OctagonAlert className="size-3 text-amber-700" />}
                          <span className="truncate">
                            {item.project.name}
                            {item.assignee ? ` · ${item.assignee.fullName}` : ''}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Mobile Stacked Week Agenda */}
          {mode === 'week' && (
            <div className="space-y-2 md:hidden">
              {visibleDays.map((day) => {
                const key = toDateKey(day);
                const dayItems = itemsByDate.get(key) ?? [];
                const isToday = key === todayKey;

                return (
                  <Card key={key}>
                    <CardContent className="space-y-1.5 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'text-xs font-semibold',
                            isToday && 'text-primary',
                          )}
                        >
                          {day.toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                          {isToday ? ' · Today' : ''}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {dayItems.length} item{dayItems.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      {dayItems.length === 0 ? (
                        <p className="text-[11px] text-muted-foreground">No deadlines</p>
                      ) : (
                        dayItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-[var(--ds-radius)] border px-2.5 py-1.5 text-left text-xs',
                              statusPillClasses(item.status),
                            )}
                          >
                            <span className="truncate font-medium">{item.title}</span>
                            <span className="shrink-0 font-mono text-[10px]">
                              {item.localTimeLabel}
                            </span>
                          </button>
                        ))
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Desktop 7-Column Month / Week Grid */}
          <Card className="hidden overflow-hidden md:block">
            <div className="grid grid-cols-7 border-b border-border bg-secondary/40 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1.5">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {visibleDays.map((day) => {
                const key = toDateKey(day);
                const dayItems = itemsByDate.get(key) ?? [];
                const inCurrentMonth = day.getMonth() === anchor.getMonth();
                const isToday = key === todayKey;

                return (
                  <div
                    key={key}
                    className={cn(
                      'min-h-[96px] border-b border-r border-border/70 p-1.5',
                      mode === 'week' && 'min-h-[280px]',
                      !inCurrentMonth && mode === 'month' && 'bg-secondary/20 text-muted-foreground',
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={cn(
                          'inline-flex size-5 items-center justify-center rounded-full text-[11px] font-medium',
                          isToday && 'bg-primary text-primary-foreground',
                        )}
                      >
                        {day.getDate()}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {dayItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-1 rounded border px-1 py-0.5 text-left text-[10px] leading-tight transition-opacity hover:opacity-85',
                            statusPillClasses(item.status),
                          )}
                        >
                          {item.isBlocked && (
                            <OctagonAlert className="size-2.5 shrink-0 text-amber-700" />
                          )}
                          <span className="shrink-0 font-mono">{item.localTimeLabel}</span>
                          <span className="truncate font-medium">{item.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {/* Calendar Task Detail Modal */}
      <Dialog
        open={Boolean(selectedItem)}
        onOpenChange={(open) => !open && setSelectedItem(null)}
      >
        <DialogContent>
          {selectedItem && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary">{selectedItem.project.name}</Badge>
                  <Badge
                    variant={
                      selectedItem.status === 'COMPLETED'
                        ? 'success'
                        : selectedItem.status === 'DELAYED'
                          ? 'destructive'
                          : 'default'
                    }
                  >
                    {selectedItem.status.replace('_', ' ')}
                  </Badge>
                  {selectedItem.isBlocked && <Badge variant="warning">Blocked</Badge>}
                </div>
                <DialogTitle className="pt-1">{selectedItem.title}</DialogTitle>
                <DialogDescription>
                  Assigned to {selectedItem.assignee?.fullName ?? 'Unassigned'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Deadline</span>
                  <span className="font-medium">
                    {new Date(selectedItem.currentDeadline).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Original Deadline</span>
                  <span className="font-medium">
                    {new Date(selectedItem.originalDeadline).toLocaleString()}
                  </span>
                </div>
                {selectedItem.activeBlockReason && (
                  <div className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
                    Blocked: {selectedItem.activeBlockReason}
                  </div>
                )}

                <div className="flex items-center justify-end gap-1.5 pt-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/tasks">Open Tasks Workspace</Link>
                  </Button>
                  {selectedItem.status !== 'COMPLETED' && (
                    <Button
                      size="sm"
                      onClick={() => void handleComplete(selectedItem.id)}
                    >
                      <CheckCircle2 className="size-3" />
                      Mark Completed
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* iCal Feed & Download Dialog */}
      <Dialog open={icalOpen} onOpenChange={setIcalOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>External Calendar Sync (iCal)</DialogTitle>
            <DialogDescription>
              Subscribe in Apple Calendar, Google Calendar, or Outlook using this signed live feed URL or download a one-time `.ics` snapshot.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="flex gap-1.5">
              <Input readOnly value={icalFeedUrl || 'Generating signed URL...'} />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!icalFeedUrl}
                onClick={async () => {
                  await navigator.clipboard.writeText(icalFeedUrl);
                  toast.success('Copied iCal feed URL');
                }}
              >
                <Copy className="size-3" />
                Copy
              </Button>
            </div>
            <div className="flex justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleDownloadIcs()}
              >
                <Download className="size-3" />
                Download .ics
              </Button>
              <Button type="button" size="sm" onClick={() => setIcalOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
