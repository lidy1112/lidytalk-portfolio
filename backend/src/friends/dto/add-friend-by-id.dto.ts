import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class AddFriendByIdDto {
  @ApiProperty({
    description: 'The UUID of the user to add as a friend.',
    example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
  })
  @IsNotEmpty()
  @IsUUID('4') // Validate as UUID v4
  friendUserId: string;
}
