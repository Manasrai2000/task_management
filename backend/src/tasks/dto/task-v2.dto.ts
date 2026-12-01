import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AttachmentStatus, RecurrenceFrequency } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { TaskMemberSummaryDto } from './task-response.dto';

export class AddTaskDependencyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Prerequisite task ID that must complete before this task',
  })
  @IsUUID()
  dependsOnTaskId!: string;
}

export class PresignAttachmentDto {
  @ApiProperty({ example: 'architecture-diagram.pdf' })
  @IsString()
  @MinLength(1)
  fileName!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  @MinLength(3)
  mimeType!: string;

  @ApiPropertyOptional({ example: 245760, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sizeBytes?: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  commentId?: string | null;
}

export class ConfirmAttachmentDto {
  @ApiPropertyOptional({
    example: 'https://cdn.example.com/files/architecture-diagram.pdf',
    description: 'Final accessible URL when using direct-link/dev attachment mode',
  })
  @IsOptional()
  @IsString()
  url?: string;
}

export class PresignAttachmentResponseDto {
  @ApiProperty({ enum: ['s3_presigned', 'direct_link'] })
  mode!: 's3_presigned' | 'direct_link';

  @ApiPropertyOptional({ nullable: true })
  uploadUrl!: string | null;

  @ApiPropertyOptional({ nullable: true })
  objectUrl!: string | null;

  @ApiProperty({ type: Object })
  headers!: Record<string, string>;

  @ApiProperty()
  attachment!: {
    id: string;
    taskId: string;
    commentId: string | null;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
    url: string | null;
    status: AttachmentStatus;
    createdAt: Date;
  };
}

export class CreateTaskTemplateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  projectId!: string;

  @ApiProperty({ example: 'Weekly Release Readiness Checklist' })
  @IsString()
  @MinLength(2)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  defaultAssigneeMembershipId?: string | null;

  @ApiPropertyOptional({ enum: RecurrenceFrequency, default: RecurrenceFrequency.NONE })
  @IsOptional()
  @IsEnum(RecurrenceFrequency)
  recurrenceFrequency?: RecurrenceFrequency;

  @ApiPropertyOptional({ example: 3, minimum: 1, maximum: 365 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  dueOffsetDays?: number;

  @ApiPropertyOptional({ description: 'First scheduled occurrence (ISO datetime)' })
  @IsOptional()
  @IsDateString()
  nextRunAt?: string;
}

export class UpdateTaskTemplateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ enum: RecurrenceFrequency })
  @IsOptional()
  @IsEnum(RecurrenceFrequency)
  recurrenceFrequency?: RecurrenceFrequency;

  @ApiPropertyOptional({ minimum: 1, maximum: 365 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  dueOffsetDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class InstantiateTemplateDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  assigneeMembershipId?: string | null;

  @ApiPropertyOptional({ description: 'Override default dueOffsetDays deadline (ISO datetime)' })
  @IsOptional()
  @IsDateString()
  deadline?: string;
}

export class TaskTemplateItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty({ format: 'uuid' })
  projectId!: string;

  @ApiProperty()
  projectName!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ nullable: true })
  notes!: string | null;

  @ApiProperty({ enum: RecurrenceFrequency })
  recurrenceFrequency!: RecurrenceFrequency;

  @ApiProperty()
  dueOffsetDays!: number;

  @ApiPropertyOptional({ nullable: true })
  nextRunAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  lastRunAt!: Date | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: TaskMemberSummaryDto, nullable: true })
  defaultAssignee!: TaskMemberSummaryDto | null;
}
