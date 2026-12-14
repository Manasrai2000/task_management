import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRole, RecordStatus } from '@prisma/client';
import { Capability } from '../../common/constants/roles.constants';

export class AuthTokensDto {
  @ApiProperty({ description: 'Short-lived JWT access token' })
  accessToken!: string;

  @ApiProperty({ description: 'Rotating JWT refresh token' })
  refreshToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;

  @ApiProperty({ example: '15m' })
  expiresIn!: string;

  @ApiProperty({ example: '7d' })
  refreshExpiresIn!: string;
}

export class ManagerSummaryDto {
  @ApiProperty({ format: 'uuid' })
  membershipId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Bob Manager' })
  fullName!: string;

  @ApiProperty({ example: 'manager@acme.local' })
  email!: string;

  @ApiPropertyOptional({ example: 'Engineering Manager', nullable: true })
  designation!: string | null;
}

export class UserMembershipProfileDto {
  @ApiProperty({ format: 'uuid' })
  membershipId!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty({ example: 'Acme Corp' })
  companyName!: string;

  @ApiProperty({ example: 'acme-corp' })
  companySlug!: string;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  companyStatus!: RecordStatus;

  @ApiProperty({ enum: CompanyRole, example: CompanyRole.COMPANY_ADMIN })
  role!: CompanyRole;

  @ApiPropertyOptional({ example: 'Head of Operations', nullable: true })
  designation!: string | null;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  status!: RecordStatus;

  @ApiProperty()
  joinedAt!: Date;

  @ApiPropertyOptional({ type: ManagerSummaryDto, nullable: true })
  manager!: ManagerSummaryDto | null;

  @ApiProperty({ type: [String], default: [] })
  crmPermissions!: string[];

  @ApiPropertyOptional({ nullable: true })
  crmPreset?: string | null;
}

export class ActiveCompanyContextDto {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty({ example: 'Acme Corp' })
  companyName!: string;

  @ApiProperty({ example: 'acme-corp' })
  companySlug!: string;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  companyStatus!: RecordStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  membershipId!: string | null;

  @ApiPropertyOptional({ enum: CompanyRole, nullable: true })
  role!: CompanyRole | null;

  @ApiPropertyOptional({ example: 'Head of Operations', nullable: true })
  designation!: string | null;

  @ApiProperty({ example: false })
  isSuperAdminOverride!: boolean;

  @ApiProperty({ enum: Capability, isArray: true })
  capabilities!: Capability[];

  @ApiProperty({ type: [String], default: [] })
  crmPermissions!: string[];

  @ApiPropertyOptional({ nullable: true })
  crmPreset?: string | null;
}

export class UserProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'admin@acme.local' })
  email!: string;

  @ApiProperty({ example: 'Alice Admin' })
  fullName!: string;

  @ApiPropertyOptional({ nullable: true, example: null })
  avatarUrl!: string | null;

  @ApiProperty({ example: 'Asia/Kolkata' })
  timezone!: string;

  @ApiProperty({ example: false })
  isSuperAdmin!: boolean;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVE })
  status!: RecordStatus;

  @ApiPropertyOptional({ nullable: true })
  lastLoginAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({ type: ActiveCompanyContextDto, nullable: true })
  activeCompany!: ActiveCompanyContextDto | null;

  @ApiProperty({ type: [UserMembershipProfileDto] })
  memberships!: UserMembershipProfileDto[];
}

export class AuthResponseDto {
  @ApiProperty({ type: AuthTokensDto })
  tokens!: AuthTokensDto;

  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;
}

export class SwitchCompanyResponseDto {
  @ApiProperty({ description: 'Fresh access token bound to the selected company' })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;

  @ApiProperty({ example: '15m' })
  expiresIn!: string;

  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;
}

export class MessageResponseDto {
  @ApiProperty({ example: 'Logged out successfully' })
  message!: string;
}
