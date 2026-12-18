import { IsNotEmpty, IsString, MinLength, IsUUID } from 'class-validator';

export class ResetPasswordDto {
  @IsNotEmpty()
  @IsUUID()
  token: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  newPassword: string;
}
