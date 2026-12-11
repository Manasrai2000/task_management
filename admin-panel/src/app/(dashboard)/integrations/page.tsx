'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plug,
  Plus,
  Power,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { API_BASE_URL, apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import {
  Company,
  IntegrationClientCredentials,
  IntegrationClientSummary,
} from '@/types/api';

const AVAILABLE_SCOPES = ['users:read', 'tasks:create'] as const;

export default function IntegrationsPage() {
  const { user } = useAuth();
  const [clients, setClients] = React.useState<IntegrationClientSummary[]>([]);
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState('Lead Generation Service');
  const [clientIdInput, setClientIdInput] = React.useState('lead-generation');
  const [companyId, setCompanyId] = React.useState('');
  const [selectedScopes, setSelectedScopes] = React.useState<string[]>([
    ...AVAILABLE_SCOPES,
  ]);
  const [creating, setCreating] = React.useState(false);

  const [revealedCreds, setRevealedCreds] =
    React.useState<IntegrationClientCredentials | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [clientList, companyList] = await Promise.all([
        apiRequest<IntegrationClientSummary[]>('/platform/integration-clients'),
        apiRequest<Company[]>('/companies'),
      ]);
      setClients(clientList);
      setCompanies(companyList);
      if (companyList.length > 0 && !companyId) {
        const activeComp =
          companyList.find((c) => c.id === user?.activeCompany?.companyId) ??
          companyList[0];
        setCompanyId(activeComp.id);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load integration clients',
      );
    } finally {
      setLoading(false);
    }
  }, [companyId, user?.activeCompany?.companyId]);

  React.useEffect(() => {
    if (user?.isSuperAdmin) {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [loadData, user?.isSuperAdmin]);

  if (!user?.isSuperAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <ShieldAlert className="size-4 text-amber-600" />
            Super Admin Required
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Only a Super Admin can manage service-to-service integration credentials.
        </CardContent>
      </Card>
    );
  }

  const baseOrigin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

  function buildEnvSnippet(creds: IntegrationClientCredentials): string {
    return [
      `TASKFLOW_BASE_URL="${baseOrigin}"`,
      `TASKFLOW_CLIENT_ID="${creds.clientId}"`,
      `TASKFLOW_CLIENT_SECRET="${creds.clientSecret}"`,
      `TASKFLOW_WORKSPACE_ID="${creds.companyId}"`,
    ].join('\n');
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Clipboard copy failed');
    }
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!companyId) {
      toast.error('Select a workspace first');
      return;
    }
    if (selectedScopes.length === 0) {
      toast.error('Select at least one scope');
      return;
    }
    setCreating(true);
    try {
      const creds = await apiRequest<IntegrationClientCredentials>(
        '/platform/integration-clients',
        {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            ...(clientIdInput.trim() ? { clientId: clientIdInput.trim() } : {}),
            companyId,
            allowedScopes: selectedScopes,
          }),
        },
      );
      setCreateOpen(false);
      setRevealedCreds(creds);
      toast.success('Integration client created');
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create client');
    } finally {
      setCreating(false);
    }
  }

  async function handleRotateSecret(client: IntegrationClientSummary) {
    try {
      const creds = await apiRequest<IntegrationClientCredentials>(
        `/platform/integration-clients/${client.id}/rotate-secret`,
        { method: 'POST' },
      );
      setRevealedCreds(creds);
      toast.success(`Rotated secret for ${client.clientId}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to rotate secret');
    }
  }

  async function handleToggleStatus(client: IntegrationClientSummary) {
    const nextStatus = client.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/platform/integration-clients/${client.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(
        `${client.clientId} marked ${nextStatus.toLowerCase()}`,
      );
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Service Integrations
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            Manage scoped OAuth service clients for Lead Generation and external server-to-server APIs.
          </p>
        </div>

        <Button
          onClick={() => {
            setName('Lead Generation Service');
            setClientIdInput(`lead-gen-${Math.random().toString(36).slice(2, 6)}`);
            setSelectedScopes([...AVAILABLE_SCOPES]);
            setCreateOpen(true);
          }}
        >
          <Plus className="size-3.5" />
          New Service Client
        </Button>
      </div>

      {revealedCreds && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardHeader className="border-b border-emerald-500/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-4" />
                  Client Credentials Generated — Save Secret Now
                </CardTitle>
                <CardDescription>
                  Copy these credentials into <code className="font-mono">lead-backend/.env</code>. The plaintext secret will not be shown again.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void copyText(buildEnvSnippet(revealedCreds), 'ENV snippet')
                }
              >
                <Copy className="size-3.5" />
                Copy .env Block
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 pt-3 text-xs">
            <pre className="overflow-x-auto rounded-[var(--ds-radius)] border border-border bg-card p-2.5 font-mono text-[11px] text-foreground">
              {buildEnvSnippet(revealedCreds)}
            </pre>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyText(revealedCreds.clientId, 'Client ID')}
              >
                <Copy className="size-3" />
                Copy Client ID
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void copyText(revealedCreds.clientSecret, 'Client Secret')
                }
              >
                <Copy className="size-3" />
                Copy Client Secret
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void copyText(revealedCreds.companyId, 'Workspace ID')
                }
              >
                <Copy className="size-3" />
                Copy Workspace ID
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-1.5">
            <Plug className="size-4 text-primary" />
            Configured Service Clients
          </CardTitle>
          <CardDescription>
            Each client is strictly bound to one allowed workspace and scoped OAuth JWT permissions.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : clients.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-10 text-center">
              <KeyRound className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No service clients created yet</p>
              <p className="text-[11px] text-muted-foreground">
                Click &quot;New Service Client&quot; above to generate Lead Generation credentials.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Workspace</TableHead>
                  <TableHead>Scopes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clients.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">{c.name}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {c.clientId}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{c.companyName ?? 'Workspace'}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {c.companyId}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {c.allowedScopes.map((sc) => (
                          <Badge key={sc} variant="outline" className="font-mono text-[10px]">
                            {sc}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.status === 'ACTIVE' ? 'success' : 'secondary'}>
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleRotateSecret(c)}
                        >
                          <RefreshCw className="size-3" />
                          Rotate Secret
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleToggleStatus(c)}
                        >
                          <Power className="size-3" />
                          {c.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm">Integration Endpoints Reference</CardTitle>
          <CardDescription>
            Share these endpoints &amp; URL patterns with the Lead Generation service.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1.5 pt-3 text-xs text-muted-foreground">
          <div>
            <span className="font-medium text-foreground">OAuth Token:</span>{' '}
            <code className="font-mono">POST {baseOrigin}/internal/integrations/token</code>
          </div>
          <div>
            <span className="font-medium text-foreground">Fetch Users:</span>{' '}
            <code className="font-mono">GET {baseOrigin}/internal/integrations/users</code>
          </div>
          <div>
            <span className="font-medium text-foreground">Create Task (Idempotent):</span>{' '}
            <code className="font-mono">POST {baseOrigin}/internal/integrations/tasks</code>
          </div>
          <div>
            <span className="font-medium text-foreground">Task Detail Link:</span>{' '}
            <code className="font-mono">/tasks?taskId=&lt;taskId&gt;&amp;companyId=&lt;workspaceId&gt;</code>
          </div>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Create Service Integration Client</DialogTitle>
            <DialogDescription>
              Generates a scoped client ID &amp; secret bound to one company workspace.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateClient} className="space-y-2.5 text-xs">
            <div className="space-y-1">
              <Label>Allowed Workspace (Company)</Label>
              <Select value={companyId} onValueChange={setCompanyId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select company workspace" />
                </SelectTrigger>
                <SelectContent>
                  {companies
                    .filter((c) => c.status === 'ACTIVE')
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ic-name">Service Name</Label>
              <Input
                id="ic-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="ic-cid">Client ID</Label>
              <Input
                id="ic-cid"
                required
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Allowed Scopes</Label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_SCOPES.map((sc) => {
                  const checked = selectedScopes.includes(sc);
                  return (
                    <label
                      key={sc}
                      className="flex cursor-pointer items-center gap-1.5 rounded-[var(--ds-radius-sm)] border border-border px-2.5 py-1"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setSelectedScopes((prev) =>
                            e.target.checked
                              ? [...prev, sc]
                              : prev.filter((item) => item !== sc),
                          );
                        }}
                        className="size-3.5 accent-[var(--ds-primary)]"
                      />
                      <span className="font-mono text-[11px]">{sc}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creating...' : 'Create Client'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
