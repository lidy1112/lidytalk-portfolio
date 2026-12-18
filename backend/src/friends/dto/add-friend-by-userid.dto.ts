import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, MaxLength, Matches } from 'class-validator';

export class AddFriendByUserIdDto {
  @ApiProperty({
    description: 'Target user\'s userId to add as a friend (3–30 chars; letters, numbers, dot, underscore, hyphen). Case-insensitive.',
    example: 'gildong.hong',
    minLength: 3,
    maxLength: 30,
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  userId!: string;
}
