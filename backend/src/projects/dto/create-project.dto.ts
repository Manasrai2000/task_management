import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'Q4 Mobile Platform Launch' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiPropertyOptional({ example: 'Core API and mobile delivery milestone' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-12-01T00:00:00.000Z' })
  @IsDateString()
  startDate!: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z', nullable: true })
  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'One or more active company membership UUIDs designated as Project Owners (FAQ #3)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  ownerMembershipIds!: string[];

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Additional active company membership UUIDs to add as project members (Sec 3.4)',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  memberMembershipIds?: string[];
}
