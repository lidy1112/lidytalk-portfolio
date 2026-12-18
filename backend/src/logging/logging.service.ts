import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { Log, LogDocument, LogLevel } from './schemas/log.schema';
import { QueryLogsDto } from './dto/query-logs.dto';

// Original LogOptions (before adding new fields)
interface LogOptions {
  level?: LogLevel;
  context?: Record<string, any>;
  source?: string;
}

@Injectable()
export class LoggingService implements OnModuleInit, OnModuleDestroy {
  private readonly buffer: Array<{
    level: LogLevel;
    message: string;
    context?: Record<string, any>;
    source?: string;
  }> = [];
  private flushTimer?: ReturnType<typeof setInterval>;
  private flushing = false;
  private static readonly MAX_BUFFER_SIZE = 2000;
  private static readonly FLUSH_BATCH_SIZE = 100;
  private static readonly FLUSH_INTERVAL_MS = 500;

  constructor(@InjectModel(Log.name) private logModel: Model<LogDocument>) {}

  onModuleInit() {
    if (process.env.JEST_WORKER_ID || process.env.NODE_ENV === 'test') {
      return;
    }
    this.flushTimer = setInterval(() => {
      void this.flushBuffer();
    }, LoggingService.FLUSH_INTERVAL_MS);
    this.flushTimer.unref?.();

    if (!process.env.NODE_APP_INSTANCE || process.env.NODE_APP_INSTANCE === '0') {
      void this.cleanupHistoricalHttpNoise();
    }
  }

  private async cleanupHistoricalHttpNoise(): Promise<void> {
    try {
      if (typeof this.logModel?.deleteMany === 'function') {
        await this.logModel.deleteMany({ source: 'RequestLogger', 'context.statusCode': 404 });
      }
      if (typeof this.logModel?.updateMany === 'function') {
        await this.logModel.updateMany(
          {
            source: 'RequestLogger',
            level: LogLevel.ERROR,
            'context.statusCode': { $gte: 400, $lt: 500 },
          },
          { $set: { level: LogLevel.WARN } },
        );
      }
    } catch {
      // Best-effort startup cleanup; ignore transient errors.
    }
  }

  async onModuleDestroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = undefined;
    }
    await this.flushBuffer();
  }

  private async flushBuffer(): Promise<void> {
    if (this.flushing || this.buffer.length === 0) return;
    this.flushing = true;
    try {
      while (this.buffer.length > 0) {
        const batch = this.buffer.splice(0, LoggingService.FLUSH_BATCH_SIZE);
        if (typeof this.logModel?.insertMany === 'function') {
          await this.logModel.insertMany(batch, { ordered: false });
        } else {
          await Promise.all(batch.map((entry) => new this.logModel(entry).save()));
        }
      }
    } catch (error) {
      console.error('Failed to flush buffered logs to database:', error);
    } finally {
      this.flushing = false;
    }
  }

  async log(message: string, options?: LogOptions): Promise<void> {
    const {
      level = LogLevel.INFO, // Default level
      context,
      source,
    } = options || {};

    if (process.env.JEST_WORKER_ID || process.env.NODE_ENV === 'test' || !this.flushTimer) {
      const logEntry = new this.logModel({
        level,
        message,
        context,
        source,
      });

      try {
        await logEntry.save();
      } catch (error) {
        console.error('Failed to save log to database:', error);
        console.error('Original Log:', { level, message, context, source });
      }
      return;
    }

    if (this.buffer.length >= LoggingService.MAX_BUFFER_SIZE) {
      if (level === LogLevel.INFO || level === LogLevel.DEBUG) {
        return;
      }
      this.buffer.shift();
    }

    this.buffer.push({ level, message, context, source });
    if (this.buffer.length >= LoggingService.FLUSH_BATCH_SIZE) {
      void this.flushBuffer();
    }
  }

  // Query logs for API
  async findLogs(query: QueryLogsDto) {
    const {
      from,
      to,
      level,
      source,
      userId,
      roomId,
      operation,
      tags,
      q,
      limit = 500,
      page = 1,
      sort = 'desc',
    } = query;

    const filter: QueryFilter<LogDocument> = {};

    if (level) filter.level = level;
    if (source) filter.source = source;
    if (userId) filter.userId = userId;
    if (roomId) filter.roomId = roomId;
    if (operation) filter.operation = operation;
    if (tags && tags.length) filter.tags = { $all: tags } as any;

    if (from || to) {
      filter.createdAt = {} as any;
      if (from) (filter.createdAt as any).$gte = new Date(from);
      if (to) (filter.createdAt as any).$lte = new Date(to);
    }

    const conditions: QueryFilter<LogDocument>[] = [filter];

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      conditions.push({ $or: [{ message: regex }, { source: regex }, { operation: regex }] } as any);
    }

    const finalFilter: QueryFilter<LogDocument> = conditions.length > 1 ? { $and: conditions } : filter;

    const skip = (page - 1) * Math.min(Math.max(limit, 1), 5000);
    const sortSpec = { createdAt: sort === 'asc' ? 1 : -1 } as const;

    const docs = await this.logModel
      .find(finalFilter)
      .sort(sortSpec)
      .skip(skip)
      .limit(Math.min(Math.max(limit, 1), 5000))
      .lean()
      .exec();

    // Map to flat JSON objects friendly to Grafana Infinity
    return docs.map((d: any) => ({
      timestamp: d.createdAt,
      level: d.level,
      source: d.source || null,
      message: d.message,
      userId: d.userId || null,
      roomId: d.roomId || null,
      operation: d.operation || null,
      tags: d.tags || [],
      // keep raw context but avoid huge payloads by trimming big objects (best-effort)
      context: d.context,
      _id: d._id,
    }));
  }

  // Original helper methods with message, context, source
  info(message: string, context?: Record<string, any>, source?: string) {
    if (process.env.NODE_ENV !== 'production' || process.env.LOG_STDOUT_INFO === 'true') {
      console.info(`[${source || 'Log'}] ${message}`, context || '');
    }
    void this.log(message, { level: LogLevel.INFO, context, source });
  }

  warn(message: string, context?: Record<string, any>, source?: string) {
    // Log to console IN ADDITION to DB
    console.warn(`[${source || 'Log'}] ${message}`, context || '');
    this.log(message, { level: LogLevel.WARN, context, source });
  }

  error(message: string, context?: Record<string, any>, source?: string) {
    // Log to console IN ADDITION to DB
    console.error(`[${source || 'Log'}] ${message}`, context || '');
    // Consider adding stack trace to context for errors (original approach)
    this.log(message, { level: LogLevel.ERROR, context, source });
  }

  debug(message: string, context?: Record<string, any>, source?: string) {
    // Log to console IN ADDITION to DB (if not production)
    if (process.env.NODE_ENV !== 'production') {
      console.debug(`[${source || 'Log'}] ${message}`, context || '');
      this.log(message, { level: LogLevel.DEBUG, context, source });
    }
  }
}
