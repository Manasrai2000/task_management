import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { DelayReviewsController } from './delay-reviews.controller';
import { DelayReviewsService } from './delay-reviews.service';

@Module({
  imports: [TasksModule],
  controllers: [DelayReviewsController],
  providers: [DelayReviewsService],
  exports: [DelayReviewsService],
})
export class DelayReviewsModule {}
