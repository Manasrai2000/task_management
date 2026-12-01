import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { CalendarFeedController } from './calendar-feed.controller';
import { MeController } from './me.controller';
import { MeService } from './me.service';

@Module({
  imports: [TasksModule],
  controllers: [MeController, CalendarFeedController],
  providers: [MeService],
  exports: [MeService],
})
export class MeModule {}
