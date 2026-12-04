import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TaskPriority, TaskStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import {
  TaskMemberSummaryDto,
  TaskProjectSummaryDto,
} from '../../tasks/dto/task-response.dto';

export class MeDashboardQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiPropertyOptional({ description: 'Filter deadlines >= ISO date' })
  @IsOptional()
  @IsDateString()
  dueFrom?: string;

  @ApiPropertyOptional({ description: 'Filter deadlines <= ISO date' })
  @IsOptional()
  @IsDateString()
  dueTo?: string;

  @ApiPropertyOptional({
    example: 'Asia/Kolkata',
    description: 'IANA timezone used to bucket Today / This Week / Later',
  })
  @IsOptional()
  @IsString()
  tz?: string;
}

export class MeCalendarQueryDto {
  @ApiProperty({ example: '2026-11-01T00:00:00.000Z' })
  @IsDateString()
  from!: string;

  @ApiProperty({ example: '2026-12-31T23:59:59.999Z' })
  @IsDateString()
  to!: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  tz?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'Admins can pass true to view all company tasks on the calendar',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeCompanyWide?: boolean;
}

export class PersonalTaskCardDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  projectId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentTaskId!: string | null;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: TaskStatus })
  status!: TaskStatus;

  @ApiProperty({ enum: TaskPriority, example: TaskPriority.NORMAL })
  priority!: TaskPriority;

  @ApiProperty()
  originalDeadline!: Date;

  @ApiProperty()
  currentDeadline!: Date;

  @ApiProperty()
  wasDelayed!: boolean;

  @ApiProperty()
  isBlocked!: boolean;

  @ApiPropertyOptional({ nullable: true })
  activeBlockReason!: string | null;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  blockingUser!: TaskMemberSummaryDto | null;

  @ApiProperty({ type: TaskProjectSummaryDto })
  project!: TaskProjectSummaryDto;
}

export class BlockingOtherItemDto {
  @ApiProperty({ format: 'uuid' })
  blockId!: string;

  @ApiProperty({ format: 'uuid' })
  taskId!: string;

  @ApiProperty()
  taskTitle!: string;

  @ApiProperty({ enum: TaskStatus })
  taskStatus!: TaskStatus;

  @ApiProperty()
  currentDeadline!: Date;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  blockedAt!: Date;

  @ApiProperty({ type: TaskProjectSummaryDto })
  project!: TaskProjectSummaryDto;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  waitingUser!: TaskMemberSummaryDto | null;
}

export class UpcomingDeadlinesDto {
  @ApiProperty({ type: [PersonalTaskCardDto] })
  today!: PersonalTaskCardDto[];

  @ApiProperty({ type: [PersonalTaskCardDto] })
  thisWeek!: PersonalTaskCardDto[];

  @ApiProperty({ type: [PersonalTaskCardDto] })
  later!: PersonalTaskCardDto[];
}

export class MeDashboardSummaryDto {
  @ApiProperty()
  myTotal!: number;

  @ApiProperty()
  overdueCount!: number;

  @ApiProperty()
  dueTodayCount!: number;

  @ApiProperty()
  dueThisWeekCount!: number;

  @ApiProperty()
  blockingOthersCount!: number;

  @ApiProperty()
  myBlockedCount!: number;
}

export class MeDashboardResponseDto {
  @ApiProperty({ example: 'Asia/Kolkata' })
  timezone!: string;

  @ApiProperty({ type: MeDashboardSummaryDto })
  summary!: MeDashboardSummaryDto;

  @ApiProperty({ type: [PersonalTaskCardDto] })
  myTasks!: PersonalTaskCardDto[];

  @ApiProperty({ type: UpcomingDeadlinesDto })
  upcomingDeadlines!: UpcomingDeadlinesDto;

  @ApiProperty({ type: [PersonalTaskCardDto] })
  overdueTasks!: PersonalTaskCardDto[];

  @ApiProperty({ type: [BlockingOtherItemDto] })
  blockingOthers!: BlockingOtherItemDto[];

  @ApiProperty({ type: [PersonalTaskCardDto] })
  myBlockedTasks!: PersonalTaskCardDto[];
}

export class CalendarTaskItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  projectId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentTaskId!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: TaskStatus })
  status!: TaskStatus;

  @ApiProperty({ enum: TaskPriority, example: TaskPriority.NORMAL })
  priority!: TaskPriority;

  @ApiProperty()
  isBlocked!: boolean;

  @ApiProperty()
  wasDelayed!: boolean;

  @ApiProperty()
  currentDeadline!: Date;

  @ApiProperty()
  originalDeadline!: Date;

  @ApiProperty({ example: '2026-12-01' })
  localDateKey!: string;

  @ApiProperty({ example: '17:00' })
  localTimeLabel!: string;

  @ApiPropertyOptional({ nullable: true })
  activeBlockReason!: string | null;

  @ApiProperty({ type: TaskProjectSummaryDto })
  project!: TaskProjectSummaryDto;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  assignee!: TaskMemberSummaryDto | null;
}

export class MeCalendarResponseDto {
  @ApiProperty({ example: 'Asia/Kolkata' })
  timezone!: string;

  @ApiProperty({ type: [CalendarTaskItemDto] })
  items!: CalendarTaskItemDto[];
}
