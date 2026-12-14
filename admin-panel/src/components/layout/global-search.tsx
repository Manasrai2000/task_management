'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, CheckSquare, Search, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/api-client';
import { hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import { GlobalSearchResponse } from '@/types/api';

export function GlobalSearch() {
  const router = useRouter();
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const canSearchLeads = hasCrmPermission(user, 'lead.view');

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [results, setResults] = React.useState<GlobalSearchResponse>({
    leads: [],
    tasks: [],
    users: [],
  });

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    if (!open || !companyId) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ leads: [], tasks: [], users: [] });
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiRequest<GlobalSearchResponse>(
          `/companies/${companyId}/crm/search?q=${encodeURIComponent(trimmed)}`,
          { silentLoader: true },
        );
        setResults(res);
      } catch {
        setResults({ leads: [], tasks: [], users: [] });
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [open, companyId, query]);

  function navigate(href: string) {
    setOpen(false);
    setQuery('');
    router.push(href);
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="hidden h-8 items-center gap-2 text-xs text-muted-foreground sm:inline-flex"
      >
        <Search className="size-3.5" />
        <span>Search...</span>
        <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className="sm:hidden"
        aria-label="Search"
      >
        <Search className="size-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg p-0 overflow-hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Global Search</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
            <Search className="size-4 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                canSearchLeads
                  ? 'Search leads, tasks, or teammates...'
                  : 'Search tasks or teammates...'
              }
              className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
          </div>

          <div className="max-h-80 overflow-y-auto p-2 space-y-3">
            {loading && (
              <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                Searching...
              </div>
            )}

            {!loading &&
              query.trim().length > 0 &&
              results.leads.length === 0 &&
              results.tasks.length === 0 &&
              results.users.length === 0 && (
                <div className="px-2 py-6 text-center text-xs text-muted-foreground">
                  No matching results found.
                </div>
              )}

            {!loading && canSearchLeads && results.leads.length > 0 && (
              <div className="space-y-1">
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Leads
                </div>
                {results.leads.map((lead) => (
                  <button
                    key={lead.id}
                    type="button"
                    onClick={() => navigate(`/leads/${lead.id}`)}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Briefcase className="size-3.5 text-primary shrink-0" />
                      <span className="truncate font-medium">{lead.name}</span>
                      {lead.companyName && (
                        <span className="truncate text-muted-foreground">
                          · {lead.companyName}
                        </span>
                      )}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {lead.status}
                    </Badge>
                  </button>
                ))}
              </div>
            )}

            {!loading && results.tasks.length > 0 && (
              <div className="space-y-1">
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Tasks
                </div>
                {results.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => navigate(`/tasks?taskId=${task.id}`)}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <CheckSquare className="size-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate font-medium">{task.title}</span>
                      {task.project?.name && (
                        <span className="truncate text-muted-foreground">
                          · {task.project.name}
                        </span>
                      )}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {task.status}
                    </Badge>
                  </button>
                ))}
              </div>
            )}

            {!loading && results.users.length > 0 && (
              <div className="space-y-1">
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Members
                </div>
                {results.users.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => navigate('/members')}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <User className="size-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate font-medium">
                        {member.user.fullName}
                      </span>
                      <span className="truncate text-muted-foreground">
                        · {member.user.email}
                      </span>
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {member.role === 'COMPANY_ADMIN' ? 'Admin' : 'Member'}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
