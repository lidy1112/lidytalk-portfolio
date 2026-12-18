import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class RequestPasswordResetDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsOptional()
  @IsString()
  locale?: string;
}
