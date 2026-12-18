import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class StartCallTranslationDto {
  @ApiProperty({ example: 'call_uuidA_uuidB' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  roomName: string;

  @ApiPropertyOptional({ example: 'ko', description: 'Preferred target subtitle language code' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  targetLang?: string;

  @ApiPropertyOptional({ example: 'en', description: 'Optional spoken language hint for Whisper' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  sourceLang?: string;

  @ApiPropertyOptional({ example: 'uuidB' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  peerUserId?: string;

  @ApiPropertyOptional({ default: true, description: 'Also emit captions for own speech' })
  @IsOptional()
  @IsBoolean()
  includeSelf?: boolean;
}

export class StopCallTranslationDto {
  @ApiProperty({ example: 'call_uuidA_uuidB' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  roomName: string;
}
