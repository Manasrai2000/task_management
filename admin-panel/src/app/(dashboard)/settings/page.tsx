'use client';

import * as React from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell, BellOff, BellRing, Send, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { usePwaInstall } from '@/components/pwa/pwa-register';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { apiRequest } from '@/lib/api-client';
import {
  getWebPushPermissionState,
  subscribeWebPush,
  unsubscribeWebPush,
} from '@/lib/push-client';
import { useAuth } from '@/providers/auth-provider';
import {
  NotificationPreference,
  NotificationType,
  PushTestResponse,
} from '@/types/api';

const MUTEABLE_EVENT_OPTIONS: Array<{ type: NotificationType; label: string }> = [
  { type: 'COMMENT_ADDED', label: 'Task Comments' },
  { type: 'TASK_COMPLETED', label: 'Task Completions' },
  { type: 'DEADLINE_EXTENDED', label: 'Deadline Extensions' },
  { type: 'DAILY_TASK_SUMMARY', label: 'Daily Summary Digests' },
];

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { canInstall, isStandalone, promptInstall } = usePwaInstall();
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const [prefs, setPrefs] = React.useState<NotificationPreference | null>(null);
  const [webPushState, setWebPushState] = React.useState<{
    supported: boolean;
    permission: NotificationPermission | 'unsupported';
    subscribed: boolean;
  }>({ supported: false, permission: 'unsupported', subscribed: false });
  const [pushBusy, setPushBusy] = React.useState(false);
  const [testingPush, setTestingPush] = React.useState(false);

  const isNative = Capacitor.isNativePlatform();
  const fcmBuildReady = process.env.NEXT_PUBLIC_ANDROID_FCM_READY === 'true';

  const loadPushData = React.useCallback(async () => {
    try {
      const [prefRes, webState] = await Promise.all([
        apiRequest<NotificationPreference>('/push/preferences', { silentLoader: true }),
        getWebPushPermissionState(),
      ]);
      setPrefs(prefRes);
      setWebPushState(webState);
    } catch {
      // Ignore if offline
    }
  }, []);

  React.useEffect(() => {
    void loadPushData();
  }, [loadPushData]);

  async function handleEnableWebPush() {
    setPushBusy(true);
    try {
      const res = await subscribeWebPush(true);
      if (!res.ok) {
        toast.error(res.reason || 'Unable to enable browser push alerts');
      } else {
        toast.success('Browser push notifications enabled');
        await loadPushData();
      }
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisableWebPush() {
    setPushBusy(true);
    try {
      await unsubscribeWebPush();
      toast.success('Browser push notifications disabled on this device');
      await loadPushData();
    } finally {
      setPushBusy(false);
    }
  }

  async function handleUpdatePreference(patch: Partial<NotificationPreference>) {
    try {
      const updated = await apiRequest<NotificationPreference>('/push/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setPrefs(updated);
      toast.success('Notification preferences updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save preference');
    }
  }

  async function handleSendTestPush() {
    setTestingPush(true);
    try {
      const res = await apiRequest<PushTestResponse>('/push/test', {
        method: 'POST',
      });
      if (res.totalDevices === 0) {
        toast.info('No active push devices registered for your account yet.');
      } else if (res.sentCount > 0) {
        toast.success(`Test notification sent to ${res.sentCount}/${res.totalDevices} device(s)`);
      } else {
        toast.warning(
          `Push delivery failed for ${res.failedCount} device(s). Verify server VAPID / FCM keys.`,
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send test notification');
    } finally {
      setTestingPush(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast.success('Password updated. Please sign in again.');
      setCurrentPassword('');
      setNewPassword('');
      await logout();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-[15px] font-semibold tracking-tight">Account Settings</h1>
        <p className="text-[11px] text-muted-foreground">
          Profile overview and security credentials.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle>Profile Details</CardTitle>
            <CardDescription>Returned from /auth/me</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Full Name</span>
              <span className="font-medium">{user?.fullName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{user?.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Timezone</span>
              <span className="font-medium">{user?.timezone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Platform Role</span>
              <span className="font-medium">
                {user?.isSuperAdmin ? 'Super Admin' : 'Standard User'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle>Change Password</CardTitle>
            <CardDescription>
              Revokes active refresh tokens across devices after update.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-3">
            <form onSubmit={handleChangePassword} className="space-y-2.5">
              <div className="space-y-1">
                <Label htmlFor="curr-pass">Current Password</Label>
                <PasswordInput
                  id="curr-pass"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-pass">New Password</Label>
                <PasswordInput
                  id="new-pass"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <BellRing className="size-4 text-primary" />
                Push Notifications &amp; Device Alerts
              </CardTitle>
              <CardDescription>
                Real-time Web Push (browser) and native Android alerts for urgent tasks, assignments, blockers, and completions.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {!isNative && webPushState.supported && (
                webPushState.subscribed ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pushBusy}
                    onClick={() => void handleDisableWebPush()}
                  >
                    <BellOff className="size-3.5" />
                    Disable Browser Push
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={pushBusy || webPushState.permission === 'denied'}
                    onClick={() => void handleEnableWebPush()}
                  >
                    <Bell className="size-3.5" />
                    {webPushState.permission === 'denied'
                      ? 'Browser Blocked Push'
                      : 'Enable Browser Push'}
                  </Button>
                )
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={testingPush}
                onClick={() => void handleSendTestPush()}
              >
                <Send className="size-3.5" />
                {testingPush ? 'Sending...' : 'Send Test Push'}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                isNative
                  ? fcmBuildReady
                    ? 'success'
                    : 'warning'
                  : webPushState.subscribed
                    ? 'success'
                    : 'secondary'
              }
            >
              {isNative
                ? fcmBuildReady
                  ? 'Android FCM Ready'
                  : 'Android FCM Pending google-services.json'
                : webPushState.subscribed
                  ? 'Browser Push Subscribed'
                  : `Browser Push: ${webPushState.permission}`}
            </Badge>
            <span className="text-[11px] text-muted-foreground">
              {prefs?.devices.length ?? 0} active device(s) linked to your account
            </span>
          </div>

          {prefs && (
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[var(--ds-radius)] border border-border px-2.5 py-2">
                <span>All Push Alerts</span>
                <input
                  type="checkbox"
                  checked={prefs.pushEnabled}
                  onChange={(e) =>
                    void handleUpdatePreference({ pushEnabled: e.target.checked })
                  }
                  className="size-4 accent-[var(--ds-primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[var(--ds-radius)] border border-border px-2.5 py-2">
                <span>Web Browser Push</span>
                <input
                  type="checkbox"
                  checked={prefs.webPushEnabled}
                  onChange={(e) =>
                    void handleUpdatePreference({ webPushEnabled: e.target.checked })
                  }
                  className="size-4 accent-[var(--ds-primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[var(--ds-radius)] border border-border px-2.5 py-2">
                <span>Urgent / Blockers Only</span>
                <input
                  type="checkbox"
                  checked={prefs.urgentOnly}
                  onChange={(e) =>
                    void handleUpdatePreference({ urgentOnly: e.target.checked })
                  }
                  className="size-4 accent-[var(--ds-primary)]"
                />
              </label>
            </div>
          )}

          {prefs && !prefs.urgentOnly && (
            <div className="space-y-1.5 border-t border-border pt-2.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Mute non-urgent categories (Urgent tasks &amp; blockers always alert):
              </p>
              <div className="flex flex-wrap gap-2">
                {MUTEABLE_EVENT_OPTIONS.map((opt) => {
                  const isMuted = prefs.mutedTypes.includes(opt.type);
                  return (
                    <label
                      key={opt.type}
                      className="flex cursor-pointer items-center gap-1.5 rounded-[var(--ds-radius-sm)] border border-border px-2 py-1 text-[11px]"
                    >
                      <input
                        type="checkbox"
                        checked={isMuted}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...prefs.mutedTypes, opt.type]
                            : prefs.mutedTypes.filter((t) => t !== opt.type);
                          void handleUpdatePreference({ mutedTypes: next });
                        }}
                        className="size-3.5 accent-[var(--ds-primary)]"
                      />
                      <span>Mute {opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {prefs && prefs.devices.length > 0 && (
            <div className="space-y-1 border-t border-border pt-2.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Registered Devices
              </p>
              <div className="flex flex-wrap gap-1.5">
                {prefs.devices.map((d) => (
                  <Badge key={d.id} variant="outline" className="gap-1">
                    {d.deviceLabel ?? d.platform}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Smartphone className="size-3.5 text-primary" />
                Mobile App (Installable PWA)
              </CardTitle>
              <CardDescription>
                Install TaskFlow directly to your phone&apos;s home screen for full-screen mobile
                access to all tasks, calendar, alerts, and Super Admin controls.
              </CardDescription>
            </div>
            <Badge variant={isStandalone ? 'success' : 'secondary'}>
              {isStandalone ? 'Installed App Mode' : 'Browser Mode'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs">
          <p className="text-muted-foreground">
            {isStandalone
              ? 'You are running TaskFlow as an installed standalone mobile app.'
              : canInstall
                ? 'Ready to install to your device home screen with one tap.'
                : 'On iOS Safari tap Share → "Add to Home Screen", or use your browser menu → "Install App".'}
          </p>
          {canInstall && !isStandalone && (
            <Button
              size="sm"
              onClick={async () => {
                const ok = await promptInstall();
                if (ok) toast.success('TaskFlow installed to your device');
              }}
            >
              <Smartphone className="size-3.5" />
              Install Mobile App
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
