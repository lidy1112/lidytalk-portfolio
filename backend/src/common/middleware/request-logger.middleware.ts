import { Injectable, NestMiddleware, Inject } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { LoggingService } from '../../logging/logging.service'; // Adjust path as needed
import { extractClientIp } from '../guards/rate-limit.guard';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  // Inject LoggingService
  constructor(private readonly loggingService: LoggingService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const realIp = extractClientIp(req);
    const { method, originalUrl, ip } = req;
    const userAgent = req.get('user-agent') || '';
    const start = Date.now();

    res.on('finish', () => {
      const { statusCode } = res;
      const duration = Date.now() - start;
      const slowThresholdMs = Number(process.env.LOG_SLOW_HTTP_MS || 500);
      const logAllHttp = process.env.LOG_ALL_HTTP === 'true';
      const log404Http = process.env.LOG_404_HTTP === 'true';
      if (!logAllHttp && statusCode === 404 && !log404Http) {
        return;
      }
      if (!logAllHttp && statusCode < 400 && duration < slowThresholdMs) {
        return;
      }

      const message = `${method} ${originalUrl}`; // Simplified message for DB log
      const context = {
        statusCode,
        durationMs: duration,
        ip: realIp || ip,
        userAgent,
        method,
        url: originalUrl,
        userId: (req as any).user?.id,
      };

      const httpTag = statusCode >= 500 ? 'server_error' : statusCode >= 400 ? 'client_error' : 'success';
      const classifiedContext = {
        ...context,
        operation: `http-request: ${method} ${originalUrl}`,
        tags: ['http', httpTag],
        identifiers: {
          userId: context.userId,
          ip: context.ip,
        },
      };

      if (statusCode >= 500) {
        this.loggingService.error(message, classifiedContext, 'RequestLogger');
      } else if (statusCode >= 400) {
        this.loggingService.warn(message, classifiedContext, 'RequestLogger');
      } else {
        this.loggingService.info(message, classifiedContext, 'RequestLogger');
      }
    });

    next();
  }
}
