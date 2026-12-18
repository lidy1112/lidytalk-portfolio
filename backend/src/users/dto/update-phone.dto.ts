import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdatePhoneDto {
  @ApiProperty({
    description: 'Firebase Phone Auth ID token obtained after verifying the SMS code.',
  })
  @IsString()
  @IsNotEmpty()
  idToken!: string;
}
