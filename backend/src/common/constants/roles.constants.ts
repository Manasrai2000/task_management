import { CompanyRole } from '@prisma/client';

export enum PlatformRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum ProjectRole {
  PROJECT_OWNER = 'PROJECT_OWNER',
  PROJECT_MEMBER = 'PROJECT_MEMBER',
}

export enum Capability {
  COMPANY_MANAGE = 'company:manage',
  COMPANY_ADMIN_ASSIGN = 'company_admin:assign',
  EMPLOYEE_MANAGE = 'employee:manage',
  PROJECT_CREATE = 'project:create',
  PROJECT_MEMBER_MANAGE = 'project_member:manage',
  TASK_CREATE = 'task:create',
  TASK_ASSIGN = 'task:assign',
  TASK_BLOCK = 'task:block',
  TASK_EXTEND_DEADLINE = 'task:extend_deadline',
  DASHBOARD_PERSONAL_VIEW = 'dashboard:personal:view',
  DASHBOARD_PROJECT_VIEW = 'dashboard:project:view',
  ANALYTICS_VIEW = 'analytics:view',
  DELAY_REASON_ACKNOWLEDGE = 'delay_reason:acknowledge',
}

export interface PermissionMatrixEntry {
  capability: Capability;
  description: string;
  superAdmin: boolean;
  companyAdmin: boolean;
  projectOwner: boolean | 'configurable';
  employee: boolean | 'contextual';
  notes?: string;
}

/**
 * Authoritative RBAC capability matrix aligned with Sections 2, 3.5, 4.5, and 11 (FAQ #2, #3, #4).
 */
export const PERMISSIONS_MATRIX: PermissionMatrixEntry[] = [
  {
    capability: Capability.COMPANY_MANAGE,
    description: 'Create, edit, and deactivate companies',
    superAdmin: true,
    companyAdmin: false,
    projectOwner: false,
    employee: false,
  },
  {
    capability: Capability.COMPANY_ADMIN_ASSIGN,
    description: 'Assign or remove Company Admins',
    superAdmin: true,
    companyAdmin: false,
    projectOwner: false,
    employee: false,
  },
  {
    capability: Capability.EMPLOYEE_MANAGE,
    description: 'Add, update, assign manager, and deactivate employees in a company',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: false,
    employee: false,
  },
  {
    capability: Capability.PROJECT_CREATE,
    description: 'Create projects inside a company',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: 'configurable',
    employee: false,
    notes: 'Controlled by company_settings.allowProjectOwnersCreateProjects',
  },
  {
    capability: Capability.PROJECT_MEMBER_MANAGE,
    description: 'Add or remove employees in a project',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: false,
  },
  {
    capability: Capability.TASK_CREATE,
    description: 'Create tasks and sub-tasks in projects the user belongs to',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: true,
  },
  {
    capability: Capability.TASK_ASSIGN,
    description: 'Assign tasks to members of the same project',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: true,
  },
  {
    capability: Capability.TASK_BLOCK,
    description: 'Mark own assigned task as blocked with reason and blocking user',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: true,
  },
  {
    capability: Capability.TASK_EXTEND_DEADLINE,
    description: 'Grant deadline extensions after deadline passes (FAQ #2)',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: 'contextual',
    notes: 'Per FAQ #2: allowed for task creator, project owner, company admin, or super admin',
  },
  {
    capability: Capability.DASHBOARD_PERSONAL_VIEW,
    description: 'View personal dashboard and calendar',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: true,
  },
  {
    capability: Capability.DASHBOARD_PROJECT_VIEW,
    description: 'View unified project task dashboard',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: true,
    employee: false,
  },
  {
    capability: Capability.ANALYTICS_VIEW,
    description: 'View employee analytics, overdue pending report, and ranking (FAQ #4)',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: false,
    employee: false,
    notes: 'Per FAQ #4: restricted strictly to Company Admin and Super Admin',
  },
  {
    capability: Capability.DELAY_REASON_ACKNOWLEDGE,
    description: 'Review and acknowledge employee delay reasons (Sec 3.5 & 4.5)',
    superAdmin: true,
    companyAdmin: true,
    projectOwner: false,
    employee: 'contextual',
    notes: 'Allowed for the employee manager, or any Company Admin when no active manager is assigned',
  },
];

export function resolveCompanyCapabilities(params: {
  isSuperAdmin: boolean;
  companyRole?: CompanyRole | null;
}): Capability[] {
  if (params.isSuperAdmin) {
    return Object.values(Capability);
  }

  if (params.companyRole === CompanyRole.COMPANY_ADMIN) {
    return [
      Capability.EMPLOYEE_MANAGE,
      Capability.PROJECT_CREATE,
      Capability.PROJECT_MEMBER_MANAGE,
      Capability.TASK_CREATE,
      Capability.TASK_ASSIGN,
      Capability.TASK_BLOCK,
      Capability.TASK_EXTEND_DEADLINE,
      Capability.DASHBOARD_PERSONAL_VIEW,
      Capability.DASHBOARD_PROJECT_VIEW,
      Capability.ANALYTICS_VIEW,
      Capability.DELAY_REASON_ACKNOWLEDGE,
    ];
  }

  if (params.companyRole === CompanyRole.EMPLOYEE) {
    return [
      Capability.TASK_CREATE,
      Capability.TASK_ASSIGN,
      Capability.TASK_BLOCK,
      Capability.DASHBOARD_PERSONAL_VIEW,
    ];
  }

  return [];
}
