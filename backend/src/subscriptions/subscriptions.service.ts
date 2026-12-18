import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { getPhoneLookupCandidates, normalizePhoneNumber } from '../common/utils/phone-number.util';
import { DeletedUser } from '../users/entities/deleted-user.entity';
import { User } from '../users/entities/user.entity';
import { buildSubscriptionSnapshot } from '../users/users.service';
import { LoggingService } from '../logging/logging.service';
import { ReferralReward } from './entities/referral-reward.entity';
import { SubscriptionTransaction } from './entities/subscription-transaction.entity';
import { VerifySubscriptionDto } from './dto/verify-subscription.dto';
import { StoreReceiptVerifier } from './store-receipt.verifier';
import type { ChatGateway } from '../chatrooms/chat.gateway';

export const REFERRAL_REWARD_DAYS = 30;
export const REFERRAL_PLAN_ID = 'referral_1_month';
export const REFERRAL_PLATFORM = 'referral';

export type ReferralSource = 'invite_link' | 'pending_phone';

export interface ReferralGrantResult {
  granted: boolean;
  reason?: string;
  inviterUserId?: string;
  inviteeUserId?: string;
  grantedDays?: number;
  inviterExpiresAt?: string;
  inviteeExpiresAt?: string;
}

@Injectable()
export class SubscriptionsService implements OnModuleInit {
  private readonly verifier = new StoreReceiptVerifier();

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(SubscriptionTransaction)
    private readonly txRepository: Repository<SubscriptionTransaction>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly loggingService: LoggingService,
    @Optional()
    @InjectRepository(ReferralReward)
    private readonly referralRepository?: Repository<ReferralReward>,
    @Optional()
    @InjectRepository(DeletedUser)
    private readonly deletedUserRepository?: Repository<DeletedUser>,
    @Optional()
    private readonly moduleRef?: ModuleRef,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.dataSource?.isInitialized) return;
    await this.ensureSchema();
  }

  async ensureSchema(): Promise<void> {
    try {
      const userColumns: Array<[string, string]> = [
        ['proExpiresAt', 'datetime(6) NULL'],
        ['proPlan', 'varchar(64) NULL'],
        ['proPlatform', 'varchar(16) NULL'],
        ['proAutoRenew', 'tinyint(1) NOT NULL DEFAULT 0'],
        ['proOriginalTransactionId', 'varchar(255) NULL'],
        ['proPurchaseToken', 'varchar(512) NULL'],
        ['autoTranslateEnabled', 'tinyint(1) NOT NULL DEFAULT 0'],
      ];
      for (const [col, def] of userColumns) {
        const existing = await this.dataSource.query(
          `SHOW COLUMNS FROM users LIKE '${col}'`,
        );
        if (!Array.isArray(existing) || existing.length === 0) {
          try {
            await this.dataSource.query(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
          } catch (colError: any) {
            if (colError?.errno !== 1060 && colError?.code !== 'ER_DUP_FIELDNAME') {
              throw colError;
            }
          }
        }
      }

      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS subscription_transactions (
          id varchar(36) PRIMARY KEY,
          userId varchar(36) NOT NULL,
          store varchar(16) NOT NULL,
          productId varchar(64) NOT NULL,
          transactionId varchar(255) NOT NULL,
          originalTransactionId varchar(255) NULL,
          purchaseToken varchar(512) NULL,
          environment varchar(32) NOT NULL DEFAULT 'production',
          expiresAt datetime(6) NOT NULL,
          autoRenewing tinyint(1) NOT NULL DEFAULT 1,
          rawPayloadSummary text NULL,
          createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          updatedAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          UNIQUE KEY idx_sub_tx_store_tx (store, transactionId),
          INDEX idx_sub_tx_user (userId),
          INDEX idx_sub_tx_original_tx (store, originalTransactionId)
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);

      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS referral_rewards (
          id varchar(36) PRIMARY KEY,
          inviterUserId varchar(36) NOT NULL,
          inviteeUserId varchar(36) NOT NULL,
          source varchar(32) NOT NULL,
          inviterCode varchar(64) NULL,
          grantedDays int NOT NULL DEFAULT 30,
          inviterGrantedAt datetime(6) NOT NULL,
          inviteeGrantedAt datetime(6) NOT NULL,
          createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          UNIQUE KEY idx_referral_invitee (inviteeUserId),
          INDEX idx_referral_inviter (inviterUserId)
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
    } catch (error) {
      this.loggingService.error(
        'Failed ensuring subscription schema',
        { error: error instanceof Error ? error.message : String(error) },
        'SubscriptionsService',
      );
    }
  }

  async getStatus(userId: string) {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }
    return buildSubscriptionSnapshot(user);
  }

  async verifyPurchase(userId: string, dto: VerifySubscriptionDto) {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    const verified = await this.verifier.verify(dto, {
      appleSharedSecret: this.configService.get<string>('APPLE_SHARED_SECRET'),
      googlePlayServiceAccountPath: this.configService.get<string>(
        'GOOGLE_PLAY_SERVICE_ACCOUNT_PATH',
      ),
    });

    await this.assertOwnership(
      userId,
      verified.store,
      verified.transactionId,
      verified.originalTransactionId,
      verified.purchaseToken,
    );

    const wasActive = buildSubscriptionSnapshot(user).isPro;

    const existingTx = await this.txRepository.findOne({
      where: { store: verified.store, transactionId: verified.transactionId },
    });

    const tx = existingTx ?? this.txRepository.create({
      userId,
      store: verified.store,
      transactionId: verified.transactionId,
    });
    tx.userId = userId;
    tx.productId = verified.productId;
    tx.originalTransactionId = verified.originalTransactionId;
    tx.purchaseToken = verified.purchaseToken;
    tx.environment = verified.environment;
    tx.expiresAt = verified.expiresAt;
    tx.autoRenewing = verified.autoRenewing;
    tx.rawPayloadSummary = verified.summary;
    await this.txRepository.save(tx);

    const currentExpiryMs = user.proExpiresAt ? new Date(user.proExpiresAt).getTime() : 0;
    if (verified.expiresAt.getTime() >= currentExpiryMs) {
      user.proExpiresAt = verified.expiresAt;
      user.proPlan = verified.productId;
      user.proPlatform = verified.store;
      user.proAutoRenew = verified.autoRenewing;
      user.proOriginalTransactionId = verified.originalTransactionId;
      if (verified.purchaseToken) {
        user.proPurchaseToken = verified.purchaseToken;
      }
    }

    // Automatically turn on seamless translation on initial activation.
    if (!wasActive && verified.expiresAt.getTime() > Date.now()) {
      user.autoTranslateEnabled = true;
    }

    await this.userRepository.save(user);

    this.loggingService.info(
      'Verified subscription purchase',
      {
        userId,
        store: verified.store,
        productId: verified.productId,
        expiresAt: verified.expiresAt.toISOString(),
      },
      'SubscriptionsService',
    );

    return buildSubscriptionSnapshot(user);
  }

  private getChatGateway(): ChatGateway | undefined {
    try {
      // Lazy-load ChatGateway to avoid CJS cycle with Auth/Users guards.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ChatGateway: ChatGatewayClass } = require('../chatrooms/chat.gateway') as {
        ChatGateway: typeof ChatGateway;
      };
      return this.moduleRef?.get(ChatGatewayClass, { strict: false });
    } catch {
      return undefined;
    }
  }

  private applyReferralDaysToUser(user: User, now: Date, days: number): Date {
    const existingMs = user.proExpiresAt ? new Date(user.proExpiresAt).getTime() : 0;
    const hasValidFuture = !Number.isNaN(existingMs) && existingMs > now.getTime();
    const baseMs = hasValidFuture ? existingMs : now.getTime();
    const nextExpiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000);
    const hasActiveStoreSubscription =
      hasValidFuture && Boolean(user.proPlatform) && user.proPlatform !== REFERRAL_PLATFORM;

    user.proExpiresAt = nextExpiresAt;
    if (!hasActiveStoreSubscription) {
      user.proPlan = REFERRAL_PLAN_ID;
      user.proPlatform = REFERRAL_PLATFORM;
      user.proAutoRenew = false;
    }
    if (!hasValidFuture) {
      user.autoTranslateEnabled = true;
    }
    return nextExpiresAt;
  }

  private async hasRecycledDeletedIdentity(
    invitee: User,
    manager?: EntityManager,
  ): Promise<boolean> {
    const email = (invitee.email ?? '').trim();
    const normalizedPhone = normalizePhoneNumber(invitee.phone);
    const phoneCandidates = normalizedPhone ? getPhoneLookupCandidates(normalizedPhone) : [];
    const conditions: Array<{ email?: string; phone?: string }> = [];
    if (email) conditions.push({ email });
    for (const phone of phoneCandidates) {
      conditions.push({ phone });
    }
    if (conditions.length === 0) return false;

    try {
      const deletedRepo = manager
        ? manager.getRepository(DeletedUser)
        : this.deletedUserRepository;
      if (!deletedRepo) return false;
      const prior = await deletedRepo.findOne({ where: conditions });
      return Boolean(prior);
    } catch {
      return false;
    }
  }

  /**
   * Grants a 1-month (30-day) LidyTalk Pro reward to both the inviter and the
   * newly registered invitee. Guarantees at most one referral reward per invitee.
   */
  async grantReferralReward(params: {
    inviterUserId?: string;
    inviterHandle?: string;
    inviteeUser: User;
    source: ReferralSource;
    days?: number;
  }): Promise<ReferralGrantResult> {
    const days = params.days ?? REFERRAL_REWARD_DAYS;
    const rawHandle = (params.inviterHandle ?? '').trim().replace(/^@+/, '');
    const inviterUserId = (params.inviterUserId ?? '').trim();
    const inviteeId = (params.inviteeUser?.id ?? '').trim();
    if (!inviteeId) {
      return { granted: false, reason: 'missing_invitee' };
    }
    if (!inviterUserId && !rawHandle) {
      return { granted: false, reason: 'missing_inviter' };
    }
    if (rawHandle.toLowerCase() === 'lidybot') {
      return { granted: false, reason: 'bot_inviter_not_eligible' };
    }

    const executeGrant = async (manager?: EntityManager): Promise<ReferralGrantResult> => {
      const users = manager ? manager.getRepository(User) : this.userRepository;
      const rewards = manager
        ? manager.getRepository(ReferralReward)
        : this.referralRepository;

      const inviter = inviterUserId
        ? await users.findOne({
            where: { id: inviterUserId },
            ...(manager ? { lock: { mode: 'pessimistic_write' } } : {}),
          })
        : await users.findOne({
            where: { userId: rawHandle },
            ...(manager ? { lock: { mode: 'pessimistic_write' } } : {}),
          });

      if (!inviter || !inviter.password) {
        return { granted: false, reason: 'inviter_not_found' };
      }
      if (inviter.id === inviteeId) {
        return { granted: false, reason: 'self_referral' };
      }
      if (
        inviter.userId?.toLowerCase() === 'lidybot' ||
        inviter.email?.toLowerCase() === 'lidybot@lidytalk.com'
      ) {
        return { granted: false, reason: 'bot_inviter_not_eligible' };
      }

      const invitee = await users.findOne({
        where: { id: inviteeId },
        ...(manager ? { lock: { mode: 'pessimistic_write' } } : {}),
      });
      if (!invitee || !invitee.password) {
        return { granted: false, reason: 'invitee_not_registered' };
      }

      if (rewards) {
        const existingReward = await rewards.findOne({
          where: { inviteeUserId: invitee.id },
        });
        if (existingReward) {
          return { granted: false, reason: 'already_rewarded' };
        }
      }

      if (await this.hasRecycledDeletedIdentity(invitee, manager)) {
        return { granted: false, reason: 'recycled_deleted_identity' };
      }

      const now = new Date();
      const inviterExpiresAt = this.applyReferralDaysToUser(inviter, now, days);
      const inviteeExpiresAt = this.applyReferralDaysToUser(invitee, now, days);

      if (rewards) {
        const record = rewards.create({
          id: randomUUID(),
          inviterUserId: inviter.id,
          inviteeUserId: invitee.id,
          source: params.source,
          inviterCode: rawHandle || inviter.userId || null,
          grantedDays: days,
          inviterGrantedAt: now,
          inviteeGrantedAt: now,
        });
        try {
          await rewards.save(record);
        } catch (err: any) {
          if (err?.code === 'ER_DUP_ENTRY' || err?.errno === 1062) {
            return { granted: false, reason: 'already_rewarded' };
          }
          throw err;
        }
      }

      await users.save([inviter, invitee]);

      // Keep caller's in-memory invitee object up to date when returning register response.
      params.inviteeUser.proExpiresAt = invitee.proExpiresAt;
      params.inviteeUser.proPlan = invitee.proPlan;
      params.inviteeUser.proPlatform = invitee.proPlatform;
      params.inviteeUser.proAutoRenew = invitee.proAutoRenew;
      params.inviteeUser.autoTranslateEnabled = invitee.autoTranslateEnabled;

      return {
        granted: true,
        inviterUserId: inviter.id,
        inviteeUserId: invitee.id,
        grantedDays: days,
        inviterExpiresAt: inviterExpiresAt.toISOString(),
        inviteeExpiresAt: inviteeExpiresAt.toISOString(),
      };
    };

    const result =
      this.dataSource?.isInitialized && typeof this.dataSource.transaction === 'function'
        ? await this.dataSource.transaction((manager) => executeGrant(manager))
        : await executeGrant();

    if (result.granted) {
      this.loggingService.info(
        'Granted mutual 1-month referral Pro reward',
        {
          inviterUserId: result.inviterUserId,
          inviteeUserId: result.inviteeUserId,
          source: params.source,
          days,
        },
        'SubscriptionsService',
      );
      const gateway = this.getChatGateway();
      if (gateway && result.inviterUserId) {
        gateway.emitToUser(result.inviterUserId, 'referralRewardGranted', {
          role: 'inviter',
          days,
          source: params.source,
          proExpiresAt: result.inviterExpiresAt,
          inviteeNickname: params.inviteeUser.nickname ?? params.inviteeUser.name,
        });
      }
    }

    return result;
  }

  private async assertOwnership(
    userId: string,
    store: string,
    transactionId: string,
    originalTransactionId: string | null,
    purchaseToken: string | null = null,
  ): Promise<void> {
    const existingByTx = await this.txRepository.findOne({
      where: { store, transactionId },
    });
    if (existingByTx && existingByTx.userId !== userId) {
      throw new ConflictException(
        'This purchase is already linked to a different LidyTalk account.',
      );
    }

    if (originalTransactionId) {
      const existingOriginal = await this.txRepository.findOne({
        where: { store, originalTransactionId },
      });
      if (existingOriginal && existingOriginal.userId !== userId) {
        throw new ConflictException(
          'This subscription is already linked to a different LidyTalk account.',
        );
      }
    }

    if (purchaseToken) {
      const existingToken = await this.txRepository.findOne({
        where: { store, purchaseToken },
      });
      if (existingToken && existingToken.userId !== userId) {
        throw new ConflictException(
          'This subscription is already linked to a different LidyTalk account.',
        );
      }
    }
  }
}
