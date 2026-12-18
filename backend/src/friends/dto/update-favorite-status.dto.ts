// src/friends/dto/update-favorite-status.dto.ts

import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateFavoriteStatusDto {
  @ApiProperty({
    description: 'Favorite status (true: favorite, false: normal)',
    example: true,
    required: true,
  })
  @IsBoolean()
  isFavorite: boolean;
}
