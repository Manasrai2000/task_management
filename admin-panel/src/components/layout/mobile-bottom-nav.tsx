'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Building2,
  CalendarDays,
  CheckSquare,
  Globe,
  LayoutDashboard,
  Menu,
  Settings,
  UserCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useGlobalLoading } from '@/providers/loading-provider';

interface BottomTabItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function MobileBottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { startNavigation } = useGlobalLoading();
  const [unreadCount, setUnreadCount] = React.useState(0);

  React.useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail;
      if (typeof detail === 'number') setUnreadCount(detail);
    };
    window.addEventListener('taskflow:unread-count', handler);
    return () => window.removeEventListener('taskflow:unread-count', handler);
  }, []);

  const hasCompany = Boolean(user?.activeCompany);

  const tabs: BottomTabItem[] = hasCompany
    ? [
        { href: '/my-work', label: 'My Work', icon: UserCheck },
        { href: '/tasks', label: 'Tasks', icon: CheckSquare },
        { href: '/calendar', label: 'Calendar', icon: CalendarDays },
        {
          href: '/notifications',
          label: 'Alerts',
          icon: Bell,
          badge: unreadCount,
        },
      ]
    : [
        { href: '/', label: 'Home', icon: LayoutDashboard },
        { href: '/companies', label: 'Companies', icon: Building2 },
        { href: '/users', label: 'Users', icon: Globe },
        { href: '/settings', label: 'Settings', icon: Settings },
      ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active =
          tab.href === '/'
            ? pathname === '/'
            : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            onClick={() => {
              if (pathname !== tab.href) startNavigation();
            }}
            className={cn(
              'relative flex h-13 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
              active ? 'text-primary' : 'text-muted-foreground active:text-foreground',
            )}
          >
            <div className="relative">
              <Icon className="size-4" />
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-[8px] font-bold text-primary-foreground">
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </div>
            <span className="truncate">{tab.label}</span>
            {active && (
              <span className="absolute top-0 h-0.5 w-8 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}

      <button
        type="button"
        onClick={onOpenMenu}
        className="flex h-13 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-muted-foreground active:text-foreground"
        aria-label="Open full navigation menu"
      >
        <Menu className="size-4" />
        <span>More</span>
      </button>
    </nav>
  );
}
