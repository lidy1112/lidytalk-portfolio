jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));

import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { SessionEventsService } from '../common/services/session-events.service';
import { CommonModule } from '../common/common.module';
import { GLOBAL_MODULE_METADATA } from '@nestjs/common/constants';
import { ChatGateway } from '../chatrooms/chat.gateway';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { DeviceType } from './device-type';
import { UserSession } from './entities/user-session.entity';
import { JwtStrategy } from './strategies/jwt.strategy';

function createInMemorySessionRepo() {
  const store = new Map<string, UserSession>();
  const keyOf = (userId: string, deviceType: string) => `${userId}:${deviceType}`;

  return {
    store,
    async findOne(options: { where: Partial<UserSession> }): Promise<UserSession | null> {
      const { userId, deviceType, sessionTokenId } = options.where;
      for (const s of store.values()) {
        if (userId && s.userId !== userId) continue;
        if (deviceType && s.deviceType !== deviceType) continue;
        if (sessionTokenId && s.sessionTokenId !== sessionTokenId) continue;
        return s;
      }
      return null;
    },
    async find(options: { where: Partial<UserSession> }): Promise<UserSession[]> {
      const { userId, deviceType } = options.where;
      return Array.from(store.values()).filter(
        (s) => (!userId || s.userId === userId) && (!deviceType || s.deviceType === deviceType),
      );
    },
    create(partial: Partial<UserSession>): UserSession {
      return Object.assign(new UserSession(), partial);
    },
    async save(entity: UserSession): Promise<UserSession> {
      const k = keyOf(entity.userId, entity.deviceType);
      if (!entity.id) {
        entity.id = `row-${k}`;
      }
      store.set(k, entity);
      return entity;
    },
    async delete(criteria: Partial<UserSession>): Promise<void> {
      for (const [k, s] of store.entries()) {
        if (criteria.userId && s.userId !== criteria.userId) continue;
        if (criteria.deviceType && s.deviceType !== criteria.deviceType) continue;
        if (criteria.sessionTokenId && s.sessionTokenId !== criteria.sessionTokenId) continue;
        store.delete(k);
      }
    },
    async update(criteria: Partial<UserSession>, patch: Partial<UserSession>): Promise<void> {
      for (const s of store.values()) {
        if (criteria.userId && s.userId !== criteria.userId) continue;
        if (criteria.fcmToken && s.fcmToken !== criteria.fcmToken) continue;
        Object.assign(s, patch);
      }
    },
  };
}

