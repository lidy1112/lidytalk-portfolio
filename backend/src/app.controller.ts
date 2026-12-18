import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { I18nService } from './common/services/i18n.service';
import {
  detectLandingLangFromHeader,
  normalizeLandingLang,
  renderLandingHtml,
} from './landing-page';

interface RequestWithHeaders {
  headers?: Record<string, string | string[] | undefined>;
}

@Controller()
export class AppController {
  constructor(private readonly i18nService: I18nService) {}

  private resolveLang(lang?: string, req?: RequestWithHeaders): ReturnType<typeof normalizeLandingLang> {
    if (lang && lang.trim().length > 0) {
      return normalizeLandingLang(lang);
    }
    const headerVal = req?.headers?.['accept-language'];
    const rawAccept = Array.isArray(headerVal) ? headerVal.join(',') : headerVal;
    return detectLandingLangFromHeader(rawAccept);
  }

  @Get()
  getRoot(
    @Res() res: Response,
    @Query('lang') lang?: string,
    @Req() req?: RequestWithHeaders,
  ): void {
    const normalized = this.resolveLang(lang, req);
    if (!lang) {
      res.setHeader?.('Vary', 'Accept-Language');
    }
    this.i18nService.translate('common.welcome', {}, normalized === 'ko' ? 'ko' : 'en');
    res.type('text/html').send(renderLandingHtml({ lang: normalized }));
  }

  @Get('invite')
  getInvite(
    @Res() res: Response,
    @Query('lang') lang?: string,
    @Query('by') by?: string,
    @Req() req?: RequestWithHeaders,
  ): void {
    const normalized = this.resolveLang(lang, req);
    if (!lang) {
      res.setHeader?.('Vary', 'Accept-Language');
    }
    res.type('text/html').send(
      renderLandingHtml({
        lang: normalized,
        isInvite: true,
        invitedBy: by,
      }),
    );
  }
}
