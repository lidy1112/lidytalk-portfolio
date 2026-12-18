import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class InviteUsersDto {
  @ApiProperty({
    description: 'An array of user IDs to invite to the chat room.',
    type: [String],
    format: 'uuid',
    example: ['uuid-user-1', 'uuid-user-2'],
  })
  @IsArray()
  @IsUUID('4', { each: true, message: 'Each userId must be a valid UUID.' })
  userIds: string[];
}
