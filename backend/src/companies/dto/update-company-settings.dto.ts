import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class UpdateCompanySettingsDto {
  @ApiPropertyOptional({
    example: 24,
    minimum: 1,
    maximum: 720,
    description: 'Hours before deadline to count as Completed Before Time (FAQ #1)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  earlyCompletionHours?: number;

  @ApiPropertyOptional({ example: 1.0, minimum: 0, maximum: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  weightBeforeTime?: number;

  @ApiPropertyOptional({ example: 0.7, minimum: 0, maximum: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  weightOnTime?: number;

  @ApiPropertyOptional({ example: 1.0, minimum: 0, maximum: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  weightDelayed?: number;

  @ApiPropertyOptional({
    example: 5,
    minimum: 1,
    maximum: 100,
    description: 'Minimum tasks required before ranking an employee (Sec 5.4)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  minTasksForRanking?: number;

  @ApiPropertyOptional({
    example: false,
    description: 'Whether Project Owners can create new projects in this company (Sec 2)',
  })
  @IsOptional()
  @IsBoolean()
  allowProjectOwnersCreateProjects?: boolean;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  defaultTimezone?: string;

  @ApiPropertyOptional({
    example: 8,
    minimum: 0,
    maximum: 23,
    description: 'Hour of day (0-23) to send Daily Task Summary Report (FAQ #6)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(23)
  dailySummaryHour?: number;

  @ApiPropertyOptional({
    example: 'https://hooks.slack.com/services/T000/B000/XXXX',
    nullable: true,
    description: 'Optional Slack Incoming Webhook URL for real-time company task alerts',
  })
  @IsOptional()
  @IsString()
  slackWebhookUrl?: string | null;

  @ApiPropertyOptional({
    example: false,
    description: 'Enable scheduled email digest delivery when SMTP is configured',
  })
  @IsOptional()
  @IsBoolean()
  emailDigestEnabled?: boolean;

  @ApiPropertyOptional({ example: 'INR' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  leadAutoAssign?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  notifyOnLeadAssignment?: boolean;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  defaultLeadProjectId?: string | null;
}
