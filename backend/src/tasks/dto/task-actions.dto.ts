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
  MinLength,
} from 'class-validator';

export class ExtendDeadlineDto {
  @ApiProperty({
    example: '2026-12-14T17:00:00.000Z',
    description: 'New extended deadline (must be later than currentDeadline)',
  })
  @IsDateString()
  newDeadline!: string;

  @ApiPropertyOptional({ example: 'API dependency took an extra 2 days' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class BlockTaskDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Membership UUID of the project member causing the block (Sec 6.1)',
  })
  @IsUUID()
  blockingMembershipId!: string;

  @ApiProperty({
    example: 'Waiting on staging OAuth credentials from DevOps',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  reason!: string;
}

export class AddTaskCommentDto {
  @ApiProperty({ example: 'Pushed a draft PR for review.' })
  @IsString()
  @MinLength(1)
  body!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  parentCommentId?: string | null;
}

export class TaskDashboardQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by project UUID (or comma-separated UUIDs)',
  })
  @IsOptional()
  @IsString()
  projectId?: string;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: TaskPriority })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  blockedOnly?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  delayedOnly?: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assigneeMembershipId?: string;

  @ApiPropertyOptional({ description: 'Search by title or description' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter deadlines >= ISO date' })
  @IsOptional()
  @IsDateString()
  dueFrom?: string;

  @ApiPropertyOptional({ description: 'Filter deadlines <= ISO date' })
  @IsOptional()
  @IsDateString()
  dueTo?: string;

  @ApiPropertyOptional({ type: Boolean, default: true })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeSubtasks?: boolean;
}
