import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
  IsPhoneNumber,
  IsOptional,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger'; // Import ApiProperty

export class RegisterDto {
  @ApiProperty({
    description: "User's verified email address.",
    example: 'verified-user@example.com',
    required: true,
  })
  @IsNotEmpty()
  @IsEmail()
  email: string; // Should be pre-verified

  @ApiProperty({
    description: "User's phone number (optional).",
    example: '010-1234-5678',
    required: false,
  })
  @IsOptional()
  @IsPhoneNumber()
  phone?: string;

  @ApiProperty({
    description: 'User-chosen ID (unique, 3-30 chars, letters/numbers/._-). Optional during signup.',
    example: 'gildong.hong',
    required: false,
    minLength: 3,
    maxLength: 30,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  @Matches(/^[a-zA-Z0-9._-]+$/)
  userId?: string;

  @ApiProperty({
    description: "User's full name.",
    example: 'Hong Gildong',
    maxLength: 50,
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  name: string;

  @ApiProperty({
    description: "User's unique nickname.",
    example: 'gildong_hong',
    minLength: 2,
    maxLength: 30,
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  nickname: string;

  @ApiProperty({
    description: "User's password (at least 8 characters).",
    example: 'password123',
    minLength: 8,
    required: true,
    type: 'string', // Explicitly set type for password
    format: 'password', // Hint for UI representation
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({
    description: 'Optional referrer @userId from invite link or manual input.',
    example: 'gildong.hong',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^@?[a-zA-Z0-9._-]{2,30}$/)
  invitedBy?: string;
}
