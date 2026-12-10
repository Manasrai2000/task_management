import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { sol9xLogger } from './common/logger/sol9x-logger';
import { NotificationsService } from './notifications/notifications.service';
import { TasksService } from './tasks/tasks.service';

async function bootstrapWorker(): Promise<void> {
  process.env.SCHEDULER_ENABLED = 'true';
  sol9xLogger.setContext('task-worker', 'worker');

  process.on('unhandledRejection', (reason) => {
    sol9xLogger.fatal('Unhandled Promise Rejection in Worker', reason);
  });
  process.on('uncaughtException', (err) => {
    sol9xLogger.fatal('Uncaught Exception in Worker', err);
  });

  const app = await NestFactory.createApplicationContext(AppModule);
  const tasksService = app.get(TasksService);
  const notificationsService = app.get(NotificationsService);

  console.log('Task Management Worker started (delay sweeper + notification checks)');
  sol9xLogger.info('Task Management Worker started');

  // Run an immediate sweep on boot, then rely on interval timers
  await tasksService.syncOverdueTasks().catch((err) => {
    sol9xLogger.error('Worker initial syncOverdueTasks failed', err);
  });
  await tasksService.processDueRecurringTemplates().catch((err) => {
    sol9xLogger.error('Worker initial processDueRecurringTemplates failed', err);
  });
  await notificationsService.runScheduledChecks().catch((err) => {
    sol9xLogger.error('Worker initial runScheduledChecks failed', err);
  });

  const shutdown = async () => {
    sol9xLogger.info('Task Management Worker shutting down');
    await sol9xLogger.flush();
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrapWorker();
