'use client';

import * as React from 'react';
import { Smartphone } from 'lucide-react';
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
import { useAuth } from '@/providers/auth-provider';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { canInstall, isStandalone, promptInstall } = usePwaInstall();
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [saving, setSaving] = React.useState(false);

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
