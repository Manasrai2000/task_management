'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ClipboardCheck,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LineChart,
  Monitor,
  Moon,
  Network,
  Plug,
  Settings,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand/brand-logo';
import { CompanySwitcher } from '@/components/layout/company-switcher';
import { usePwaInstall } from '@/components/pwa/pwa-register';
import { Button } from '@/components/ui/button';
import { hasCrmPermission } from '@/lib/crm-permissions';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useGlobalLoading } from '@/providers/loading-provider';
import { type ThemeMode, useTheme } from '@/providers/theme-provider';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { startNavigation } = useGlobalLoading();
  const { canInstall, isStandalone, promptInstall } = usePwaInstall();
  const { theme, setTheme } = useTheme();

  const isSuperAdmin = Boolean(user?.isSuperAdmin);
  const isCompanyAdmin = user?.activeCompany?.role === 'COMPANY_ADMIN';

  const workspaceItems: NavItem[] = [
    {
      href: '/',
      label: 'Overview',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      href: '/my-work',
      label: 'My Work',
      icon: UserCheck,
      visible: Boolean(user?.activeCompany),
    },
    {
      href: '/calendar',
      label: 'Calendar',
      icon: CalendarDays,
      visible: Boolean(user?.activeCompany),
    },
    {
      href: '/notifications',
      label: 'Notifications',
      icon: Bell,
      visible: Boolean(user?.activeCompany),
    },
    {
      href: '/tasks',
      label: 'Tasks',
      icon: CheckSquare,
      visible: isSuperAdmin || isCompanyAdmin || Boolean(user?.activeCompany),
    },
    {
      href: '/delay-reviews',
      label: 'Delay Reviews',
      icon: ClipboardCheck,
      visible: isSuperAdmin || isCompanyAdmin || Boolean(user?.activeCompany),
    },
    {
      href: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
      visible: isSuperAdmin || isCompanyAdmin,
    },
    {
      href: '/projects',
      label: 'Projects',
      icon: FolderKanban,
      visible: isSuperAdmin || isCompanyAdmin || Boolean(user?.activeCompany),
    },
    {
      href: '/members',
      label: 'Members',
      icon: Users,
      visible: isSuperAdmin || isCompanyAdmin || Boolean(user?.activeCompany),
    },
    {
      href: '/org-map',
      label: 'Org Mind Map',
      icon: Network,
      visible: isSuperAdmin || isCompanyAdmin || Boolean(user?.activeCompany),
    },
  ];

  const crmItems: NavItem[] = [
    {
      href: '/lead-dashboard',
      label: 'Lead Dashboard',
      icon: TrendingUp,
      visible: Boolean(user?.activeCompany) && hasCrmPermission(user, 'report.view'),
    },
    {
      href: '/leads',
      label: 'Leads',
      icon: Briefcase,
      visible: Boolean(user?.activeCompany) && hasCrmPermission(user, 'lead.view'),
    },
    {
      href: '/events',
      label: 'Events',
      icon: CalendarRange,
      visible: Boolean(user?.activeCompany) && hasCrmPermission(user, 'event.view'),
    },
    {
      href: '/reports',
      label: 'CRM Reports',
      icon: LineChart,
      visible: Boolean(user?.activeCompany) && hasCrmPermission(user, 'report.view'),
    },
  ];

  const adminItems: NavItem[] = [
    {
      href: '/companies',
      label: 'Companies',
      icon: Building2,
      visible: isSuperAdmin,
    },
    {
      href: '/users',
      label: 'Global Users',
      icon: Globe,
      visible: isSuperAdmin,
    },
    {
      href: '/company-settings',
      label: 'Company Rules',
      icon: Settings2,
      visible: isSuperAdmin || isCompanyAdmin,
    },
    {
      href: '/roles',
      label: 'Roles & Matrix',
      icon: ShieldCheck,
      visible: isSuperAdmin,
    },
    {
      href: '/integrations',
      label: 'Integrations',
      icon: Plug,
      visible: isSuperAdmin,
    },
    {
      href: '/design-system',
      label: 'Design System',
      icon: SlidersHorizontal,
      visible: true,
    },
    {
      href: '/settings',
      label: 'Settings',
      icon: Settings,
      visible: true,
    },
  ];

  const navGroups = [
    { label: 'Workspace', items: workspaceItems.filter((i) => i.visible) },
    { label: 'LeadFlow CRM', items: crmItems.filter((i) => i.visible) },
    { label: 'Platform & Settings', items: adminItems.filter((i) => i.visible) },
  ].filter((g) => g.items.length > 0);

  return (
    <aside className="flex h-full w-[var(--ds-w-sidebar)] shrink-0 flex-col border-r border-border bg-card">
      <div className="flex h-[var(--ds-h-topbar)] items-center border-b border-border px-3">
        <Link
          href="/"
          onClick={() => {
            if (pathname !== '/') startNavigation();
            onNavigate?.();
          }}
        >
          <BrandLogo size="sm" subtitle="Admin Console" />
        </Link>
      </div>

      <div className="border-b border-border p-2 md:hidden">
        <span className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Active Company
        </span>
        <CompanySwitcher fullWidth />
      </div>

      <nav className="flex flex-1 flex-col gap-3 overflow-y-auto p-2">
        {navGroups.map((group, groupIdx) => (
          <div
            key={group.label}
            className={cn(
              'flex flex-col gap-0.5',
              groupIdx > 0 && 'border-t border-border/70 pt-2.5',
            )}
          >
            <span className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </span>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (pathname !== item.href) startNavigation();
                    onNavigate?.();
                  }}
                  className={cn(
                    'group relative flex h-8 shrink-0 items-center gap-2 rounded-[var(--ds-radius)] px-2 text-[length:var(--ds-font-size-sm)] font-medium transition-all duration-150 active:scale-[0.98] md:h-[var(--ds-h-btn)]',
                    active
                      ? 'bg-accent text-primary'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary transition-all duration-200',
                      active ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0',
                    )}
                  />
                  <Icon
                    className={cn(
                      'size-4 shrink-0 transition-transform duration-150',
                      active ? 'text-primary' : 'group-hover:translate-x-0.5',
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {canInstall && !isStandalone && (
        <div className="border-t border-border p-2">
          <Button
            size="sm"
            variant="outline"
            className="w-full justify-start"
            onClick={() => void promptInstall()}
          >
            <Smartphone className="size-3.5 text-primary" />
            Install Mobile App
          </Button>
        </div>
      )}

      <div className="border-t border-border p-2.5 pb-[calc(0.625rem+var(--sa-bottom,0px))]">
        <div
          role="group"
          aria-label="Theme mode"
          className="relative grid grid-cols-3 rounded-[var(--ds-radius)] border border-border bg-muted p-0.5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 rounded-[calc(var(--ds-radius)-2px)] bg-card shadow-2xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: 'calc((100% - 4px) / 3)',
              transform: `translateX(${Math.max(
                0,
                THEME_OPTIONS.findIndex((o) => o.value === theme),
              ) * 100}%)`,
            }}
          />
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={(e) => setTheme(opt.value, e.currentTarget)}
                className={cn(
                  'relative z-10 flex h-7 cursor-pointer items-center justify-center gap-1 rounded-[calc(var(--ds-radius)-2px)] px-1.5 text-[11px] font-medium transition-colors duration-150 active:scale-95',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon
                  className={cn(
                    'size-3.5 shrink-0 transition-transform duration-200',
                    active
                      ? opt.value === 'light'
                        ? 'scale-110 rotate-12 text-primary'
                        : opt.value === 'dark'
                          ? 'scale-110 -rotate-12 text-primary'
                          : 'scale-110 text-primary'
                      : 'scale-100',
                  )}
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
