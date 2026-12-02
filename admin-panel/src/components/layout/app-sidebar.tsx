'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Network,
  Settings,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand/brand-logo';
import { CompanySwitcher } from '@/components/layout/company-switcher';
import { usePwaInstall } from '@/components/pwa/pwa-register';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useGlobalLoading } from '@/providers/loading-provider';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { startNavigation } = useGlobalLoading();
  const { canInstall, isStandalone, promptInstall } = usePwaInstall();

  const isSuperAdmin = Boolean(user?.isSuperAdmin);
  const isCompanyAdmin = user?.activeCompany?.role === 'COMPANY_ADMIN';

  const navItems: NavItem[] = [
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

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
        <span className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Workspace
        </span>
        {navItems
          .filter((item) => item.visible)
          .map((item) => {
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
                  'flex h-8 shrink-0 items-center gap-2 rounded-[var(--ds-radius)] px-2 text-[length:var(--ds-font-size-sm)] font-medium transition-colors md:h-[var(--ds-h-btn)]',
                  active
                    ? 'bg-accent text-primary'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                <Icon className={cn('size-4 shrink-0', active && 'text-primary')} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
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

      <div className="border-t border-border p-2.5 text-[10px] text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>Base Font</span>
          <span className="font-mono font-medium text-foreground">
            <span className="inline-block">Tokens</span>
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between">
          <span>Timezone</span>
          <span className="truncate font-medium text-foreground">
            {user?.timezone ?? 'Asia/Kolkata'}
          </span>
        </div>
      </div>
    </aside>
  );
}
