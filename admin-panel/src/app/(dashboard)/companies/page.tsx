'use client';

import * as React from 'react';
import Link from 'next/link';
import { Building2, Pencil, Plus, Power, Settings2, ShieldPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Company } from '@/types/api';

export default function CompaniesPage() {
  const { user, switchCompany } = useAuth();
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState('');
  const [newSlug, setNewSlug] = React.useState('');
  const [savingCompany, setSavingCompany] = React.useState(false);

  const [editTarget, setEditTarget] = React.useState<Company | null>(null);
  const [editName, setEditName] = React.useState('');
  const [editSlug, setEditSlug] = React.useState('');
  const [savingEdit, setSavingEdit] = React.useState(false);

  const [adminTarget, setAdminTarget] = React.useState<Company | null>(null);
  const [adminEmail, setAdminEmail] = React.useState('');
  const [adminName, setAdminName] = React.useState('');
  const [adminPassword, setAdminPassword] = React.useState('');
  const [adminDesignation, setAdminDesignation] = React.useState('');
  const [savingAdmin, setSavingAdmin] = React.useState(false);

  const loadCompanies = React.useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiRequest<Company[]>('/companies');
      setCompanies(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load companies');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  if (!user?.isSuperAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Super Admin Required</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Only a Super Admin can create, manage, or assign admins to companies.
        </CardContent>
      </Card>
    );
  }

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    setSavingCompany(true);
    try {
      await apiRequest<Company>('/companies', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          ...(newSlug.trim() ? { slug: newSlug.trim() } : {}),
        }),
      });
      toast.success('Company created');
      setCreateOpen(false);
      setNewName('');
      setNewSlug('');
      await loadCompanies();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create company');
    } finally {
      setSavingCompany(false);
    }
  }

  async function handleEditCompany(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await apiRequest<Company>(`/companies/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          slug: editSlug.trim().toLowerCase(),
        }),
      });
      toast.success('Company updated');
      setEditTarget(null);
      await loadCompanies();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update company');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleStatus(company: Company) {
    const nextStatus = company.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/companies/${company.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`${company.name} marked ${nextStatus}`);
      await loadCompanies();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  async function handleAssignAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!adminTarget) return;
    setSavingAdmin(true);
    try {
      const res = await apiRequest<{
        generatedPassword?: string;
        emailSent?: boolean;
      }>(`/companies/${adminTarget.id}/admins`, {
        method: 'POST',
        body: JSON.stringify({
          email: adminEmail,
          ...(adminName.trim() ? { fullName: adminName.trim() } : {}),
          ...(adminPassword.trim() ? { password: adminPassword.trim() } : {}),
          ...(adminDesignation.trim() ? { designation: adminDesignation.trim() } : {}),
        }),
      });
      if (res.generatedPassword) {
        toast.success(
          res.emailSent
            ? `Admin assigned & credentials emailed (${res.generatedPassword})`
            : `Admin created! Auto-generated password: ${res.generatedPassword}`,
          { duration: 9000 },
        );
      } else {
        toast.success(`Company Admin assigned to ${adminTarget.name}`);
      }
      setAdminTarget(null);
      setAdminEmail('');
      setAdminName('');
      setAdminPassword('');
      setAdminDesignation('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to assign admin');
    } finally {
      setSavingAdmin(false);
    }
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Companies
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Create tenant organizations, edit details, configure scoring rules, and assign Company Admins.
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" />
          New Company
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : companies.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Building2 className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No companies yet</p>
              <p className="text-[11px] text-muted-foreground">
                Create the first company to onboard admins and employees.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Early Threshold</TableHead>
                  <TableHead>Score Weights</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {c.slug}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.status === 'ACTIVE' ? 'success' : 'destructive'}>
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.settings?.earlyCompletionHours ?? 24}h
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {c.settings?.weightBeforeTime ?? 1.0} / {c.settings?.weightOnTime ?? 0.7} / -
                      {c.settings?.weightDelayed ?? 1.0}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditTarget(c);
                            setEditName(c.name);
                            setEditSlug(c.slug);
                          }}
                        >
                          <Pencil className="size-3" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAdminTarget(c)}
                        >
                          <ShieldPlus className="size-3" />
                          Admin
                        </Button>
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (user.activeCompany?.companyId !== c.id) {
                              void switchCompany(c.id);
                            }
                          }}
                        >
                          <Link href={`/company-settings?companyId=${c.id}`}>
                            <Settings2 className="size-3" />
                            Rules
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleToggleStatus(c)}
                        >
                          <Power className="size-3" />
                          {c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Company</DialogTitle>
            <DialogDescription>
              Provisions a new tenant company with default analytics settings.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCompany} className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="company-name">Company Name</Label>
              <Input
                id="company-name"
                required
                placeholder="Acme Corporation"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="company-slug">Slug (optional)</Label>
              <Input
                id="company-slug"
                placeholder="acme-corporation"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingCompany}>
                {savingCompany ? 'Creating...' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Company</DialogTitle>
            <DialogDescription>
              Update company display name or unique slug.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCompany} className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="edit-company-name">Company Name</Label>
              <Input
                id="edit-company-name"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-company-slug">Slug</Label>
              <Input
                id="edit-company-slug"
                required
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(adminTarget)}
        onOpenChange={(open) => !open && setAdminTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Company Admin</DialogTitle>
            <DialogDescription>
              Add an existing user by email or create a new user for{' '}
              <strong>{adminTarget?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignAdmin} className="space-y-2.5">
            <div className="space-y-1">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                type="email"
                required
                placeholder="admin@company.com"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="admin-name">Full Name (required if new user)</Label>
              <Input
                id="admin-name"
                placeholder="Alice Admin"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="admin-password">Password (auto-generated if blank)</Label>
              <PasswordInput
                id="admin-password"
                placeholder="Leave blank to auto-generate & email"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="admin-designation">Designation (optional)</Label>
              <Input
                id="admin-designation"
                placeholder="Head of Operations"
                value={adminDesignation}
                onChange={(e) => setAdminDesignation(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdminTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAdmin}>
                {savingAdmin ? 'Assigning...' : 'Assign Admin'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
