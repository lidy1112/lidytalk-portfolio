import { Body, Controller, Get, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { TranslatorService } from './translator.service';
import { TranslateRequestDto, TranslateResponseDto } from './dto/translate.dto';
import { isLoopbackOrPrivateRequest, RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

@Controller('translator')
export class TranslatorController {
  constructor(private readonly translatorService: TranslatorService) {}

  @Get('health')
  async health(@Req() req: Request) {
    if (!isLoopbackOrPrivateRequest(req)) {
      throw new UnauthorizedException('Private network access required.');
    }
    return this.translatorService.health();
  }

  @Post('translate')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RateLimitGuard)
  @RateLimit({ limit: 60, windowMs: 60_000, keyBy: 'userOrIp' })
  async translate(@Body() body: TranslateRequestDto): Promise<TranslateResponseDto> {
    const { text, targetLang, sourceLang } = body;
    const result = await this.translatorService.translate(text, targetLang, sourceLang);
    return {
      translatedText: result.translatedText,
      model: result.model,
      sourceLang: result.sourceLang,
      targetLang: result.targetLang,
      latencyMs: result.latencyMs,
    };
  }
}
