import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class AssignCompanyAdminDto {
  @ApiProperty({
    example: 'admin@acme.local',
    description:
      'Email of an existing user to promote/add as Company Admin, or a new user to create',
  })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    example: 'Alice Admin',
    description: 'Required when creating a brand-new user account',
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

  @ApiPropertyOptional({ example: 'Head of Operations' })
  @IsOptional()
  @IsString()
  designation?: string;
}