describe('Multi-device per-category single-session enforcement', () => {
  const user: User = {
    id: 'user-1',
    email: 'multi@lidytalk.com',
    password: '',
    name: 'Tester',
    nickname: 'Tester',
    isVerified: true,
    isEmailVerified: true,
    isAdmin: false,
    failedLoginAttempts: 0,
  } as unknown as User;

  let sessionRepo: ReturnType<typeof createInMemorySessionRepo>;
  let sessionEvents: SessionEventsService;
  let jwtService: JwtService;
  let authService: AuthService;
  let jwtStrategy: JwtStrategy;
  let configService: { get: jest.Mock };

  beforeEach(async () => {
    user.password = await bcrypt.hash('secret123', 4);
    sessionRepo = createInMemorySessionRepo();
    sessionEvents = new SessionEventsService();
    jwtService = new JwtService({});
    configService = {
      get: jest.fn((key: string, fallback?: string) => {
        if (key === 'JWT_SECRET') return 'test-jwt-secret';
        if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret';
        return fallback;
      }),
    };

    const userRepository = {
      findOne: jest.fn().mockResolvedValue(user),
      findOneBy: jest.fn().mockResolvedValue(user),
      update: jest.fn().mockResolvedValue(undefined),
    };

    authService = new AuthService(
      userRepository as any,
      {} as any,
      {} as any,
      configService as any,
      {} as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } as any,
      jwtService,
      { translate: jest.fn((k: string) => k) } as any,
      sessionRepo as any,
      sessionEvents,
    );

    jwtStrategy = new JwtStrategy(
      configService as any,
      { findUserById: jest.fn().mockResolvedValue(user) } as any,
      sessionRepo as any,
    );
  });

  it('allows simultaneous logins across phone, tablet, macos, and windows', async () => {
    const phone = await authService.login({ email: user.email, password: 'secret123', deviceType: 'phone' });
    const tablet = await authService.login({ email: user.email, password: 'secret123', deviceType: 'tablet' });
    const macos = await authService.login({ email: user.email, password: 'secret123', deviceType: 'macos' });
    const windows = await authService.login({ email: user.email, password: 'secret123', deviceType: 'windows' });

    expect(sessionRepo.store.size).toBe(4);

    for (const token of [phone.accessToken, tablet.accessToken, macos.accessToken, windows.accessToken]) {
      const payload = jwtService.decode(token) as any;
      const validated = await jwtStrategy.validate(payload);
      expect(validated.id).toBe(user.id);
    }
  });

  it('revokes only the existing session of the same deviceType on duplicate login', async () => {
    const emitted: Array<{ userId: string; deviceType: string; activeSessionId: string }> = [];
    sessionEvents.onSessionReplaced.subscribe((ev) => emitted.push(ev));

    const phone1 = await authService.login({ email: user.email, password: 'secret123', deviceType: 'phone' });
    const tablet1 = await authService.login({ email: user.email, password: 'secret123', deviceType: 'tablet' });
    const macos1 = await authService.login({ email: user.email, password: 'secret123', deviceType: 'macos' });

    const phone2 = await authService.login({ email: user.email, password: 'secret123', deviceType: 'phone' });
    const phone2Payload = jwtService.decode(phone2.accessToken) as any;

    expect(sessionRepo.store.size).toBe(3);
    expect(emitted).toHaveLength(4);
    expect(emitted[emitted.length - 1]).toEqual({
      userId: user.id,
      deviceType: 'phone',
      activeSessionId: phone2Payload.sid,
    });

    // Old phone JWT and refresh token are rejected
    const phone1Payload = jwtService.decode(phone1.accessToken) as any;
    await expect(jwtStrategy.validate(phone1Payload)).rejects.toThrow(
      new UnauthorizedException('SESSION_REPLACED'),
    );
    await expect(
      authService.refreshToken(phone1.refreshToken, 'phone'),
    ).rejects.toThrow(UnauthorizedException);

    // New phone, existing tablet, and existing macos sessions remain valid
    expect((await jwtStrategy.validate(phone2Payload)).id).toBe(user.id);
    expect((await jwtStrategy.validate(jwtService.decode(tablet1.accessToken) as any)).id).toBe(user.id);
    expect((await jwtStrategy.validate(jwtService.decode(macos1.accessToken) as any)).id).toBe(user.id);

    const refreshedTablet = await authService.refreshToken(tablet1.refreshToken, 'tablet');
    expect(refreshedTablet.accessToken).toBeTruthy();
  });

  it('scopes logout to the specified deviceType without affecting other devices', async () => {
    const phone = await authService.login({ email: user.email, password: 'secret123', deviceType: 'phone' });
    const macos = await authService.login({ email: user.email, password: 'secret123', deviceType: 'macos' });

    const macPayload = jwtService.decode(macos.accessToken) as any;
    await authService.logout(user.id, 'macos', macPayload.sid);

    await expect(jwtStrategy.validate(macPayload)).rejects.toThrow(
      new UnauthorizedException('SESSION_REPLACED'),
    );
    const phonePayload = jwtService.decode(phone.accessToken) as any;
    expect((await jwtStrategy.validate(phonePayload)).id).toBe(user.id);
  });

  it('disconnects only matching stale sockets in ChatGateway.revokeDeviceSession', async () => {
    const oldPhoneSock = { data: { deviceType: 'phone', sessionId: 'sid-old' }, emit: jest.fn(), disconnect: jest.fn() };
    const newPhoneSock = { data: { deviceType: 'phone', sessionId: 'sid-new' }, emit: jest.fn(), disconnect: jest.fn() };
    const tabletSock = { data: { deviceType: 'tablet', sessionId: 'sid-tab' }, emit: jest.fn(), disconnect: jest.fn() };

    const gateway = new ChatGateway(
      {} as any,
      {} as any,
      {} as any,
      jwtService,
      {} as any,
      sessionRepo as any,
      sessionEvents,
    );
    (gateway as any).server = {
      in: jest.fn().mockReturnValue({
        fetchSockets: jest.fn().mockResolvedValue([oldPhoneSock, newPhoneSock, tabletSock]),
      }),
    };

    await gateway.revokeDeviceSession(user.id, 'phone', 'sid-new');

    expect(oldPhoneSock.emit).toHaveBeenCalledWith('sessionRevoked', {
      reason: 'DUPLICATE_DEVICE_LOGIN',
      deviceType: 'phone',
    });
    expect(oldPhoneSock.disconnect).toHaveBeenCalledWith(true);
    expect(newPhoneSock.disconnect).not.toHaveBeenCalled();
    expect(tabletSock.disconnect).not.toHaveBeenCalled();
  });

  it('wires SessionEventsService globally and wires gateway onModuleInit revocation', async () => {
    expect(Reflect.getMetadata(GLOBAL_MODULE_METADATA, CommonModule)).toBe(true);
    const oldSock = { data: { deviceType: 'phone', sessionId: 'sid-old' }, emit: jest.fn(), disconnect: jest.fn() };
    const gateway = new ChatGateway(
      {} as any,
      {} as any,
      {} as any,
      jwtService,
      {} as any,
      sessionRepo as any,
      sessionEvents,
    );
    (gateway as any).server = {
      in: jest.fn().mockReturnValue({
        fetchSockets: jest.fn().mockResolvedValue([oldSock]),
      }),
    };
    gateway.onModuleInit();

    sessionEvents.notifySessionReplaced({
      userId: user.id,
      deviceType: 'phone',
      activeSessionId: 'sid-new',
    });
    await new Promise((r) => setTimeout(r, 10));

    expect(oldSock.emit).toHaveBeenCalledWith('sessionRevoked', {
      reason: 'DUPLICATE_DEVICE_LOGIN',
      deviceType: 'phone',
    });
    expect(oldSock.disconnect).toHaveBeenCalledWith(true);
    expect(UserSession).toBeDefined();
    gateway.onModuleDestroy();
  });

  it('clears user.fcmToken on phone logout and when replacing an existing phone session', async () => {
    const first = await (authService as any).issueSessionTokens(user, 'phone');
    const second = await (authService as any).issueSessionTokens(user, 'phone');

    expect((authService as any).userRepository.update).toHaveBeenCalledWith(user.id, {
      fcmToken: null,
    });
    const decodedFirst: any = jwtService.decode(first.accessToken);
    const decodedSecond: any = jwtService.decode(second.accessToken);
    expect(decodedFirst.sid).not.toBe(decodedSecond.sid);

    (authService as any).userRepository.update.mockClear();
    await authService.logout(user.id, 'phone', decodedSecond.sid);

    const remainingPhoneSession = await sessionRepo.findOne({
      where: { userId: user.id, deviceType: 'phone' },
    });
    expect(remainingPhoneSession).toBeNull();
    expect((authService as any).userRepository.update).toHaveBeenCalledWith(user.id, {
      fcmToken: null,
    });
  });

  it('leaves socket rooms cleanly via handleLeaveRoom for object and string payloads', async () => {
    const gateway = new ChatGateway(
      {} as any,
      {} as any,
      {} as any,
      jwtService,
      {} as any,
      sessionRepo as any,
      sessionEvents,
    );
    const mockClient = {
      id: 'sock-1',
      user: { id: user.id },
      leave: jest.fn().mockResolvedValue(undefined),
    } as any;

    await gateway.handleLeaveRoom(mockClient, { roomId: 'room-obj' });
    await gateway.handleLeaveRoom(mockClient, 'room-str');
    await gateway.handleLeaveRoom(mockClient, {} as any);

    expect(mockClient.leave).toHaveBeenNthCalledWith(1, 'room-obj');
    expect(mockClient.leave).toHaveBeenNthCalledWith(2, 'room-str');
    expect(mockClient.leave).toHaveBeenCalledTimes(2);
  });
});
