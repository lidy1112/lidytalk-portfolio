import { plainToInstance } from 'class-transformer';
import {
  getPhoneLookupCandidates,
  normalizePhoneNumber,
} from '../common/utils/phone-number.util';
import { FriendResponseDto } from './dto/friend-response.dto';
import { FriendsService } from './friends.service';

describe('Phone normalization and FriendsService auto-linking', () => {
  it('normalizes 010, 8210, and 82010 Korean mobile formats consistently', () => {
    expect(normalizePhoneNumber('010-4268-1380')).toBe('8201042681380');
    expect(normalizePhoneNumber('+82 10-4268-1380')).toBe('8201042681380');
    expect(normalizePhoneNumber('8201042681380')).toBe('8201042681380');

    expect(getPhoneLookupCandidates('01042681380')).toEqual(
      expect.arrayContaining(['8201042681380', '821042681380', '01042681380']),
    );
  });

  it('reconciles previously unlinked friends when loading friends list', async () => {
    const savedBatches: any[] = [];
    const qb: any = {
      withDeleted: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const friendsRepo: any = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'friend-leedw',
          userId: 'owner-1',
          name: 'leedw',
          phones: ['+82 10-4268-1380'],
          linkedUserId: null,
        },
        {
          id: 'friend-self',
          userId: 'owner-1',
          name: 'Me',
          phones: ['010-2371-1380'],
          linkedUserId: null,
        },
      ]),
      save: jest.fn().mockImplementation(async (rows) => {
        savedBatches.push(rows);
        return rows;
      }),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    const usersService: any = {
      findUsersByPhoneNumbers: jest.fn().mockResolvedValue([
        { id: 'leedw-uuid', phone: '8201042681380' },
        { id: 'owner-1', phone: '8201023711380' },
      ]),
    };
    const loggingService: any = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    const service = new FriendsService(friendsRepo, usersService, loggingService);
    await service.getFriends({ id: 'owner-1' } as any);

    expect(savedBatches).toHaveLength(1);
    expect(savedBatches[0]).toHaveLength(1);
    expect(savedBatches[0][0]).toEqual(
      expect.objectContaining({
        id: 'friend-leedw',
        linkedUserId: 'leedw-uuid',
      }),
    );
  });

  it('links an existing unlinked friend entry during addFriends contact resync', async () => {
    const friendsRepo: any = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'friend-leedw',
          name: 'leedw',
          phones: ['01042681380'],
          linkedUserId: null,
        },
      ]),
      create: jest.fn((d) => d),
      save: jest.fn().mockImplementation(async (rows) => rows),
    };
    const usersService: any = {
      findUsersByPhoneNumbers: jest.fn().mockResolvedValue([
        { id: 'leedw-uuid', phone: '8201042681380' },
      ]),
    };
    const loggingService: any = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    const service = new FriendsService(friendsRepo, usersService, loggingService);
    const res = await service.addFriends(
      [{ name: 'leedw', phones: ['8201042681380'] }],
      { id: 'owner-1', phone: '8201023711380' } as any,
    );

    expect(res).toHaveLength(1);
    expect(res[0]).toEqual(
      expect.objectContaining({
        id: 'friend-leedw',
        linkedUserId: 'leedw-uuid',
      }),
    );
  });

  it('orders registered friends above unregistered contacts in getFriends', async () => {
    const qb: any = {
      withDeleted: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        { id: 'u-1', name: 'Aaron Unregistered', linkedUserId: null, isFavorite: false },
        { id: 'r-2', name: 'Zoe', linkedUserId: 'user-zoe', linkedUser: { nickname: 'Zoe' }, isFavorite: false },
        { id: 'r-1', name: 'Ben', linkedUserId: 'user-ben', linkedUser: { nickname: 'Ben' }, isFavorite: true },
      ]),
    };
    const friendsRepo: any = {
      find: jest.fn().mockResolvedValue([]),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    const usersService: any = { findUsersByPhoneNumbers: jest.fn().mockResolvedValue([]) };
    const loggingService: any = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    const service = new FriendsService(friendsRepo, usersService, loggingService);
    const ordered = await service.getFriends({ id: 'owner-1' } as any);

    expect(ordered.map((f) => f.id)).toEqual(['r-1', 'r-2', 'u-1']);
  });

  it('links unlinked contacts and emits friendJoined when matching phone registers', async () => {
    const emitToUser = jest.fn();
    const friendsRepo: any = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'friend-1',
          userId: 'owner-1',
          name: 'Kim Minji',
          phones: ['010-1234-5678'],
          linkedUserId: null,
        },
        {
          id: 'friend-self',
          userId: 'new-user-1',
          name: 'Self',
          phones: ['010-1234-5678'],
          linkedUserId: null,
        },
      ]),
      save: jest.fn().mockImplementation(async (rows) => rows),
    };
    const usersService: any = {};
    const loggingService: any = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const moduleRef: any = { get: jest.fn().mockReturnValue({ emitToUser }) };

    const service = new FriendsService(friendsRepo, usersService, loggingService, moduleRef);
    const linkedCount = await service.reconcileAndNotifyRegisteredUser({
      id: 'new-user-1',
      phone: '+82 10-1234-5678',
      userId: 'minji99',
      nickname: 'Minji',
      profileImageUrl: '/avatars/m.png',
      statusMessage: 'Hi!',
    } as any);

    expect(linkedCount).toBe(1);
    expect(friendsRepo.save).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'friend-1',
        linkedUserId: 'new-user-1',
      }),
    ]);
    expect(emitToUser).toHaveBeenCalledTimes(1);
    expect(emitToUser).toHaveBeenCalledWith(
      'owner-1',
      'friendJoined',
      expect.objectContaining({
        friendId: 'friend-1',
        name: 'Kim Minji',
        linkedUserId: 'new-user-1',
        linkedUser: expect.objectContaining({
          id: 'new-user-1',
          nickname: 'Minji',
        }),
      }),
    );
  });

  it('preserves isFavorite when serializing FriendResponseDto with excludeExtraneousValues', () => {
    const dto = plainToInstance(
      FriendResponseDto,
      {
        id: 'f-1',
        name: 'Alice',
        phones: ['01012345678'],
        isBlocked: false,
        isFavorite: true,
        linkedUserId: 'u-alice',
      },
      { excludeExtraneousValues: true },
    );

    expect(dto.isFavorite).toBe(true);
    expect(dto.isBlocked).toBe(false);
  });

  it('truncates oversized contact names to 50 chars and deduplicates normalized phones in addFriends', async () => {
    const created: any[] = [];
    const friendsRepo: any = {
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((d) => {
        created.push(d);
        return d;
      }),
      save: jest.fn().mockImplementation(async (rows) => rows),
    };
    const usersService: any = {
      findUsersByPhoneNumbers: jest.fn().mockResolvedValue([]),
    };
    const loggingService: any = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    const longName = 'A'.repeat(65);
    const service = new FriendsService(friendsRepo, usersService, loggingService);
    const res = await service.addFriends(
      [
        { name: longName, phones: ['010-5555-6666'] },
        { name: 'Duplicate Contact', phones: ['+82 10-5555-6666'] },
      ],
      { id: 'owner-1', phone: '8201023711380' } as any,
    );

    expect(res).toHaveLength(1);
    expect(created).toHaveLength(1);
    expect(created[0].name).toHaveLength(50);
  });

  it('triggers mutual referral reward when a pending phone friend registers', async () => {
    const emitToUser = jest.fn();
    const friendsRepo: any = {
      find: jest.fn().mockResolvedValue([
        {
          id: 'f-earlier',
          userId: 'owner-earlier',
          name: 'New Friend',
          phones: ['010-9876-5432'],
          linkedUserId: null,
          createdAt: new Date('2026-12-10T00:00:00Z'),
        },
        {
          id: 'f-later',
          userId: 'owner-later',
          name: 'Same Friend',
          phones: ['010-9876-5432'],
          linkedUserId: null,
          createdAt: new Date('2026-12-15T00:00:00Z'),
        },
      ]),
      save: jest.fn().mockImplementation(async (rows) => rows),
    };
    const grantReferralReward = jest.fn().mockResolvedValue({
      granted: true,
      inviterUserId: 'owner-earlier',
      inviteeUserId: 'joined-1',
      grantedDays: 30,
    });
    const service = new FriendsService(
      friendsRepo,
      {} as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      { get: jest.fn().mockReturnValue({ emitToUser }) } as any,
      { grantReferralReward } as any,
    );

    await service.reconcileAndNotifyRegisteredUser({
      id: 'joined-1',
      phone: '+82 10-9876-5432',
      nickname: 'Joined',
      createdAt: new Date(),
    } as any);

    expect(grantReferralReward).toHaveBeenCalledWith(
      expect.objectContaining({
        inviterUserId: 'owner-earlier',
        source: 'pending_phone',
      }),
    );
    expect(emitToUser).toHaveBeenCalledWith(
      'owner-earlier',
      'friendJoined',
      expect.objectContaining({ referralRewardGranted: true, rewardDays: 30 }),
    );
    expect(emitToUser).toHaveBeenCalledWith(
      'owner-later',
      'friendJoined',
      expect.objectContaining({ referralRewardGranted: false, rewardDays: 0 }),
    );
  });
});
