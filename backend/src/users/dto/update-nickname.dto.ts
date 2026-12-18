import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UpdateNicknameDto {
  @ApiProperty({
    description: 'The new nickname for the user.',
    example: 'new_cool_nickname',
    maxLength: 30,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(30) // Match the entity constraint
  nickname: string;
}
