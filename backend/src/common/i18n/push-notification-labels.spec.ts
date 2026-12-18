import { ChatRoomsService } from '../../chatrooms/chatrooms.service';
import {
  PUSH_NOTIFICATION_TEMPLATES,
  formatCallSignalPushNotification,
  formatChatInvitePushNotification,
  formatChatMessagePushNotification,
  normalizeNotificationLocale,
  resolveNotificationLocale,
} from './push-notification-labels';

describe('Push notification localization', () => {
  it('normalizes BCP-47/platform aliases and falls back safely to English', () => {
    expect(normalizeNotificationLocale('ko_KR')).toBe('ko');
    expect(normalizeNotificationLocale('pt-BR')).toBe('pt_BR');
    expect(normalizeNotificationLocale('tl_PH')).toBe('fil');
    expect(normalizeNotificationLocale('iw_IL')).toBe('he');
    expect(normalizeNotificationLocale('in_ID')).toBe('id');
    expect(normalizeNotificationLocale('nb_NO')).toBe('no');
    expect(normalizeNotificationLocale('zh-Hans-CN')).toBe('zh');
    expect(normalizeNotificationLocale('xx-UNKNOWN')).toBeNull();
    expect(resolveNotificationLocale(null)).toBe('en');
  });

  it('has complete non-empty templates for all 37 supported locales', () => {
    const locales = Object.keys(PUSH_NOTIFICATION_TEMPLATES);
    expect(locales).toHaveLength(37);
    for (const loc of locales) {
      const msg = formatChatMessagePushNotification(loc, {
        senderName: 'Alice',
        messageType: 'image',
      });
      expect(msg.title).toContain('Alice');
      expect(msg.body).toContain('Alice');

      const masked = formatChatMessagePushNotification(loc, {
        senderName: 'Alice',
        messageType: 'text',
        content: 'Secret',
        hidePreview: true,
      });
      expect(masked.title).toBe('LidyTalk');
      expect(masked.body.length).toBeGreaterThan(0);
      expect(masked.body).not.toContain('Secret');

      const invite = formatChatInvitePushNotification(loc, {
        inviterName: 'Bob',
        roomName: null,
      });
      expect(invite.title).toContain('Bob');
      expect(invite.body.length).toBeGreaterThan(0);

      const call = formatCallSignalPushNotification(loc, 'invite', {
        actorName: 'Carol',
        callType: 'video',
      });
      expect(call.title.length).toBeGreaterThan(0);
      expect(call.body).toContain('Carol');
    }
  });

  it('delivers localized chat pushes per device session locale in ChatRoomsService', async () => {
    const sender = { id: 'sender-1', nickname: 'Minji' };
    const recipient = { id: 'recipient-1', locale: 'en', fcmToken: 'tok-phone' };
    const message = {
      id: 'msg-1',
      roomId: 'room-1',
      senderId: 'sender-1',
      messageType: 'image',
      content: null,
      createdAt: new Date(),
    };
    const msgRepo = { create: jest.fn((x) => x), save: jest.fn().mockResolvedValue(message) };
    const db = {
      transaction: (cb: any) => cb({ findOneOrFail: async () => ({}), getRepository: () => msgRepo }),
      query: jest.fn().mockResolvedValue([]),
    };
    const push = { sendPushNotification: jest.fn().mockResolvedValue(true) };
    const usersService = {
      getActivePushTargets: jest.fn().mockResolvedValue({
        fcmTargets: [
          { token: 'tok-phone', platform: 'ios', locale: 'ko' },
          { token: 'tok-tablet', platform: 'android', locale: 'ja' },
        ],
        voipTokens: [],
      }),
    };
    const server = { in: () => ({ fetchSockets: async () => [] }), sockets: { sockets: new Map() } };
    const service = new ChatRoomsService(
      { update: jest.fn().mockResolvedValue({}) } as any,
      {
        findOne: jest.fn().mockResolvedValue({ id: 'p-1' }),
        find: jest.fn().mockResolvedValue([
          { userId: 'sender-1', user: sender },
          { userId: 'recipient-1', user: recipient },
        ]),
      } as any,
      msgRepo as any,
      db as any,
      usersService as any,
      { info: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      { server } as any,
      push as any,
      { countNotificationsForUser: jest.fn().mockResolvedValue({ count: 0 }), createNotification: jest.fn() } as any,
      { isUserBlocked: async () => false } as any,
    );

    await (service as any)._createAndBroadcastMessage('room-1', sender, {
      content: '',
      messageType: 'image',
    });

    expect(push.sendPushNotification).toHaveBeenNthCalledWith(
      1,
      'recipient-1',
      'tok-phone',
      'Minji님의 새 메시지',
      'Minji님이 사진을 보냈습니다.',
      expect.objectContaining({ messageType: 'image' }),
      1,
    );
    expect(push.sendPushNotification).toHaveBeenNthCalledWith(
      2,
      'recipient-1',
      'tok-tablet',
      'Minjiさんからの新しいメッセージ',
      'Minjiさんが画像を送信しました',
      expect.objectContaining({ messageType: 'image' }),
      1,
    );
  });
});
