import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class SetProjectOwnersDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Complete list of active company membership IDs who own this project (at least 1)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  ownerMembershipIds!: string[];
}

export class AddProjectMembersDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Company membership IDs to add to the project',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  memberMembershipIds!: string[];
}
