import { ApiProperty } from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: CompanyRole, example: CompanyRole.COMPANY_ADMIN })
  @IsEnum(CompanyRole)
  role!: CompanyRole;
}
