import { Injectable, NestMiddleware, Optional } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { extractClientIp, isLoopbackOrPrivateRequest } from '../guards/rate-limit.guard';
import { RedisStateService } from '../services/redis-state.service';

const BLOCKED_IP_PREFIX = 'security:blocked_ip:';
const LOCAL_CACHE_TTL_MS = 5000;
const MAX_LOCAL_CACHE_SIZE = 2000;

@Injectable()
export class IpBlockMiddleware implements NestMiddleware {
  private readonly localCache = new Map<string, { blocked: boolean; expiresAt: number }>();

  constructor(@Optional() private readonly redisStateService?: RedisStateService) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    if (isLoopbackOrPrivateRequest(req)) {
      next();
      return;
    }

    const clientIp = extractClientIp(req).replace(/^::ffff:/, '').trim();
    if (!clientIp || !this.redisStateService?.isReady()) {
      next();
      return;
    }

    const now = Date.now();
    const cached = this.localCache.get(clientIp);
    if (cached && cached.expiresAt > now) {
      if (cached.blocked) {
        this.reject(res);
        return;
      }
      next();
      return;
    }

    let blocked = false;
    try {
      const val = await this.redisStateService.getString(`${BLOCKED_IP_PREFIX}${clientIp}`);
      blocked = val !== null;
    } catch {
      blocked = false;
    }

    if (this.localCache.size >= MAX_LOCAL_CACHE_SIZE) {
      const oldest = this.localCache.keys().next().value;
      if (oldest !== undefined) this.localCache.delete(oldest);
    }
    this.localCache.set(clientIp, { blocked, expiresAt: now + LOCAL_CACHE_TTL_MS });

    if (blocked) {
      this.reject(res);
      return;
    }
    next();
  }

  private reject(res: Response): void {
    res.status(403).json({
      statusCode: 403,
      error: 'Forbidden',
      message: 'Access temporarily blocked due to suspicious activity.',
    });
  }
}
