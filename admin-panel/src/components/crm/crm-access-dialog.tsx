'use client';

import * as React from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api-client';
import {
  CRM_PERMISSION_META,
  CRM_PRESET_PERMISSIONS,
  CrmAccessPreset,
  CrmPermission,
} from '@/lib/crm-permissions';
import { cn } from '@/lib/utils';

export interface CrmAccessTarget {
  companyId: string;
  companyName?: string;
  membershipId: string;
  fullName: string;
  email: string;
  crmPermissions?: string[];
  crmPreset?: string | null;
}

export function CrmAccessDialog({
  target,
  onClose,
  onSaved,
}: {
  target: CrmAccessTarget | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [preset, setPreset] = React.useState<CrmAccessPreset>('NONE');
  const [selected, setSelected] = React.useState<CrmPermission[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!target) return;
    const perms = (target.crmPermissions ?? []) as CrmPermission[];
    setSelected(perms);
    if (perms.length === 0) {
      setPreset('NONE');
    } else if (
      target.crmPreset === 'EXECUTIVE' ||
      target.crmPreset === 'MANAGER' ||
      target.crmPreset === 'ADMIN'
    ) {
      setPreset(target.crmPreset);
    } else {
      setPreset('CUSTOM');
    }
  }, [target]);

  function applyPreset(next: Exclude<CrmAccessPreset, 'CUSTOM'>) {
    setPreset(next);
    setSelected([...CRM_PRESET_PERMISSIONS[next]]);
  }

  function togglePerm(perm: CrmPermission) {
    setPreset('CUSTOM');
    setSelected((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  }

  async function handleSave() {
    if (!target) return;
    setSaving(true);
    try {
      await apiRequest(
        `/companies/${target.companyId}/members/${target.membershipId}/crm-access`,
        {
          method: 'PATCH',
          body: JSON.stringify(
            preset !== 'CUSTOM'
              ? { preset }
              : { preset: 'CUSTOM', permissions: selected },
          ),
        },
      );
      toast.success(`Updated CRM permissions for ${target.fullName}`);
      await onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update CRM access');
    } finally {
      setSaving(false);
    }
  }

  const groups: Array<'Leads' | 'Events' | 'Reports' | 'Access Control'> = [
    'Leads',
    'Events',
    'Reports',
    'Access Control',
  ];

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            LeadFlow CRM Access Control
          </DialogTitle>
          <DialogDescription>
            {target?.fullName} ({target?.email})
            {target?.companyName ? ` · ${target.companyName}` : ''}. By default all accounts have zero CRM access until granted here.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Quick Access Preset</Label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(
                [
                  { id: 'NONE', label: 'No Access' },
                  { id: 'EXECUTIVE', label: 'Lead Executive' },
                  { id: 'MANAGER', label: 'Sales Manager' },
                  { id: 'ADMIN', label: 'CRM Admin' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id)}
                  className={cn(
                    'rounded-[var(--ds-radius-control)] border px-2.5 py-2 text-left text-xs font-medium transition-colors',
                    preset === item.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-muted/60',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-72 space-y-3 overflow-y-auto rounded-[var(--ds-radius-card)] border border-border p-3">
            {groups.map((group) => (
              <div key={group} className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group}
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {CRM_PERMISSION_META.filter((m) => m.group === group).map((perm) => {
                    const checked = selected.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex cursor-pointer items-start gap-2 rounded-md border border-border/60 px-2.5 py-1.5 text-xs hover:bg-muted/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePerm(perm.key)}
                          className="mt-0.5 size-3.5 accent-primary"
                        />
                        <span className="leading-tight">
                          <span className="block font-medium text-foreground">
                            {perm.label}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {perm.key}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save CRM Access'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
