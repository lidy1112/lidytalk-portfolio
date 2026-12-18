import { ChatRoomsService } from '../chatrooms/chatrooms.service';
describe('Muted conversation delivery', () => {
  for (const muted of [true, false])
    it(`${muted ? 'muted' : 'unmuted'} rooms preserve messages and unread records`, async () => {
      const sender = { id: 'sender', nickname: 'Sender' },
        recipient = { id: 'recipient', fcmToken: 'test-token' };
      const participants = {
        findOne: jest.fn().mockResolvedValue({ id: 'participant' }),
        find: jest.fn().mockResolvedValue([
          { userId: 'sender', user: sender },
          { userId: 'recipient', user: recipient },
        ]),
      };
      const message = {
        id: 'message',
        roomId: 'room',
        senderId: 'sender',
        messageType: 'text',
        content: 'hello',
        createdAt: new Date(),
      };
      const messageRepo = {
        create: jest.fn((x) => x),
        save: jest.fn().mockResolvedValue(message),
      };
      const db = {
        transaction: cb => cb({findOneOrFail: async () => ({}), getRepository: () => messageRepo}),
        query: jest
          .fn()
          .mockResolvedValue(muted ? [{ userId: 'recipient' }] : []),
      };
      const notifications = {
        createNotification: jest.fn().mockResolvedValue({}),
        countNotificationsForUser: jest.fn().mockResolvedValue({ count: 0 }),
      };
      const push = { sendPushNotification: jest.fn().mockResolvedValue(true) };
      const log = {
        info: jest.fn(),
        debug: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
      };
      const server = {
        in: () => ({ fetchSockets: async () => [] }),
        sockets: { sockets: new Map() },
      };
      const service = new ChatRoomsService(
        { update: jest.fn().mockResolvedValue({}) } as any,
        participants as any,
        messageRepo as any,
        db as any,
        {} as any,
        log as any,
        { server } as any,
        push as any,
        notifications as any,
        { isUserBlocked: async () => false } as any,
      );
      const result = await (service as any)._createAndBroadcastMessage(
        'room',
        sender,
        { content: 'hello', messageType: 'text' },
      );
      expect(result.id).toBe('message');
      expect(messageRepo.save).toHaveBeenCalled();
      if (muted) {
        expect(push.sendPushNotification).not.toHaveBeenCalled();
        expect(notifications.createNotification).toHaveBeenCalledWith(
          'recipient',
          expect.any(String),
          'hello',
          expect.objectContaining({ roomId: 'room' }),
        );
      } else expect(push.sendPushNotification).toHaveBeenCalled();
    });
});
