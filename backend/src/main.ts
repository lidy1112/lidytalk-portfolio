import { prepareAttachments } from './chat-settings/attachment-storage';
import express = require('express');
import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express'; // 이 import가 중요합니다.
import { join } from 'path';
import { request } from 'node:http';
import type { Request, Response, NextFunction } from 'express';
import * as fs from 'fs';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ConfigService } from '@nestjs/config';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { extractClientIp, isLoopbackIp } from './common/guards/rate-limit.guard';
import { buildHttpCorsOptions } from './common/security/cors-options';

/**
 * Socket.IO와 Redis를 연동하기 위한 커스텀 WebSocket 어댑터입니다.
 * 클러스터 모드에서 여러 워커 프로세스 간의 소켓 통신을 동기화합니다.
 */
export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  async connectToRedis(configService: ConfigService): Promise<void> {
    const redisHost = configService.get<string>('REDIS_HOST', 'localhost');
    const redisPort = configService.get<number>('REDIS_PORT', 6379);
    const redisPassword = configService.get<string>('REDIS_PASSWORD');

    const pubClient = createClient({
      url: `redis://${redisHost}:${redisPort}`,
      password: redisPassword,
    });
    const subClient = pubClient.duplicate();

    // Redis 연결 오류에 대한 리스너 추가
    pubClient.on('error', (err) => console.error('[Redis Adapter] Publisher Error:', err));
    subClient.on('error', (err) => console.error('[Redis Adapter] Subscriber Error:', err));

    try {
      await Promise.all([pubClient.connect(), subClient.connect()]);
      console.log(`[Redis Adapter] Connected to Redis at ${redisHost}:${redisPort}`);
      this.adapterConstructor = createAdapter(pubClient, subClient);
    } catch (error) {
      console.error('[Redis Adapter] Failed to connect to Redis:', error);
      throw error; // Redis 연결 실패 시 앱 시작 중단
    }
  }

  createIOServer(port: number, options?: any): any {
    const server = super.createIOServer(port, options);
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor); // 생성된 Redis 어댑터를 사용
      console.log('[Redis Adapter] Socket.IO server configured with Redis adapter.');
    } else {
      console.warn('[Redis Adapter] Redis adapter not initialized. Falling back to default adapter.');
    }
    return server;
  }
}


/**
 * NestJS 애플리케이션을 초기화하고 실행하는 메인 함수입니다.
 */
