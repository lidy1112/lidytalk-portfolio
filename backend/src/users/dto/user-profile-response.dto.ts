import { ApiProperty } from '@nestjs/swagger';

export class UserProfileResponseDto {
  @ApiProperty({ description: "User's unique identifier (UUID)" })
  id: string;

  @ApiProperty({ description: "User's email address" })
  email: string;

  @ApiProperty({ description: "User-chosen ID (nullable if not set)", required: false, example: 'gildong.hong' })
  userId?: string | null;

  @ApiProperty({ description: "User's chosen nickname", required: false })
  nickname?: string;

  @ApiProperty({ description: "User's name", required: false })
  name?: string;

  @ApiProperty({ description: "User's status message", required: false })
  statusMessage?: string;

  @ApiProperty({ description: "URL of the user's profile image", required: false })
  profileImageUrl?: string;

  @ApiProperty({ description: "User's phone number", required: false })
  phone?: string;

  @ApiProperty({ description: 'Hide message preview in push notifications', required: false })
  hideNotificationPreview?: boolean;

  @ApiProperty({ description: 'Preferred UI and push notification locale code', required: false })
  locale?: string | null;

  @ApiProperty({ description: 'Whether a Google account is linked', required: false })
  googleLinked?: boolean;

  @ApiProperty({ description: 'Whether an Apple account is linked', required: false })
  appleLinked?: boolean;

  @ApiProperty({ description: 'Whether LidyTalk Pro subscription is active', required: false })
  isPro?: boolean;

  @ApiProperty({ description: 'Active Pro plan product ID', required: false })
  proPlan?: string | null;

  @ApiProperty({ description: 'Store platform for Pro subscription (apple/google)', required: false })
  proPlatform?: string | null;

  @ApiProperty({ description: 'ISO expiration timestamp for Pro subscription', required: false })
  proExpiresAt?: string | null;

  @ApiProperty({ description: 'Whether Pro auto-renewal is active', required: false })
  proAutoRenew?: boolean;

  @ApiProperty({ description: 'Whether automatic chat translation is enabled', required: false })
  autoTranslateEnabled?: boolean;
}
