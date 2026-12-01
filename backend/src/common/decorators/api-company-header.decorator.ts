import { applyDecorators } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';

export function ApiCompanyHeader(required = true) {
  return applyDecorators(
    ApiHeader({
      name: 'x-company-id',
      required,
      description:
        'Active company UUID for multi-tenant scoping. Required for company-scoped operations unless passed via :companyId route parameter.',
      example: '11111111-1111-4111-8111-111111111111',
    }),
  );
}
