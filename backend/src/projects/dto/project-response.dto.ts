import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRole, ProjectStatus, RecordStatus } from '@prisma/client';

export class ProjectParticipantDto {
  @ApiProperty({ format: 'uuid' })
  membershipId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Alice Admin' })
  fullName!: string;

  @ApiProperty({ example: 'admin@acme.local' })
  email!: string;

  @ApiPropertyOptional({ example: 'Head of Operations', nullable: true })
  designation!: string | null;

  @ApiProperty({ enum: CompanyRole })
  companyRole!: CompanyRole;

  @ApiProperty({ enum: RecordStatus })
  membershipStatus!: RecordStatus;
}

export class ProjectResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty({ example: 'Q4 Mobile Platform Launch' })
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty()
  startDate!: Date;

  @ApiPropertyOptional({ nullable: true })
  endDate!: Date | null;

  @ApiProperty({ enum: ProjectStatus, example: ProjectStatus.ACTIVE })
  status!: ProjectStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  createdByMembershipId!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ type: [ProjectParticipantDto] })
  owners!: ProjectParticipantDto[];

  @ApiProperty({ type: [ProjectParticipantDto] })
  members!: ProjectParticipantDto[];
}
