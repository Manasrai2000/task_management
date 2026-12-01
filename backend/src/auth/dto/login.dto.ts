import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin@acme.local',
    description: 'Registered user email address',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'Password@123',
    minLength: 6,
    description: 'User account password',
  })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiPropertyOptional({
    example: '11111111-1111-4111-8111-111111111111',
    description:
      'Optional preferred company UUID to select immediately on login (useful for multi-company admins or Super Admins)',
  })
  @IsOptional()
  @IsUUID()
  companyId?: string;
}
