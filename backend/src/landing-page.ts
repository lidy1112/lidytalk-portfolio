import {
  COPY,
  detectLandingLangFromHeader,
  LANDING_LANGS,
  LandingCopy,
  LandingLang,
  normalizeLandingLang,
} from './landing-copy';
import { LANDING_EXTRA } from './landing-i18n-extra';

export { LandingLang, detectLandingLangFromHeader, normalizeLandingLang };

export const GA_MEASUREMENT_ID = 'G-9JPGSHQJWJ';
export const CANONICAL_ORIGIN = 'https://lidytalk.com';
export const APP_STORE_URL = 'https://apps.apple.com/us/app/lidytalk/id6744433469';
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.lidy.lidytalk&pcampaignid=web_share';
export const APP_ICON_URL = `${CANONICAL_ORIGIN}/images/Icon-App-1024x1024@1x.png`;
export const OG_IMAGE_URL = `${CANONICAL_ORIGIN}/images/og-lidytalk-banner.jpg`;
export const DEMO_VIDEO_URL = '/media/lidytalk-sync-demo.mp4';
export const DEMO_POSTER_URL = '/images/lidytalk-demo-poster.jpg';
export const DEMO_VIDEO_EN_URL = '/media/lidytalk-sync-demo-en.mp4';
export const DEMO_POSTER_EN_URL = '/images/lidytalk-demo-poster-en.jpg';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHandle(raw?: string): string | null {
  const cleaned = (raw ?? '').trim().replace(/^@+/, '');
  if (!/^[a-zA-Z0-9._-]{2,30}$/.test(cleaned)) return null;
  return cleaned;
}

function canonicalFor(path: '/' | '/invite', lang: LandingLang): string {
  const base = `${CANONICAL_ORIGIN}${path}`;
  return lang === 'en' ? base : `${base}?lang=${lang}`;
}

function storeButtonsHtml(copy: LandingCopy, placement: 'hero' | 'download' | 'invite'): string {
  return `
    <div class="app-buttons" data-placement="${placement}">
      <a href="${APP_STORE_URL}" target="_blank" rel="noopener noreferrer" class="app-button store-ios"
         onclick="if(window.gtag)gtag('event','store_click',{store:'app_store',placement:'${placement}',lang:'${copy.lang}'})">
        <span class="store-badge" aria-hidden="true"></span>
        <div class="button-text">
          <span class="small">${escapeHtml(copy.getItOn)}</span>
          <span class="big">App Store</span>
        </div>
      </a>
      <a href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer" class="app-button store-android"
         onclick="if(window.gtag)gtag('event','store_click',{store:'google_play',placement:'${placement}',lang:'${copy.lang}'})">
        <span class="store-badge" aria-hidden="true">▶</span>
        <div class="button-text">
          <span class="small">${escapeHtml(copy.getItOn)}</span>
          <span class="big">Google Play</span>
        </div>
      </a>
    </div>
  `;
}

