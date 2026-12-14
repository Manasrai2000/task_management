import type { UserProfile } from '@/types/api';

export const CRM_PERMISSIONS = [
  'lead.view',
  'lead.view_all',
  'lead.create',
  'lead.edit',
  'lead.delete',
  'lead.archive',
  'lead.transfer',
  'lead.bulk_upload',
  'lead.export',
  'event.view',
  'event.manage',
  'report.view',
  'report.view_all',
  'crm.manage_access',
] as const;

export type CrmPermission = (typeof CRM_PERMISSIONS)[number];

export type CrmAccessPreset = 'NONE' | 'EXECUTIVE' | 'MANAGER' | 'ADMIN' | 'CUSTOM';

export const CRM_PRESET_PERMISSIONS: Record<
  Exclude<CrmAccessPreset, 'CUSTOM'>,
  CrmPermission[]
> = {
  NONE: [],
  EXECUTIVE: [
    'lead.view',
    'lead.create',
    'lead.edit',
    'lead.export',
    'event.view',
    'report.view',
  ],
  MANAGER: [
    'lead.view',
    'lead.view_all',
    'lead.create',
    'lead.edit',
    'lead.archive',
    'lead.transfer',
    'lead.bulk_upload',
    'lead.export',
    'event.view',
    'event.manage',
    'report.view',
    'report.view_all',
  ],
  ADMIN: [...CRM_PERMISSIONS],
};

export const CRM_PERMISSION_META: Array<{
  key: CrmPermission;
  label: string;
  group: 'Leads' | 'Events' | 'Reports' | 'Access Control';
}> = [
  { key: 'lead.view', label: 'View own / co-assigned leads', group: 'Leads' },
  { key: 'lead.view_all', label: 'View all workspace leads', group: 'Leads' },
  { key: 'lead.create', label: 'Create leads', group: 'Leads' },
  { key: 'lead.edit', label: 'Edit leads, notes, files & follow-ups', group: 'Leads' },
  { key: 'lead.transfer', label: 'Transfer lead ownership', group: 'Leads' },
  { key: 'lead.archive', label: 'Archive / restore leads', group: 'Leads' },
  { key: 'lead.delete', label: 'Permanently delete leads', group: 'Leads' },
  { key: 'lead.bulk_upload', label: 'Bulk import Excel / CSV leads', group: 'Leads' },
  { key: 'lead.export', label: 'Export leads to Excel', group: 'Leads' },
  { key: 'event.view', label: 'View events & analytics', group: 'Events' },
  { key: 'event.manage', label: 'Create, edit & delete events', group: 'Events' },
  { key: 'report.view', label: 'View Lead Dashboard & Reports', group: 'Reports' },
  { key: 'report.view_all', label: 'View org-wide analytics in reports', group: 'Reports' },
  { key: 'crm.manage_access', label: 'Grant / revoke CRM permissions for accounts', group: 'Access Control' },
];

export function hasCrmPermission(
  user: UserProfile | null | undefined,
  permission: CrmPermission,
): boolean {
  if (!user) return false;
  if (user.isSuperAdmin) return true;
  const perms = user.activeCompany?.crmPermissions ?? [];
  return perms.includes(permission);
}

export function hasAnyCrmAccess(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.isSuperAdmin) return true;
  return (user.activeCompany?.crmPermissions?.length ?? 0) > 0;
}

export function formatPresetLabel(preset?: string | null, permissions?: string[]): string {
  if (!permissions || permissions.length === 0) return 'No Access';
  if (preset === 'ADMIN') return 'CRM Admin';
  if (preset === 'MANAGER') return 'Sales Manager';
  if (preset === 'EXECUTIVE') return 'Lead Executive';
  return `Custom (${permissions.length})`;
}
