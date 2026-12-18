import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ChatRoomsService } from './chatrooms.service';
import { ChatGateway } from './chat.gateway';
import { LivekitService } from '../livekit/livekit.service';

describe('chat features (read receipts, forward, rename, pin, mentions, audio call)', () => {
  const roomId = '11111111-1111-4111-8111-111111111111';
  const targetRoomId = '22222222-2222-4222-8222-222222222222';
  const msgId = '33333333-3333-4333-8333-333333333333';
  const userId = '44444444-4444-4444-8444-444444444444';
  const otherId = '55555555-5555-4555-8555-555555555555';

  function makeService() {
    const emit = jest.fn();
    const query = jest.fn();
    const msgRepo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({ ...v, id: msgId, createdAt: new Date('2026-12-06T00:00:00Z') })),
    };
    const participantRepo = {
      existsBy: jest.fn().mockResolvedValue(true),
      findOne: jest.fn().mockResolvedValue({ userId, roomId }),
      find: jest.fn().mockResolvedValue([{ userId }, { userId: otherId }]),
    };
    const roomRepo = {
      update: jest.fn().mockResolvedValue({}),
    };
    const service = new ChatRoomsService(
      roomRepo as any,
      participantRepo as any,
      msgRepo as any,
      {
        query,
        transaction: (cb: any) => cb({ findOneOrFail: async () => ({}), getRepository: () => msgRepo }),
      } as any,
      undefined as any,
      undefined as any,
      { server: { to: () => ({ emit }), in: () => ({ fetchSockets: async () => [] }) } } as any,
      undefined as any,
      undefined as any,
      { isUserBlocked: async () => false } as any,
    );
    return { service, emit, query, msgRepo, participantRepo, roomRepo };
  }

  it('marks room read and broadcasts readReceipt', async () => {
    const { service, emit, query } = makeService();
    const readDate = new Date('2026-12-06T01:00:00.000Z');
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([{ lastReadAt: readDate }]);

    const res = await service.markRoomRead(roomId, userId, readDate.toISOString());
    expect(res.lastReadAt).toEqual(readDate);
    expect(emit).toHaveBeenCalledWith('readReceipt', {
      roomId,
      userId,
      lastReadAt: readDate.toISOString(),
    });
  });

  it('forwards a text message with forwardedFrom metadata', async () => {
    const { service, msgRepo, query } = makeService();
    query.mockResolvedValue([]);
    msgRepo.findOne.mockResolvedValue({
      id: msgId,
      roomId,
      messageType: 'text',
      content: 'Hello world',
      sender: { nickname: 'Alice' },
    });

    const payload = await service.forwardMessage(
      targetRoomId,
      { id: userId, nickname: 'Bob' } as any,
      roomId,
      msgId,
    );
    expect(payload.content).toBe('Hello world');
    expect(payload.metadata).toEqual({
      forwardedFrom: { messageId: msgId, senderName: 'Alice' },
    });
  });

  it('renames a room and emits roomRenamed', async () => {
    const { service, emit, roomRepo, query } = makeService();
    query.mockResolvedValue([]);
    const res = await service.renameRoom(roomId, { id: userId, nickname: 'Bob' } as any, '  Project Team  ');
    expect(res).toEqual({ roomId, name: 'Project Team' });
    expect(roomRepo.update).toHaveBeenCalledWith(roomId, { name: 'Project Team' });
    expect(emit).toHaveBeenCalledWith('roomRenamed', { roomId, name: 'Project Team' });

    await expect(service.renameRoom(roomId, { id: userId } as any, '   ')).rejects.toThrow(BadRequestException);
  });

  it('pins and unpins a message with roomPinChanged events', async () => {
    const { service, emit, msgRepo, query } = makeService();
    query.mockResolvedValue([]);
    msgRepo.findOne.mockResolvedValue({
      id: msgId,
      roomId,
      messageType: 'text',
      content: 'Meeting at 3pm',
      createdAt: new Date('2026-12-06T00:00:00Z'),
      sender: { id: otherId, nickname: 'Alice' },
    });

    const pinned = await service.pinMessage(roomId, { id: userId, nickname: 'Bob' } as any, msgId);
    expect(pinned.pinnedMessage.id).toBe(msgId);
    expect(emit).toHaveBeenCalledWith('roomPinChanged', expect.objectContaining({
      roomId,
      pinnedMessage: expect.objectContaining({ id: msgId, content: 'Meeting at 3pm' }),
    }));

    const unpinned = await service.unpinMessage(roomId, { id: userId } as any);
    expect(unpinned.pinnedMessage).toBeNull();
    expect(emit).toHaveBeenCalledWith('roomPinChanged', expect.objectContaining({
      roomId,
      pinnedMessage: null,
    }));
  });

  it('filters mentions to actual room participants', async () => {
    const { service, query } = makeService();
    query.mockResolvedValue([]);
    const outsiderId = '99999999-9999-4999-8999-999999999999';
    const payload = await service.sendTextMessage(
      roomId,
      { id: userId, nickname: 'Bob' } as any,
      'Hey @Alice',
      undefined,
      [otherId, outsiderId],
    );
    expect(payload.metadata).toEqual({ mentions: [otherId] });
  });

  it('broadcasts typing events only for room members', async () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const existsBy = jest.fn().mockResolvedValue(true);
    const gateway = new ChatGateway(
      { markRoomRead: jest.fn() } as any,
      { existsBy } as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await gateway.handleTyping(
      { user: { id: userId, nickname: 'Bob' }, to } as any,
      { roomId, isTyping: true },
    );
    expect(to).toHaveBeenCalledWith(roomId);
    expect(emit).toHaveBeenCalledWith('userTyping', {
      roomId,
      userId,
      nickname: 'Bob',
      isTyping: true,
    });
  });

  it('passes callType audio in LivekitService.inviteToCall', async () => {
    const sendPushNotification = jest.fn().mockResolvedValue(true);
    const livekit = new LivekitService(
      { get: () => 'key' } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      { sendPushNotification } as any,
      { createNotification: jest.fn() } as any,
      { findUserById: async () => ({ id: otherId, fcmToken: 'fcm-123' }) } as any,
    );

    await livekit.inviteToCall(
      { id: userId, nickname: 'Bob' } as any,
      otherId,
      'call_room_1',
      'audio',
    );
    expect(sendPushNotification).toHaveBeenCalledWith(
      otherId,
      'fcm-123',
      'Voice Call Invitation',
      'Bob is inviting you to a voice call.',
      expect.objectContaining({
        type: 'video_call_invite',
        callType: 'audio',
        roomName: 'call_room_1',
      }),
    );
  });

  it('rejects non-members in pinMessage and missing messages in forwardMessage', async () => {
    const { service, participantRepo, msgRepo } = makeService();
    participantRepo.existsBy.mockResolvedValue(false);
    await expect(service.pinMessage(roomId, { id: userId } as any, msgId)).rejects.toThrow(ForbiddenException);

    participantRepo.existsBy.mockResolvedValue(true);
    msgRepo.findOne.mockResolvedValue(null);
    await expect(service.forwardMessage(targetRoomId, { id: userId } as any, roomId, msgId)).rejects.toThrow(NotFoundException);
  });
});
