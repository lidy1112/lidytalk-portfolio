import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const ALLOWED_SUBSCRIPTION_STORES = ['apple', 'google'] as const;
export const ALLOWED_SUBSCRIPTION_PRODUCTS = [
  'lidytalk_pro_monthly',
  'lidytalk_pro_yearly',
] as const;

export class VerifySubscriptionDto {
  @ApiProperty({ enum: ALLOWED_SUBSCRIPTION_STORES })
  @IsIn(ALLOWED_SUBSCRIPTION_STORES)
  store: 'apple' | 'google';

  @ApiProperty({ enum: ALLOWED_SUBSCRIPTION_PRODUCTS })
  @IsIn(ALLOWED_SUBSCRIPTION_PRODUCTS)
  productId: 'lidytalk_pro_monthly' | 'lidytalk_pro_yearly';

  @ApiProperty({ description: 'Store transaction ID or order ID' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  transactionId: string;

  @ApiProperty({ description: 'StoreKit 2 JWS, Apple receipt, or Google Play purchase token' })
  @IsString()
  @IsNotEmpty()
  verificationData: string;

  @ApiProperty({ required: false, description: 'Optional application bundle/package name' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  packageName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isRestore?: boolean;
}
