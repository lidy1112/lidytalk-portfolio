import {
  Injectable,
  Optional,
  OnModuleInit,
  NotFoundException,
  ConflictException,
  BadRequestException,
  UnauthorizedException,
  InternalServerErrorException, // Import InternalServerErrorException
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, FindOptionsWhere, In, DataSource } from 'typeorm'; // Import In operator and DataSource
import type { DecodedIdToken } from 'firebase-admin/auth';
import { User } from './entities/user.entity';
import { DeletedUser } from './entities/deleted-user.entity'; // Import DeletedUser
import { UserSession } from '../auth/entities/user-session.entity';
import { normalizeDeviceType } from '../auth/device-type';
import { LoggingService } from '../logging/logging.service'; // Assuming LoggingService exists
import { getPhoneLookupCandidates, normalizePhoneNumber } from '../common/utils/phone-number.util'; // Import the utility function
import { normalizeNotificationLocale } from '../common/i18n/push-notification-labels';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { SessionEventsService } from '../common/services/session-events.service';
// Import related entities that need manual handling
import { ChatMessage } from '../chatrooms/entities/chat-message.entity';
import { NotificationLog } from '../notifications/entities/notification.entity';
import { Friend } from '../friends/entities/friend.entity'; // Import Friend entity
import type { FriendsService } from '../friends/friends.service';

import { UserProfileResponseDto } from './dto/user-profile-response.dto';

