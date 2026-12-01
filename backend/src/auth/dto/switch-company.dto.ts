import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class SwitchCompanyDto {
  @ApiProperty({
    description: 'Target company UUID to switch active session context into',
    example: '11111111-1111-4111-8111-111111111111',
  })
  @IsUUID()
  companyId!: string;
}
