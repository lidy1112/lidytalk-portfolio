import { LivekitService } from './livekit.service';

describe('LivekitService call push routing and Socket.IO signaling', () => {
  function createHarness({ voipConfigured = true } = {}) {
    const configService = { get: jest.fn(() => 'test-secret') } as any;
    const loggingService = { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any;
    const fcmService = {
      isVoipConfigured: jest.fn(() => voipConfigured),
      sendVoipPushNotification: jest.fn().mockResolvedValue(true),
      sendDataPushNotification: jest.fn().mockResolvedValue(true),
      sendPushNotification: jest.fn().mockResolvedValue(true),
    } as any;
    const notificationsService = { createNotification: jest.fn().mockResolvedValue(undefined) } as any;
    const usersService = {
      findUserById: jest.fn(async (id: string) => ({ id, nickname: `nick-${id}`, fcmToken: null })),
      getActivePushTargets: jest.fn().mockResolvedValue({
        fcmTargets: [
          { token: 'and-tok', platform: 'android' },
          { token: 'ios-tok', platform: 'ios' },
          { token: 'legacy-tok', platform: null },
        ],
        voipTokens: ['deadbeef1234'],
      }),
    } as any;
    const chatGateway = { emitToUser: jest.fn() } as any;

    const service = new LivekitService(
      configService,
      loggingService,
      fcmService,
      notificationsService,
      usersService,
      undefined,
      undefined,
      undefined,
      chatGateway,
    );
    return { service, fcmService, chatGateway };
  }

  it('routes Android invites via data-only FCM, iOS via PushKit VoIP, and emits Socket.IO event', async () => {
    const { service, fcmService, chatGateway } = createHarness({ voipConfigured: true });
    await service.inviteToCall({ id: 'caller-1', nickname: 'Alice' } as any, 'callee-2', 'call_room_1', 'audio');

    expect(chatGateway.emitToUser).toHaveBeenCalledWith(
      'callee-2',
      'video_call_invite',
      expect.objectContaining({ type: 'video_call_invite', callType: 'audio', roomName: 'call_room_1' }),
    );
    expect(fcmService.sendVoipPushNotification).toHaveBeenCalledWith(
      'callee-2',
      'deadbeef1234',
      expect.objectContaining({ type: 'video_call_invite', roomName: 'call_room_1' }),
    );
    expect(fcmService.sendDataPushNotification).toHaveBeenCalledTimes(1);
    expect(fcmService.sendDataPushNotification).toHaveBeenCalledWith(
      'callee-2',
      'and-tok',
      expect.objectContaining({ type: 'video_call_invite', callType: 'audio' }),
      { ttlMs: 35_000 },
    );
    // iOS alert skipped because VoIP push succeeded, legacy null platform kept as fallback
    expect(fcmService.sendPushNotification).toHaveBeenCalledTimes(1);
    expect(fcmService.sendPushNotification).toHaveBeenCalledWith(
      'callee-2',
      'legacy-tok',
      'Voice Call Invitation',
      expect.any(String),
      expect.objectContaining({ type: 'video_call_invite', callType: 'audio' }),
    );
  });

  it('notifies peer with video_call_end over Socket.IO and data-only FCM when caller cancels unanswered call', async () => {
    const { service, fcmService, chatGateway } = createHarness({ voipConfigured: false });
    await service.inviteToCall({ id: 'caller-1', nickname: 'Alice' } as any, 'callee-2', 'call_caller-1_callee-2', 'video');
    jest.clearAllMocks();

    jest.spyOn(service as any, 'stopRoomEgress').mockResolvedValue([]);
    await service.endCall({ id: 'caller-1' } as any, 'call_caller-1_callee-2');

    expect(chatGateway.emitToUser).toHaveBeenCalledWith(
      'callee-2',
      'video_call_end',
      expect.objectContaining({ type: 'video_call_end', roomName: 'call_caller-1_callee-2' }),
    );
    expect(fcmService.sendDataPushNotification).toHaveBeenCalledWith(
      'callee-2',
      'and-tok',
      expect.objectContaining({ type: 'video_call_end' }),
      { ttlMs: 15_000 },
    );
  });
});
