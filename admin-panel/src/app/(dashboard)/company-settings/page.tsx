'use client';

import * as React from 'react';
import { Save, Send, Settings2 } from 'lucide-react';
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
import { useAuth } from '@/providers/auth-provider';
import { CompanySettings } from '@/types/api';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Dubai',
  'Asia/Singapore',
];

export default function CompanySettingsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Selected Company';
  const canEdit =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [earlyCompletionHours, setEarlyCompletionHours] = React.useState('24');
  const [weightBeforeTime, setWeightBeforeTime] = React.useState('1');
  const [weightOnTime, setWeightOnTime] = React.useState('0.7');
  const [weightDelayed, setWeightDelayed] = React.useState('1');
  const [minTasksForRanking, setMinTasksForRanking] = React.useState('5');
  const [allowProjectOwnersCreateProjects, setAllowProjectOwnersCreateProjects] =
    React.useState(false);
  const [defaultTimezone, setDefaultTimezone] = React.useState('Asia/Kolkata');
  const [dailySummaryHour, setDailySummaryHour] = React.useState('8');
  const [slackWebhookUrl, setSlackWebhookUrl] = React.useState('');
  const [emailDigestEnabled, setEmailDigestEnabled] = React.useState(false);
  const [currency, setCurrency] = React.useState('INR');
  const [leadAutoAssign, setLeadAutoAssign] = React.useState(false);
  const [notifyOnLeadAssignment, setNotifyOnLeadAssignment] = React.useState(true);
  const [testingSlack, setTestingSlack] = React.useState(false);

  const loadSettings = React.useCallback(async () => {
    if (!companyId || !canEdit) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<CompanySettings>(
        `/companies/${companyId}/settings`,
      );
      setEarlyCompletionHours(String(data.earlyCompletionHours));
      setWeightBeforeTime(String(data.weightBeforeTime));
      setWeightOnTime(String(data.weightOnTime));
      setWeightDelayed(String(data.weightDelayed));
      setMinTasksForRanking(String(data.minTasksForRanking));
      setAllowProjectOwnersCreateProjects(data.allowProjectOwnersCreateProjects);
      setDefaultTimezone(data.defaultTimezone);
      setDailySummaryHour(String(data.dailySummaryHour));
      setSlackWebhookUrl(data.slackWebhookUrl ?? '');
      setEmailDigestEnabled(Boolean(data.emailDigestEnabled));
      setCurrency(data.currency ?? 'INR');
      setLeadAutoAssign(Boolean(data.leadAutoAssign));
      setNotifyOnLeadAssignment(data.notifyOnLeadAssignment ?? true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load company settings');
    } finally {
      setLoading(false);
    }
  }, [companyId, canEdit]);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setSaving(true);
    try {
      await apiRequest<CompanySettings>(`/companies/${companyId}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({
          earlyCompletionHours: Number(earlyCompletionHours),
          weightBeforeTime: Number(weightBeforeTime),
          weightOnTime: Number(weightOnTime),
          weightDelayed: Number(weightDelayed),
          minTasksForRanking: Number(minTasksForRanking),
          allowProjectOwnersCreateProjects,
          defaultTimezone,
          dailySummaryHour: Number(dailySummaryHour),
          slackWebhookUrl: slackWebhookUrl.trim() || null,
          emailDigestEnabled,
          currency: currency.trim().toUpperCase() || 'INR',
          leadAutoAssign,
          notifyOnLeadAssignment,
        }),
      });
      toast.success(`Saved workflow & analytics rules for ${companyName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSlack() {
    if (!companyId) return;
    setTestingSlack(true);
    try {
      const res = await apiRequest<{ delivered: boolean; message: string }>(
        `/companies/${companyId}/settings/test-slack`,
        { method: 'POST' },
      );
      if (res.delivered) toast.success(res.message);
      else toast.error(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Slack test failed');
    } finally {
      setTestingSlack(false);
    }
  }

  if (!canEdit) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Admin Access Required</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Only a Super Admin or Company Admin can modify company rules and scoring weights.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Company Rules &amp; Scoring Settings
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Per-company delivery analytics thresholds, project permissions, and daily digest timing for{' '}
            <strong>{companyName}</strong>.
          </p>
        </div>
        <Badge variant="default">
          <Settings2 className="mr-1 size-3" />
          {companyName}
        </Badge>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : !companyId ? (
        <Card>
          <CardContent className="py-8 text-center text-xs text-muted-foreground">
            Select a company from the top switcher first.
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSave} className="space-y-[var(--ds-gap-section)]">
          <div className="grid gap-[var(--ds-gap-section)] md:grid-cols-2">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Analytics &amp; Timeliness Scoring</CardTitle>
                <CardDescription>
                  Configurable per company (Sec 5.2, Sec 5.4, FAQ #1 &amp; #5).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="early-hours">Early Completion Threshold (hrs)</Label>
                    <Input
                      id="early-hours"
                      type="number"
                      min={1}
                      max={720}
                      required
                      value={earlyCompletionHours}
                      onChange={(e) => setEarlyCompletionHours(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="min-tasks">Min Tasks for Ranking</Label>
                    <Input
                      id="min-tasks"
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={minTasksForRanking}
                      onChange={(e) => setMinTasksForRanking(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="w-early">Before Time Weight</Label>
                    <Input
                      id="w-early"
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      required
                      value={weightBeforeTime}
                      onChange={(e) => setWeightBeforeTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="w-ontime">On Time Weight</Label>
                    <Input
                      id="w-ontime"
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      required
                      value={weightOnTime}
                      onChange={(e) => setWeightOnTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="w-delayed">Delayed Penalty</Label>
                    <Input
                      id="w-delayed"
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      required
                      value={weightDelayed}
                      onChange={(e) => setWeightDelayed(e.target.value)}
                    />
                  </div>
                </div>

                <div className="rounded-[var(--ds-radius)] border border-border bg-secondary/40 px-2.5 py-2 font-mono text-[11px] text-muted-foreground">
                  Score = (%Early × {weightBeforeTime}) + (%OnTime × {weightOnTime}) - (%Delayed ×{' '}
                  {weightDelayed})
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Permissions &amp; Daily Summary Schedule</CardTitle>
                <CardDescription>
                  Controls project creation authority and daily report timing (Sec 2 &amp; FAQ #6).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Default Timezone</Label>
                    <Select value={defaultTimezone} onValueChange={setDefaultTimezone}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COMMON_TIMEZONES.map((tz) => (
                          <SelectItem key={tz} value={tz}>
                            {tz}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="digest-hour">Daily Summary Hour (0–23)</Label>
                    <Input
                      id="digest-hour"
                      type="number"
                      min={0}
                      max={23}
                      required
                      value={dailySummaryHour}
                      onChange={(e) => setDailySummaryHour(e.target.value)}
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-[var(--ds-radius)] border border-border bg-background px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={allowProjectOwnersCreateProjects}
                    onChange={(e) =>
                      setAllowProjectOwnersCreateProjects(e.target.checked)
                    }
                    className="mt-0.5 size-3.5 accent-primary"
                  />
                  <div className="space-y-0.5">
                    <span className="block text-xs font-medium text-foreground">
                      Allow Project Owners to create new projects
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      When unchecked, only Super Admin and Company Admins can create projects (Sec 2).
                    </span>
                  </div>
                </label>

                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <Label htmlFor="slack-webhook">Slack Webhook URL (optional)</Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Input
                      id="slack-webhook"
                      type="url"
                      placeholder="https://hooks.slack.com/services/..."
                      value={slackWebhookUrl}
                      onChange={(e) => setSlackWebhookUrl(e.target.value)}
                      className="min-w-0 flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={testingSlack || !slackWebhookUrl.trim()}
                      onClick={() => void handleTestSlack()}
                    >
                      <Send className="size-3" />
                      {testingSlack ? 'Pinging...' : 'Test Slack'}
                    </Button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-[var(--ds-radius)] border border-border bg-background px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={emailDigestEnabled}
                    onChange={(e) => setEmailDigestEnabled(e.target.checked)}
                    className="mt-0.5 size-3.5 accent-primary"
                  />
                  <div className="space-y-0.5">
                    <span className="block text-xs font-medium text-foreground">
                      Enable external email digest summaries
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      Include employees in scheduled SMTP digest delivery alongside in-app reports.
                    </span>
                  </div>
                </label>

                <div className="space-y-2 border-t border-border pt-2.5">
                  <div className="text-xs font-semibold text-foreground">
                    LeadFlow CRM Settings
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="crm-currency">Default Lead Currency</Label>
                    <Input
                      id="crm-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      placeholder="INR"
                      className="max-w-32"
                    />
                  </div>
                  <label className="flex cursor-pointer items-start gap-2 rounded-[var(--ds-radius)] border border-border bg-background px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={leadAutoAssign}
                      onChange={(e) => setLeadAutoAssign(e.target.checked)}
                      className="mt-0.5 size-3.5 accent-primary"
                    />
                    <span className="text-xs text-foreground">
                      Auto-assign new unassigned leads round-robin to permitted CRM members
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2 rounded-[var(--ds-radius)] border border-border bg-background px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={notifyOnLeadAssignment}
                      onChange={(e) => setNotifyOnLeadAssignment(e.target.checked)}
                      className="mt-0.5 size-3.5 accent-primary"
                    />
                    <span className="text-xs text-foreground">
                      Notify owners &amp; co-assignees on lead assignment, transfer, or status change
                    </span>
                  </label>
                </div>

                <div className="flex justify-end pt-1">
                  <Button type="submit" disabled={saving}>
                    <Save className="size-3.5" />
                    {saving ? 'Saving...' : 'Save Company Settings'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </form>
      )}
    </div>
  );
}
