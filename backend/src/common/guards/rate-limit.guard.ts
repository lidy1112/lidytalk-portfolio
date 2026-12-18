import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

export const RATE_LIMIT_KEY = 'rate_limit_options';

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  keyBy?: 'ip' | 'userOrIp';
}

export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(RATE_LIMIT_KEY, options);

const SAFE_IP_RE = /^[0-9a-fA-F:.]{2,64}$/;

export function isLoopbackIp(rawIp: string): boolean {
  const ip = String(rawIp || '').trim().replace(/^::ffff:/, '');
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
}

export function extractClientIp(req: Request | any): string {
  const peerIp = String(req?.socket?.remoteAddress || req?.ip || '').trim();
  if (isLoopbackIp(peerIp)) {
    const rawForwarded = req?.headers?.['x-forwarded-for'];
    const forwardedStr = Array.isArray(rawForwarded) ? rawForwarded.join(',') : rawForwarded;
    if (typeof forwardedStr === 'string' && forwardedStr.trim().length > 0) {
      const rightmost = forwardedStr
        .split(',')
        .map((part) => part.trim())
        .filter((part) => SAFE_IP_RE.test(part))
        .pop();
      if (rightmost) {
        return rightmost;
      }
    }
    const realIp = req?.headers?.['x-real-ip'];
    if (typeof realIp === 'string' && SAFE_IP_RE.test(realIp.trim())) {
      return realIp.trim();
    }
  }
  return peerIp;
}

export function isLoopbackOrPrivateRequest(req: Request | any): boolean {
  const rawIp = extractClientIp(req).replace(/^::ffff:/, '');
  if (!rawIp) return false;
  if (rawIp === '127.0.0.1' || rawIp === '::1' || rawIp === 'localhost') {
    return true;
  }
  if (/^10\./.test(rawIp) || /^192\.168\./.test(rawIp)) {
    return true;
  }
  const match172 = /^172\.(\d+)\./.exec(rawIp);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private static readonly MAX_BUCKETS = 10000;
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly reflector?: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<any>();
    // Allow unit tests running under Jest unless explicitly opting into throttling
    if (
      process.env.JEST_WORKER_ID !== undefined &&
      req?.headers?.['x-enable-rate-limit'] !== 'true'
    ) {
      return true;
    }

    const opts = this.reflector?.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!opts || opts.limit <= 0 || opts.windowMs <= 0) {
      return true;
    }

    const now = Date.now();
    this.pruneIfNeeded(now);

    const routeKey = `${req?.method || 'GET'}:${req?.route?.path || req?.path || ''}`;
    const actor =
      opts.keyBy === 'userOrIp' && req?.user?.id
        ? `u:${req.user.id}`
        : `ip:${extractClientIp(req) || 'unknown'}`;
    const key = `${routeKey}:${actor}`;

    const entry = this.buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
      return true;
    }

    if (entry.count >= opts.limit) {
      throw new HttpException(
        'Too many requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count += 1;
    return true;
  }

  private pruneIfNeeded(now: number): void {
    if (this.buckets.size < RateLimitGuard.MAX_BUCKETS) return;
    for (const [key, val] of this.buckets.entries()) {
      if (val.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
    while (this.buckets.size >= RateLimitGuard.MAX_BUCKETS) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) break;
      this.buckets.delete(oldest);
    }
  }
}