async function bootstrap() {
  try {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

    // LiveKit webhooks use Content-Type: application/webhook+json which Express's default JSON parser skips.
    app.use('/livekit/webhook', express.text({ type: 'application/webhook+json', limit: '1mb' }));
    // AWS SNS delivers SES bounce notifications with Content-Type: text/plain.
    app.use('/auth/ses-events', express.text({ type: 'text/plain', limit: '256kb' }));

    app.disable('x-powered-by');
    app.set('trust proxy', 'loopback');

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const rawHost = (req.headers.host ?? '').split(':')[0].toLowerCase();
      const fromLocalProxy = isLoopbackIp(req.socket?.remoteAddress ?? '');
      const proto = fromLocalProxy
        ? (req.headers['x-forwarded-proto'] as string | undefined)
            ?.split(',')[0]
            .trim()
            .toLowerCase()
        : (req.socket as any)?.encrypted
          ? 'https'
          : 'http';
      const isPrimaryDomain = rawHost === 'lidytalk.com' || rawHost === 'www.lidytalk.com';
      if (isPrimaryDomain && (proto === 'http' || rawHost === 'www.lidytalk.com')) {
        return res.redirect(301, `https://lidytalk.com${req.originalUrl}`);
      }
      return next();
    });

    // 애플리케이션 컨텍스트에서 ConfigService 인스턴스를 가져옵니다.
    const configService = app.get(ConfigService);
    console.log(`[Config Check] NODE_ENV: ${configService.get<string>('NODE_ENV')}`);

    // Redis를 사용하는 WebSocket 어댑터를 활성화합니다.
    const redisIoAdapter = new RedisIoAdapter(app);
    await redisIoAdapter.connectToRedis(configService); // Redis에 먼저 연결
    app.useWebSocketAdapter(redisIoAdapter); // 그 다음 어댑터 사용 설정

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (![
        '/admin',
        '/admin/',
        '/admin/login',
        '/admin/logout',
        '/admin/logs',
        '/admin/logs/',
        '/admin/style.css',
        '/admin/media',
        '/admin/monitoring',
        '/admin/monitoring/',
        '/admin/monitoring/api',
        '/admin/monitoring.js',
        '/admin/monitoring.css',
        '/admin/security/block',
        '/admin/security/unblock',
      ].includes(req.path)) return next();

      const proxyAddress = req.socket.remoteAddress;
      const fromLocalProxy = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(proxyAddress ?? '');
      if (!fromLocalProxy || req.headers['x-forwarded-proto'] !== 'https') {
        return res.status(403).set('Cache-Control', 'no-store').end();
      }

      // Extract client IP only from headers written by the local reverse proxy (rightmost XFF hop / X-Real-IP).
      const trustedClientIp = extractClientIp(req) || proxyAddress || 'unknown';

      const upstream = request({
        hostname: '127.0.0.1',
        port: 3372,
        method: req.method,
        path: req.originalUrl,
        headers: {
          'x-forwarded-proto': 'https',
          'x-admin-client-ip': trustedClientIp,
          ...(req.headers.host ? { host: req.headers.host } : {}),
          ...(req.headers['x-forwarded-host'] ? { 'x-forwarded-host': req.headers['x-forwarded-host'] } : {}),
          ...(req.headers.cookie ? { cookie: req.headers.cookie } : {}),
          ...(req.headers.origin ? { origin: req.headers.origin } : {}),
          ...(req.headers.referer ? { referer: req.headers.referer } : {}),
          ...(req.headers['sec-fetch-site'] ? { 'sec-fetch-site': req.headers['sec-fetch-site'] } : {}),
          ...(req.headers.range ? { range: req.headers.range } : {}),
          ...(req.headers['content-length'] ? { 'content-length': req.headers['content-length'] } : {}),
          ...(req.method === 'POST' ? { 'content-type': req.headers['content-type'] ?? 'application/x-www-form-urlencoded' } : {}),
        },
        timeout: 10_000,
      }, (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(res);
      });
      upstream.on('timeout', () => upstream.destroy());
      upstream.on('error', () => {
        if (res.headersSent) res.destroy();
        else res.status(503).set('Cache-Control', 'no-store').end();
      });
      res.on('close', () => upstream.destroy());
      if (req.method === 'POST') req.pipe(upstream);
      else upstream.end();
    });

    const nodeEnv =
      configService.get<string>('NODE_ENV') ?? process.env.NODE_ENV;

    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com'],
            scriptSrcAttr: ["'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: [
              "'self'",
              'data:',
              'https://www.googletagmanager.com',
              'https://www.google-analytics.com',
            ],
            connectSrc: [
              "'self'",
              'https://www.google-analytics.com',
              'https://analytics.google.com',
              'https://region1.google-analytics.com',
              'https://*.google-analytics.com',
              'https://*.googletagmanager.com',
              'wss://lidytalk.com',
              'wss://*.lidytalk.com',
            ],
            mediaSrc: ["'self'", 'data:', 'blob:'],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"],
            upgradeInsecureRequests: null,
          },
        },
        crossOriginEmbedderPolicy: false,
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
        hsts: nodeEnv === 'production' ? { maxAge: 31_536_000, includeSubDomains: true } : false,
      }),
    );

    // CORS 제한 (허용된 도메인 및 네이티브 앱만 허용)
    app.enableCors(buildHttpCorsOptions(nodeEnv, configService.get<string>('CORS_ORIGINS')));

    // 정적 파일 서빙
    const publicPath = join(process.cwd(), 'public');
    const imagesPath = join(publicPath, 'images');

    // 디렉토리 존재 확인 로그 추가
    if (fs.existsSync(publicPath)) {
      console.log(`[Static] Root public path exists: ${publicPath}`);
    } else {
      console.error(`[Static] Root public path DOES NOT exist: ${publicPath}`);
    }
    if (fs.existsSync(imagesPath)) {
      console.log(`[Static] Images path exists: ${imagesPath}`);
    } else {
      console.error(`[Static] Images path DOES NOT exist: ${imagesPath}`);
    }

    // 'images' 및 'media' 폴더를 먼저 개별적으로 서빙 (우선순위 확보)
    app.useStaticAssets(imagesPath, {
      prefix: '/images/',
    });
    console.log(`Serving images from: ${imagesPath} at /images/`);

    const mediaPath = join(publicPath, 'media');
    if (fs.existsSync(mediaPath)) {
      app.useStaticAssets(mediaPath, {
        prefix: '/media/',
      });
      console.log(`Serving media from: ${mediaPath} at /media/`);
    }

    const jsPath = join(publicPath, 'js');
    if (fs.existsSync(jsPath)) {
      app.useStaticAssets(jsPath, {
        prefix: '/js/',
      });
    }

    // 그 다음 'public' 폴더의 나머지 파일들을 서빙 (Universal Links / App Links / PWA manifest 포함)
    const publicFiles = express.static(publicPath, {
      dotfiles: 'allow',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('apple-app-site-association') || filePath.endsWith('assetlinks.json')) {
          res.setHeader('Content-Type', 'application/json');
        }
      },
    });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (
        /^\/[a-z0-9_-]+\.(html|ico|txt|xml|json)$/i.test(req.path) ||
        req.path === '/.well-known/apple-app-site-association' ||
        req.path === '/.well-known/assetlinks.json' ||
        /^\/\.well-known\/pki-validation\/[a-z0-9._-]+$/i.test(req.path)
      ) {
        return publicFiles(req, res, next);
      }
      next();
    });
    const uploadsPath = configService.getOrThrow<string>('app.paths.uploads');
    prepareAttachments(uploadsPath);
    app.useStaticAssets(join(uploadsPath, 'profile-images'), { prefix: '/uploads/profile-images/' });

    // 전역 유효성 검사 파이프 설정
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    const enableSwagger =
      nodeEnv !== 'production' ||
      configService.get<string>('ENABLE_SWAGGER') === 'true';
    if (enableSwagger) {
      // Swagger API 문서 설정
      const swaggerConfig = new DocumentBuilder()
        .setTitle('LidyTalk API')
        .setDescription('The LidyTalk application API description')
        .setVersion('1.0')
        .addBearerAuth()
        .build();
      const document = SwaggerModule.createDocument(app, swaggerConfig);
      SwaggerModule.setup('api', app, document);
    }

    // 설정 파일에서 포트 번호를 가져오거나 기본값 3002 사용
    const port = process.env.PORT || 3002; // 환경 변수 PORT를 사용하거나 기본값 3002 사용
    await app.listen(port);
    console.log(`Application is running on: ${await app.getUrl()}`);

    if (process.send) {
      process.send('ready');
      console.log(`[PM2] Application started successfully and sent 'ready' signal on port ${port}`);
    }
  } catch (error) {
    // 시작 과정에서 발생한 모든 에러를 로그로 남김
    console.error('Application failed to start:', error);
    process.exit(1); // 실패 시 프로세스 강제 종료
  }
}

// 애플리케이션 시작
bootstrap();