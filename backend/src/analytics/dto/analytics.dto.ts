import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { TaskMemberSummaryDto } from '../../tasks/dto/task-response.dto';

export class AnalyticsFilterQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Optional project filter' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ description: 'Filter tasks with originalDeadline >= ISO date' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'Filter tasks with originalDeadline <= ISO date' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class OverdueTaskDetailDto {
  @ApiProperty({ format: 'uuid' })
  taskId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ format: 'uuid' })
  projectId!: string;

  @ApiProperty()
  projectName!: string;

  @ApiProperty()
  originalDeadline!: Date;

  @ApiProperty()
  currentDeadline!: Date;

  @ApiProperty({ example: 3 })
  daysOverdue!: number;

  @ApiProperty({ example: false })
  isBlocked!: boolean;
}

export class OverdueEmployeeReportDto {
  @ApiProperty({ type: TaskMemberSummaryDto })
  employee!: TaskMemberSummaryDto;

  @ApiProperty({ example: 4 })
  overdueCount!: number;

  @ApiProperty({ example: 3.5 })
  averageDaysOverdue!: number;

  @ApiProperty({ type: OverdueTaskDetailDto })
  oldestOverdueTask!: OverdueTaskDetailDto;

  @ApiProperty({ type: [OverdueTaskDetailDto] })
  tasks!: OverdueTaskDetailDto[];
}

export class OverduePendingResponseDto {
  @ApiProperty({ example: 4 })
  totalOverdueTasks!: number;

  @ApiProperty({ example: 2 })
  employeesWithOverdue!: number;

  @ApiProperty({ type: [OverdueEmployeeReportDto] })
  employees!: OverdueEmployeeReportDto[];
}

export class EmployeePerformanceItemDto {
  @ApiProperty({ type: TaskMemberSummaryDto })
  employee!: TaskMemberSummaryDto;

  @ApiProperty({ example: 10 })
  totalTasks!: number;

  @ApiProperty({ example: 4 })
  earlyCompletions!: number;

  @ApiProperty({ example: 4 })
  onTimeCompletions!: number;

  @ApiProperty({ example: 2 })
  delayedTasks!: number;

  @ApiProperty({ example: 8 })
  completedCount!: number;

  @ApiProperty({ example: 1 })
  currentlyOverdueCount!: number;

  @ApiProperty({ example: 40 })
  pctBeforeTime!: number;

  @ApiProperty({ example: 40 })
  pctOnTime!: number;

  @ApiProperty({ example: 20 })
  pctDelayed!: number;

  @ApiProperty({ example: 1 })
  delayedWithBlockCount!: number;

  @ApiProperty({ example: 14.5 })
  totalBlockedHours!: number;
}

export class PerformanceSettingsMetaDto {
  @ApiProperty({ example: 24 })
  earlyCompletionHours!: number;

  @ApiProperty({ example: 1.0 })
  weightBeforeTime!: number;

  @ApiProperty({ example: 0.7 })
  weightOnTime!: number;

  @ApiProperty({ example: 1.0 })
  weightDelayed!: number;

  @ApiProperty({ example: 5 })
  minTasksForRanking!: number;
}

export class EmployeePerformanceResponseDto {
  @ApiProperty({ type: PerformanceSettingsMetaDto })
  settings!: PerformanceSettingsMetaDto;

  @ApiProperty({ type: [EmployeePerformanceItemDto] })
  employees!: EmployeePerformanceItemDto[];
}

export class LeaderboardEntryDto extends EmployeePerformanceItemDto {
  @ApiPropertyOptional({ example: 1, nullable: true })
  rank!: number | null;

  @ApiProperty({ example: 48.0 })
  timelinessScore!: number;

  @ApiProperty({ example: true })
  meetsMinimumThreshold!: boolean;
}

export class LeaderboardResponseDto {
  @ApiProperty({ type: PerformanceSettingsMetaDto })
  settings!: PerformanceSettingsMetaDto;

  @ApiProperty({ type: [LeaderboardEntryDto] })
  ranked!: LeaderboardEntryDto[];

  @ApiProperty({ type: [LeaderboardEntryDto] })
  unranked!: LeaderboardEntryDto[];
}
