import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { REQUIRED_INTEGRATION_SCOPES_KEY } from '../decorators/require-integration-scopes.decorator';
import {
  getIntegrationAudience,
  getIntegrationJwtSecret,
  INTEGRATION_ISSUER,
  INTEGRATION_TOKEN_TYPE,
  IntegrationAuthContext,
  IntegrationScope,
} from '../integration.constants';

interface IntegrationJwtPayload {
  sub: string;
  clientRecordId: string;
  companyId: string;
  scopes?: string[];
  scope?: string;
  aud?: string;
  iss?: string;
  tokenType?: string;
  exp?: number;
}

@Injectable()
export class IntegrationAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers?.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing integration Bearer token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Missing integration Bearer token');
    }

    const expectedAudience = getIntegrationAudience();
    let payload: IntegrationJwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<IntegrationJwtPayload>(token, {
        secret: getIntegrationJwtSecret(),
        audience: expectedAudience,
        issuer: INTEGRATION_ISSUER,
      });
    } catch {
      throw new UnauthorizedException(
        'Invalid, expired, or wrong-audience integration token',
      );
    }

    if (
      payload.tokenType !== INTEGRATION_TOKEN_TYPE ||
      !payload.clientRecordId ||
      !payload.companyId
    ) {
      throw new UnauthorizedException('Invalid integration token claims');
    }

    const client = await this.prisma.integrationClient.findUnique({
      where: { id: payload.clientRecordId },
      include: { company: { select: { id: true, status: true } } },
    });

    if (!client || client.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException('Integration client is inactive or revoked');
    }

    if (client.company.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('Allowed workspace is inactive');
    }

    if (payload.companyId !== client.companyId || client.audience !== expectedAudience) {
      throw new ForbiddenException('Token workspace or audience mismatch');
    }

    const tokenScopes = Array.isArray(payload.scopes)
      ? payload.scopes
      : typeof payload.scope === 'string'
        ? payload.scope.split(/\s+/).filter(Boolean)
        : [];

    const effectiveScopes = tokenScopes.filter((s) =>
      client.allowedScopes.includes(s),
    );

    const requiredScopes =
      this.reflector.getAllAndOverride<IntegrationScope[]>(
        REQUIRED_INTEGRATION_SCOPES_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];

    const missingScope = requiredScopes.find(
      (reqScope) => !effectiveScopes.includes(reqScope),
    );
    if (missingScope) {
      throw new ForbiddenException(
        `Integration token lacks required scope "${missingScope}"`,
      );
    }

    const integrationContext: IntegrationAuthContext = {
      clientRecordId: client.id,
      clientId: client.clientId,
      name: client.name,
      companyId: client.companyId,
      defaultProjectId: client.defaultProjectId,
      scopes: effectiveScopes,
      audience: client.audience,
    };

    request.integrationClient = integrationContext;
    return true;
  }
}
