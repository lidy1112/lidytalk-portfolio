import { ForbiddenException } from '@nestjs/common';
import axios from 'axios';
import { ChatRoomsController } from './chatrooms/chatrooms.controller';
import { ChatRoomsService } from './chatrooms/chatrooms.service';
import { LivekitService } from './livekit/livekit.service';
import { NotificationsService } from './notifications/notifications.service';
import { TranslatorService } from './translator/translator.service';

describe('Comprehensive bug audit regressions', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ChatRoomsService.getMessagesForRoom fetches newest N messages on initial load and returns chronological order', async () => {
    const qb: any = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        { id: 'm50', content: 'newest', createdAt: new Date('2026-12-16T02:00:00Z') },
        { id: 'm49', content: 'prev', createdAt: new Date('2026-12-16T01:00:00Z') },
      ]),
    };
    const service = Object.assign(Object.create(ChatRoomsService.prototype), {
      chatParticipantRepository: {
        findOne: jest.fn().mockResolvedValue({ roomId: 'r1', userId: 'u1' }),
      },
      chatMessageRepository: {
        createQueryBuilder: jest.fn().mockReturnValue(qb),
      },
    });

    const rows = await service.getMessagesForRoom('r1', 'u1', 50);
    expect(qb.orderBy).toHaveBeenCalledWith('message.createdAt', 'DESC');
    expect(qb.take).toHaveBeenCalledWith(50);
    expect(rows.map((m: any) => m.id)).toEqual(['m49', 'm50']);
  });

  it('ChatRoomsController.uploadFile propagates 403 ForbiddenException from createAudioMessage', async () => {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const tmpAudio = path.join(os.tmpdir(), `lidytalk-test-${Date.now()}.m4a`);
    fs.writeFileSync(tmpAudio, 'dummy-audio');

    const chatRoomsService: any = {
      createAudioMessage: jest
        .fn()
        .mockRejectedValue(new ForbiddenException('You cannot send messages to a user you have blocked.')),
    };
    const httpService: any = {
      post: jest.fn().mockImplementation(() => ({
        pipe: jest.fn(),
        toPromise: jest.fn(),
      })),
    };
    const configService: any = {
      get: jest.fn().mockReturnValue('http://127.0.0.1:9999/transcribe'),
    };
    const controller = new ChatRoomsController(chatRoomsService, httpService, configService);
    jest.spyOn(require('rxjs'), 'firstValueFrom').mockResolvedValue({
      data: { text: 'hello' },
    });

    const fakeFile: any = {
      path: tmpAudio,
      originalname: 'voice.m4a',
      mimetype: 'audio/mp4',
      size: 123,
    };

    try {
      await expect(
        controller.uploadFile('r1', fakeFile, { user: { id: 'u1' } } as any, 'en'),
      ).rejects.toThrow(ForbiddenException);
    } finally {
      if (fs.existsSync(tmpAudio)) fs.unlinkSync(tmpAudio);
    }
  });

  it('NotificationsService.findAllForUser excludes failed sends with sentSuccessfully: true', async () => {
    const repo = {
      find: jest.fn().mockResolvedValue([]),
    };
    const service = new NotificationsService(repo as any);
    await service.findAllForUser('u1');

    expect(repo.find).toHaveBeenCalledWith({
      where: { recipientId: 'u1', sentSuccessfully: true },
      order: { createdAt: 'DESC' },
    });
  });

  it('TranslatorService accepts identical output when targetScript already matches', async () => {
    const post = jest.fn().mockResolvedValue({ data: { response: 'OK' } });
    jest.spyOn(axios, 'create').mockReturnValue({ post, get: jest.fn() } as any);

    const service = new TranslatorService();
    const result = await service.translate('OK', 'en', 'auto');
    expect(result.translatedText).toBe('OK');
  });

  it('LivekitService.isDirectRoomMutedByRecipient uses COLLATE utf8mb4_unicode_ci in JOIN SQL', async () => {
    const query = jest.fn().mockResolvedValue([{ isMuted: 1 }]);
    const service = Object.assign(Object.create(LivekitService.prototype), {
      dataSource: { isInitialized: true, query },
    });

    const muted = await (service as any).isDirectRoomMutedByRecipient('u-recipient', 'u-caller');
    expect(muted).toBe(true);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('COLLATE utf8mb4_unicode_ci'),
      ['u-recipient', 'u-caller', 'u-recipient'],
    );
  });
});
