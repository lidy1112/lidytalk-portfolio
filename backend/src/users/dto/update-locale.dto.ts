import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DEVICE_TYPES } from '../../auth/device-type';

export class UpdateLocaleDto {
  @ApiProperty({ description: 'Preferred UI/notification locale code (e.g. ko, en, pt_BR)', example: 'ko' })
  @IsString()
  @MaxLength(16)
  locale: string;

  @IsOptional()
  @IsIn(DEVICE_TYPES)
  deviceType?: string;
}
