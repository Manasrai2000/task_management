import { ApiProperty } from '@nestjs/swagger';
import { RecordStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateMemberStatusDto {
  @ApiProperty({ enum: RecordStatus, example: RecordStatus.INACTIVE })
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}
