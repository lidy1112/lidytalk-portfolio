import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty } from 'class-validator';

export class UpdateBlockStatusDto {
  @ApiProperty({
    description: 'The desired block status for the friend.',
    example: true,
  })
  @IsBoolean()
  @IsNotEmpty()
  isBlocked: boolean;
}
