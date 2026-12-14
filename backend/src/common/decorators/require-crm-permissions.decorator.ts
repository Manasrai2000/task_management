import { SetMetadata } from '@nestjs/common';
import { CrmPermission } from '../constants/crm-permissions.constants';

export const REQUIRED_CRM_PERMISSIONS_KEY = 'required_crm_permissions';

/**
 * Restricts an endpoint to accounts that have ALL specified CRM permissions
 * (or Super Admin). Default for every non-Super-Admin account is zero CRM access.
 */
export const RequireCrmPermissions = (...permissions: CrmPermission[]) =>
  SetMetadata(REQUIRED_CRM_PERMISSIONS_KEY, permissions);
