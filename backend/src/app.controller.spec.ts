import { Test } from '@nestjs/testing';
import { Response } from 'express';
import { readFileSync } from 'fs';
import { join } from 'path';
import { AppController } from './app.controller';
import { I18nService } from './common/services/i18n.service';

describe('AppController & SEO assets', () => {
  it('serves localized landing and invite pages with SEO metadata, demo UI, and XSS-safe inviter handle', async () => {
    const translate = jest.fn((key: string) => key);
    const module = await Test.createTestingModule({
      controllers: [AppController],
      providers: [{ provide: I18nService, useValue: { translate } }],
    }).compile();
    try {
      const controller = module.get(AppController);
      const response = { type: jest.fn().mockReturnThis(), send: jest.fn() };
      controller.getRoot(response as unknown as Response, 'ko');
      const html = response.send.mock.calls[0][0] as string;

      expect(response.type).toHaveBeenCalledWith('text/html');
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('https://www.googletagmanager.com/gtag/js?id=G-9JPGSHQJWJ');
      expect(html).toContain("gtag('config', 'G-9JPGSHQJWJ')");
      expect(html).toContain('<link rel="canonical" href="https://lidytalk.com/?lang=ko">');
      expect(html).toContain('<link rel="alternate" hreflang="en" href="https://lidytalk.com/">');
      expect(html).toContain('<link rel="alternate" hreflang="ko" href="https://lidytalk.com/?lang=ko">');
      expect(html).toContain('<link rel="alternate" hreflang="id" href="https://lidytalk.com/?lang=id">');
      expect(html).toContain('<link rel="alternate" hreflang="ja" href="https://lidytalk.com/?lang=ja">');
      expect(html).toContain('<meta name="description"');
      expect(html).toContain('property="og:title"');
      expect(html).toContain('https://lidytalk.com/images/og-lidytalk-banner.jpg');
      expect(html).toContain('name="twitter:card" content="summary_large_image"');
      expect(html).toContain('/media/lidytalk-sync-demo.mp4');
      expect(html).toContain('/images/lidytalk-demo-poster.jpg');
      expect(html).toContain('application/ld+json');
      expect(html).toContain('SoftwareApplication');
      expect(html).toContain('FAQPage');
      expect(html).toContain('/privacy-policy-ko.html');
      expect(html).toContain('id="copy-invite-btn"');
      expect(html).toContain('<span>리디톡</span>');
      expect(html).toContain('리디톡은 어떻게 이용할 수 있나요?');
      expect(html).not.toContain('리디토크');
      expect(html).not.toContain('/downloads/LidyTalk-macOS.dmg');
      expect(html).not.toContain('LidyTalk-Windows-Setup.exe');
      expect(translate).toHaveBeenCalledWith('common.welcome', {}, 'ko');

      const enResponse = { type: jest.fn().mockReturnThis(), send: jest.fn(), setHeader: jest.fn() };
      controller.getRoot(enResponse as unknown as Response);
      const enHtml = enResponse.send.mock.calls[0][0] as string;
      expect(enHtml).toContain('<link rel="canonical" href="https://lidytalk.com/">');
      expect(enHtml).toContain('36 languages');
      expect(enHtml).not.toContain('14 languages');
      expect(enHtml).toContain('/media/lidytalk-sync-demo-en.mp4');
      expect(enHtml).toContain('/images/screenshots/en_iphone_1.png');

      const acceptKoRes = { type: jest.fn().mockReturnThis(), send: jest.fn(), setHeader: jest.fn() };
      controller.getRoot(acceptKoRes as unknown as Response, undefined, { headers: { 'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8' } });
      const acceptKoHtml = acceptKoRes.send.mock.calls[0][0] as string;
      expect(acceptKoHtml).toContain('<html lang="ko">');
      expect(acceptKoHtml).toContain('id="lang-en" href="/?lang=en"');
      expect(acceptKoRes.setHeader).toHaveBeenCalledWith('Vary', 'Accept-Language');

      const explicitEnRes = { type: jest.fn().mockReturnThis(), send: jest.fn(), setHeader: jest.fn() };
      controller.getRoot(explicitEnRes as unknown as Response, 'en', { headers: { 'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8' } });
      const explicitEnHtml = explicitEnRes.send.mock.calls[0][0] as string;
      expect(explicitEnHtml).toContain('<html lang="en">');
      expect(explicitEnHtml).toContain('/delete-account.html?lang=en');
      expect(explicitEnHtml).toContain('navigator.clipboard.writeText(shareUrl)');
      expect(explicitEnHtml).not.toContain('text: "Chat and call across language barriers');

      const acceptItRes = { type: jest.fn().mockReturnThis(), send: jest.fn(), setHeader: jest.fn() };
      controller.getRoot(acceptItRes as unknown as Response, undefined, { headers: { 'accept-language': 'it-IT,it;q=0.9,en;q=0.5' } });
      const itHtml = acceptItRes.send.mock.calls[0][0] as string;
      expect(itHtml).toContain('<html lang="it">');
      expect(itHtml).toContain('Italiano ↔ EN');

      const idResponse = { type: jest.fn().mockReturnThis(), send: jest.fn() };
      controller.getRoot(idResponse as unknown as Response, 'id');
      expect(idResponse.send.mock.calls[0][0] as string).toContain('<html lang="id">');

      for (const code of [
        'zh', 'vi', 'th', 'es', 'pt', 'fr', 'de', 'ar', 'hi', 'fil',
        'it', 'ru', 'tr', 'nl', 'pl', 'uk', 'ms', 'sv', 'da', 'no',
        'fi', 'cs', 'ro', 'hu', 'el', 'he', 'fa', 'ur', 'bn', 'ta', 'hr', 'sk',
      ]) {
        const res = { type: jest.fn().mockReturnThis(), send: jest.fn() };
        controller.getRoot(res as unknown as Response, code);
        const body = res.send.mock.calls[0][0] as string;
        expect(body).toContain(`<html lang="${code}"`);
        expect(body).toContain(`id="lang-${code}"`);
        expect(body).toContain('id="lang-switcher-btn"');
        expect(body).toContain('id="lang-menu"');
        expect(body).toContain(`/delete-account.html?lang=${code}`);
        expect(body).toContain('class="screenshots"');
        if (['ar', 'he', 'fa', 'ur'].includes(code)) {
          expect(body).toContain(`<html lang="${code}" dir="rtl">`);
        }
      }

      const inviteResponse = { type: jest.fn().mockReturnThis(), send: jest.fn() };
      controller.getInvite(inviteResponse as unknown as Response, 'ko', 'tester_01');
      const inviteHtml = inviteResponse.send.mock.calls[0][0] as string;
      expect(inviteHtml).toContain('<link rel="canonical" href="https://lidytalk.com/invite?lang=ko">');
      expect(inviteHtml).toContain('@tester_01');

      const xssResponse = { type: jest.fn().mockReturnThis(), send: jest.fn() };
      controller.getInvite(xssResponse as unknown as Response, 'en', '<script>alert(1)</script>');
      const xssHtml = xssResponse.send.mock.calls[0][0] as string;
      expect(xssHtml).not.toContain('<script>alert(1)</script>');
    } finally {
      await module.close();
    }
  });

  it('publishes clean production sitemap.xml and robots.txt without staging URLs', () => {
    const publicDir = join(process.cwd(), 'public');
    const sitemap = readFileSync(join(publicDir, 'sitemap.xml'), 'utf8');
    const rss = readFileSync(join(publicDir, 'rss.xml'), 'utf8');
    const robots = readFileSync(join(publicDir, 'robots.txt'), 'utf8');

    expect(rss).toContain('<rss version="2.0"');
    expect(rss).toContain('<link>https://lidytalk.com/?lang=ko</link>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=ko</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=id</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=ja</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=zh</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=vi</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=th</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=es</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=pt</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=fr</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=de</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=ar</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=hi</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/?lang=fil</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/invite</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/privacy-policy-ko.html</loc>');
    expect(sitemap).toContain('<loc>https://lidytalk.com/privacy-policy-en.html</loc>');
    expect(sitemap).not.toContain('staging.lidytalk.com');
    expect(sitemap).not.toContain('reset-password.html');
    expect(robots).toContain('Sitemap: https://lidytalk.com/sitemap.xml');
    expect(robots).toContain('Allow: /app-ads.txt');
    const supportJs = readFileSync(join(publicDir, 'js/support-i18n.js'), 'utf8');
    expect(supportJs).toContain('LidySupportI18n');
    expect(readFileSync(join(publicDir, 'delete-account.html'), 'utf8')).toContain('/js/support-i18n.js');
  });
});
