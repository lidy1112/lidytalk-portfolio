import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://lidytalk.com',
  'https://www.lidytalk.com',
] as const;

const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/i;

export function parseAllowedOrigins(extraOriginsRaw?: string): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS);
  if (typeof extraOriginsRaw === 'string' && extraOriginsRaw.trim().length > 0) {
    for (const part of extraOriginsRaw.split(',')) {
      const normalized = part.trim().replace(/\/+$/, '');
      if (normalized) {
        allowed.add(normalized);
      }
    }
  }
  return allowed;
}

/**
 * Determine whether a browser `Origin` header is permitted.
 * Native mobile apps and server-to-server callers do not send an `Origin` header (`undefined`)
 * and are permitted; browser cross-origin requests are restricted to LidyTalk origins.
 */
export function isAllowedCorsOrigin(
  origin: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  extraOriginsRaw: string | undefined = process.env.CORS_ORIGINS,
): boolean {
  if (!origin) {
    return true;
  }
  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  const allowed = parseAllowedOrigins(extraOriginsRaw);
  if (allowed.has(normalizedOrigin)) {
    return true;
  }
  if (nodeEnv !== 'production' && LOCAL_DEV_ORIGIN_RE.test(normalizedOrigin)) {
    return true;
  }
  return false;
}

export function buildHttpCorsOptions(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  extraOriginsRaw: string | undefined = process.env.CORS_ORIGINS,
): CorsOptions {
  return {
    origin: (origin, callback) => {
      callback(null, isAllowedCorsOrigin(origin, nodeEnv, extraOriginsRaw));
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Custom-Lang', 'X-Api-Key'],
  };
}

export function buildSocketCorsOptions(): {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => void;
  credentials: boolean;
} {
  return {
    origin: (origin, callback) => {
      callback(null, isAllowedCorsOrigin(origin, process.env.NODE_ENV, process.env.CORS_ORIGINS));
    },
    credentials: true,
  };
}
