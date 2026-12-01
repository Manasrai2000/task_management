import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class UpdateMemberManagerDto {
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Manager membership UUID in the same company, or null to fall back to Company Admin (Sec 3.5)',
  })
  @IsOptional()
  @IsUUID()
  managerMembershipId?: string | null;
}
