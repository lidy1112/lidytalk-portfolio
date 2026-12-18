import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger'; // Import ApiProperty
import { DEVICE_TYPES } from '../device-type';

export class LoginDto {
  @ApiProperty({
    description: "User's registered email address.",
    example: 'user@example.com',
    required: true,
  })
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty({
    description: "User's password (at least 8 characters).",
    example: 'password123',
    minLength: 8,
    required: true,
    type: 'string',
    format: 'password',
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(8) // Match the minimum length set during registration
  password: string;

  @ApiProperty({ required: false, enum: DEVICE_TYPES })
  @IsOptional()
  @IsIn(DEVICE_TYPES)
  deviceType?: string;
}
