'use client';

import * as React from 'react';
import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { Company } from '@/types/api';

export function CompanySwitcher({ fullWidth = false }: { fullWidth?: boolean }) {
  const { user, switchCompany } = useAuth();
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [switching, setSwitching] = React.useState(false);

  const userId = user?.id;
  const activeCompanyId = user?.activeCompany?.companyId;

  React.useEffect(() => {
    if (!userId) return;
    let active = true;
    apiRequest<Company[]>('/companies', { silentLoader: true })
      .then((list) => {
        if (active) setCompanies(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, activeCompanyId]);

  if (!user) return null;

  const activeName = user.activeCompany?.companyName ?? 'Select company';
  const activeId = user.activeCompany?.companyId;

  const options =
    companies.length > 0
      ? companies.map((c) => ({ id: c.id, name: c.name, role: c.myRole }))
      : user.memberships.map((m) => ({
          id: m.companyId,
          name: m.companyName,
          role: m.role,
        }));

  async function handleSelect(companyId: string, name: string) {
    if (companyId === activeId || switching) return;
    setSwitching(true);
    try {
      await switchCompany(companyId);
      toast.success(`Switched to ${name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to switch company');
    } finally {
      setSwitching(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="default"
          disabled={switching || options.length === 0}
          className={cn(
            'h-7 justify-between gap-1.5 px-2 text-xs font-medium',
            fullWidth ? 'w-full' : 'max-w-[148px] sm:max-w-[200px]',
          )}
        >
          <span className="flex items-center gap-1.5 truncate">
            <Building2 className="size-3.5 text-primary shrink-0" />
            <span className="truncate">{activeName}</span>
          </span>
          <ChevronsUpDown className="size-3 text-muted-foreground shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[210px]">
        <DropdownMenuLabel>Switch Company</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((item) => (
          <DropdownMenuItem
            key={item.id}
            onClick={() => handleSelect(item.id, item.name)}
            className="justify-between"
          >
            <div className="flex flex-col truncate">
              <span className="truncate font-medium">{item.name}</span>
              <span className="text-[10px] text-muted-foreground">
                {item.role ? item.role.replace('_', ' ') : 'SUPER ADMIN'}
              </span>
            </div>
            {item.id === activeId && <Check className="size-3.5 text-primary shrink-0" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
