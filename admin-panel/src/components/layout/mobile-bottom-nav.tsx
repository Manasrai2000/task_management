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

export function MobileBottomNav() {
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
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 pb-[var(--sa-bottom)] pl-[var(--sa-left)] pr-[var(--sa-right)] backdrop-blur-md md:hidden"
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
              'relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
              active ? 'text-primary' : 'text-muted-foreground active:text-foreground',
            )}
          >
            <div className="relative">
              <Icon className="size-5" />
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </div>
            <span className="truncate">{tab.label}</span>
            {active && (
              <span className="absolute top-0 h-0.5 w-10 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
