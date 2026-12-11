import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IntegrationAuthContext } from '../integration.constants';

export const CurrentIntegrationClient = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IntegrationAuthContext => {
    const req = ctx.switchToHttp().getRequest();
    return req.integrationClient as IntegrationAuthContext;
  },
);
