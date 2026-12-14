export enum CrmPermission {
  LEAD_VIEW = 'lead.view',
  LEAD_VIEW_ALL = 'lead.view_all',
  LEAD_CREATE = 'lead.create',
  LEAD_EDIT = 'lead.edit',
  LEAD_DELETE = 'lead.delete',
  LEAD_ARCHIVE = 'lead.archive',
  LEAD_TRANSFER = 'lead.transfer',
  LEAD_BULK_UPLOAD = 'lead.bulk_upload',
  LEAD_EXPORT = 'lead.export',
  EVENT_VIEW = 'event.view',
  EVENT_MANAGE = 'event.manage',
  REPORT_VIEW = 'report.view',
  REPORT_VIEW_ALL = 'report.view_all',
  CRM_MANAGE_ACCESS = 'crm.manage_access',
}

export const ALL_CRM_PERMISSIONS: CrmPermission[] = Object.values(CrmPermission);

export enum CrmAccessPreset {
  NONE = 'NONE',
  EXECUTIVE = 'EXECUTIVE',
  MANAGER = 'MANAGER',
  ADMIN = 'ADMIN',
  CUSTOM = 'CUSTOM',
}

export const CRM_PRESET_PERMISSIONS: Record<
  Exclude<CrmAccessPreset, CrmAccessPreset.CUSTOM>,
  CrmPermission[]
> = {
  [CrmAccessPreset.NONE]: [],
  [CrmAccessPreset.EXECUTIVE]: [
    CrmPermission.LEAD_VIEW,
    CrmPermission.LEAD_CREATE,
    CrmPermission.LEAD_EDIT,
    CrmPermission.LEAD_EXPORT,
    CrmPermission.EVENT_VIEW,
    CrmPermission.REPORT_VIEW,
  ],
  [CrmAccessPreset.MANAGER]: [
    CrmPermission.LEAD_VIEW,
    CrmPermission.LEAD_VIEW_ALL,
    CrmPermission.LEAD_CREATE,
    CrmPermission.LEAD_EDIT,
    CrmPermission.LEAD_ARCHIVE,
    CrmPermission.LEAD_TRANSFER,
    CrmPermission.LEAD_BULK_UPLOAD,
    CrmPermission.LEAD_EXPORT,
    CrmPermission.EVENT_VIEW,
    CrmPermission.EVENT_MANAGE,
    CrmPermission.REPORT_VIEW,
    CrmPermission.REPORT_VIEW_ALL,
  ],
  [CrmAccessPreset.ADMIN]: [
    CrmPermission.LEAD_VIEW,
    CrmPermission.LEAD_VIEW_ALL,
    CrmPermission.LEAD_CREATE,
    CrmPermission.LEAD_EDIT,
    CrmPermission.LEAD_DELETE,
    CrmPermission.LEAD_ARCHIVE,
    CrmPermission.LEAD_TRANSFER,
    CrmPermission.LEAD_BULK_UPLOAD,
    CrmPermission.LEAD_EXPORT,
    CrmPermission.EVENT_VIEW,
    CrmPermission.EVENT_MANAGE,
    CrmPermission.REPORT_VIEW,
    CrmPermission.REPORT_VIEW_ALL,
    CrmPermission.CRM_MANAGE_ACCESS,
  ],
};

export function resolveEffectiveCrmPermissions(params: {
  isSuperAdmin: boolean;
  crmPermissions?: string[] | null;
}): CrmPermission[] {
  if (params.isSuperAdmin) {
    return [...ALL_CRM_PERMISSIONS];
  }
  const allowed = new Set<string>(ALL_CRM_PERMISSIONS);
  return (params.crmPermissions ?? []).filter((p): p is CrmPermission =>
    allowed.has(p),
  );
}
