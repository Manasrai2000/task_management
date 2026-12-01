import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ example: 'Password@123', description: 'Current account password' })
  @IsString()
  @MinLength(6)
  currentPassword!: string;

  @ApiProperty({ example: 'NewStrongPass@456', minLength: 8, description: 'New password' })
  @IsString()
  @MinLength(8)
  newPassword!: string;
}
