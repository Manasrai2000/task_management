import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateMemberDto {
  @ApiProperty({ example: 'employee@acme.local' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    example: 'Charlie Employee',
    description: 'Required if this email does not yet have a platform user account',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional({
    example: 'Password@123',
    description:
      'Optional initial password when creating a new user account (auto-generated & emailed if omitted)',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata', default: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ example: 'Backend Engineer' })
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional({
    enum: CompanyRole,
    default: CompanyRole.EMPLOYEE,
    description: 'Only Super Admin may assign COMPANY_ADMIN; Company Admins add EMPLOYEEs',
  })
  @IsOptional()
  @IsEnum(CompanyRole)
  role?: CompanyRole;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Optional manager membership ID within the same company (Sec 3.5)',
  })
  @IsOptional()
  @IsUUID()
  managerMembershipId?: string;
}
