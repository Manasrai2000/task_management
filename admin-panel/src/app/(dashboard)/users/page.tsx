'use client';

import * as React from 'react';
import { Power, Search, Shield, ShieldCheck, ShieldOff, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  CrmAccessDialog,
  type CrmAccessTarget,
} from '@/components/crm/crm-access-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { formatPresetLabel } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import { PlatformUserItem, RecordStatus } from '@/types/api';

export default function PlatformUsersPage() {
  const { user } = useAuth();
  const [users, setUsers] = React.useState<PlatformUserItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | RecordStatus>('ALL');
  const [crmTarget, setCrmTarget] = React.useState<CrmAccessTarget | null>(null);

  const loadUsers = React.useCallback(async () => {
    if (!user?.isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const list = await apiRequest<PlatformUserItem[]>(`/platform/users${qs}`);
      setUsers(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load platform users');
    } finally {
      setLoading(false);
    }
  }, [user?.isSuperAdmin, search, statusFilter]);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  if (!user?.isSuperAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Super Admin Required</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Global platform user management is restricted to Super Admins.
        </CardContent>
      </Card>
    );
  }

  async function handleToggleStatus(target: PlatformUserItem) {
    const nextStatus: RecordStatus =
      target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/platform/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`${target.fullName} marked ${nextStatus} globally`);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update user status');
    }
  }

  async function handleToggleSuperAdmin(target: PlatformUserItem) {
    try {
      await apiRequest(`/platform/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isSuperAdmin: !target.isSuperAdmin }),
      });
      toast.success(
        target.isSuperAdmin
          ? `Revoked Super Admin from ${target.fullName}`
          : `Granted Super Admin to ${target.fullName}`,
      );
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update privileges');
    }
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div>
        <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
          Global Platform Users
        </h1>
        <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
          Inspect multi-company memberships, grant Super Admin access, or deactivate user
          accounts globally.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <div className="relative w-full sm:min-w-[210px] sm:max-w-[280px] sm:flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="pl-7"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Users className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No users found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Platform Role</TableHead>
                  <TableHead>Company Memberships</TableHead>
                  <TableHead>Last Login</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const isSelf = u.id === user.id;
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {u.fullName}
                            {isSelf && (
                              <span className="ml-1.5 text-[10px] text-primary">(You)</span>
                            )}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {u.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.isSuperAdmin ? 'default' : 'secondary'}>
                          {u.isSuperAdmin ? 'Super Admin' : 'Standard User'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.memberships.length === 0 ? (
                          <span className="text-[11px] text-muted-foreground">
                            Platform-only
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {u.memberships.map((m) => (
                              <button
                                key={m.membershipId}
                                type="button"
                                onClick={() =>
                                  setCrmTarget({
                                    companyId: m.companyId,
                                    companyName: m.companyName,
                                    membershipId: m.membershipId,
                                    fullName: u.fullName,
                                    email: u.email,
                                    crmPermissions: m.crmPermissions,
                                    crmPreset: m.crmPreset,
                                  })
                                }
                                title="Click to configure LeadFlow CRM access for this account"
                                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] hover:border-primary/60 hover:bg-muted/60"
                              >
                                <span className="font-medium">{m.companyName}</span>
                                <span className="text-muted-foreground">
                                  ({m.role === 'COMPANY_ADMIN' ? 'Admin' : 'Emp'})
                                </span>
                                <ShieldCheck className="size-3 text-primary" />
                                <span className="text-primary">
                                  {formatPresetLabel(m.crmPreset, m.crmPermissions)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground">
                        {u.lastLoginAt
                          ? new Date(u.lastLoginAt).toLocaleDateString()
                          : 'Never'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.status === 'ACTIVE' ? 'success' : 'destructive'}>
                          {u.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {!isSelf && (
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleToggleSuperAdmin(u)}
                            >
                              {u.isSuperAdmin ? (
                                <>
                                  <ShieldOff className="size-3" />
                                  Revoke SA
                                </>
                              ) : (
                                <>
                                  <Shield className="size-3" />
                                  Make SA
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleToggleStatus(u)}
                            >
                              <Power className="size-3" />
                              {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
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

      <CrmAccessDialog
        target={crmTarget}
        onClose={() => setCrmTarget(null)}
        onSaved={loadUsers}
      />
    </div>
  );
}
