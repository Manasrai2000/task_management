import { SetMetadata } from '@nestjs/common';
import { IntegrationScope } from '../integration.constants';

export const REQUIRED_INTEGRATION_SCOPES_KEY = 'requiredIntegrationScopes';

export const RequireIntegrationScopes = (...scopes: IntegrationScope[]) =>
  SetMetadata(REQUIRED_INTEGRATION_SCOPES_KEY, scopes);
