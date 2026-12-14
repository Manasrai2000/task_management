'use client';

import * as React from 'react';
import Link from 'next/link';
import { Network, Power, ShieldCheck, UserCog, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  CrmAccessDialog,
  type CrmAccessTarget,
} from '@/components/crm/crm-access-dialog';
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
import { PasswordInput } from '@/components/ui/password-input';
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
import { formatPresetLabel, hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import { CompanyMembershipItem, CompanyRole } from '@/types/api';

const NONE_MANAGER = '__none__';

export default function MembersPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const canManageMembers =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';
  const canManageCrmAccess =
    Boolean(user?.isSuperAdmin) || hasCrmPermission(user, 'crm.manage_access');

  const [crmTarget, setCrmTarget] = React.useState<CrmAccessTarget | null>(null);

  const [members, setMembers] = React.useState<CompanyMembershipItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [addOpen, setAddOpen] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [designation, setDesignation] = React.useState('');
  const [role, setRole] = React.useState<CompanyRole>('EMPLOYEE');
  const [managerId, setManagerId] = React.useState<string>(NONE_MANAGER);
  const [saving, setSaving] = React.useState(false);

  const [managerTarget, setManagerTarget] = React.useState<CompanyMembershipItem | null>(null);
  const [nextManagerId, setNextManagerId] = React.useState<string>(NONE_MANAGER);

  const loadMembers = React.useCallback(async () => {
    if (!companyId) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await apiRequest<CompanyMembershipItem[]>(
        `/companies/${companyId}/members`,
      );
      setMembers(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  React.useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const activeMembers = members.filter((m) => m.status === 'ACTIVE');

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setSaving(true);
    try {
      const res = await apiRequest<{
        generatedPassword?: string;
        emailSent?: boolean;
      }>(`/companies/${companyId}/members`, {
        method: 'POST',
        body: JSON.stringify({
          email,
          ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
          ...(password.trim() ? { password: password.trim() } : {}),
          ...(designation.trim() ? { designation: designation.trim() } : {}),
          role,
          ...(managerId !== NONE_MANAGER ? { managerMembershipId: managerId } : {}),
        }),
      });
      if (res.generatedPassword) {
        toast.success(
          res.emailSent
            ? `Member invited & credentials emailed (${res.generatedPassword})`
            : `Member created! Auto-generated password: ${res.generatedPassword}`,
          { duration: 9000 },
        );
      } else {
        toast.success('Member added');
      }
      setAddOpen(false);
      setEmail('');
      setFullName('');
      setPassword('');
      setDesignation('');
      setRole('EMPLOYEE');
      setManagerId(NONE_MANAGER);
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(member: CompanyMembershipItem) {
    if (!companyId) return;
    const nextStatus = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/companies/${companyId}/members/${member.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`${member.user.fullName} marked ${nextStatus}`);
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update member');
    }
  }

  async function handleToggleRole(member: CompanyMembershipItem) {
    if (!companyId) return;
    const nextRole: CompanyRole =
      member.role === 'COMPANY_ADMIN' ? 'EMPLOYEE' : 'COMPANY_ADMIN';
    try {
      await apiRequest(`/companies/${companyId}/members/${member.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      toast.success(`Role updated to ${nextRole.replace('_', ' ')}`);
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update role');
    }
  }

  async function handleSaveManager(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId || !managerTarget) return;
    try {
      await apiRequest(`/companies/${companyId}/members/${managerTarget.id}/manager`, {
        method: 'PATCH',
        body: JSON.stringify({
          managerMembershipId: nextManagerId === NONE_MANAGER ? null : nextManagerId,
        }),
      });
      toast.success('Reporting manager updated');
      setManagerTarget(null);
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update manager');
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight">Members & Reporting</h1>
          <p className="text-[11px] text-muted-foreground">
            {user?.activeCompany
              ? `Scoped to ${user.activeCompany.companyName}`
              : 'Select a company from the top switcher'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {companyId && (
            <Button asChild variant="outline">
              <Link href="/org-map">
                <Network className="size-3.5" />
                Mind Map
              </Link>
            </Button>
          )}
          {canManageMembers && companyId && (
            <Button onClick={() => setAddOpen(true)}>
              <UserPlus className="size-3.5" />
              Add Member
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : !companyId || members.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Users className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No members found</p>
              <p className="text-[11px] text-muted-foreground">
                Add employees or switch to another active company.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead>CRM Access</TableHead>
                  <TableHead>Status</TableHead>
                  {(canManageMembers || canManageCrmAccess) && (
                    <TableHead className="text-right">Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{m.user.fullName}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {m.user.email}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={m.role === 'COMPANY_ADMIN' ? 'default' : 'secondary'}
                      >
                        {m.role.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {m.designation ?? '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {m.manager ? m.manager.user.fullName : 'Company Admin (Fallback)'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.crmPermissions && m.crmPermissions.length > 0
                            ? 'default'
                            : 'outline'
                        }
                      >
                        {formatPresetLabel(m.crmPreset, m.crmPermissions)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={m.status === 'ACTIVE' ? 'success' : 'destructive'}>
                        {m.status}
                      </Badge>
                    </TableCell>
                    {(canManageMembers || canManageCrmAccess) && (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {canManageCrmAccess && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setCrmTarget({
                                  companyId: m.companyId,
                                  membershipId: m.id,
                                  fullName: m.user.fullName,
                                  email: m.user.email,
                                  crmPermissions: m.crmPermissions,
                                  crmPreset: m.crmPreset,
                                })
                              }
                            >
                              <ShieldCheck className="size-3" />
                              CRM Access
                            </Button>
                          )}
                          {canManageMembers && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setManagerTarget(m);
                                  setNextManagerId(m.managerMembershipId ?? NONE_MANAGER);
                                }}
                              >
                                <UserCog className="size-3" />
                                Manager
                              </Button>
                              {user?.isSuperAdmin && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => void handleToggleRole(m)}
                                >
                                  {m.role === 'COMPANY_ADMIN'
                                    ? 'Make Employee'
                                    : 'Make Admin'}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleToggleStatus(m)}
                              >
                                <Power className="size-3" />
                                {m.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Member</DialogTitle>
            <DialogDescription>
              Invite a new user or attach an existing user to{' '}
              <strong>{user?.activeCompany?.companyName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddMember} className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="m-email">Email</Label>
              <Input
                id="m-email"
                type="email"
                required
                placeholder="employee@acme.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="m-name">Full Name</Label>
                <Input
                  id="m-name"
                  placeholder="Charlie Dev"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="m-pass">Password (auto-generated if blank)</Label>
                <PasswordInput
                  id="m-pass"
                  placeholder="Leave blank to auto-generate & email"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="m-desig">Designation</Label>
                <Input
                  id="m-desig"
                  placeholder="Backend Engineer"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Role</Label>
                <Select
                  value={role}
                  onValueChange={(v) => setRole(v as CompanyRole)}
                  disabled={!user?.isSuperAdmin}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EMPLOYEE">Employee</SelectItem>
                    {user?.isSuperAdmin && (
                      <SelectItem value="COMPANY_ADMIN">Company Admin</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Reporting Manager</Label>
              <Select value={managerId} onValueChange={setManagerId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_MANAGER}>Company Admin (Default)</SelectItem>
                  {activeMembers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.user.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Add Member'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(managerTarget)}
        onOpenChange={(open) => !open && setManagerTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Reporting Manager</DialogTitle>
            <DialogDescription>
              Select who reviews delay reasons for{' '}
              <strong>{managerTarget?.user.fullName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveManager} className="space-y-3">
            <div className="space-y-1">
              <Label>Manager</Label>
              <Select value={nextManagerId} onValueChange={setNextManagerId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_MANAGER}>
                    Company Admin (Default Fallback)
                  </SelectItem>
                  {activeMembers
                    .filter((m) => m.id !== managerTarget?.id)
                    .map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.user.fullName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setManagerTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Manager</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CrmAccessDialog
        target={crmTarget}
        onClose={() => setCrmTarget(null)}
        onSaved={loadMembers}
      />
    </div>
  );
}
