import { UsersService } from './users.service';
import { Friend } from '../friends/entities/friend.entity';

function fixture(failUnlink = false) {
  const events: string[] = [];
  const manager = {
    findOne: jest.fn().mockResolvedValue({ id: 'withdrawn', email: 'demo@example.com' }),
    save: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
    query: jest.fn().mockResolvedValue({}),
    softDelete: jest.fn().mockImplementation(async () => {
      events.push('friend-tombstones');
      if (failUnlink) throw new Error('db failure');
    }),
    remove: jest.fn().mockImplementation(async () => events.push('user-delete')),
  };
  const runner = { manager, connect: jest.fn(), startTransaction: jest.fn(), commitTransaction: jest.fn(), rollbackTransaction: jest.fn(), release: jest.fn() };
  const logging = { info: jest.fn(), error: jest.fn() };
  const service = new UsersService({} as any, { create: (value: any) => value } as any, logging as any, { createQueryRunner: () => runner } as any);
  return { service, runner, manager, events };
}
describe('withdrawn account friend cleanup', () => {
  it('creates sync tombstones before deleting the original account', async () => {
    const { service, manager, runner, events } = fixture();
    await service.deleteAccount('withdrawn');
    expect(manager.softDelete).toHaveBeenCalledWith(Friend, { linkedUserId: 'withdrawn' });
    expect(events).toEqual(['friend-tombstones', 'user-delete']);
    expect(manager.query).toHaveBeenCalledWith('DELETE FROM chat_room_preferences WHERE userId=?', ['withdrawn']);
    expect(runner.commitTransaction).toHaveBeenCalled();
  });
  it('rolls back the withdrawal when friend cleanup fails', async () => {
    const { service, manager, runner } = fixture(true);
    await expect(service.deleteAccount('withdrawn')).rejects.toThrow();
    expect(manager.remove).not.toHaveBeenCalled();
    expect(runner.rollbackTransaction).toHaveBeenCalled();
    expect(runner.commitTransaction).not.toHaveBeenCalled();
  });
});

describe('getProfile social link flags', () => {
  it('returns googleLinked and appleLinked booleans without raw subjects', async () => {
    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'u1',
        email: 'u1@example.com',
        userId: 'u1',
        nickname: 'User1',
        googleSubject: 'google-sub-secret',
        appleSubject: null,
        hideNotificationPreview: false,
      }),
    };
    const userRepo = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
    const logging = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const service = new UsersService(userRepo as any, {} as any, logging as any, {} as any);

    const profile = await service.getProfile('u1');
    expect(qb.addSelect).toHaveBeenCalledWith(['user.googleSubject', 'user.appleSubject']);
    expect(profile.googleLinked).toBe(true);
    expect(profile.appleLinked).toBe(false);
    expect(profile.isPro).toBe(false);
    expect((profile as any).googleSubject).toBeUndefined();
    expect((profile as any).appleSubject).toBeUndefined();
  });

  it('computes isPro=true when proExpiresAt is in the future and updates autoTranslate', async () => {
    const future = new Date(Date.now() + 86400_000);
    const user: any = {
      id: 'u1',
      email: 'u1@example.com',
      proExpiresAt: future,
      proPlan: 'lidytalk_pro_monthly',
      proPlatform: 'apple',
      proAutoRenew: true,
      autoTranslateEnabled: false,
    };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (u) => u),
    };
    const logging = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const service = new UsersService(userRepo as any, {} as any, logging as any, {} as any);

    const updated = await service.updateAutoTranslate('u1', true);
    expect(updated.isPro).toBe(true);
    expect(updated.proPlan).toBe('lidytalk_pro_monthly');
    expect(updated.autoTranslateEnabled).toBe(true);
  });

  it('stores normalized locale on both user session and user entity', async () => {
    const user: any = { id: 'u1', email: 'u1@example.com', locale: null };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (u) => u),
    };
    const userSessionRepo = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      find: jest.fn().mockResolvedValue([
        { fcmToken: 'tok-ko', platform: 'ios', locale: 'ko', voipToken: null },
      ]),
    };
    const logging = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const service = new UsersService(
      userRepo as any,
      {} as any,
      logging as any,
      {} as any,
      userSessionRepo as any,
    );

    const updated = await service.updateLocale('u1', 'pt-BR', 'tablet');
    expect(userSessionRepo.update).toHaveBeenCalledWith(
      { userId: 'u1', deviceType: 'tablet' },
      { locale: 'pt_BR' },
    );
    expect(updated.locale).toBe('pt_BR');

    const targets = await service.getActivePushTargets('u1', null, updated.locale);
    expect(targets.fcmTargets).toEqual([
      { token: 'tok-ko', platform: 'ios', locale: 'ko' },
    ]);
  });

  it('registers verified Firebase phone number, saves normalized digits, and triggers friend linking', async () => {
    const user: any = { id: 'u1', email: 'u1@example.com', phone: null };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockImplementation(async (u) => u),
    };
    const logging = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const reconcileAndNotifyRegisteredUser = jest.fn().mockResolvedValue(1);
    const moduleRef = { get: jest.fn().mockReturnValue({ reconcileAndNotifyRegisteredUser }) };
    const service = new UsersService(
      userRepo as any,
      {} as any,
      logging as any,
      {} as any,
      undefined,
      undefined,
      moduleRef as any,
    );
    jest.spyOn(service as any, 'verifyFirebasePhoneToken').mockResolvedValue({
      phone_number: '+821012345678',
    });

    const updated = await service.registerVerifiedPhone('u1', 'firebase-id-token');
    expect(updated.phone).toBe('8201012345678');
    expect(userRepo.save).toHaveBeenCalledWith(expect.objectContaining({ phone: '8201012345678' }));
    expect(reconcileAndNotifyRegisteredUser).toHaveBeenCalledWith(user);
  });

  it('rejects verified phone registration if another user already owns the phone number', async () => {
    const user: any = { id: 'u1', email: 'u1@example.com', phone: null };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      findOne: jest.fn().mockResolvedValue({ id: 'other-user' }),
    };
    const logging = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const service = new UsersService(userRepo as any, {} as any, logging as any, {} as any);
    jest.spyOn(service as any, 'verifyFirebasePhoneToken').mockResolvedValue({
      phone_number: '+821012345678',
    });

    await expect(service.registerVerifiedPhone('u1', 'firebase-id-token')).rejects.toThrow(
      'PHONE_ALREADY_REGISTERED',
    );
  });
});
