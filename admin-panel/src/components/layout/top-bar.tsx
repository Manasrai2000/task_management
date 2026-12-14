'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { BrandLogo } from '@/components/brand/brand-logo';
import { Button } from '@/components/ui/button';
import { CompanySwitcher } from './company-switcher';
import { GlobalSearch } from './global-search';
import { NotificationBell } from './notification-bell';
import { UserMenu } from './user-menu';

export function TopBar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  return (
    <header className="shrink-0 border-b border-border bg-card pt-[var(--sa-top)]">
      <div className="flex h-[var(--ds-h-topbar)] items-center justify-between gap-2 pl-[calc(0.625rem+var(--sa-left))] pr-[calc(0.625rem+var(--sa-right))] sm:px-3">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenMobileNav}
            className="md:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </Button>
          <Link href="/" className="md:hidden" aria-label="TaskFlow Home">
            <BrandLogo size="sm" showText={false} />
          </Link>
          <CompanySwitcher />
        </div>

        <div className="flex items-center gap-1.5">
          <GlobalSearch />
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
