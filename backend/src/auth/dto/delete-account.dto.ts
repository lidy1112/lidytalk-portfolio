import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({
    description: 'The email address of the account to delete.',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'The password for the account to confirm deletion.',
    example: 'password123',
    minLength: 6, // Example minimum length, adjust as needed
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6) // Match your password policy
  password: string;
}
