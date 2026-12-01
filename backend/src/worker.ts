import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NotificationsService } from './notifications/notifications.service';
import { TasksService } from './tasks/tasks.service';

async function bootstrapWorker(): Promise<void> {
  process.env.SCHEDULER_ENABLED = 'true';
  const app = await NestFactory.createApplicationContext(AppModule);
  const tasksService = app.get(TasksService);
  const notificationsService = app.get(NotificationsService);

  console.log('Task Management Worker started (delay sweeper + notification checks)');

  // Run an immediate sweep on boot, then rely on interval timers
  await tasksService.syncOverdueTasks().catch(() => {});
  await tasksService.processDueRecurringTemplates().catch(() => {});
  await notificationsService.runScheduledChecks().catch(() => {});

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrapWorker();
