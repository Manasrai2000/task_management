'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Archive,
  ArrowUpDown,
  Columns3,
  Download,
  Eye,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { CrmAccessGate } from '@/components/crm/crm-access-gate';
import { LeadBulkUploadDialog } from '@/components/leads/lead-bulk-upload-dialog';
import { LeadFormDialog } from '@/components/leads/lead-form-dialog';
import { LeadStatusBadge } from '@/components/leads/lead-status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { hasCrmPermission } from '@/lib/crm-permissions';
import { useAuth } from '@/providers/auth-provider';
import type {
  CompanyMembershipItem,
  CrmEventItem,
  LeadItem,
  LeadsListResponse,
  LeadSource,
  LeadStatus,
} from '@/types/api';

const ALL = '__all__';

export default function LeadsPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;

  const canView = hasCrmPermission(user, 'lead.view');
  const canCreate = hasCrmPermission(user, 'lead.create');
  const canEdit = hasCrmPermission(user, 'lead.edit');
  const canArchive = hasCrmPermission(user, 'lead.archive');
  const canDelete = hasCrmPermission(user, 'lead.delete');
  const canBulk = hasCrmPermission(user, 'lead.bulk_upload');
  const canExport = hasCrmPermission(user, 'lead.export');

  const [leads, setLeads] = React.useState<LeadItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>(ALL);
  const [sourceFilter, setSourceFilter] = React.useState<string>(ALL);
  const [sortBy, setSortBy] = React.useState<
    'name' | 'companyName' | 'status' | 'value' | 'createdAt'
  >('createdAt');
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [visibleCols, setVisibleCols] = React.useState({
    company: true,
    status: true,
    owner: true,
    value: true,
    created: true,
  });

  const [members, setMembers] = React.useState<CompanyMembershipItem[]>([]);
  const [events, setEvents] = React.useState<CrmEventItem[]>([]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingLead, setEditingLead] = React.useState<LeadItem | null>(null);
  const [bulkOpen, setBulkOpen] = React.useState(false);

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadLeads = React.useCallback(async () => {
    if (!companyId || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (statusFilter === 'ARCHIVED') {
        params.set('archived', 'true');
      } else if (statusFilter !== ALL) {
        params.set('status', statusFilter);
      }
      if (sourceFilter !== ALL) {
        params.set('source', sourceFilter);
      }

      const res = await apiRequest<LeadsListResponse>(
        `/companies/${companyId}/leads?${params.toString()}`,
      );
      setLeads(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setSelectedIds([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, [
    companyId,
    canView,
    page,
    debouncedSearch,
    statusFilter,
    sourceFilter,
    sortBy,
    sortOrder,
  ]);

  React.useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  React.useEffect(() => {
    if (!companyId || !canView) return;
    apiRequest<CompanyMembershipItem[]>(`/companies/${companyId}/members`, {
      silentLoader: true,
    })
      .then(setMembers)
      .catch(() => {});
    if (hasCrmPermission(user, 'event.view')) {
      apiRequest<CrmEventItem[]>(`/companies/${companyId}/events`, {
        silentLoader: true,
      })
        .then(setEvents)
        .catch(() => {});
    }
  }, [companyId, canView, user]);

  if (!canView) {
    return <CrmAccessGate moduleName="Leads" />;
  }

  function toggleSort(col: 'name' | 'companyName' | 'status' | 'value' | 'createdAt') {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
  }

  function handleExportExcel() {
    const rowsToExport =
      selectedIds.length > 0
        ? leads.filter((l) => selectedIds.includes(l.id))
        : leads;
    const sheetRows = rowsToExport.map((l) => ({
      Name: l.name,
      Email: l.email ?? '',
      Phone: `${l.countryCode ?? ''}${l.phone ?? ''}`,
      Company: l.companyName ?? '',
      Source: l.source,
      Status: l.status,
      Value: l.value ?? '',
      Currency: l.currency,
      Owner: l.owner?.user.fullName ?? '',
      Created: new Date(l.createdAt).toLocaleDateString(),
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `leads-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${sheetRows.length} leads to Excel`);
  }

  async function handleArchive(lead: LeadItem) {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}/archive`, {
        method: 'POST',
      });
      toast.success(lead.isArchived ? 'Lead restored' : 'Lead archived');
      await loadLeads();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Archive failed');
    }
  }

  async function handleDelete(lead: LeadItem) {
    if (!companyId) return;
    if (!window.confirm(`Delete lead "${lead.name}" permanently?`)) return;
    try {
      await apiRequest(`/companies/${companyId}/leads/${lead.id}`, {
        method: 'DELETE',
      });
      toast.success(`Deleted "${lead.name}"`);
      await loadLeads();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight">Leads</h1>
          <p className="text-[11px] text-muted-foreground">
            Manage prospects, pipeline stages, bulk imports, and linked tasks ({total} total).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canBulk && (
            <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
              <Upload className="size-3.5" />
              Bulk Upload
            </Button>
          )}
          {canExport && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              disabled={leads.length === 0}
            >
              <Download className="size-3.5" />
              Export Excel
            </Button>
          )}
          {canCreate && (
            <Button
              size="sm"
              onClick={() => {
                setEditingLead(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-3.5" />
              New Lead
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, email, company, owner..."
                className="pl-8"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All Statuses</SelectItem>
                {(
                  [
                    'NEW',
                    'CONTACTED',
                    'QUALIFIED',
                    'PROPOSAL',
                    'WON',
                    'LOST',
                    'ARCHIVED',
                  ] as LeadStatus[]
                ).map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={sourceFilter}
              onValueChange={(v) => {
                setSourceFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All Sources</SelectItem>
                {(['WEB', 'REFERRAL', 'EVENT', 'OUTBOUND', 'ADS', 'OTHER'] as LeadSource[]).map(
                  (src) => (
                    <SelectItem key={src} value={src}>
                      {src}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Columns3 className="size-3.5" />
                  Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {(
                  [
                    ['company', 'Company'],
                    ['status', 'Status'],
                    ['owner', 'Owner'],
                    ['value', 'Value'],
                    ['created', 'Created'],
                  ] as const
                ).map(([key, label]) => (
                  <DropdownMenuItem
                    key={key}
                    onClick={(e) => {
                      e.preventDefault();
                      setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }));
                    }}
                  >
                    <input
                      type="checkbox"
                      readOnly
                      checked={visibleCols[key]}
                      className="mr-2 size-3.5 accent-primary"
                    />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : leads.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No leads match the current filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.length > 0 && selectedIds.length === leads.length}
                      onChange={(e) =>
                        setSelectedIds(
                          e.target.checked ? leads.map((l) => l.id) : [],
                        )
                      }
                      className="size-3.5 accent-primary"
                    />
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Lead <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                  {visibleCols.company && (
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort('companyName')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Company <ArrowUpDown className="size-3" />
                      </button>
                    </TableHead>
                  )}
                  {visibleCols.status && (
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Status <ArrowUpDown className="size-3" />
                      </button>
                    </TableHead>
                  )}
                  {visibleCols.owner && <TableHead>Owner</TableHead>}
                  {visibleCols.value && (
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort('value')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Value <ArrowUpDown className="size-3" />
                      </button>
                    </TableHead>
                  )}
                  {visibleCols.created && (
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort('createdAt')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Created <ArrowUpDown className="size-3" />
                      </button>
                    </TableHead>
                  )}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(lead.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, lead.id]
                              : prev.filter((id) => id !== lead.id),
                          )
                        }
                        className="size-3.5 accent-primary"
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/leads/${lead.id}`}
                        className="font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {lead.name}
                      </Link>
                      <div className="text-[10px] text-muted-foreground">
                        {lead.email ?? lead.phone ?? lead.source}
                      </div>
                    </TableCell>
                    {visibleCols.company && (
                      <TableCell className="text-muted-foreground">
                        {lead.companyName ?? '—'}
                      </TableCell>
                    )}
                    {visibleCols.status && (
                      <TableCell>
                        <LeadStatusBadge status={lead.status} />
                      </TableCell>
                    )}
                    {visibleCols.owner && (
                      <TableCell className="text-muted-foreground">
                        {lead.owner?.user.fullName ?? 'Unassigned'}
                      </TableCell>
                    )}
                    {visibleCols.value && (
                      <TableCell className="font-mono text-xs">
                        {lead.value !== null && lead.value !== undefined
                          ? `${lead.currency} ${lead.value.toLocaleString()}`
                          : '—'}
                      </TableCell>
                    )}
                    {visibleCols.created && (
                      <TableCell className="text-[11px] text-muted-foreground">
                        {new Date(lead.createdAt).toLocaleDateString()}
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/leads/${lead.id}`}>
                            <Eye className="size-3" />
                            View
                          </Link>
                        </Button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingLead(lead);
                              setFormOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        )}
                        {canArchive && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleArchive(lead)}
                          >
                            <Archive className="size-3" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDelete(lead)}
                          >
                            <Trash2 className="size-3 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Page {page} of {totalPages}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      {companyId && (
        <>
          <LeadFormDialog
            open={formOpen}
            onOpenChange={setFormOpen}
            companyId={companyId}
            lead={editingLead}
            members={members}
            events={events}
            onSaved={loadLeads}
          />
          <LeadBulkUploadDialog
            open={bulkOpen}
            onOpenChange={setBulkOpen}
            companyId={companyId}
            onImported={loadLeads}
          />
        </>
      )}
    </div>
  );
}
