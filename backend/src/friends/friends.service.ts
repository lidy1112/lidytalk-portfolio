import {
  Injectable,
  Inject,
  Optional,
  forwardRef,
  NotFoundException,
  BadRequestException, // Add BadRequestException
  ConflictException, // Add ConflictException
  InternalServerErrorException, // Add InternalServerErrorException
} from '@nestjs/common'; // Import NotFoundException
import { ModuleRef } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets, IsNull } from 'typeorm';
import { Friend } from './entities/friend.entity';
import { AddFriendDto } from './dto/add-friend.dto';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service'; // Import UsersService
import { normalizePhoneNumber } from '../common/utils/phone-number.util'; // Import the utility function
import { LoggingService } from '../logging/logging.service'; // Import LoggingService
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import type { ChatGateway } from '../chatrooms/chat.gateway';

@Injectable()
export class FriendsService {
  constructor(
    @InjectRepository(Friend)
    private friendsRepository: Repository<Friend>,
    // Inject UsersService using forwardRef to handle circular dependency
    @Inject(forwardRef(() => UsersService))
    private usersService: UsersService,
    private readonly loggingService: LoggingService, // Inject LoggingService
    @Optional()
    private readonly moduleRef?: ModuleRef,
    @Optional()
    private readonly subscriptionsService?: SubscriptionsService,
  ) {}

  private readonly logSource = 'FriendsService'; // Define log source

  private async buildNormalizedPhoneToUserIdMap(
    phones: Iterable<string>,
  ): Promise<Map<string, string>> {
    const uniquePhones = Array.from(new Set(phones)).filter(Boolean);
    const linkedUsersMap = new Map<string, string>();
    if (uniquePhones.length === 0) {
      return linkedUsersMap;
    }

    if (typeof this.usersService.findUsersByPhoneNumbers === 'function') {
      const users = await this.usersService.findUsersByPhoneNumbers(uniquePhones);
      for (const foundUser of users) {
        const normalizedKey = normalizePhoneNumber(foundUser.phone);
        if (normalizedKey && !linkedUsersMap.has(normalizedKey)) {
          linkedUsersMap.set(normalizedKey, foundUser.id);
        }
      }
      return linkedUsersMap;
    }

    for (const phone of uniquePhones) {
      const foundUser = await this.usersService.findUserByPhoneNumber(phone);
      if (foundUser) {
        const normalizedKey = normalizePhoneNumber(phone);
        if (normalizedKey && !linkedUsersMap.has(normalizedKey)) {
          linkedUsersMap.set(normalizedKey, foundUser.id);
        }
      }
    }
    return linkedUsersMap;
  }

  private resolveMatchedUserId(
    phones: string[] | undefined,
    linkedUsersMap: Map<string, string>,
    ownerUserId: string,
  ): string | undefined {
    if (!phones || phones.length === 0) {
      return undefined;
    }
    for (const phone of phones) {
      const normalizedPhone = normalizePhoneNumber(phone);
      const matchedId = normalizedPhone ? linkedUsersMap.get(normalizedPhone) : undefined;
      if (matchedId && matchedId !== ownerUserId) {
        return matchedId;
      }
    }
    return undefined;
  }

  private filterUserOwnPhones(
    phones: string[] | undefined,
    userNormalizedPhone: string | null,
  ): string[] {
    const filtered: string[] = [];
    if (!phones) {
      return filtered;
    }
    for (const phone of phones) {
      const normalizedDtoPhone = normalizePhoneNumber(phone);
      if (!userNormalizedPhone || normalizedDtoPhone !== userNormalizedPhone) {
        filtered.push(phone);
      }
    }
    return filtered;
  }

