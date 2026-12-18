import { Test } from '@nestjs/testing';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { sign } from 'jsonwebtoken';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, mkdir, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request = require('supertest');
import { AttachmentController, ChatSettingsService } from './chat-settings.module';
import { prepareAttachments } from './attachment-storage';

it('serves a migrated video range only to a current authenticated member', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lidytalk-private-'));
  const uploads = join(dir, 'uploads');
  const room = '00000000-0000-4000-8000-000000000002';
  const path = `/uploads/chat-files/${room}/clip.mp4`;
  const key = 'attachment-test-only';
  let member = true;
  class TestJwt extends PassportStrategy(Strategy, 'jwt') {
    constructor() { super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: key }); }
    validate(payload: {id: string}) { return payload; }
  }
  const module = await Test.createTestingModule({
    controllers: [AttachmentController],
    providers: [TestJwt, ChatSettingsService,
      {provide: ConfigService, useValue: {getOrThrow: () => uploads}},
      {provide: DataSource, useValue: {query: async (sql: string) =>
        sql.includes('chat_participants') && !member ? [] : [{id: 'row'}]}},
    ],
  }).compile();
  const app = module.createNestApplication();
  try {
    const old = join(uploads, 'chat-files', room);
    await mkdir(old, {recursive: true});
    await writeFile(join(old, 'clip.mp4'), Buffer.from('sample-video'));
    prepareAttachments(uploads);
    prepareAttachments(uploads);
    await expect(access(join(old, 'clip.mp4'))).rejects.toThrow();
    await app.init();
    const client = request(app.getHttpServer());
    const auth = 'Bearer ' + sign({id: 'member'}, key);
    await client.get(path).expect(401);
    await client.get(path).set('Authorization', auth).set('Range', 'bytes=0-5')
      .expect(206).expect('Content-Range', 'bytes 0-5/12').expect('Cache-Control', 'private, no-store');
    member = false;
    await client.get(path).set('Authorization', auth).expect(403);
  } finally {
    await app.close();
    await rm(dir, {recursive: true, force: true});
  }
});
