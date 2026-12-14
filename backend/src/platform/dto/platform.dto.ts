import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRole, RecordStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export class PlatformUsersQueryDto {
  @ApiPropertyOptional({ description: 'Filter by name or email' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: RecordStatus })
  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class UpdatePlatformUserDto {
  @ApiPropertyOptional({ enum: RecordStatus })
  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  isSuperAdmin?: boolean;
}

export class PlatformCompanyHealthDto {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty({ enum: RecordStatus })
  status!: RecordStatus;

  @ApiProperty()
  membersCount!: number;

  @ApiProperty()
  projectsCount!: number;

  @ApiProperty()
  tasksCount!: number;

  @ApiProperty()
  delayedCount!: number;

  @ApiProperty()
  blockedCount!: number;
}

export class PlatformOverviewDto {
  @ApiProperty()
  totalCompanies!: number;

  @ApiProperty()
  activeCompanies!: number;

  @ApiProperty()
  totalUsers!: number;

  @ApiProperty()
  activeUsers!: number;

  @ApiProperty()
  totalProjects!: number;

  @ApiProperty()
  totalTasks!: number;

  @ApiProperty()
  delayedTasks!: number;

  @ApiProperty()
  blockedTasks!: number;

  @ApiProperty()
  pendingDelayReviews!: number;

  @ApiProperty({ type: [PlatformCompanyHealthDto] })
  companies!: PlatformCompanyHealthDto[];
}

export class PlatformUserMembershipDto {
  @ApiProperty({ format: 'uuid' })
  membershipId!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ enum: CompanyRole })
  role!: CompanyRole;

  @ApiProperty({ enum: RecordStatus })
  status!: RecordStatus;

  @ApiProperty({ type: [String], default: [] })
  crmPermissions!: string[];

  @ApiPropertyOptional({ nullable: true })
  crmPreset?: string | null;
}

export class PlatformUserItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  timezone!: string;

  @ApiProperty()
  isSuperAdmin!: boolean;

  @ApiProperty({ enum: RecordStatus })
  status!: RecordStatus;

  @ApiPropertyOptional({ nullable: true })
  lastLoginAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ type: [PlatformUserMembershipDto] })
  memberships!: PlatformUserMembershipDto[];
}
