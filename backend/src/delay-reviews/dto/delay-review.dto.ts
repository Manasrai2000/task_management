import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DelayReviewStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { TaskMemberSummaryDto, TaskProjectSummaryDto } from '../../tasks/dto/task-response.dto';

export class CreateDelayReasonDto {
  @ApiProperty({
    example: 'Waiting on third-party Apple Developer team approval',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  reason!: string;
}

export class AcknowledgeDelayReasonDto {
  @ApiPropertyOptional({
    example: 'Understood — escalated to DevOps. Please update once invite arrives.',
  })
  @IsOptional()
  @IsString()
  managerComment?: string;
}

export class DelayReviewQueueQueryDto {
  @ApiPropertyOptional({ enum: DelayReviewStatus })
  @IsOptional()
  @IsEnum(DelayReviewStatus)
  reviewStatus?: DelayReviewStatus;

  @ApiPropertyOptional({
    enum: ['my_queue', 'all'],
    default: 'my_queue',
    description:
      'my_queue shows reviews routed to the caller (including Company Admin fallback items); all shows all company delay reasons for admins.',
  })
  @IsOptional()
  @IsIn(['my_queue', 'all'])
  scope?: 'my_queue' | 'all';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  projectId?: string;
}

export class DelayReasonItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  taskId!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ enum: DelayReviewStatus })
  reviewStatus!: DelayReviewStatus;

  @ApiPropertyOptional({ nullable: true })
  managerComment!: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ enum: ['MANAGER', 'COMPANY_ADMIN_FALLBACK'] })
  routedToType!: 'MANAGER' | 'COMPANY_ADMIN_FALLBACK';

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  assignedManager!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  submittedBy!: TaskMemberSummaryDto | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  reviewedBy!: TaskMemberSummaryDto | null;
}

export class DelayReviewQueueItemDto extends DelayReasonItemDto {
  @ApiProperty({ example: 'Configure Production Push Certificates' })
  taskTitle!: string;

  @ApiProperty()
  originalDeadline!: Date;

  @ApiProperty()
  currentDeadline!: Date;

  @ApiProperty({ example: 2 })
  daysOverdue!: number;

  @ApiProperty({ example: true })
  isBlocked!: boolean;

  @ApiProperty({ type: TaskProjectSummaryDto })
  project!: TaskProjectSummaryDto;
}

export class UnexplainedDelayedTaskDto {
  @ApiProperty({ format: 'uuid' })
  taskId!: string;

  @ApiProperty()
  taskTitle!: string;

  @ApiProperty()
  originalDeadline!: Date;

  @ApiProperty()
  daysOverdue!: number;

  @ApiProperty()
  isBlocked!: boolean;

  @ApiProperty({ type: TaskProjectSummaryDto })
  project!: TaskProjectSummaryDto;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  assignee!: TaskMemberSummaryDto | null;

  @ApiProperty({ enum: ['MANAGER', 'COMPANY_ADMIN_FALLBACK'] })
  routedToType!: 'MANAGER' | 'COMPANY_ADMIN_FALLBACK';
}

export class DelayReviewSummaryDto {
  @ApiProperty({ example: 1 })
  pendingReview!: number;

  @ApiProperty({ example: 3 })
  acknowledged!: number;

  @ApiProperty({ example: 1 })
  unexplainedDelayed!: number;
}

export class DelayReviewQueueResponseDto {
  @ApiProperty({ type: DelayReviewSummaryDto })
  summary!: DelayReviewSummaryDto;

  @ApiProperty({ type: [DelayReviewQueueItemDto] })
  reviews!: DelayReviewQueueItemDto[];

  @ApiProperty({ type: [UnexplainedDelayedTaskDto] })
  unexplainedTasks!: UnexplainedDelayedTaskDto[];
}
