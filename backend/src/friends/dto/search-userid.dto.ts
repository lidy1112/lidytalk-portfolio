import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Min, MinLength, MaxLength, Matches, IsOptional, IsInt, Max } from 'class-validator';

export class SearchUserIdDto {
  @ApiProperty({
    description: 'Search query for userId (2–30 chars; letters, numbers, dot, underscore, hyphen). Case-insensitive.',
    example: 'gildong',
    minLength: 2,
    maxLength: 30,
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  query!: string;

  @ApiPropertyOptional({ description: 'Result limit (1–20). Default: 10', example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}
