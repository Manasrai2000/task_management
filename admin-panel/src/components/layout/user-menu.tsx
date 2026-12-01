'use client';

import Link from 'next/link';
import { KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/providers/auth-provider';
import { useGlobalLoading } from '@/providers/loading-provider';

export function UserMenu() {
  const { user, logout, logoutAll } = useAuth();
  const { startNavigation } = useGlobalLoading();

  if (!user) return null;

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleLabel = user.isSuperAdmin
    ? 'Super Admin'
    : user.activeCompany?.role === 'COMPANY_ADMIN'
      ? 'Company Admin'
      : 'Employee';

  return (
    <div className="flex items-center gap-2">
      <Badge variant={user.isSuperAdmin ? 'default' : 'secondary'} className="hidden sm:inline-flex">
        {roleLabel}
      </Badge>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-7 gap-1.5 px-1.5 text-xs font-medium"
          >
            <span className="flex size-5 items-center justify-center rounded bg-primary/10 text-[10px] font-semibold text-primary">
              {initials}
            </span>
            <span className="hidden max-w-[110px] truncate md:inline">
              {user.fullName}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[190px]">
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="truncate font-medium text-foreground">{user.fullName}</span>
            <span className="truncate text-[10px] font-normal text-muted-foreground">
              {user.email}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings" onClick={startNavigation}>
              <KeyRound className="size-3.5 text-muted-foreground" />
              Account & Password
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => void logout()}>
            <LogOut className="size-3.5 text-muted-foreground" />
            Sign out
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => void logoutAll()}
            className="text-destructive focus:text-destructive"
          >
            <ShieldAlert className="size-3.5" />
            Sign out all devices
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
