import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecordStatus, TaskPriority } from '@prisma/client';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { ALL_INTEGRATION_SCOPES } from '../integration.constants';

export class IssueIntegrationTokenDto {
  @ApiPropertyOptional({ example: 'client_credentials' })
  @IsOptional()
  @IsString()
  grant_type?: string;

  @ApiPropertyOptional({ example: 'client_credentials' })
  @IsOptional()
  @IsString()
  grantType?: string;

  @ApiPropertyOptional({ example: 'lead-generation-service' })
  @IsOptional()
  @IsString()
  client_id?: string;

  @ApiPropertyOptional({ example: 'lead-generation-service' })
  @IsOptional()
  @IsString()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  client_secret?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clientSecret?: string;

  @ApiPropertyOptional({
    example: 'users:read tasks:create',
    description: 'Space-delimited OAuth scopes',
  })
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiPropertyOptional({ type: [String], example: ['users:read', 'tasks:create'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];
}

export class IntegrationTokenResponseDto {
  @ApiProperty()
  access_token!: string;

  @ApiProperty({ example: 'Bearer' })
  token_type!: 'Bearer';

  @ApiProperty({ example: 300 })
  expires_in!: number;

  @ApiProperty({ example: 'users:read tasks:create' })
  scope!: string;

  @ApiProperty({ example: 'task-management-integrations' })
  audience!: string;

  @ApiProperty({ format: 'uuid' })
  workspaceId!: string;
}

export class IntegrationUsersQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  companyId?: string;
}

export class IntegrationAssignableUserDto {
  @ApiProperty({ example: 'usr_12345' })
  id!: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  name!: string;
}

export class IntegrationUsersResponseDto {
  @ApiProperty({ type: [IntegrationAssignableUserDto] })
  users!: IntegrationAssignableUserDto[];
}

export class IntegrationCreateTaskDto {
  @ApiProperty({ example: '1b80f684-51e2-4a2b-a801-7542516ec3c9' })
  @IsString()
  @IsNotEmpty()
  assigneeUserId!: string;

  @ApiProperty({ example: 'Follow up with Acme Corp' })
  @IsString()
  @MinLength(2)
  title!: string;

  @ApiPropertyOptional({ example: 'Call lead regarding pricing proposal' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-12-15T10:00:00.000Z' })
  @IsDateString()
  dueDate!: string;

  @ApiProperty({ example: 'lead_98765' })
  @IsString()
  @IsNotEmpty()
  leadId!: string;

  @ApiProperty({ example: 'assign_uuid_001' })
  @IsString()
  @IsNotEmpty()
  externalAssignmentId!: string;

  @ApiPropertyOptional({ enum: TaskPriority, default: TaskPriority.NORMAL })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  companyId?: string;
}

export class IntegrationCreateTaskResponseDto {
  @ApiProperty({ example: 'task_67890' })
  taskId!: string;
}

export class CreateIntegrationClientDto {
  @ApiProperty({ example: 'Lead Generation Service' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiPropertyOptional({ example: 'lead-generation' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  clientId?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  companyId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  defaultProjectId?: string | null;

  @ApiPropertyOptional({ type: [String], example: ALL_INTEGRATION_SCOPES })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedScopes?: string[];
}

export class UpdateIntegrationClientDto {
  @ApiPropertyOptional({ enum: RecordStatus })
  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  defaultProjectId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedScopes?: string[];
}

export class IntegrationClientSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  clientId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  companyId!: string;

  @ApiPropertyOptional({ nullable: true })
  companyName?: string;

  @ApiPropertyOptional({ nullable: true })
  defaultProjectId!: string | null;

  @ApiProperty({ type: [String] })
  allowedScopes!: string[];

  @ApiProperty()
  audience!: string;

  @ApiProperty({ enum: RecordStatus })
  status!: RecordStatus;

  @ApiPropertyOptional({ nullable: true })
  lastUsedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class IntegrationClientCredentialsDto extends IntegrationClientSummaryDto {
  @ApiProperty({ description: 'Plaintext secret returned once on creation/rotation' })
  clientSecret!: string;

  @ApiProperty({ example: 'https://task-api.manasrai.tech/internal/integrations/token' })
  tokenEndpoint!: string;
}
