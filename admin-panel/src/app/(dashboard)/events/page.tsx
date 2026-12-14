'use client';

import * as React from 'react';
import { CalendarRange, CheckCircle2, MapPin, Plus, Target, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { CrmAccessGate } from '@/components/crm/crm-access-gate';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatCard,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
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
import { apiRequest } from '@/lib/api-client';
import { hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import type { CrmEventItem, EventStatus, EventType } from '@/types/api';

interface EventAnalyticsResponse {
  summary: {
    totalEvents: number;
    totalCapacity: number;
    totalAttendees: number;
    totalLeadsCaptured: number;
    totalInterested: number;
    totalFinalized: number;
    totalWonLeads: number;
  };
}

export default function EventsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;

  const canView = hasCrmPermission(user, 'event.view');
  const canManage = hasCrmPermission(user, 'event.manage');

  const [events, setEvents] = React.useState<CrmEventItem[]>([]);
  const [summary, setSummary] = React.useState<EventAnalyticsResponse['summary'] | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CrmEventItem | null>(null);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [type, setType] = React.useState<EventType>('WEBINAR');
  const [status, setStatus] = React.useState<EventStatus>('UPCOMING');
  const [location, setLocation] = React.useState('');
  const [startsAt, setStartsAt] = React.useState('');
  const [capacity, setCapacity] = React.useState('100');
  const [attendees, setAttendees] = React.useState('0');
  const [saving, setSaving] = React.useState(false);

  const loadEvents = React.useCallback(async () => {
    if (!companyId || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [list, analytics] = await Promise.all([
        apiRequest<CrmEventItem[]>(`/companies/${companyId}/events`),
        apiRequest<EventAnalyticsResponse>(`/companies/${companyId}/events/analytics`),
      ]);
      setEvents(list);
      setSummary(analytics.summary);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [companyId, canView]);

  React.useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  if (!canView) {
    return <CrmAccessGate moduleName="Events" />;
  }

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setType('WEBINAR');
    setStatus('UPCOMING');
    setLocation('');
    setStartsAt('');
    setCapacity('100');
    setAttendees('0');
    setDialogOpen(true);
  }

  function openEdit(ev: CrmEventItem) {
    setEditing(ev);
    setName(ev.name);
    setDescription(ev.description ?? '');
    setType(ev.type);
    setStatus(ev.status);
    setLocation(ev.location ?? '');
    setStartsAt(ev.startsAt.slice(0, 16));
    setCapacity(String(ev.capacity));
    setAttendees(String(ev.attendees));
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !name.trim() || !startsAt) return;
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim() || undefined,
        type,
        status,
        location: location.trim() || undefined,
        startsAt: new Date(startsAt).toISOString(),
        capacity: Number(capacity) || 0,
        attendees: Number(attendees) || 0,
      };
      if (editing) {
        await apiRequest(`/companies/${companyId}/events/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        toast.success('Event updated');
      } else {
        await apiRequest(`/companies/${companyId}/events`, {
          method: 'POST',
          body: JSON.stringify(body),
        });
        toast.success('Event created');
      }
      setDialogOpen(false);
      await loadEvents();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(ev: CrmEventItem) {
    if (!companyId) return;
    if (!window.confirm(`Delete event "${ev.name}"?`)) return;
    try {
      await apiRequest(`/companies/${companyId}/events/${ev.id}`, {
        method: 'DELETE',
      });
      toast.success('Event deleted');
      await loadEvents();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight">Events &amp; ROI</h1>
          <p className="text-[11px] text-muted-foreground">
            Track webinars, conferences, and lead capture conversion performance.
          </p>
        </div>
        {canManage && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="size-3.5" />
            New Event
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Events"
          value={summary?.totalEvents ?? 0}
          icon={CalendarRange}
        />
        <StatCard
          label="Attendees"
          value={summary?.totalAttendees ?? 0}
          hint={`Capacity: ${summary?.totalCapacity ?? 0}`}
          icon={Users}
        />
        <StatCard
          label="Leads Captured"
          value={summary?.totalLeadsCaptured ?? 0}
          hint={`${summary?.totalWonLeads ?? 0} closed won`}
          icon={Target}
        />
        <StatCard
          label="Finalized"
          value={summary?.totalFinalized ?? 0}
          hint={`Interested: ${summary?.totalInterested ?? 0}`}
          icon={CheckCircle2}
        />
      </div>

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-muted-foreground">
            No events created yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <Card key={ev.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">{ev.name}</CardTitle>
                    <CardDescription>{ev.type}</CardDescription>
                  </div>
                  <Badge variant="outline">{ev.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {ev.description && (
                  <p className="line-clamp-2 text-muted-foreground">{ev.description}</p>
                )}
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <CalendarRange className="size-3.5" />
                  <span>{new Date(ev.startsAt).toLocaleString()}</span>
                </div>
                {ev.location && (
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <MapPin className="size-3.5" />
                    <span>{ev.location}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant="secondary">
                    Attendees: {ev.attendees}/{ev.capacity}
                  </Badge>
                  <Badge variant="default">Leads: {ev.leadsCaptured}</Badge>
                  <Badge variant="success">Won: {ev.wonLeads}</Badge>
                </div>
                {canManage && (
                  <div className="flex justify-end gap-1.5 border-t border-border pt-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(ev)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDelete(ev)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Event' : 'New Event'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="SaaS Growth Webinar"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Type</Label>
                <Select value={type} onValueChange={(v) => setType(v as EventType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WEBINAR">WEBINAR</SelectItem>
                    <SelectItem value="CONFERENCE">CONFERENCE</SelectItem>
                    <SelectItem value="MEETUP">MEETUP</SelectItem>
                    <SelectItem value="INTERNAL">INTERNAL</SelectItem>
                    <SelectItem value="EXHIBITION">EXHIBITION</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as EventStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UPCOMING">UPCOMING</SelectItem>
                    <SelectItem value="LIVE">LIVE</SelectItem>
                    <SelectItem value="PAST">PAST</SelectItem>
                    <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Starts At *</Label>
                <Input
                  type="datetime-local"
                  required
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Location / URL</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Zoom / Mumbai"
                />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Capacity</Label>
                <Input
                  type="number"
                  min={0}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Attendees</Label>
                <Input
                  type="number"
                  min={0}
                  value={attendees}
                  onChange={(e) => setAttendees(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Event notes..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Event'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
