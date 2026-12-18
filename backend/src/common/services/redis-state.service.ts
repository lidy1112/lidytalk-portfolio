import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

/**
 * Shared Redis key-value helper for cluster-safe ephemeral state and caches.
 * Falls back gracefully to null/no-op when Redis is unavailable or in unit tests.
 */
@Injectable()
export class RedisStateService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisStateService.name);
  private client?: RedisClientType;
  private ready = false;

  constructor(private readonly configService?: ConfigService) {}

  async onModuleInit(): Promise<void> {
    if (process.env.JEST_WORKER_ID || process.env.NODE_ENV === 'test') {
      return;
    }

    const host = this.configService?.get<string>('REDIS_HOST') || process.env.REDIS_HOST || 'localhost';
    const port = Number(this.configService?.get<string>('REDIS_PORT') || process.env.REDIS_PORT || 6379);
    const password = this.configService?.get<string>('REDIS_PASSWORD') || process.env.REDIS_PASSWORD || undefined;

    const client = createClient({
      url: `redis://${host}:${port}`,
      password,
    }) as RedisClientType;

    client.on('error', (err) => {
      this.ready = false;
      this.logger.warn(`Redis state error: ${err?.message ?? err}`);
    });
    client.on('ready', () => {
      this.ready = true;
    });

    this.client = client;
    try {
      await client.connect();
      this.ready = true;
      this.logger.log(`Connected RedisStateService at ${host}:${port}`);
    } catch (err: any) {
      this.ready = false;
      this.logger.warn(`RedisStateService disabled (connect failed): ${err?.message ?? err}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.ready = false;
    if (this.client?.isOpen) {
      await this.client.quit().catch(() => undefined);
    }
  }

  isReady(): boolean {
    return Boolean(this.ready && this.client?.isOpen);
  }

  async getString(key: string): Promise<string | null> {
    if (!this.isReady() || !this.client) return null;
    try {
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async setString(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (!this.isReady() || !this.client) return;
    try {
      await this.client.set(key, value, { EX: ttlSeconds });
    } catch {
      // Ignore transient cache write errors.
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.getString(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.setString(key, JSON.stringify(value), ttlSeconds);
    } catch {
      // Ignore serialization/cache errors.
    }
  }

  async setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (!this.isReady() || !this.client) return true;
    try {
      const result = await this.client.set(key, value, { NX: true, EX: ttlSeconds });
      return result === 'OK';
    } catch {
      return false;
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isReady() || !this.client) return;
    try {
      await this.client.del(key);
    } catch {
      // Ignore delete errors.
    }
  }
}
