import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TaskPriority } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

export class CreateTaskDto {
  @ApiProperty({ format: 'uuid', description: 'Parent project UUID' })
  @IsUUID()
  projectId!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Optional parent task UUID when creating a sub-task (Sec 4.2)',
  })
  @IsOptional()
  @IsUUID()
  parentTaskId?: string | null;

  @ApiProperty({ example: 'Implement JWT rotation guard' })
  @IsString()
  @MinLength(2)
  title!: string;

  @ApiPropertyOptional({ example: 'Add single-flight refresh token interceptor' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Coordinate with mobile team on error codes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Company membership UUID of assignee (must be a project member)',
  })
  @IsOptional()
  @IsUUID()
  assigneeMembershipId?: string | null;

  @ApiPropertyOptional({
    enum: TaskPriority,
    default: TaskPriority.NORMAL,
    description: 'Task urgency level (URGENT triggers high-priority push alerts)',
  })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiProperty({
    example: '2026-12-10T17:00:00.000Z',
    description: 'ISO-8601 UTC deadline (date & time, FAQ #7)',
  })
  @IsDateString()
  deadline!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Optional Lead UUID to link this task to a CRM Lead',
  })
  @IsOptional()
  @IsUUID()
  leadId?: string | null;
}
