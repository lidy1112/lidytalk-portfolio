import { Controller, INestApplication, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MailerModule, MailerService } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request = require('supertest');
import * as bcrypt from 'bcrypt';
import { DynamicFileInterceptor } from './common/interceptors/dynamic-file.interceptor';

@Controller('uploads')
class UploadCompatibilityController {
  @Post(':roomId')
  @UseInterceptors(DynamicFileInterceptor('file', 'chat', {
    limits: { fileSize: 1024 },
  }))
  upload(@UploadedFile() file: Express.Multer.File) {
    return { name: file.originalname, size: file.size, path: file.path };
  }
}

describe('upgraded dependencies', () => {
  it('hashes passwords and rejects incorrect passwords', async () => {
    const password = 'compatibility-test-password';
    const hash = await bcrypt.hash(password, 4);
    expect(await bcrypt.compare(password, hash)).toBe(true);
    expect(await bcrypt.compare('incorrect-password', hash)).toBe(false);
  });

  it('renders verification and reset templates using the mail transport', async () => {
    const module = await Test.createTestingModule({
      imports: [MailerModule.forRoot({
        transport: { jsonTransport: true },
        defaults: { from: 'LidyTalk <test@example.com>' },
        template: {
          dir: join(__dirname, 'templates', 'email'),
          adapter: new HandlebarsAdapter(),
          options: { strict: true },
        },
      })],
    }).compile();
    try {
      const mailer = module.get(MailerService);
      for (const template of ['verification-ko', 'verification-en', 'password-reset']) {
        const result = await mailer.sendMail({
          to: 'recipient@example.com',
          subject: 'Template compatibility test',
          template: './' + template,
          context: {
            name: 'Test User',
            verificationUrl: 'https://example.com/verify?token=test',
            resetUrl: 'https://example.com/reset?token=test',
          },
        });
        const message = JSON.parse(result.message.toString());
        expect(message.html).toContain('https://example.com/');
        expect(message.html).toContain('token=test');
      }
    } finally {
      await module.close();
    }
  });

  describe('multipart uploads', () => {
    let directory: string;
    let app: INestApplication;

    beforeAll(async () => {
      directory = await mkdtemp(join(tmpdir(), 'lidytalk-upload-'));
      const module = await Test.createTestingModule({
        controllers: [UploadCompatibilityController],
        providers: [{
          provide: ConfigService,
          useValue: { get: () => join(directory, 'uploads') },
        }],
      }).compile();
      app = module.createNestApplication();
      await app.init();
    });
    afterAll(async () => {
      await app?.close();
      await rm(directory, { recursive: true, force: true });
    });

    it('stores a file through the chat upload interceptor', async () => {
      const bytes = Buffer.from('sample media');
      const response = await request(app.getHttpServer())
        .post('/uploads/00000000-0000-4000-8000-000000000001')
        .attach('file', bytes, { filename: 'test.mp4', contentType: 'video/mp4' })
        .expect(201);
      expect(response.body.name).toBe('test.mp4');
      expect(response.body.size).toBe(bytes.length);
      expect(await readFile(response.body.path)).toEqual(bytes);
    });

    it('keeps the upload size limit enforced', async () => {
      await request(app.getHttpServer())
        .post('/uploads/00000000-0000-4000-8000-000000000001')
        .attach('file', Buffer.alloc(2048), 'too-large.mp4')
        .expect(413);
    });
  });
});
