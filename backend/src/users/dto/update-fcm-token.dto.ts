import { IsIn, IsString, IsOptional, MaxLength } from 'class-validator';
import { DEVICE_TYPES } from '../../auth/device-type';

export const PLATFORMS = ['android', 'ios', 'macos', 'windows', 'web'] as const;

export class UpdateFcmTokenDto {
  @IsString()
  @IsOptional() // Allow sending null/empty string or VoIP-only updates
  fcmToken?: string | null;

  @IsOptional()
  @IsIn(DEVICE_TYPES)
  deviceType?: string;

  @IsOptional()
  @IsIn(PLATFORMS)
  platform?: string | null;

  @IsOptional()
  @IsString()
  voipToken?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  locale?: string | null;
}
