import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class TranslateRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  text!: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  sourceLang?: string; // e.g., 'auto', 'en', 'ko'

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  targetLang!: string; // e.g., 'en', 'ko'
}

export class TranslateResponseDto {
  translatedText!: string;
  model!: string;
  sourceLang?: string;
  targetLang!: string;
  latencyMs?: number;
}