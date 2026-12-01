'use client';

import * as React from 'react';
import {
  ArrowDownUp,
  ArrowLeftRight,
  Building2,
  Crown,
  Maximize2,
  Network,
  Search,
  UserCog,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  MindMapDirection,
  OrgMindMap,
} from '@/components/org-map/org-mind-map';
import {
  buildOrgMindMapTree,
  collectMatchingNodeIds,
  OrgNode,
} from '@/components/org-map/org-tree-builder';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { CompanyMembershipItem } from '@/types/api';

const NONE_MANAGER = '__none__';

export default function OrgMindMapPage() {
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';
  const canEditHierarchy =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';

  const [members, setMembers] = React.useState<CompanyMembershipItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [direction, setDirection] = React.useState<MindMapDirection>('vertical');
  const [zoom, setZoom] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [includeInactive, setIncludeInactive] = React.useState(false);
  const [collapsedIds, setCollapsedIds] = React.useState<Set<string>>(new Set());
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const [savingManager, setSavingManager] = React.useState(false);

  const loadMembers = React.useCallback(async () => {
    if (!companyId) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await apiRequest<CompanyMembershipItem[]>(
        `/companies/${companyId}/members`,
      );
      setMembers(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load hierarchy');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  React.useEffect(() => {
    setSelectedNodeId(null);
    setCollapsedIds(new Set());
    void loadMembers();
  }, [loadMembers]);

  const root = React.useMemo(
    () =>
      buildOrgMindMapTree({
        companyId: companyId ?? 'empty',
        companyName,
        members,
        includeInactive,
      }),
    [companyId, companyName, members, includeInactive],
  );

  const highlightedIds = React.useMemo(
    () => collectMatchingNodeIds(root, search),
    [root, search],
  );

  const selectedNode = React.useMemo(() => {
    if (!selectedNodeId) return null;
    function find(node: OrgNode): OrgNode | null {
      if (node.id === selectedNodeId) return node;
      for (const child of node.children) {
        const hit = find(child);
        if (hit) return hit;
      }
      return null;
    }
    return find(root);
  }, [root, selectedNodeId]);

  function toggleCollapse(nodeId: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }

  async function handleQuickManagerChange(memberId: string, value: string) {
    if (!companyId) return;
    setSavingManager(true);
    try {
      await apiRequest(`/companies/${companyId}/members/${memberId}/manager`, {
        method: 'PATCH',
        body: JSON.stringify({
          managerMembershipId: value === NONE_MANAGER ? null : value,
        }),
      });
      toast.success('Reporting structure updated');
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update manager');
    } finally {
      setSavingManager(false);
    }
  }

  const activeMembers = members.filter((m) => m.status === 'ACTIVE');
  const headCount = activeMembers.filter((m) => m.role === 'COMPANY_ADMIN').length;
  const managerCount = activeMembers.filter((m) =>
    activeMembers.some((other) => other.managerMembershipId === m.id),
  ).length;

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Role &amp; Reporting Mind Map
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Visual hierarchy for <strong>{companyName}</strong> — instantly see company heads,
            managers, and each employee&apos;s designation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-[var(--ds-radius-badge)] border border-[#bfd4ff] bg-[#f4f8ff] px-2 py-0.5 text-[#0158ff]">
            <Crown className="size-3" />
            {headCount} Head{headCount === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-[var(--ds-radius-badge)] border border-[#bfe3dc] bg-[#f4fbf9] px-2 py-0.5 text-[#0f766e]">
            <Users className="size-3" />
            {managerCount} Manager{managerCount === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-[var(--ds-radius-badge)] border border-border bg-card px-2 py-0.5 text-muted-foreground">
            {activeMembers.length} Active Total
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          <div className="flex w-full flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full sm:min-w-[210px] sm:max-w-[260px] sm:flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, designation, role..."
                className="pl-7"
              />
            </div>

            <div className="inline-flex items-center rounded-[var(--ds-radius)] border border-border bg-background p-0.5">
              <Button
                size="sm"
                variant={direction === 'vertical' ? 'default' : 'ghost'}
                onClick={() => setDirection('vertical')}
              >
                <ArrowDownUp className="size-3" />
                Top-Down
              </Button>
              <Button
                size="sm"
                variant={direction === 'horizontal' ? 'default' : 'ghost'}
                onClick={() => setDirection('horizontal')}
              >
                <ArrowLeftRight className="size-3" />
                Left-Right
              </Button>
            </div>

            <Button
              size="sm"
              variant={includeInactive ? 'secondary' : 'outline'}
              onClick={() => setIncludeInactive((v) => !v)}
            >
              {includeInactive ? 'Showing Inactive' : 'Active Only'}
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="outline"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setZoom(1)}
              className="min-w-[48px] font-mono"
              title="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </Button>
            <Button
              size="icon"
              variant="outline"
              onClick={() => setZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn className="size-3.5" />
            </Button>
            {collapsedIds.size > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setCollapsedIds(new Set())}
              >
                <Maximize2 className="size-3" />
                Expand All
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Mind Map + Inspector */}
      {loading ? (
        <Skeleton className="h-[460px] w-full" />
      ) : !companyId ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-1.5 py-12 text-center">
            <Building2 className="size-5 text-muted-foreground" />
            <p className="text-xs font-medium">No active company selected</p>
            <p className="text-[11px] text-muted-foreground">
              Choose a company from the top switcher to view its reporting mind map.
            </p>
          </CardContent>
        </Card>
      ) : members.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-1.5 py-12 text-center">
            <Network className="size-5 text-muted-foreground" />
            <p className="text-xs font-medium">No employees onboarded yet</p>
            <p className="text-[11px] text-muted-foreground">
              Add Company Admins or Employees to visualize the reporting tree.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1 space-y-2">
            <OrgMindMap
              root={root}
              direction={direction}
              zoom={zoom}
              selectedId={selectedNodeId}
              highlightedIds={highlightedIds}
              hasActiveSearch={search.trim().length > 0}
              collapsedIds={collapsedIds}
              onToggleCollapse={toggleCollapse}
              onSelectNode={(node) => setSelectedNodeId(node.id)}
            />

            <div className="flex flex-wrap items-center gap-3 px-1 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#0158ff]" />
                Company Head (Admin)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#14b8a6]" />
                Team Manager (Has direct reports)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-slate-400" />
                Team Member
              </span>
              <span className="ml-auto text-[10px]">
                Click any person card to inspect details or reassign manager
              </span>
            </div>
          </div>

          {selectedNode && (
            <Card className="w-full shrink-0 lg:w-[270px]">
              <CardHeader className="border-b border-border">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{selectedNode.title}</CardTitle>
                    <CardDescription className="truncate">
                      {selectedNode.subtitle ?? selectedNode.roleLabel}
                    </CardDescription>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setSelectedNodeId(null)}
                    aria-label="Close inspector"
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Level</span>
                  <Badge
                    variant={
                      selectedNode.tier === 'head' || selectedNode.tier === 'company'
                        ? 'default'
                        : selectedNode.tier === 'manager'
                          ? 'success'
                          : 'secondary'
                    }
                  >
                    {selectedNode.roleLabel}
                  </Badge>
                </div>

                {selectedNode.email && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="truncate font-medium">{selectedNode.email}</span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Direct Reports</span>
                  <span className="font-medium">{selectedNode.directReportCount}</span>
                </div>

                {selectedNode.membership && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Status</span>
                      <Badge
                        variant={
                          selectedNode.status === 'ACTIVE' ? 'success' : 'destructive'
                        }
                      >
                        {selectedNode.status}
                      </Badge>
                    </div>

                    {canEditHierarchy && (
                      <div className="space-y-1 border-t border-border pt-2.5">
                        <Label className="flex items-center gap-1">
                          <UserCog className="size-3 text-primary" />
                          Reports To
                        </Label>
                        <Select
                          disabled={savingManager}
                          value={
                            selectedNode.membership.managerMembershipId ?? NONE_MANAGER
                          }
                          onValueChange={(val) =>
                            void handleQuickManagerChange(selectedNode.membership!.id, val)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE_MANAGER}>
                              Company Admin (Default Head)
                            </SelectItem>
                            {activeMembers
                              .filter((m) => m.id !== selectedNode.membership!.id)
                              .map((m) => (
                                <SelectItem key={m.id} value={m.id}>
                                  {m.user.fullName}
                                  {m.designation ? ` (${m.designation})` : ''}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </>
                )}

                {selectedNode.children.length > 0 && (
                  <div className="space-y-1 border-t border-border pt-2.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Team Under {selectedNode.title}
                    </span>
                    <div className="space-y-1">
                      {selectedNode.children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => setSelectedNodeId(child.id)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-[var(--ds-radius-sm)] border border-border/70 bg-background px-2 py-1 text-left transition-colors hover:border-primary/40"
                        >
                          <span className="truncate font-medium">{child.title}</span>
                          <span className="ml-2 truncate text-[10px] text-muted-foreground">
                            {child.subtitle ?? child.roleLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
