import { CompanyRole, RecordStatus } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email: string;
  isSuperAdmin: boolean;
  companyId?: string | null;
  type: 'access' | 'refresh';
  jti?: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  timezone: string;
  isSuperAdmin: boolean;
  status: RecordStatus;
  tokenCompanyId?: string | null;
}

export interface TenantContext {
  companyId: string;
  companyName: string;
  companySlug: string;
  companyStatus: RecordStatus;
  membershipId: string | null;
  companyRole: CompanyRole | null;
  isSuperAdminOverride: boolean;
  crmPermissions: string[];
}
