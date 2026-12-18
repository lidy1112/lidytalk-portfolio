import { BadRequestException } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface LinkPreviewResult {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
}

const cache = new Map<string, { expiresAt: number; value: LinkPreviewResult }>();
const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_SIZE = 500;
const MAX_BYTES = 512 * 1024;

export function isDisallowedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('::ffff:')) {
      return isDisallowedIp(lower.slice(7));
    }
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafeUrl(raw: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new BadRequestException('Invalid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestException('Unsupported URL protocol');
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new BadRequestException('Disallowed host');
  }
  if (isIP(host)) {
    if (isDisallowedIp(host)) throw new BadRequestException('Disallowed IP');
    return parsed;
  }
  const records = await lookup(host, { all: true }).catch(
    (): Array<{ address: string }> => [],
  );
  if (!records.length || records.some((r) => isDisallowedIp(r.address))) {
    throw new BadRequestException('Unresolvable or disallowed host');
  }
  return parsed;
}

function decodeHtml(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .trim();
}

function extractMeta(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i'),
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) return decodeHtml(match[1]).slice(0, 300);
  }
  return null;
}

export function parseLinkPreviewHtml(html: string, baseUrl: string): LinkPreviewResult {
  const ogTitle = extractMeta(html, 'og:title') || extractMeta(html, 'twitter:title');
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = ogTitle || (titleTagMatch?.[1] ? decodeHtml(titleTagMatch[1].replace(/\s+/g, ' ')).slice(0, 200) : null);
  const description =
    extractMeta(html, 'og:description') ||
    extractMeta(html, 'twitter:description') ||
    extractMeta(html, 'description');
  const siteName = extractMeta(html, 'og:site_name');
  let image = extractMeta(html, 'og:image') || extractMeta(html, 'twitter:image');
  if (image) {
    try {
      const resolved = new URL(image, baseUrl);
      image = resolved.protocol === 'http:' || resolved.protocol === 'https:' ? resolved.toString() : null;
    } catch {
      image = null;
    }
  }
  return {
    url: baseUrl,
    title: title || null,
    description: description || null,
    image: image || null,
    siteName: siteName || new URL(baseUrl).hostname,
  };
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreviewResult> {
  if (typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    throw new BadRequestException('Invalid URL');
  }
  const now = Date.now();
  const cached = cache.get(rawUrl);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  let current = await assertSafeUrl(rawUrl);
  let response: Response | null = null;
  for (let redirects = 0; redirects < 3; redirects++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      response = await fetch(current.toString(), {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'LidyTalkLinkPreview/1.0',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        },
      });
    } finally {
      clearTimeout(timer);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) break;
      const nextUrl = new URL(location, current).toString();
      current = await assertSafeUrl(nextUrl);
      continue;
    }
    break;
  }

  if (!response || !response.ok) {
    return {
      url: current.toString(),
      title: null,
      description: null,
      image: null,
      siteName: current.hostname,
    };
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
    return {
      url: current.toString(),
      title: null,
      description: null,
      image: null,
      siteName: current.hostname,
    };
  }

  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (reader) {
    while (total < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value.slice(0, MAX_BYTES - total));
      total += value.byteLength;
    }
    reader.cancel().catch(() => undefined);
  }
  const html = Buffer.concat(chunks).toString('utf8');
  const result = parseLinkPreviewHtml(html, current.toString());

  if (cache.size >= MAX_CACHE_SIZE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(rawUrl, { expiresAt: now + CACHE_TTL_MS, value: result });
  return result;
}
