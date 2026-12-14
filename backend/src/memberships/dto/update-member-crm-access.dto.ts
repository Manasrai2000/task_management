import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import {
  ALL_CRM_PERMISSIONS,
  CrmAccessPreset,
  CrmPermission,
} from '../../common/constants/crm-permissions.constants';

export class UpdateMemberCrmAccessDto {
  @ApiPropertyOptional({
    enum: CrmAccessPreset,
    description: 'Optional preset (NONE, EXECUTIVE, MANAGER, ADMIN, CUSTOM)',
  })
  @IsOptional()
  @IsEnum(CrmAccessPreset)
  preset?: CrmAccessPreset;

  @ApiPropertyOptional({
    type: [String],
    enum: ALL_CRM_PERMISSIONS,
    description: 'Explicit CRM permission strings when preset is CUSTOM or omitted',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: CrmPermission[];
}
