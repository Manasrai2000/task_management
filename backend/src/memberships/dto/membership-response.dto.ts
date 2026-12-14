import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRole, RecordStatus } from '@prisma/client';

export class MemberUserSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'employee@acme.local' })
  email!: string;

  @ApiProperty({ example: 'Charlie Employee' })
  fullName!: string;

  @ApiProperty({ example: 'Asia/Kolkata' })
  timezone!: string;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  status!: RecordStatus;
}

export class MemberManagerInfoDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({ example: 'Engineering Manager', nullable: true })
  designation!: string | null;

  @ApiProperty({ type: MemberUserSummaryDto })
  user!: MemberUserSummaryDto;
}

export class MembershipResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ enum: CompanyRole, example: CompanyRole.EMPLOYEE })
  role!: CompanyRole;

  @ApiPropertyOptional({ example: 'Backend Engineer', nullable: true })
  designation!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  managerMembershipId!: string | null;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  status!: RecordStatus;

  @ApiProperty()
  joinedAt!: Date;

  @ApiPropertyOptional({ nullable: true })
  deactivatedAt!: Date | null;

  @ApiProperty({ type: MemberUserSummaryDto })
  user!: MemberUserSummaryDto;

  @ApiPropertyOptional({ type: MemberManagerInfoDto, nullable: true })
  manager?: MemberManagerInfoDto | null;

  @ApiProperty({ type: [String], default: [] })
  crmPermissions!: string[];

  @ApiPropertyOptional({ nullable: true })
  crmPreset?: string | null;
}
