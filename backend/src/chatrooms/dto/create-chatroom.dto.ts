import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateChatRoomDto {
  @ApiProperty({
    description: 'An array of user IDs to be included in the chat room (excluding the creator).',
    example: ['uuid-of-user-1', 'uuid-of-user-2'],
    type: [String],
  })
  @IsArray()
  @IsUUID('4', { each: true }) // Validate each element as a UUID v4
  participantUserIds: string[];

  @ApiProperty({
    description: 'Optional name for the group chat room.',
    example: 'Project Alpha Team',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;
}
