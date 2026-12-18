import { IsIn, IsString, IsOptional, Length, Matches, MaxLength } from 'class-validator';
import { DEVICE_TYPES } from '../device-type';

export class SocialTokenDto {
  @IsString()
  @Length(1, 16384)
  idToken: string;
}

export class SocialLoginDto extends SocialTokenDto {
  @IsOptional()
  @IsString()
  @Length(2, 30)
  nickname?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,30}$/)
  userId?: string;

  @IsOptional()
  @IsIn(DEVICE_TYPES)
  deviceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^@?[a-zA-Z0-9._-]{2,30}$/)
  invitedBy?: string;
}
