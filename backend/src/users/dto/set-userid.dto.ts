import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, MaxLength, Matches } from 'class-validator';

export class SetUserIdDto {
  @ApiProperty({
    description: 'Desired userId (3–30 chars; letters, numbers, dot, underscore, hyphen). One-time set when currently empty.',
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