export function renderLandingHtml(options: {
  lang?: string;
  isInvite?: boolean;
  invitedBy?: string;
}): string {
  const lang = normalizeLandingLang(options.lang);
  const copy = COPY[lang];
  const extra = LANDING_EXTRA[lang];
  const isInvite = options.isInvite === true;
  const inviter = isInvite ? sanitizeHandle(options.invitedBy) : null;
  const path: '/' | '/invite' = isInvite ? '/invite' : '/';
  const canonicalUrl = canonicalFor(path, lang);
  const videoUrl = lang === 'ko' ? DEMO_VIDEO_URL : DEMO_VIDEO_EN_URL;
  const posterUrl = lang === 'ko' ? DEMO_POSTER_URL : DEMO_POSTER_EN_URL;
  const screenshotPrefix = lang === 'ko' ? 'ko_iphone' : 'en_iphone';
  const inviteShareUrl = inviter
    ? `${CANONICAL_ORIGIN}/invite?by=${encodeURIComponent(inviter)}${lang === 'en' ? '' : `&lang=${lang}`}`
    : `${CANONICAL_ORIGIN}/invite${lang === 'en' ? '' : `?lang=${lang}`}`;

  const headline = isInvite ? copy.inviteTitle : copy.heroTitle;
  const subtitle = isInvite ? copy.inviteSubtitle : copy.heroSubtitle;
  const brandName = lang === 'ko' ? '리디톡' : 'LidyTalk';

  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: brandName,
        ...(lang === 'ko' ? { alternateName: 'LidyTalk' } : {}),
        url: CANONICAL_ORIGIN,
        logo: APP_ICON_URL,
        email: 'lidytalk@gmail.com',
      },
      {
        '@type': 'WebSite',
        name: brandName,
        ...(lang === 'ko' ? { alternateName: 'LidyTalk' } : {}),
        url: `${CANONICAL_ORIGIN}/`,
        inLanguage: LANDING_LANGS.map((l) => l.code),
      },
      {
        '@type': 'SoftwareApplication',
        name: brandName,
        ...(lang === 'ko' ? { alternateName: 'LidyTalk' } : {}),
        applicationCategory: 'SocialNetworkingApplication',
        operatingSystem: 'iOS, Android',
        url: canonicalUrl,
        downloadUrl: [APP_STORE_URL, PLAY_STORE_URL],
        image: OG_IMAGE_URL,
        description: copy.seoDescription,
        inLanguage: LANDING_LANGS.map((l) => l.code),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: copy.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a,
          },
        })),
      },
    ],
  });

  const navLinks = LANDING_LANGS.map(({ code, label }) => {
    const href = isInvite
      ? `/invite?lang=${code}${inviter ? `&by=${encodeURIComponent(inviter)}` : ''}`
      : `/?lang=${code}`;
    const active = code === lang ? 'active' : '';
    const check = code === lang ? '<span class="lang-check" aria-hidden="true">✓</span>' : '';
    return `<a id="lang-${code}" href="${href}" hreflang="${code}" role="menuitem" class="${active}"><span>${label}</span>${check}</a>`;
  }).join('\n');

  const hreflangLinks = [
    `<link rel="alternate" hreflang="x-default" href="${canonicalFor(path, 'en')}">`,
    ...LANDING_LANGS.map(
      ({ code }) => `<link rel="alternate" hreflang="${code}" href="${canonicalFor(path, code)}">`,
    ),
  ].join('\n  ');

  const inviterBanner = inviter
    ? `<div class="inviter-pill">${escapeHtml(copy.inviteWithUser.replace('{user}', inviter))}</div>
       <ol class="invite-steps">${copy.inviteSteps
         .map((step) => `<li>${escapeHtml(step.replace(/\{user\}/g, inviter))}</li>`)
         .join('')}</ol>`
    : '';

  const featuresHtml = copy.features
    .map(
      (f) => `
      <article class="feature-card">
        <div class="feature-icon" aria-hidden="true">${f.icon}</div>
        <h3>${escapeHtml(f.title)}</h3>
        <p>${escapeHtml(f.body)}</p>
      </article>`,
    )
    .join('');

  const faqsHtml = copy.faqs
    .map(
      (f, idx) => `
      <details class="faq-item"${idx === 0 ? ' open' : ''}>
        <summary>${escapeHtml(f.q)}</summary>
        <p>${escapeHtml(f.a)}</p>
      </details>`,
    )
    .join('');

  const screenshotsHtml = extra.screenshotCaptions
    .map(
      (caption, idx) => `
      <figure class="screenshot-card">
        <img src="/images/screenshots/${screenshotPrefix}_${idx + 1}.png?v=68" alt="${escapeHtml(caption)}" loading="lazy" width="320" height="693">
        <figcaption>${escapeHtml(caption)}</figcaption>
      </figure>`,
    )
    .join('');

  const demoPairs: Record<string, { label: string; msgs: Array<{ cls: 'in' | 'out'; src: string; tr: string }> }> = {
    native: {
      label: extra.demoChat.tabLabel,
      msgs: [
        { cls: 'in', src: extra.demoChat.inSrc, tr: extra.demoChat.inTr },
        { cls: 'out', src: extra.demoChat.outSrc, tr: extra.demoChat.outTr },
      ],
    },
    ...(lang !== 'ko'
      ? {
          'ko-en': {
            label: '한국어 ↔ EN',
            msgs: [
              { cls: 'in', src: '안녕하세요! 오늘 통화 가능할까요?', tr: 'Hello! Are you free for a call today?' },
              { cls: 'out', src: "Yes! Let's start a voice or video call on LidyTalk.", tr: '네! 리디톡에서 음성이나 영상 통화 바로 시작해요.' },
            ],
          },
        }
      : {
          'ko-id': {
            label: '한국어 ↔ ID',
            msgs: [
              { cls: 'in', src: '반가워요! 한국어와 인도네시아어 메시지를 원탭으로 번역할 수 있어요.', tr: 'Senang bertemu! Pesan Korea & Indonesia mudah diterjemahkan dengan satu ketukan.' },
              { cls: 'out', src: 'Keren banget! Ayo coba panggilan suara sekarang.', tr: '정말 좋네요! 지금 바로 음성 통화 해봐요.' },
            ],
          },
        }),
    ...(lang !== 'ja'
      ? {
          'en-ja': {
            label: 'EN ↔ 日本語',
            msgs: [
              { cls: 'in', src: 'Can we practice chatting in Japanese and English?', tr: '日本語と英語でチャットの練習ができますか？' },
              { cls: 'out', src: 'もちろん！メッセージはワンタップで翻訳でき、通話も楽しめます。', tr: 'Of course! Tap any message to translate, and enjoy HD calls too.' },
            ],
          },
        }
      : {
          'ko-id': {
            label: '한국어 ↔ ID',
            msgs: [
              { cls: 'in', src: '반가워요! 한국어와 인도네시아어 메시지를 원탭으로 번역할 수 있어요.', tr: 'Senang bertemu! Pesan Korea & Indonesia mudah diterjemahkan dengan satu ketukan.' },
              { cls: 'out', src: 'Keren banget! Ayo coba panggilan suara sekarang.', tr: '정말 좋네요! 지금 바로 음성 통화 해봐요.' },
            ],
          },
        }),
  };

  const demoTabsHtml = Object.entries(demoPairs)
    .map(
      ([key, val], idx) =>
        `<button type="button" class="demo-tab${idx === 0 ? ' active' : ''}" data-pair="${key}">${escapeHtml(val.label)}</button>`,
    )
    .join('\n            ');

  const initialDemoMessagesHtml = demoPairs.native.msgs
    .map(
      (item) => `
            <div class="bubble ${item.cls}">
              ${escapeHtml(item.src)}
              <span class="tr">${escapeHtml(item.tr)}</span>
            </div>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="${lang}"${copy.dir ? ` dir="${copy.dir}"` : ''}>
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${GA_MEASUREMENT_ID}');
  </script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(copy.seoTitle)}</title>
  <meta name="description" content="${escapeHtml(copy.seoDescription)}">
  <meta name="keywords" content="${escapeHtml(extra.keywords)}">
  <meta name="naver-site-verification" content="fed280c72f130d9a17884327ba7f9b1e3a864a69">
  <meta name="robots" content="${inviter ? 'noindex, follow' : 'index, follow'}">
  <link rel="canonical" href="${canonicalUrl}">
  <link rel="alternate" type="application/rss+xml" title="${brandName} RSS" href="https://lidytalk.com/rss.xml">
  <link rel="manifest" href="/manifest.json">
  <meta name="apple-itunes-app" content="app-id=6744433469${isInvite ? `, app-argument=${escapeHtml(inviteShareUrl)}` : ''}">
  ${hreflangLinks}
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/images/Icon-App-1024x1024@1x.png">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${brandName}">
  <meta property="og:title" content="${escapeHtml(copy.seoTitle)}">
  <meta property="og:description" content="${escapeHtml(copy.seoDescription)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:image" content="${OG_IMAGE_URL}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="${copy.ogLocale}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(copy.seoTitle)}">
  <meta name="twitter:description" content="${escapeHtml(copy.seoDescription)}">
  <meta name="twitter:image" content="${OG_IMAGE_URL}">
  <script type="application/ld+json">${structuredData}</script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans KR', 'Noto Sans JP', sans-serif;
      line-height: 1.6;
      color: #1e293b;
      background-color: #f8fafc;
    }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
    header {
      background: rgba(255, 255, 255, 0.96);
      border-bottom: 1px solid #e2e8f0;
      position: sticky;
      top: 0;
      z-index: 1000;
    }
    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 0;
      gap: 12px;
      flex-wrap: wrap;
    }
    .logo { display: flex; align-items: center; text-decoration: none; gap: 10px; }
    .logo img { height: 36px; width: 36px; border-radius: 10px; }
    .logo span { font-size: 22px; font-weight: 700; color: #3e80ee; }
    .language-selector { position: relative; }
    .lang-trigger {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 8px 14px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      color: #1e293b;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .lang-trigger:hover,
    .lang-trigger[aria-expanded="true"] {
      background: #eff6ff;
      border-color: #3e80ee;
      color: #1d4ed8;
    }
    .lang-trigger svg { flex-shrink: 0; color: #3e80ee; }
    .lang-chevron { width: 14px; height: 14px; color: #64748b !important; transition: transform 0.15s ease; }
    .lang-trigger[aria-expanded="true"] .lang-chevron { transform: rotate(180deg); }
    .lang-menu {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      width: min(440px, calc(100vw - 32px));
      max-height: 70vh;
      overflow-y: auto;
      padding: 10px;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.12);
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(126px, 1fr));
      gap: 4px;
      z-index: 200;
    }
    [dir="rtl"] .lang-menu { right: auto; left: 0; }
    .lang-menu[hidden] { display: none; }
    .lang-menu a {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 8px 10px;
      border-radius: 10px;
      font-size: 13px;
      color: #334155;
      text-decoration: none;
    }
    .lang-menu a:hover { background: #f1f5f9; color: #0f172a; }
    .lang-menu a.active {
      background: #eff6ff;
      color: #3e80ee;
      font-weight: 700;
    }
    .lang-check { font-size: 12px; color: #3e80ee; }
    .hero {
      padding: 48px 0 64px;
      background: linear-gradient(180deg, #eff6ff 0%, #f8fafc 100%);
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 36px;
      align-items: center;
    }
    .hero-badge {
      display: inline-block;
      background: #dbeafe;
      color: #1d4ed8;
      font-weight: 600;
      font-size: 13px;
      padding: 6px 14px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    .hero h1 {
      font-size: 38px;
      line-height: 1.22;
      color: #0f172a;
      margin-bottom: 16px;
    }
    .hero-sub {
      font-size: 17px;
      color: #475569;
      margin-bottom: 24px;
    }
    .inviter-pill {
      display: inline-block;
      background: #dcfce7;
      color: #166534;
      font-weight: 700;
      padding: 6px 14px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    .invite-steps {
      margin: 0 0 22px 20px;
      color: #334155;
      font-size: 15px;
    }
    .invite-steps li { margin-bottom: 6px; }
    .app-buttons { display: flex; gap: 12px; flex-wrap: wrap; }
    .app-button {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 12px 22px;
      background: #0f172a;
      color: #fff;
      border-radius: 16px;
      text-decoration: none;
      border: 2px solid #0f172a;
      transition: transform 0.2s ease, background 0.2s ease;
    }
    .app-button:hover { transform: translateY(-2px); background: #1e293b; }
    .app-button.recommended {
      background: #3e80ee;
      border-color: #3e80ee;
    }
    .store-badge { font-size: 22px; line-height: 1; }
    .button-text span { display: block; text-align: left; }
    [dir="rtl"] .button-text span { text-align: right; }
    .button-text .small { font-size: 11px; opacity: 0.85; }
    .button-text .big { font-size: 16px; font-weight: 700; }
    .share-row { margin-top: 14px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .share-btn {
      background: #fff;
      color: #3e80ee;
      border: 1px solid #93c5fd;
      padding: 9px 18px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .share-status { font-size: 13px; color: #15803d; font-weight: 600; }
    .phone-demo {
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 22px;
      padding: 18px;
      max-width: 440px;
      margin: 0 auto;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    .demo-video-wrap {
      background: #080d1a;
      border-radius: 14px;
      overflow: hidden;
      margin-bottom: 12px;
      border: 1px solid #1e293b;
    }
    .demo-video {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      background: #080d1a;
    }
    .demo-video-cap {
      padding: 6px 10px;
      font-size: 11px;
      color: #cbd5e1;
      text-align: center;
      background: #0f172a;
    }
    .demo-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 10px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 12px;
      font-size: 13px;
      font-weight: 700;
      color: #334155;
    }
    .demo-tabs { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; }
    .demo-tab {
      font-size: 12px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      cursor: pointer;
    }
    .demo-tab.active { background: #3e80ee; color: #fff; border-color: #3e80ee; }
    .bubble {
      padding: 11px 14px;
      border-radius: 16px;
      margin-bottom: 10px;
      font-size: 14px;
    }
    .bubble.in { background: #f1f5f9; text-align: left; }
    .bubble.out { background: #dbeafe; text-align: left; }
    [dir="rtl"] .bubble.in, [dir="rtl"] .bubble.out { text-align: right; }
    .bubble .tr {
      display: block;
      margin-top: 4px;
      font-size: 12px;
      color: #1d4ed8;
      border-top: 1px dashed rgba(62, 128, 238, 0.28);
      padding-top: 4px;
    }
    .demo-call-bar {
      margin-top: 8px;
      padding: 9px 12px;
      background: #ecfdf5;
      color: #166534;
      border-radius: 14px;
      font-size: 12px;
      font-weight: 600;
      text-align: center;
    }
    .screenshots {
      padding: 60px 0;
      background: #f8fafc;
    }
    .section-subtitle {
      margin-top: 10px;
      font-size: 15px;
      color: #475569;
    }
    .screenshot-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 20px;
    }
    .screenshot-card {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 22px;
      padding: 12px;
      text-align: center;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.05);
    }
    .screenshot-card img {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 16px;
      margin-bottom: 10px;
    }
    .screenshot-card figcaption {
      font-size: 13px;
      font-weight: 600;
      color: #334155;
      padding: 0 4px 4px;
    }
    .features { padding: 64px 0; background: #fff; }
    .section-title { text-align: center; margin-bottom: 36px; }
    .section-title h2 { font-size: 30px; color: #0f172a; }
    .feature-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
    }
    .feature-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 24px;
    }
    .feature-icon { font-size: 28px; margin-bottom: 10px; }
    .feature-card h3 { font-size: 18px; margin-bottom: 8px; color: #0f172a; }
    .feature-card p { font-size: 14px; color: #475569; }
    .faq { padding: 56px 0; background: #f8fafc; }
    .faq-list { max-width: 780px; margin: 0 auto; display: grid; gap: 12px; }
    .faq-item {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 16px 20px;
    }
    .faq-item summary { font-weight: 600; cursor: pointer; color: #0f172a; }
    .faq-item p { margin-top: 8px; font-size: 14px; color: #475569; }
    .download {
      padding: 60px 0;
      text-align: center;
      background: #e0e7ff;
    }
    .download h2 { font-size: 30px; color: #0f172a; margin-bottom: 24px; }
    .download .app-buttons { justify-content: center; }
    footer {
      background: #0f172a;
      color: #cbd5e1;
      padding: 28px 0;
      text-align: center;
      font-size: 14px;
    }
    .footer-links {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 18px;
      margin-bottom: 12px;
    }
    .footer-links a { color: #e2e8f0; text-decoration: none; }
    .footer-links a:hover { text-decoration: underline; }
    @media (max-width: 900px) {
      .hero-grid { grid-template-columns: 1fr; }
      .screenshot-grid { grid-template-columns: repeat(2, 1fr); }
      .feature-grid { grid-template-columns: 1fr; }
      .hero h1 { font-size: 30px; }
    }
  </style>
</head>
<body>
  <header>
    <div class="container">
      <div class="header-content">
        <a class="logo" href="/?lang=${lang}">
          <img src="/images/Icon-App-40x40@3x.png?v=49" alt="${brandName} Logo" width="36" height="36">
          <span>${brandName}</span>
        </a>
        <nav class="language-selector" aria-label="Language selection">
          <button type="button" id="lang-switcher-btn" class="lang-trigger" aria-haspopup="menu" aria-expanded="false" aria-label="Change language">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
            <span>${escapeHtml(copy.nativeLabel)}</span>
            <svg class="lang-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
          <div id="lang-menu" class="lang-menu" role="menu" aria-label="Language selection" hidden>
            ${navLinks}
          </div>
        </nav>
      </div>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <span class="hero-badge">${escapeHtml(copy.badge)}</span>
          <h1>${escapeHtml(headline)}</h1>
          <p class="hero-sub">${escapeHtml(subtitle)}</p>
          ${inviterBanner}
          ${storeButtonsHtml(copy, isInvite ? 'invite' : 'hero')}
          <div class="share-row">
            ${isInvite ? `<a class="share-btn" style="text-decoration:none;display:inline-flex;align-items:center;" href="lidytalk://invite${inviter ? `?by=${encodeURIComponent(inviter)}` : ''}">${lang === 'ko' ? '리디톡 앱 ↗' : 'LidyTalk App ↗'}</a>` : ''}
            <button type="button" class="share-btn" id="copy-invite-btn">${escapeHtml(copy.shareButton)}</button>
            <span class="share-status" id="copy-invite-status" aria-live="polite"></span>
          </div>
        </div>
        <aside class="phone-demo" aria-label="${escapeHtml(copy.demoHeading)}">
          <div class="demo-top">
            <span>${escapeHtml(copy.demoHeading)}</span>
            <span>HD · Live</span>
          </div>
          <div class="demo-video-wrap">
            <video class="demo-video" controls muted playsinline loop preload="metadata"
                   poster="${posterUrl}" aria-label="${escapeHtml(copy.videoDemoLabel)}">
              <source src="${videoUrl}" type="video/mp4">
            </video>
            <div class="demo-video-cap">${escapeHtml(copy.videoDemoCaption)}</div>
          </div>
          <div class="demo-tabs">
            ${demoTabsHtml}
          </div>
          <div id="demo-messages">
            ${initialDemoMessagesHtml}
          </div>
          <div class="demo-call-bar">${escapeHtml(copy.callBarLabel)}</div>
        </aside>
      </div>
    </section>

    <section class="screenshots">
      <div class="container">
        <div class="section-title">
          <h2>${escapeHtml(extra.screenshotsTitle)}</h2>
          <p class="section-subtitle">${escapeHtml(extra.screenshotsSubtitle)}</p>
        </div>
        <div class="screenshot-grid">${screenshotsHtml}</div>
      </div>
    </section>

    <section class="features">
      <div class="container">
        <div class="section-title"><h2>${escapeHtml(copy.featuresTitle)}</h2></div>
        <div class="feature-grid">${featuresHtml}</div>
      </div>
    </section>

    <section class="faq">
      <div class="container">
        <div class="section-title"><h2>${escapeHtml(copy.faqTitle)}</h2></div>
        <div class="faq-list">${faqsHtml}</div>
      </div>
    </section>

    <section class="download">
      <div class="container">
        <h2>${escapeHtml(copy.downloadTitle)}</h2>
        ${storeButtonsHtml(copy, 'download')}
      </div>
    </section>
  </main>

  <footer>
    <div class="container">
      <nav class="footer-links" aria-label="Legal and support">
        <a href="/privacy-policy-ko.html">${escapeHtml(copy.privacyKoLabel)}</a>
        <a href="/privacy-policy-en.html">${escapeHtml(copy.privacyEnLabel)}</a>
        <a href="${lang === 'ko' ? '/terms-of-service-ko.html' : '/terms-of-service-en.html'}">${lang === 'ko' ? '이용약관' : 'Terms of Service'}</a>
        <a href="/delete-account.html?lang=${lang}">${escapeHtml(copy.deleteAccountLabel)}</a>
        <a href="/invite?lang=${lang}">${escapeHtml(copy.inviteLinkLabel)}</a>
        <a href="mailto:lidytalk@gmail.com">lidytalk@gmail.com</a>
      </nav>
      <p>&copy; 2026 ${brandName}. All rights reserved.</p>
    </div>
  </footer>

  <script>
    (function () {
      var langBtn = document.getElementById('lang-switcher-btn');
      var langMenu = document.getElementById('lang-menu');
      if (langBtn && langMenu) {
        var setMenuOpen = function (open) {
          langMenu.hidden = !open;
          langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        };
        langBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          setMenuOpen(langMenu.hidden);
        });
        document.addEventListener('click', function (e) {
          if (!langMenu.hidden && !langMenu.contains(e.target) && !langBtn.contains(e.target)) {
            setMenuOpen(false);
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && !langMenu.hidden) {
            setMenuOpen(false);
            langBtn.focus();
          }
        });
      }

      var ua = navigator.userAgent || '';
      var isIOS = /iPhone|iPad|iPod/i.test(ua);
      var isAndroid = /Android/i.test(ua);
      if (isIOS) {
        document.querySelectorAll('.store-ios').forEach(function (el) { el.classList.add('recommended'); });
      } else if (isAndroid) {
        document.querySelectorAll('.store-android').forEach(function (el) { el.classList.add('recommended'); });
      }

      var shareUrl = ${JSON.stringify(inviteShareUrl)};
      var copiedText = ${JSON.stringify(copy.shareCopied)};
      var shareBtn = document.getElementById('copy-invite-btn');
      var statusEl = document.getElementById('copy-invite-status');
      var fallbackCopy = function (text) {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          return ok;
        } catch (err) {
          return false;
        }
      };
      if (shareBtn) {
        shareBtn.addEventListener('click', function () {
          if (window.gtag) gtag('event', 'invite_share_click', { lang: '${lang}' });
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).then(function () {
              if (statusEl) statusEl.textContent = copiedText;
            }).catch(function () {
              if (statusEl) statusEl.textContent = fallbackCopy(shareUrl) ? copiedText : shareUrl;
            });
          } else if (fallbackCopy(shareUrl)) {
            if (statusEl) statusEl.textContent = copiedText;
          } else if (navigator.share) {
            navigator.share({ title: 'LidyTalk', url: shareUrl }).catch(function(){});
          } else if (statusEl) {
            statusEl.textContent = shareUrl;
          }
        });
      }

      var pairs = ${JSON.stringify(
        Object.fromEntries(Object.entries(demoPairs).map(([k, v]) => [k, v.msgs])),
      )};
      var demoBox = document.getElementById('demo-messages');
      document.querySelectorAll('.demo-tab').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('.demo-tab').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var items = pairs[btn.getAttribute('data-pair')] || pairs.native;
          if (!demoBox) return;
          demoBox.textContent = '';
          items.forEach(function (item) {
            var div = document.createElement('div');
            div.className = 'bubble ' + item.cls;
            div.appendChild(document.createTextNode(item.src));
            var span = document.createElement('span');
            span.className = 'tr';
            span.textContent = item.tr;
            div.appendChild(span);
            demoBox.appendChild(div);
          });
        });
      });
    })();
  </script>
</body>
</html>`;
}
