import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { HttpLoggingInterceptor } from './common/interceptors/http-logging.interceptor';
import { sol9xLogger } from './common/logger/sol9x-logger';

export function configureApp(app: INestApplication): void {
  app.use(helmet());
  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1', {
    exclude: [
      'internal/integrations/token',
      'internal/integrations/users',
      'internal/integrations/tasks',
      'api/v1/internal/integrations/token',
      'api/v1/internal/integrations/users',
      'api/v1/internal/integrations/tasks',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new HttpLoggingInterceptor());
}

export function buildSwaggerDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Task Management Platform API')
    .setDescription(
      [
        'Multi-company Task Management API built with NestJS, PostgreSQL, Prisma, and JWT + Rotating Refresh Tokens.',
        '',
        '### Authentication & Multi-Tenancy',
        '- Login via `POST /api/v1/auth/login` to receive `accessToken`, `refreshToken`, and full `user` profile details (including company memberships & resolved capabilities).',
        '- Click **Authorize** and paste your `accessToken` into **JWT-auth**.',
        '- For company-scoped routes, pass `x-company-id` header or `:companyId` route parameter (supports Super Admin and multi-company Admin company switching).',
      ].join('\n'),
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste JWT Access Token',
      },
      'JWT-auth',
    )
    .addTag('Auth', 'Login, JWT + Refresh Token rotation, Logout, Profile & Company Switching')
    .addTag('Companies', 'Super Admin company management & Company Admin assignment')
    .addTag('Memberships & Roles', 'Employee onboarding, manager reporting lines, deactivation & RBAC matrix')
    .addTag('Projects', 'Project creation, multiple project owners & project member assignment')
    .addTag('Tasks', 'Tasks, sub-tasks, deadline extensions, blocking, comments & dashboard')
    .addTag('Delay Reviews', 'Delay reason submission, dynamic manager routing & acknowledgement queue')
    .addTag('Analytics', 'Overdue reports, performance metrics & employee ranking (Admin only)')
    .addTag('Personal Workspace', 'Personal Dashboard & Calendar View')
    .addTag('Notifications', 'In-app notifications, SSE stream & Daily Task Summary Report')
    .addTag('Integrations (Internal)', 'Server-to-server OAuth integration endpoints (Lead Generation)')
    .addTag('Platform (Super Admin)', 'Cross-company overview, global users & health checks')
    .build();

  return SwaggerModule.createDocument(app, config);
}

async function bootstrap(): Promise<void> {
  sol9xLogger.setContext('task-api', 'backend');

  process.on('unhandledRejection', (reason) => {
    sol9xLogger.fatal('Unhandled Promise Rejection in API', reason);
  });
  process.on('uncaughtException', (err) => {
    sol9xLogger.fatal('Uncaught Exception in API', err);
  });

  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const configService = app.get(ConfigService);
  const swaggerEnabled = configService.get<boolean>('SWAGGER_ENABLED') ?? true;

  if (swaggerEnabled) {
    const document = buildSwaggerDocument(app);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: 'alpha',
      },
    });
  }

  const port = configService.get<number>('PORT') ?? 3000;
  await app.listen(port);
  console.log(`API running at http://localhost:${port}/api/v1`);
  if (swaggerEnabled) {
    console.log(`Swagger UI available at http://localhost:${port}/docs`);
  }
}

if (require.main === module) {
  void bootstrap();
}
