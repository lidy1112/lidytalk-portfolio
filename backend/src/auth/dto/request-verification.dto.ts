import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger'; // Import ApiProperty

export class RequestVerificationDto {
  @ApiProperty({
    description: 'The email address to request verification for.',
    example: 'user@example.com',
    required: true,
  })
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'The preferred language for the verification email.',
    example: 'ko',
    required: false,
    enum: ['en', 'ko'],
    default: 'en',
  })
  @IsOptional()
  @IsString()
  locale?: string;
}
