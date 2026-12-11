export const INTEGRATION_SCOPES = {
  USERS_READ: 'users:read',
  TASKS_CREATE: 'tasks:create',
} as const;

export type IntegrationScope =
  (typeof INTEGRATION_SCOPES)[keyof typeof INTEGRATION_SCOPES];

export const ALL_INTEGRATION_SCOPES: IntegrationScope[] = [
  INTEGRATION_SCOPES.USERS_READ,
  INTEGRATION_SCOPES.TASKS_CREATE,
];

export const INTEGRATION_TOKEN_TYPE = 'integration_client';
export const INTEGRATION_ISSUER = 'task-management-backend';

export interface IntegrationAuthContext {
  clientRecordId: string;
  clientId: string;
  name: string;
  companyId: string;
  defaultProjectId: string | null;
  scopes: string[];
  audience: string;
}

export function getIntegrationJwtSecret(): string {
  return (
    process.env.INTEGRATION_JWT_SECRET?.trim() ||
    `${process.env.JWT_ACCESS_SECRET?.trim() || 'dev-integration-secret'}:integrations`
  );
}

export function getIntegrationAudience(): string {
  return (
    process.env.INTEGRATION_JWT_AUDIENCE?.trim() ||
    'task-management-integrations'
  );
}

export function getIntegrationTokenTtlSeconds(): number {
  const raw = Number(process.env.INTEGRATION_TOKEN_TTL_SECONDS ?? 300);
  if (!Number.isFinite(raw) || raw < 60) return 300;
  return Math.min(3600, Math.floor(raw));
}