  async reconcileUnlinkedFriendsForOwner(ownerUserId: string): Promise<number> {
    const unlinkedFriends = await this.friendsRepository.find({
      where: {
        userId: ownerUserId,
        linkedUserId: IsNull(),
      },
    });
    if (unlinkedFriends.length === 0) {
      return 0;
    }

    const phonesToCheck: string[] = [];
    for (const friend of unlinkedFriends) {
      if (Array.isArray(friend.phones)) {
        phonesToCheck.push(...friend.phones);
      }
    }
    const linkedUsersMap = await this.buildNormalizedPhoneToUserIdMap(phonesToCheck);
    if (linkedUsersMap.size === 0) {
      return 0;
    }

    const friendsToUpdate: Friend[] = [];
    const now = new Date();
    for (const friend of unlinkedFriends) {
      const matchedId = this.resolveMatchedUserId(friend.phones, linkedUsersMap, ownerUserId);
      if (matchedId) {
        friend.linkedUserId = matchedId;
        friend.updatedAt = now;
        friendsToUpdate.push(friend);
      }
    }
    if (friendsToUpdate.length === 0) {
      return 0;
    }

    await this.friendsRepository.save(friendsToUpdate);
    return friendsToUpdate.length;
  }

  private getChatGateway(): ChatGateway | undefined {
    try {
      // Lazy-load ChatGateway constructor to avoid CJS circular dependency with WsJwtAuthGuard -> UsersService.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ChatGateway: ChatGatewayClass } = require('../chatrooms/chat.gateway') as {
        ChatGateway: typeof ChatGateway;
      };
      return this.moduleRef?.get(ChatGatewayClass, { strict: false });
    } catch {
      return undefined;
    }
  }

  /**
   * Links any unlinked phone contacts pointing at a newly registered user
   * and notifies those owners in real time over WebSocket.
   */
  async reconcileAndNotifyRegisteredUser(registeredUser: User): Promise<number> {
    const normalizedPhone = normalizePhoneNumber(registeredUser.phone);
    if (!normalizedPhone) {
      return 0;
    }

    const unlinkedFriends = await this.friendsRepository.find({
      where: { linkedUserId: IsNull() },
    });
    if (unlinkedFriends.length === 0) {
      return 0;
    }

    const phoneMap = new Map<string, string>([[normalizedPhone, registeredUser.id]]);
    const now = new Date();
    const friendsToUpdate: Friend[] = [];

    for (const friend of unlinkedFriends) {
      const matchedId = this.resolveMatchedUserId(friend.phones, phoneMap, friend.userId);
      if (matchedId) {
        friend.linkedUserId = matchedId;
        friend.updatedAt = now;
        friendsToUpdate.push(friend);
      }
    }

    if (friendsToUpdate.length === 0) {
      return 0;
    }

    // Grant mutual 1-month Pro reward to the earliest eligible inviter who added
    // this phone number before registration (if not already rewarded via invite link).
    friendsToUpdate.sort(
      (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0),
    );
    let rewardedInviterId: string | undefined;
    if (this.subscriptionsService) {
      const regCreatedMs = registeredUser.createdAt?.getTime();
      const isRecentAccount =
        typeof regCreatedMs === 'number' && !Number.isNaN(regCreatedMs)
          ? Date.now() - regCreatedMs <= 24 * 60 * 60 * 1000
          : true;
      const eligibleInviter = friendsToUpdate.find((friend) => {
        if (isRecentAccount) return true;
        const friendCreatedMs = friend.createdAt?.getTime();
        return (
          typeof friendCreatedMs === 'number' &&
          typeof regCreatedMs === 'number' &&
          friendCreatedMs <= regCreatedMs
        );
      });
      if (eligibleInviter) {
        try {
          const reward = await this.subscriptionsService.grantReferralReward({
            inviterUserId: eligibleInviter.userId,
            inviteeUser: registeredUser,
            source: 'pending_phone',
          });
          if (reward.granted) {
            rewardedInviterId = reward.inviterUserId;
          }
        } catch (err: unknown) {
          this.loggingService.warn(
            'Failed granting pending-phone referral reward',
            {
              registeredUserId: registeredUser.id,
              error: err instanceof Error ? err.message : String(err),
            },
            this.logSource,
          );
        }
      }
    }

    await this.friendsRepository.save(friendsToUpdate);
    const chatGateway = this.getChatGateway();
    for (const friend of friendsToUpdate) {
      chatGateway?.emitToUser(friend.userId, 'friendJoined', {
        friendId: friend.id,
        name: friend.name,
        linkedUserId: registeredUser.id,
        referralRewardGranted: rewardedInviterId === friend.userId,
        rewardDays: rewardedInviterId === friend.userId ? 30 : 0,
        linkedUser: {
          id: registeredUser.id,
          userId: registeredUser.userId,
          nickname: registeredUser.nickname,
          profileImageUrl: registeredUser.profileImageUrl,
          statusMessage: registeredUser.statusMessage,
        },
      });
    }

    this.loggingService.info(
      'Reconciled and notified owners of newly registered friend',
      { registeredUserId: registeredUser.id, linkedCount: friendsToUpdate.length },
      this.logSource,
    );
    return friendsToUpdate.length;
  }

  async addFriends(
    addFriendDtos: AddFriendDto[],
    user: User,
  ): Promise<Friend[]> {
    const friendsDataToCreate: Partial<Friend>[] = [];
    const existingFriendsToRelink: Friend[] = [];
    const phonesToCheck = new Set<string>();

    const userNormalizedPhone = user.phone ? normalizePhoneNumber(user.phone) : null;

    const existingFriends = await this.friendsRepository.find({
      where: { userId: user.id },
      select: ['id', 'name', 'phones', 'linkedUserId'],
    });
    const existingByName = new Map<string, Friend>();
    const existingByPhone = new Map<string, Friend>();
    for (const friend of existingFriends) {
      existingByName.set(friend.name, friend);
      for (const phone of friend.phones ?? []) {
        const normalized = normalizePhoneNumber(phone);
        if (normalized && !existingByPhone.has(normalized)) {
          existingByPhone.set(normalized, friend);
        }
      }
    }

    for (const dto of addFriendDtos) {
      const normalizedName = (dto.name || '').trim().slice(0, 50) || 'Contact';
      const filteredPhones = this.filterUserOwnPhones(dto.phones, userNormalizedPhone);
      if (filteredPhones.length === 0 && dto.phones && dto.phones.length > 0) {
        this.loggingService.info(
          'Skipping friend DTO as it only contained user\'s own number(s)',
          { userId: user.id, friendName: normalizedName },
          this.logSource,
        );
        continue;
      }

      let existing: Friend | undefined;
      for (const phone of filteredPhones) {
        const normalized = normalizePhoneNumber(phone);
        if (normalized && existingByPhone.has(normalized)) {
          existing = existingByPhone.get(normalized);
          break;
        }
      }
      existing ??= existingByName.get(normalizedName);

      if (existing) {
        if (!existing.linkedUserId) {
          const mergedPhones = Array.from(
            new Set([...(existing.phones ?? []), ...filteredPhones]),
          );
          existing.phones = mergedPhones;
          mergedPhones.forEach((p) => phonesToCheck.add(p));
          if (!existingFriendsToRelink.includes(existing)) {
            existingFriendsToRelink.push(existing);
          }
        }
        continue;
      }

      const newFriendData: Partial<Friend> = {
        name: normalizedName,
        phones: filteredPhones,
        userId: user.id,
        linkedUserId: undefined,
      };
      friendsDataToCreate.push(newFriendData);
      existingByName.set(normalizedName, newFriendData as Friend);
      for (const phone of filteredPhones) {
        const normalized = normalizePhoneNumber(phone);
        if (normalized) {
          existingByPhone.set(normalized, newFriendData as Friend);
        }
      }

      dto.phones?.forEach((phone) => phonesToCheck.add(phone));
    }

    const linkedUsersMap = await this.buildNormalizedPhoneToUserIdMap(phonesToCheck);

    const updatedExistingFriends: Friend[] = [];
    for (const friend of existingFriendsToRelink) {
      const matchedId = this.resolveMatchedUserId(friend.phones, linkedUsersMap, user.id);
      if (matchedId) {
        friend.linkedUserId = matchedId;
        friend.updatedAt = new Date();
        updatedExistingFriends.push(friend);
      }
    }

    for (const friendData of friendsDataToCreate) {
      friendData.linkedUserId = this.resolveMatchedUserId(
        friendData.phones,
        linkedUsersMap,
        user.id,
      );
    }

    const savedResults: Friend[] = [];
    if (updatedExistingFriends.length > 0) {
      savedResults.push(...(await this.friendsRepository.save(updatedExistingFriends)));
    }
    if (friendsDataToCreate.length > 0) {
      const friendEntities = friendsDataToCreate.map(
        (data) => this.friendsRepository.create(data),
      );
      savedResults.push(...(await this.friendsRepository.save(friendEntities)));
    }
    return savedResults;
  }

  async getFriends(user: User, updatedSince?: string): Promise<Friend[]> {
    await this.reconcileUnlinkedFriendsForOwner(user.id);

    // Find all friends belonging to the current user and load the linkedUser relation
    const query = this.friendsRepository.createQueryBuilder('friend')
      .withDeleted() // Move withDeleted here for consistency
      .leftJoinAndSelect('friend.linkedUser', 'linkedUser')
      .where('friend.userId = :userId', { userId: user.id });

    if (updatedSince && updatedSince !== 'null' && updatedSince !== 'undefined' && updatedSince.trim() !== '') {
      // Use raw SQL comparison to ensure the database handles the ISO string correctly
      // MySQL's datetime(6) needs precise comparison.
      query.andWhere('(friend.updatedAt > :updatedSince OR friend.deletedAt > :updatedSince OR linkedUser.updatedAt > :updatedSince)', { updatedSince });
    } else {
        // If no updatedSince, we only want non-deleted friends
        query.andWhere('friend.deletedAt IS NULL');
    }

    const friends = await query.orderBy('friend.createdAt', 'ASC').getMany();

    // Order favorites first, registered users before unregistered contacts, then alphabetically.
    return friends.sort((a, b) => {
      if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) {
        return a.isFavorite ? -1 : 1;
      }
      const aRegistered = Boolean(a.linkedUserId);
      const bRegistered = Boolean(b.linkedUserId);
      if (aRegistered !== bRegistered) {
        return aRegistered ? -1 : 1;
      }
      const nameA = (a.linkedUser?.nickname || a.name || '').toLowerCase();
      const nameB = (b.linkedUser?.nickname || b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }

  // 즐겨찾기 상태 업데이트 메서드
  async updateFavoriteStatus(
    userId: string,
    friendId: string,
    isFavorite: boolean,
  ): Promise<Friend> {
    const friend = await this.friendsRepository.findOne({
      where: { id: friendId, userId: userId },
    });

    if (!friend) {
      throw new NotFoundException('Friend not found.');
    }

    friend.isFavorite = isFavorite;
    await this.friendsRepository.save(friend);

    // Load the full friend object information including the linked user
    if (friend.linkedUserId) {
      const friendWithLinkedUser = await this.friendsRepository.findOne({
        where: { id: friend.id },
        relations: { linkedUser: true },
      });
      return friendWithLinkedUser || friend;
    }

    return friend;
  }

// Method to get the list of favorite friends
  async getFavoriteFriends(userId: string): Promise<Friend[]> {
    return this.friendsRepository.find({
      where: {
        userId: userId,
        isFavorite: true,
      },
      relations: {
        linkedUser: true,
      },
      order: {
        name: 'ASC',
      },
    });
  }


  // TODO: Implement findFriendsByPhoneNumber for recommendation feature
  async findFriendsByPhoneNumber(phoneNumber: string): Promise<Friend[]> {
    // This needs careful implementation: search the 'phones' JSON array column.
    // This might be inefficient depending on the database.
    // Consider alternative data structures or search strategies if performance is critical.
    const normalizedPhone = normalizePhoneNumber(phoneNumber);
    if (!normalizedPhone) return [];

    // Example using JSON_CONTAINS (MySQL/MariaDB specific - requires DB support):
    // return this.friendsRepository.createQueryBuilder("friend")
    //   .where("JSON_CONTAINS(friend.phones, :phone)", { phone: JSON.stringify(normalizedPhone) }) // Search using normalized? Or original? Decide storage strategy. Assuming original stored.
    //   .getMany();

    // Simple (potentially inefficient) find and filter:
    // This assumes original phone numbers are stored in friend.phones
    const allFriends = await this.friendsRepository.find(); // Inefficient for large datasets
    return allFriends.filter((friend) =>
      friend.phones.some(p => normalizePhoneNumber(p) === normalizedPhone) // Normalize stored numbers for comparison
    );
  }

  async deleteFriend(friendId: string, userId: string): Promise<void> {
    this.loggingService.info('Attempting to delete friend', { friendId, userId }, this.logSource);

    const deleteResult = await this.friendsRepository.softDelete({ id: friendId, userId: userId });

    if (deleteResult.affected === 0) {
      this.loggingService.warn('Friend not found or user mismatch for deletion', { friendId, userId }, this.logSource);
      // Consider throwing NotFoundException if the friend simply doesn't exist,
      // or ForbiddenException if it exists but belongs to another user.
      // For simplicity, NotFoundException covers both cases here.
      throw new NotFoundException(`Friend with ID ${friendId} not found or does not belong to user ${userId}.`);
    }

    this.loggingService.info('Friend deleted successfully', { friendId, userId }, this.logSource);
  }

  async updateBlockStatus(friendId: string, isBlocked: boolean, userId: string): Promise<Friend> {
    this.loggingService.info('Attempting to update friend block status', { friendId, isBlocked, userId }, this.logSource);

    const friend = await this.friendsRepository.findOne({ where: { id: friendId, userId: userId } });

    if (!friend) {
      this.loggingService.warn('Friend not found or user mismatch for block status update', { friendId, userId }, this.logSource);
      throw new NotFoundException(`Friend with ID ${friendId} not found or does not belong to user ${userId}.`);
    }

    friend.isBlocked = isBlocked;

    try {
      await this.friendsRepository.save(friend);
      this.loggingService.info('Friend block status updated successfully', { friendId, isBlocked, userId }, this.logSource);
      if (friend.linkedUserId) {
        const reloaded = await this.friendsRepository.findOne({
          where: { id: friend.id },
          relations: { linkedUser: true },
        });
        return reloaded || friend;
      }
      return friend; // Return the updated friend entity
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error('Error saving friend after block status update', { friendId, userId, error: errorMessage }, this.logSource);
      throw new InternalServerErrorException('Failed to update friend block status.'); // Use specific exception
    }
  }

  // Method to add a friend by their User ID
  // Check if a user has blocked another user
  async isUserBlocked(userId: string, blockedUserId: string): Promise<boolean> {
    this.loggingService.info('Checking if user has blocked another user', { userId, blockedUserId }, this.logSource);

    const hasBlock = await this.friendsRepository.existsBy({
      userId,
      linkedUserId: blockedUserId,
      isBlocked: true,
    });

    this.loggingService.info('User block check completed', { userId, blockedUserId, isBlocked: hasBlock }, this.logSource);
    return hasBlock;
  }

  async addFriendById(userId: string, friendUserId: string): Promise<Friend> {
    this.loggingService.info('Attempting to add friend by ID', { userId, friendUserId }, this.logSource);

    // 1. Check if trying to add self
    if (userId === friendUserId) {
      throw new BadRequestException('You cannot add yourself as a friend.');
    }

    // 2. Check if the target friend user exists
    let friendUser: User;
    try {
      friendUser = await this.usersService.findUserById(friendUserId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        this.loggingService.warn('Attempted to add non-existent user as friend by ID', { userId, friendUserId }, this.logSource);
        throw new NotFoundException(`User with ID ${friendUserId} not found.`);
      }
      throw error; // Re-throw other errors
    }

    // 3. Check if the friendship already exists (based on linkedUserId)
    const existingFriendship = await this.friendsRepository.findOne({
      where: { userId: userId, linkedUserId: friendUserId },
    });

    if (existingFriendship) {
      this.loggingService.warn('Attempted to add an existing friend by ID', { userId, friendUserId }, this.logSource);
      // Return existing friendship with linkedUser relation loaded
      return await this.friendsRepository.findOne({
          where: { id: existingFriendship.id },
          relations: ['linkedUser']
      }) || existingFriendship; // Fallback just in case reload fails
    }

    // Upgrade any existing unlinked contact pointing to this user's phone instead of creating a duplicate row.
    const friendNormalizedPhone = friendUser.phone ? normalizePhoneNumber(friendUser.phone) : null;
    if (friendNormalizedPhone && typeof this.friendsRepository.find === 'function') {
      const unlinkedRows = await this.friendsRepository.find({
        where: { userId, linkedUserId: IsNull() },
      });
      const phoneMap = new Map<string, string>([[friendNormalizedPhone, friendUserId]]);
      const matchingContact = unlinkedRows.find(
        (row) => this.resolveMatchedUserId(row.phones, phoneMap, userId) === friendUserId,
      );
      if (matchingContact) {
        matchingContact.linkedUserId = friendUserId;
        matchingContact.updatedAt = new Date();
        await this.friendsRepository.save(matchingContact);
        return (
          (await this.friendsRepository.findOne({
            where: { id: matchingContact.id },
            relations: ['linkedUser'],
          })) || matchingContact
        );
      }
    }

    // 4. Create new Friend entity (do not leak target user's private phone or legal name)
    const newFriend = this.friendsRepository.create({
      userId: userId,
      linkedUserId: friendUserId,
      name: friendUser.nickname || friendUser.userId || `User_${friendUserId.substring(0, 6)}`,
      phones: [],
      isBlocked: false,
    });

    // 5. Save the new friendship
    try {
      const savedFriend = await this.friendsRepository.save(newFriend);
      this.loggingService.info('Friend added successfully by ID', { userId, friendUserId, friendId: savedFriend.id }, this.logSource);
      // Load relation before returning
      const friendWithRelation = await this.friendsRepository.findOne({
          where: { id: savedFriend.id },
          relations: ['linkedUser']
      });
      if (!friendWithRelation) { // Should not happen, but handle defensively
          this.loggingService.error('Failed to reload friend with relation after adding by ID', { friendId: savedFriend.id }, this.logSource);
          return savedFriend; // Return without relation as fallback
      }
      return friendWithRelation;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error('Error saving new friendship by ID', { userId, friendUserId, error: errorMessage }, this.logSource);
      throw new InternalServerErrorException('Failed to add friend.');
    }
  }

  // Add friend by target user's userId (case-insensitive)
  async addFriendByUserId(requesterUserId: string, targetUserIdText: string): Promise<Friend> {
    this.loggingService.info('Attempting to add friend by userId', { requesterUserId, targetUserIdText }, this.logSource);

    const target = await this.usersService.findByUserIdInsensitive(targetUserIdText);
    if (!target) {
      this.loggingService.warn('Attempted to add friend by userId but target not found', { requesterUserId, targetUserIdText }, this.logSource);
      throw new NotFoundException(`User with ID '${targetUserIdText}' not found.`);
    }

    if (target.id === requesterUserId) {
      throw new BadRequestException('You cannot add yourself as a friend.');
    }

    // Delegate to existing add-by-ID flow (handles idempotency and relation loading)
    return this.addFriendById(requesterUserId, target.id);
  }

  // Search users by userId (case-insensitive), return minimal profiles
  async searchUsersByUserId(
    query: string,
    limit = 10,
    excludeUserId?: string,
  ): Promise<Array<{ id: string; userId: string; nickname?: string; profileImageUrl?: string; statusMessage?: string }>> {
    return this.usersService.searchMinimalProfilesByUserId(query, limit, excludeUserId);
  }
}
