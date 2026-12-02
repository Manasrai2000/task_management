import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRole, RecordStatus } from '@prisma/client';

export class CompanySettingsDto {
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

  @ApiProperty({ example: false })
  allowProjectOwnersCreateProjects!: boolean;

  @ApiProperty({ example: 'Asia/Kolkata' })
  defaultTimezone!: string;

  @ApiProperty({ example: 8 })
  dailySummaryHour!: number;

  @ApiPropertyOptional({ nullable: true })
  slackWebhookUrl?: string | null;

  @ApiPropertyOptional({ example: false })
  emailDigestEnabled?: boolean;
}

export class CompanyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Acme Corp' })
  name!: string;

  @ApiProperty({ example: 'acme-corp' })
  slug!: string;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  status!: RecordStatus;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiPropertyOptional({ type: CompanySettingsDto, nullable: true })
  settings?: CompanySettingsDto | null;

  @ApiPropertyOptional({
    enum: CompanyRole,
    nullable: true,
    description: 'Current user role in this company (null when accessed via Super Admin override)',
  })
  myRole?: CompanyRole | null;
}
