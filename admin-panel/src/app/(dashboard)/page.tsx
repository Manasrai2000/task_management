'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  ClockAlert,
  FolderKanban,
  Globe,
  KeyRound,
  Settings2,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { useGlobalLoading } from '@/providers/loading-provider';
import { PlatformOverview } from '@/types/api';

export default function OverviewPage() {
  const { user, switchCompany } = useAuth();
  const { startNavigation } = useGlobalLoading();
  const [platformOverview, setPlatformOverview] = React.useState<PlatformOverview | null>(
    null,
  );

  React.useEffect(() => {
    if (!user?.isSuperAdmin) return;
    apiRequest<PlatformOverview>('/platform/overview', { silentLoader: true })
      .then(setPlatformOverview)
      .catch(() => {});
  }, [user?.isSuperAdmin, user?.activeCompany?.companyId]);

  if (!user) return null;

  const active = user.activeCompany;
  const capabilities = active?.capabilities ?? [];

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Overview
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Signed in as {user.fullName} ({user.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {user.isSuperAdmin && (
            <Button asChild size="default" variant="outline">
              <Link href="/companies" onClick={startNavigation}>
                <Building2 className="size-3.5" />
                Companies
              </Link>
            </Button>
          )}
          {user.isSuperAdmin && (
            <Button asChild size="default" variant="outline">
              <Link href="/users" onClick={startNavigation}>
                <Globe className="size-3.5" />
                Global Users
              </Link>
            </Button>
          )}
          {(user.isSuperAdmin || active?.role === 'COMPANY_ADMIN') && active && (
            <Button asChild size="default" variant="outline">
              <Link href="/analytics" onClick={startNavigation}>
                <BarChart3 className="size-3.5" />
                Analytics
              </Link>
            </Button>
          )}
          {(user.isSuperAdmin || active?.role === 'COMPANY_ADMIN') && active && (
            <Button asChild size="default" variant="outline">
              <Link href="/company-settings" onClick={startNavigation}>
                <Settings2 className="size-3.5" />
                Company Rules
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default" variant="outline">
              <Link href="/my-work" onClick={startNavigation}>
                <UserCheck className="size-3.5" />
                My Work
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default" variant="outline">
              <Link href="/calendar" onClick={startNavigation}>
                <CalendarDays className="size-3.5" />
                Calendar
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default" variant="outline">
              <Link href="/notifications" onClick={startNavigation}>
                <Bell className="size-3.5" />
                Notifications
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default" variant="outline">
              <Link href="/tasks" onClick={startNavigation}>
                <CheckSquare className="size-3.5" />
                Tasks
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default" variant="outline">
              <Link href="/delay-reviews" onClick={startNavigation}>
                <ClipboardCheck className="size-3.5" />
                Delay Reviews
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default" variant="outline">
              <Link href="/projects" onClick={startNavigation}>
                <FolderKanban className="size-3.5" />
                Projects
              </Link>
            </Button>
          )}
          {active && (
            <Button asChild size="default">
              <Link href="/members" onClick={startNavigation}>
                <Users className="size-3.5" />
                Members
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Super Admin Cross-Company Platform Summary */}
      {user.isSuperAdmin && platformOverview && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            <StatCard
              label="Total Companies"
              value={platformOverview.totalCompanies}
              hint={`${platformOverview.activeCompanies} active`}
              icon={Building2}
              tone="primary"
            />
            <StatCard
              label="Platform Users"
              value={platformOverview.totalUsers}
              hint={`${platformOverview.activeUsers} active accounts`}
              icon={Users}
            />
            <StatCard
              label="Total Projects"
              value={platformOverview.totalProjects}
              hint="Across all companies"
              icon={FolderKanban}
            />
            <StatCard
              label="Total Tasks"
              value={platformOverview.totalTasks}
              hint={`${platformOverview.delayedTasks} delayed · ${platformOverview.blockedTasks} blocked`}
              icon={CheckSquare}
              tone="success"
            />
            <StatCard
              label="Pending Delay Reviews"
              value={platformOverview.pendingDelayReviews}
              hint="Platform-wide queue"
              icon={ClockAlert}
              tone={platformOverview.pendingDelayReviews > 0 ? 'warning' : 'default'}
            />
          </div>

          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-1.5">
                <Building2 className="size-4 text-primary" />
                Cross-Company Tenant Health
              </CardTitle>
              <CardDescription>
                Click any company row to switch your active workspace context.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Members</TableHead>
                    <TableHead>Projects</TableHead>
                    <TableHead>Tasks</TableHead>
                    <TableHead>Delayed / Blocked</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {platformOverview.companies.map((c) => (
                    <TableRow
                      key={c.companyId}
                      className="cursor-pointer"
                      onClick={() => {
                        if (active?.companyId !== c.companyId) {
                          void switchCompany(c.companyId).then(() =>
                            toast.success(`Switched to ${c.name}`),
                          );
                        }
                      }}
                    >
                      <TableCell className="font-medium">
                        {c.name}
                        {active?.companyId === c.companyId && (
                          <Badge variant="default" className="ml-1.5">
                            Selected
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{c.membersCount}</TableCell>
                      <TableCell>{c.projectsCount}</TableCell>
                      <TableCell>{c.tasksCount}</TableCell>
                      <TableCell>
                        <span className="text-red-600">{c.delayedCount} delayed</span> ·{' '}
                        <span className="text-amber-700">{c.blockedCount} blocked</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.status === 'ACTIVE' ? 'success' : 'destructive'}>
                          {c.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatCard
          label="Active Company"
          value={
            <span className="block truncate text-sm">
              {active?.companyName ?? 'None selected'}
            </span>
          }
          hint={
            <span className="flex items-center gap-1.5">
              <span>{active?.companySlug ?? '—'}</span>
              {active && (
                <Badge variant={active.companyStatus === 'ACTIVE' ? 'success' : 'secondary'}>
                  {active.companyStatus}
                </Badge>
              )}
            </span>
          }
          icon={Building2}
          tone="primary"
        />

        <StatCard
          label="Effective Role"
          value={
            <span className="text-sm">
              {user.isSuperAdmin
                ? 'Super Admin'
                : active?.role === 'COMPANY_ADMIN'
                  ? 'Company Admin'
                  : 'Employee'}
            </span>
          }
          hint={
            active?.designation ?? (user.isSuperAdmin ? 'Platform-wide access' : 'Standard access')
          }
          icon={UserCheck}
        />

        <StatCard
          label="Company Memberships"
          value={user.memberships.length}
          hint="Multi-company switcher enabled"
          icon={Briefcase}
        />

        {user.isSuperAdmin && (
          <StatCard
            label="Active Capabilities"
            value={capabilities.length}
            hint="Scoped to current company"
            icon={ShieldCheck}
            tone="primary"
          />
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className={user.isSuperAdmin ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-1.5">
              <Briefcase className="size-4 text-primary" />
              My Company Memberships
            </CardTitle>
            <CardDescription>
              Separate role and reporting manager per company.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {user.memberships.length === 0 ? (
              <div className="px-3.5 py-6 text-center text-xs text-muted-foreground">
                {user.isSuperAdmin
                  ? 'Super Admin operates across all companies via the company switcher.'
                  : 'No company memberships found.'}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Manager</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {user.memberships.map((m) => (
                    <TableRow key={m.membershipId}>
                      <TableCell className="font-medium">
                        {m.companyName}
                        <span className="ml-1.5 text-[10px] text-muted-foreground">
                          {m.designation ?? ''}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={m.role === 'COMPANY_ADMIN' ? 'default' : 'secondary'}
                        >
                          {m.role.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {m.manager ? m.manager.fullName : 'Company Admin (Default)'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={m.status === 'ACTIVE' ? 'success' : 'destructive'}>
                          {m.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {user.isSuperAdmin && (
          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle>Resolved Permissions</CardTitle>
                <Link
                  href="/roles"
                  onClick={startNavigation}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  <KeyRound className="size-3.5" />
                  Matrix
                </Link>
              </div>
              <CardDescription>Granted for active context</CardDescription>
            </CardHeader>
            <CardContent className="pt-2.5">
              {capabilities.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Select an active company to inspect capabilities.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {capabilities.map((cap) => (
                    <Badge key={cap} variant="outline" className="font-mono text-[10px]">
                      {cap}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
