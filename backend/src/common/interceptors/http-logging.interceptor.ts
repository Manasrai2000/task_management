import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { sol9xLogger } from '../logger/sol9x-logger';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: { sub?: string; id?: string } }>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();
    const requestId =
      (request.headers['x-request-id'] as string | undefined) ?? undefined;

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startedAt;
        const statusCode = response.statusCode;
        const userId = request.user?.sub ?? request.user?.id;

        sol9xLogger.info(`${request.method} ${request.originalUrl} ${statusCode}`, {
          httpMethod: request.method,
          endpoint: request.originalUrl,
          statusCode,
          duration,
          requestId,
          userId,
        });
      }),
    );
  }
}
