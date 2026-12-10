import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { sol9xLogger } from '../logger/sol9x-logger';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
        error = exception.name;
      } else if (typeof res === 'object' && res !== null) {
        const body = res as Record<string, unknown>;
        message = (body.message as string | string[]) ?? exception.message;
        error = (body.error as string) ?? exception.name;
      }
    }

    const reqWithUser = request as Request & { user?: { sub?: string; id?: string } };
    const userId = reqWithUser.user?.sub ?? reqWithUser.user?.id;
    const requestId =
      (request.headers['x-request-id'] as string | undefined) ?? undefined;
    const msgText = Array.isArray(message) ? message.join(', ') : message;

    if (status >= 500) {
      sol9xLogger.error(`${request.method} ${request.url} -> ${status}: ${msgText}`, exception, {
        httpMethod: request.method,
        endpoint: request.url,
        statusCode: status,
        userId,
        requestId,
        errorType: error,
      });
    } else {
      sol9xLogger.warn(`${request.method} ${request.url} -> ${status}: ${msgText}`, {
        httpMethod: request.method,
        endpoint: request.url,
        statusCode: status,
        userId,
        requestId,
        errorType: error,
      });
    }

    response.status(status).json({
      statusCode: status,
      message,
      error,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
