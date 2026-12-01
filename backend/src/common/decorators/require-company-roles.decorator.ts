import { SetMetadata } from '@nestjs/common';
import { CompanyRole } from '@prisma/client';

export const REQUIRED_COMPANY_ROLES_KEY = 'requiredCompanyRoles';
export const RequireCompanyRoles = (...roles: CompanyRole[]) =>
  SetMetadata(REQUIRED_COMPANY_ROLES_KEY, roles);