export function buildSubscriptionSnapshot(
  user: Partial<User>,
  now: Date = new Date(),
): {
  isPro: boolean;
  proPlan: string | null;
  proPlatform: string | null;
  proExpiresAt: string | null;
  proAutoRenew: boolean;
  autoTranslateEnabled: boolean;
} {
  const expiresAt = user.proExpiresAt ? new Date(user.proExpiresAt) : null;
  const isPro = Boolean(
    expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() > now.getTime(),
  );
  return {
    isPro,
    proPlan: isPro ? (user.proPlan ?? null) : null,
    proPlatform: isPro ? (user.proPlatform ?? null) : null,
    proExpiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt.toISOString() : null,
    proAutoRenew: isPro ? Boolean(user.proAutoRenew) : false,
    autoTranslateEnabled: Boolean(user.autoTranslateEnabled),
  };
}

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(DeletedUser) // Inject DeletedUser repository
    private deletedUserRepository: Repository<DeletedUser>,
    private readonly loggingService: LoggingService, // Inject LoggingService
    private dataSource: DataSource, // Inject DataSource
    @Optional()
    @InjectRepository(UserSession)
    private readonly userSessionRepository?: Repository<UserSession>,
    @Optional()
    private readonly sessionEventsService?: SessionEventsService,
    @Optional()
    private readonly moduleRef?: ModuleRef,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env.JEST_WORKER_ID || !this.dataSource?.isInitialized) return;
    await this.ensurePushColumns();
  }

  private async ensurePushColumns(): Promise<void> {
    const columns: Array<[string, string, string]> = [
      ['user_sessions', 'platform', 'varchar(16) NULL'],
      ['user_sessions', 'voipToken', 'text NULL'],
      ['user_sessions', 'locale', 'varchar(16) NULL'],
      ['users', 'locale', 'varchar(16) NULL'],
    ];
    for (const [table, col, def] of columns) {
      try {
        const existing = await this.dataSource.query(`SHOW COLUMNS FROM ${table} LIKE '${col}'`);
        if (!Array.isArray(existing) || existing.length === 0) {
          await this.dataSource.query(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
        }
      } catch (err: any) {
        if (err?.errno !== 1060 && err?.code !== 'ER_DUP_FIELDNAME') {
          this.loggingService.warn(
            `Failed ensuring ${table}.${col}`,
            { error: err?.message ?? String(err) },
            'UsersService',
          );
        }
      }
    }
  }

  // Minimal public profile type for search responses
  public static toMinimalProfile(u: User) {
    return {
      id: u.id,
      userId: u.userId as string,
      nickname: u.nickname,
      profileImageUrl: u.profileImageUrl,
      statusMessage: u.statusMessage,
    } as {
      id: string;
      userId: string;
      nickname?: string;
      profileImageUrl?: string;
      statusMessage?: string;
    };
  }

  // Case-insensitive exact lookup by userId
  async findByUserIdInsensitive(userId: string): Promise<User | null> {
    const q = userId?.trim();
    if (!q) return null;
    return await this.userRepository
      .createQueryBuilder('user')
      .where('user.userId IS NOT NULL')
      .andWhere('LOWER(user.userId) = LOWER(:q)', { q })
      .getOne();
  }

  // Search minimal profiles by userId (case-insensitive): exact first, then prefix, then contains
  async searchMinimalProfilesByUserId(
    query: string,
    limit = 10,
    excludeUserId?: string,
  ): Promise<Array<{ id: string; userId: string; nickname?: string; profileImageUrl?: string; statusMessage?: string }>> {
    const q = query?.trim();
    if (!q || q.length < 2) return [];
    const escaped = q.replace(/[\\%_]/g, '\\$&');

    // Use CASE for ranking
    const qb = this.userRepository
      .createQueryBuilder('user')
      .select([
        'user.id AS id',
        'user.userId AS userId',
        'user.nickname AS nickname',
        'user.profileImageUrl AS profileImageUrl',
        'user.statusMessage AS statusMessage',
      ])
      .addSelect(`CASE 
        WHEN LOWER(user.userId) = LOWER(:q) THEN 0 
        WHEN LOWER(user.userId) LIKE LOWER(:qPrefix) ESCAPE '\\\\' THEN 1 
        WHEN LOWER(user.userId) LIKE LOWER(:qContains) ESCAPE '\\\\' THEN 2 
        ELSE 3 END`, 'rank')
      .where('user.userId IS NOT NULL')
      .andWhere("(LOWER(user.userId) = LOWER(:q) OR LOWER(user.userId) LIKE LOWER(:qPrefix) ESCAPE '\\\\' OR LOWER(user.userId) LIKE LOWER(:qContains) ESCAPE '\\\\')")
      .setParameters({ q, qPrefix: `${escaped}%`, qContains: `%${escaped}%` });

    if (excludeUserId) {
      qb.andWhere('user.id != :excludeUserId', { excludeUserId });
    }

    qb.orderBy('rank', 'ASC')
      .addOrderBy('user.userId', 'ASC')
      .limit(Math.min(Math.max(1, limit), 20));

    const rows: any[] = await qb.getRawMany();
    return rows.map(r => ({
      id: r.id,
      userId: r.userId,
      nickname: r.nickname,
      profileImageUrl: r.profileImageUrl,
      statusMessage: r.statusMessage,
    }));
  }

  // Removed logSource as console.log is used directly

  async findUserById(userId: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      // Keep using LoggingService for non-debug logs if preferred
      this.loggingService.warn(
        'Attempted to find non-existent user by ID',
        { userId },
        'UsersService', // Pass source directly
      );
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }
    return user;
  }

  // Helper to map User entity to a safe profile response
  private mapUserToProfileResponse(user: User): UserProfileResponseDto {
    return {
      id: user.id,
      email: user.email,
      userId: user.userId ?? null,
      name: user.name, // Map name property
      nickname: user.nickname,
      statusMessage: user.statusMessage,
      profileImageUrl: user.profileImageUrl,
      phone: user.phone, // Map phone field
      hideNotificationPreview: !!user.hideNotificationPreview,
      locale: user.locale ?? null,
      ...buildSubscriptionSnapshot(user),
    };
  }

  // Method to update nickname
  async updateNickname(
    userId: string,
    nickname: string,
  ): Promise<UserProfileResponseDto> {
    this.loggingService.info(
      'Attempting to update nickname',
      { userId, nickname },
      'UsersService',
    );
    const user = await this.findUserById(userId); // Reuse findUserById

    // Check if the new nickname is already taken by another user
    const existingNickname = await this.userRepository.findOne({
      where: {
        nickname,
        id: Not(userId), // Exclude the current user
      },
    });

    if (existingNickname) {
      this.loggingService.warn(
        'Nickname update conflict',
        { userId, nickname },
        'UsersService',
      );
      throw new ConflictException('Nickname is already taken.');
    }

    user.nickname = nickname;

    try {
      await this.userRepository.save(user);
      this.loggingService.info(
        'Nickname updated successfully',
        { userId, nickname },
        'UsersService',
      );
      return this.mapUserToProfileResponse(user); // Return mapped response
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error(
        'Error saving user after nickname update',
        { userId, nickname, error: errorMessage },
        'UsersService',
      );

      throw new InternalServerErrorException('Failed to update nickname.'); // Use specific exception
    }
  }

  // Method to update status message
  async updateStatusMessage(
    userId: string,
    statusMessage: string,
  ): Promise<UserProfileResponseDto> {
    this.loggingService.info(
      'Attempting to update status message',
      { userId, statusMessage },
      'UsersService',
    );
    const user = await this.findUserById(userId); // Reuse findUserById

    user.statusMessage = statusMessage;

    try {
      await this.userRepository.save(user);
      this.loggingService.info(
        'Status message updated successfully',
        { userId },
        'UsersService',
      );
      return this.mapUserToProfileResponse(user); // Return mapped response
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error(
        'Error saving user after status message update',
        { userId, error: errorMessage },
        'UsersService',
      );

      throw new InternalServerErrorException('Failed to update status message.'); // Use specific exception
    }
  }

  protected async verifyFirebasePhoneToken(idToken: string): Promise<DecodedIdToken> {
    try {
      // Lazy-load firebase-admin/auth so unit tests mocking this verifier avoid ESM jose loading.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getAuth } = require('firebase-admin/auth') as typeof import('firebase-admin/auth');
      return await getAuth().verifyIdToken(idToken, true);
    } catch {
      throw new UnauthorizedException('INVALID_PHONE_TOKEN');
    }
  }

  async registerVerifiedPhone(
    userId: string,
    idToken: string,
  ): Promise<UserProfileResponseDto> {
    const claims = await this.verifyFirebasePhoneToken(idToken);
    const rawPhone = typeof claims.phone_number === 'string' ? claims.phone_number.trim() : '';
    const normalizedPhone = normalizePhoneNumber(rawPhone);
    if (!normalizedPhone) {
      throw new BadRequestException('PHONE_CLAIM_MISSING');
    }

    const user = await this.findUserById(userId);
    const candidates = getPhoneLookupCandidates(normalizedPhone);
    const existingOwner = await this.userRepository.findOne({
      where: candidates.map((phone) => ({ phone, id: Not(userId) })),
    });
    if (existingOwner) {
      this.loggingService.warn(
        'Phone registration conflict with another user',
        { userId },
        'UsersService',
      );
      throw new ConflictException('PHONE_ALREADY_REGISTERED');
    }

    user.phone = normalizedPhone;
    await this.userRepository.save(user);

    try {
      // Lazy-load FriendsService constructor to keep CJS module graph acyclic with WsJwtAuthGuard.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { FriendsService: FriendsServiceClass } = require('../friends/friends.service') as {
        FriendsService: typeof FriendsService;
      };
      const friendsService = this.moduleRef?.get(FriendsServiceClass, { strict: false });
      void friendsService?.reconcileAndNotifyRegisteredUser(user).catch((err: unknown) => {
        this.loggingService.warn(
          'Failed to reconcile friends after phone verification',
          { userId: user.id, error: err instanceof Error ? err.message : String(err) },
          'UsersService',
        );
      });
    } catch {
      /* FriendsService is optional in isolated unit tests. */
    }

    this.loggingService.info(
      'Verified phone number registered on user profile',
      { userId },
      'UsersService',
    );
    return this.mapUserToProfileResponse(user);
  }

  // Method to update FCM / VoIP token (per-device-type when sessions are tracked)
  async updateFcmToken(
    userId: string,
    fcmToken: string | null,
    rawDeviceType?: string,
    platform?: string | null,
    voipToken?: string | null,
    rawLocale?: string | null,
  ): Promise<void> {
    const deviceType = normalizeDeviceType(rawDeviceType);
    const normalizedLocale = normalizeNotificationLocale(rawLocale);
    this.loggingService.info(
      'Attempting to update push tokens',
      {
        userId,
        deviceType,
        platform: platform ?? undefined,
        locale: normalizedLocale ?? undefined,
        fcmTokenPreview: fcmToken ? fcmToken.substring(0, 10) + '...' : null,
        hasVoipToken: Boolean(voipToken),
      },
      'UsersService',
    );
    const user = await this.findUserById(userId);

    try {
      if (this.userSessionRepository) {
        const sessionPatch: Partial<UserSession> = {};
        if (fcmToken !== undefined) {
          sessionPatch.fcmToken = fcmToken === null ? null : fcmToken;
        }
        if (platform !== undefined) {
          sessionPatch.platform = platform ? platform.toLowerCase() : null;
        }
        if (voipToken !== undefined) {
          sessionPatch.voipToken = voipToken && voipToken.trim() ? voipToken.trim() : null;
        }
        if (normalizedLocale) {
          sessionPatch.locale = normalizedLocale;
        }
        if (Object.keys(sessionPatch).length > 0) {
          await this.userSessionRepository.update({ userId, deviceType }, sessionPatch);
        }
      }
      let shouldSaveUser = false;
      if (fcmToken !== undefined && (!rawDeviceType || deviceType === 'phone')) {
        user.fcmToken = fcmToken === null ? null : fcmToken;
        shouldSaveUser = true;
      }
      if (normalizedLocale) {
        user.locale = normalizedLocale;
        shouldSaveUser = true;
      }
      if (shouldSaveUser) {
        await this.userRepository.save(user);
      }
      this.loggingService.info(
        'Push tokens updated successfully',
        { userId, deviceType },
        'UsersService',
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error(
        'Error saving user after push token update',
        { userId, error: errorMessage },
        'UsersService',
      );
      throw new InternalServerErrorException('Failed to update FCM token.');
    }
  }

  async updateLocale(
    userId: string,
    rawLocale: string,
    rawDeviceType?: string,
  ): Promise<UserProfileResponseDto> {
    const normalizedLocale = normalizeNotificationLocale(rawLocale) ?? 'en';
    const user = await this.findUserById(userId);
    const deviceType = normalizeDeviceType(rawDeviceType);

    if (this.userSessionRepository) {
      await this.userSessionRepository.update({ userId, deviceType }, { locale: normalizedLocale });
    }
    user.locale = normalizedLocale;
    await this.userRepository.save(user);
    return this.mapUserToProfileResponse(user);
  }

  async getActiveFcmTokens(userId: string, legacyToken?: string | null): Promise<string[]> {
    const { fcmTargets } = await this.getActivePushTargets(userId, legacyToken);
    return fcmTargets.map((t) => t.token);
  }

  async getActivePushTargetsWithSessions(
    userId: string,
    legacyToken?: string | null,
    fallbackLocale?: string | null,
  ): Promise<{
    fcmTargets: Array<{
      token: string;
      platform: string | null;
      locale: string | null;
      sessionTokenId: string | null;
      deviceType: string | null;
    }>;
    voipTokens: string[];
  }> {
    const byToken = new Map<
      string,
      {
        platform: string | null;
        locale: string | null;
        sessionTokenId: string | null;
        deviceType: string | null;
      }
    >();
    const voipSet = new Set<string>();
    const userFallbackLocale = normalizeNotificationLocale(fallbackLocale);
    if (this.userSessionRepository) {
      const sessions = await this.userSessionRepository.find({ where: { userId } });
      for (const s of sessions) {
        const cleanFcm = s.fcmToken?.trim();
        if (cleanFcm) {
          byToken.set(cleanFcm, {
            platform: s.platform?.trim().toLowerCase() || null,
            locale: normalizeNotificationLocale(s.locale) ?? userFallbackLocale,
            sessionTokenId: s.sessionTokenId ?? null,
            deviceType: s.deviceType ?? null,
          });
        }
        const cleanVoip = s.voipToken?.trim();
        if (cleanVoip) {
          voipSet.add(cleanVoip);
        }
      }
    }
    const cleanLegacy = legacyToken?.trim();
    if (cleanLegacy && !byToken.has(cleanLegacy)) {
      byToken.set(cleanLegacy, {
        platform: null,
        locale: userFallbackLocale,
        sessionTokenId: null,
        deviceType: null,
      });
    }
    return {
      fcmTargets: Array.from(byToken.entries()).map(([token, meta]) => ({
        token,
        platform: meta.platform,
        locale: meta.locale,
        sessionTokenId: meta.sessionTokenId,
        deviceType: meta.deviceType,
      })),
      voipTokens: Array.from(voipSet),
    };
  }

  async getActivePushTargets(
    userId: string,
    legacyToken?: string | null,
    fallbackLocale?: string | null,
  ): Promise<{
    fcmTargets: Array<{ token: string; platform: string | null; locale: string | null }>;
    voipTokens: string[];
  }> {
    const detailed = await this.getActivePushTargetsWithSessions(
      userId,
      legacyToken,
      fallbackLocale,
    );
    return {
      fcmTargets: detailed.fcmTargets.map(({ token, platform, locale }) => ({
        token,
        platform,
        locale,
      })),
      voipTokens: detailed.voipTokens,
    };
  }

  async updateNotificationPrivacy(
    userId: string,
    hideNotificationPreview: boolean,
  ): Promise<UserProfileResponseDto> {
    const user = await this.findUserById(userId);
    user.hideNotificationPreview = hideNotificationPreview;
    await this.userRepository.save(user);
    return this.mapUserToProfileResponse(user);
  }

  async updateAutoTranslate(
    userId: string,
    enabled: boolean,
  ): Promise<UserProfileResponseDto> {
    const user = await this.findUserById(userId);
    user.autoTranslateEnabled = enabled;
    await this.userRepository.save(user);
    return this.mapUserToProfileResponse(user);
  }


  // Method to update profile image URL
  async updateProfileImage(
    userId: string,
    imageUrl: string,
  ): Promise<UserProfileResponseDto> {
    this.loggingService.info(
      'Attempting to update profile image URL',
      { userId, imageUrl },
      'UsersService',
    );
    const user = await this.findUserById(userId);
    user.profileImageUrl = imageUrl;
    try {
      await this.userRepository.save(user);
      this.loggingService.info(
        'Profile image URL updated successfully',
        { userId },
        'UsersService',
      );
      return this.mapUserToProfileResponse(user); // Return mapped response
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error(
        'Error saving user after profile image URL update',
        { userId, error: errorMessage },
        'UsersService',
      );

      throw new InternalServerErrorException('Failed to update profile image URL.'); // Use specific exception
    }
  }

  // Method to set userId if currently empty (one-time set)
  async setUserIdIfEmpty(currentUserId: string, desiredUserId: string): Promise<UserProfileResponseDto> {
    this.loggingService.info('Attempting to set userId if empty', { currentUserId, desiredPreview: desiredUserId?.slice(0, 12) }, 'UsersService');
    const user = await this.findUserById(currentUserId);

    if (user.userId && user.userId.trim().length > 0) {
      this.loggingService.warn('UserId already set for user', { currentUserId, userId: user.userId }, 'UsersService');
      throw new ConflictException('UserId is already set for this account.');
    }

    const trimmed = (desiredUserId || '').trim();
    if (!trimmed) {
      throw new ConflictException('Invalid userId.');
    }

    // Case-insensitive uniqueness check
    const existing = await this.userRepository
      .createQueryBuilder('u')
      .where('u.userId IS NOT NULL')
      .andWhere('LOWER(u.userId) = LOWER(:uid)', { uid: trimmed })
      .getOne();

    if (existing) {
      this.loggingService.warn('Desired userId is already taken', { desired: trimmed }, 'UsersService');
      throw new ConflictException('This ID is already taken.');
    }

    user.userId = trimmed;
    try {
      await this.userRepository.save(user);
      this.loggingService.info('UserId set successfully', { currentUserId, userId: trimmed }, 'UsersService');
      return this.mapUserToProfileResponse(user);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.loggingService.error('Failed to save userId', { currentUserId, msg }, 'UsersService');
      throw new InternalServerErrorException('Failed to set userId.');
    }
  }

  // Method to get user profile data
  async getProfile(userId: string): Promise<UserProfileResponseDto> {
    this.loggingService.info(
      'Fetching user profile',
      { userId },
      'UsersService',
    );
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect(['user.googleSubject', 'user.appleSubject'])
      .where('user.id = :userId', { userId })
      .getOne();
    if (!user) {
      this.loggingService.warn(
        'Attempted to find non-existent user by ID',
        { userId },
        'UsersService',
      );
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }
    return {
      ...this.mapUserToProfileResponse(user),
      googleLinked: Boolean(user.googleSubject),
      appleLinked: Boolean(user.appleSubject),
    };
  }

  // Method to find a user by phone number (returns the first match or null)
  async findUserByPhoneNumber(phoneNumber: string): Promise<User | null> {
    const candidates = getPhoneLookupCandidates(phoneNumber);
    if (candidates.length === 0) {
      return null;
    }

    const user = await this.userRepository.findOne({
      where: candidates.map((phone) => ({ phone })),
    });

    return user || null;
  }

  async findUsersByPhoneNumbers(phoneNumbers: string[]): Promise<User[]> {
    const candidates = new Set<string>();
    for (const phone of phoneNumbers) {
      for (const candidate of getPhoneLookupCandidates(phone)) {
        candidates.add(candidate);
      }
    }
    const candidateList = Array.from(candidates);
    if (candidateList.length === 0) {
      return [];
    }

    const matched: User[] = [];
    const chunkSize = 500;
    for (let i = 0; i < candidateList.length; i += chunkSize) {
      const chunk = candidateList.slice(i, i + chunkSize);
      const rows = await this.userRepository.find({
        where: { phone: In(chunk) },
        select: ['id', 'phone'],
      });
      matched.push(...rows);
    }
    return matched;
  }

  // Method to find multiple users by their IDs
  async findUsersByIds(userIds: string[]): Promise<User[]> {
    if (!userIds || userIds.length === 0) {
      return []; // Return empty array if no IDs are provided
    }
    // Use the In operator to find users with matching IDs
    const users = await this.userRepository.find({
      where: {
        id: In(userIds),
      },
    });
    return users;
  }

  // Method to delete account and backup data
  async isAnyBlockBetween(userIdA: string, userIdB: string): Promise<boolean> {
    if (!userIdA || !userIdB || userIdA === userIdB || !this.dataSource?.isInitialized) {
      return false;
    }
    try {
      const rows = await this.dataSource.query(
        'SELECT 1 FROM friends WHERE deletedAt IS NULL AND isBlocked=1 AND ((userId=? AND linkedUserId=?) OR (userId=? AND linkedUserId=?)) LIMIT 1',
        [userIdA, userIdB, userIdB, userIdA],
      );
      return Array.isArray(rows) && rows.length > 0;
    } catch {
      return false;
    }
  }

  async deleteAccount(userId: string): Promise<void> {
    this.loggingService.info('Attempting to delete account', { userId }, 'UsersService');

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Find the user to delete
      const user = await queryRunner.manager.findOne(User, { where: { id: userId } });
      if (!user) {
        // No need to rollback if user not found, just throw
        throw new NotFoundException(`User with ID ${userId} not found.`);
      }

      // 2. Create backup record
      const deletedUserRecord = this.deletedUserRepository.create({
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        nickname: user.nickname,
        isEmailVerified: user.isEmailVerified,
        profileImageUrl: user.profileImageUrl,
        statusMessage: user.statusMessage,
        originalCreatedAt: user.createdAt,
        originalUpdatedAt: user.updatedAt,
        // backupCreatedAt is set automatically by @CreateDateColumn
      });
      await queryRunner.manager.save(DeletedUser, deletedUserRecord);
      this.loggingService.info('User data backed up', { userId }, 'UsersService');

      // 3. Manually handle related data *before* deleting the user
      //    - Entities with ON DELETE CASCADE (Friend, ChatParticipant) are handled by DB
      //    - Entities with ON DELETE SET NULL (ChatMessage sender, Friend linkedUser) need specific handling if required, but setting null is often sufficient.
      //    - Entities with NO ACTION/RESTRICT (NotificationLog, potentially others) MUST be handled manually.

      // Delete NotificationLogs related to the user
      this.loggingService.info('Deleting related notification logs', { userId }, 'UsersService');
      await queryRunner.manager.delete(NotificationLog, { recipientId: userId });

      // Update ChatMessages where the user is the sender (set senderId to null)
      // This is handled by ON DELETE SET NULL in ChatMessage entity, but explicit update can be done if needed.
      // Example (optional, as DB constraint should handle this):
      // this.loggingService.info('Setting senderId to null in related chat messages', { userId }, 'UsersService');
      // await queryRunner.manager.update(ChatMessage, { senderId: userId }, { senderId: undefined }); // Set senderId to null

      // Emit friend tombstones before the FK clears linkedUserId. This preserves
      // deletion timestamps for incremental sync without reviving on rejoin.
      await queryRunner.manager.softDelete(Friend, { linkedUserId: userId });

      await queryRunner.manager.query('DELETE FROM chat_room_preferences WHERE userId=?', [userId]);
      await queryRunner.manager.query('UPDATE chat_rooms SET pinnedBy=NULL WHERE pinnedBy=?', [userId]).catch(() => undefined);
      await queryRunner.manager.query('DELETE FROM user_sessions WHERE userId=?', [userId]).catch(() => undefined);

      // 4. Delete the original user record
      //    Now that related data is handled or set to cascade/set null, deleting the user should succeed.
      await queryRunner.manager.remove(User, user);
      this.loggingService.info('Original user record deleted', { userId }, 'UsersService');

      // Commit transaction
      await queryRunner.commitTransaction();
      this.loggingService.info('Account deletion transaction committed', { userId }, 'UsersService');

      const uploadsBase = process.env.PATH_UPLOADS || join(process.cwd(), 'public', 'uploads');
      await rm(join(uploadsBase, 'profile-images', userId), { recursive: true, force: true }).catch(() => undefined);
      this.sessionEventsService?.notifyUserSessionsRevoked(userId, 'ACCOUNT_DELETED');

    } catch (error) {
      // Rollback transaction on error
      await queryRunner.rollbackTransaction();
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined; // Get stack trace if available
      this.loggingService.error(
        'Error during account deletion',
        { userId, error: errorMessage, stack: errorStack }, // Include stack trace
        'UsersService',
      );
      // Re-throw the original error or a more specific internal server error
      if (error instanceof NotFoundException) {
        throw error; // Re-throw NotFoundException
      } else {
        throw new InternalServerErrorException(
          `Failed to delete account: ${errorMessage}`,
        );
      }
    } finally {
      // Release query runner connection
      await queryRunner.release();
    }
  }

  /**
   * Ensures the built-in AI translation practice partner user exists so new
   * users can test multilingual chat immediately on their first visit.
   */
  async ensurePracticeBotUser(): Promise<User> {
    const existing =
      (await this.findByUserIdInsensitive('lidybot')) ??
      (await this.userRepository.findOneBy({ email: 'lidybot@lidytalk.com' }));
    if (existing) {
      return existing;
    }

    const password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    const botEntity = this.userRepository.create({
      email: 'lidybot@lidytalk.com',
      userId: 'lidybot',
      nickname: 'LidyBot (AI)',
      name: 'LidyBot Practice Partner',
      profileImageUrl: '/images/Icon-512.png',
      statusMessage: '24/7 AI Language Partner · Chat in any language!',
      isEmailVerified: true,
      password,
    });

    try {
      return await this.userRepository.save(botEntity);
    } catch (error: any) {
      if (error?.code === 'ER_DUP_ENTRY') {
        const retried =
          (await this.findByUserIdInsensitive('lidybot')) ??
          (await this.userRepository.findOneBy({ email: 'lidybot@lidytalk.com' }));
        if (retried) return retried;
      }
      throw error;
    }
  }
}
