import { ConflictException } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { verifyAppleSignedJws } from './store-receipt.verifier';

function encodeB64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

describe('SubscriptionsService', () => {
  it('activates Pro & enables autoTranslate on valid Google purchase', async () => {
    const user: any = {
      id: 'u1',
      email: 'u1@example.com',
      proExpiresAt: null,
      autoTranslateEnabled: false,
    };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      save: jest.fn().mockImplementation(async (u) => u),
    };
    const txRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((v) => v),
      save: jest.fn().mockImplementation(async (v) => v),
    };
    const service = new SubscriptionsService(
      userRepo as any,
      txRepo as any,
      { isInitialized: false } as any,
      { get: () => undefined } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    );

    const status = await service.verifyPurchase('u1', {
      store: 'google',
      productId: 'lidytalk_pro_monthly',
      transactionId: 'GPA.1234-5678-9012',
      verificationData: 'google_play_valid_purchase_token_1234567890',
    });

    expect(status.isPro).toBe(true);
    expect(status.proPlan).toBe('lidytalk_pro_monthly');
    expect(status.proPlatform).toBe('google');
    expect(status.autoTranslateEnabled).toBe(true);
    expect(txRepo.save).toHaveBeenCalled();
  });

  it('rejects duplicate transaction linked to another account', async () => {
    const user: any = { id: 'u2', email: 'u2@example.com' };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      save: jest.fn(),
    };
    const txRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: 'tx1',
        userId: 'u1',
        store: 'google',
        transactionId: 'GPA.1234',
      }),
    };
    const service = new SubscriptionsService(
      userRepo as any,
      txRepo as any,
      { isInitialized: false } as any,
      { get: () => undefined } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    );

    await expect(
      service.verifyPurchase('u2', {
        store: 'google',
        productId: 'lidytalk_pro_yearly',
        transactionId: 'GPA.1234',
        verificationData: 'google_play_valid_purchase_token_9999999999',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('decodes StoreKit 2 Xcode JWS payload and validates bundle & product', () => {
    const futureMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const jws = [
      encodeB64Url({ alg: 'ES256' }),
      encodeB64Url({
        bundleId: 'com.lidy.lidytalk',
        productId: 'lidytalk_pro_yearly',
        transactionId: '200000012345',
        originalTransactionId: '200000012300',
        expiresDate: futureMs,
        environment: 'Xcode',
        offerType: 1,
      }),
      'c2lnbmF0dXJl',
    ].join('.');

    const result = verifyAppleSignedJws(jws, 'lidytalk_pro_yearly');
    expect(result.store).toBe('apple');
    expect(result.productId).toBe('lidytalk_pro_yearly');
    expect(result.originalTransactionId).toBe('200000012300');
    expect(result.expiresAt.getTime()).toBe(futureMs);
  });

  it('rejects duplicate purchaseToken owned by another account even with a new transactionId', async () => {
    const user: any = { id: 'u2', email: 'u2@example.com' };
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(user),
      save: jest.fn(),
    };
    const txRepo = {
      findOne: jest.fn().mockImplementation(async ({ where }: any) => {
        if (where?.purchaseToken === 'google_play_valid_purchase_token_shared') {
          return {
            id: 'tx-existing',
            userId: 'u1',
            store: 'google',
            transactionId: 'GPA.OLD',
            purchaseToken: 'google_play_valid_purchase_token_shared',
          };
        }
        return null;
      }),
    };
    const service = new SubscriptionsService(
      userRepo as any,
      txRepo as any,
      { isInitialized: false } as any,
      { get: () => undefined } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    );

    await expect(
      service.verifyPurchase('u2', {
        store: 'google',
        productId: 'lidytalk_pro_monthly',
        transactionId: 'GPA.NEW-9999',
        verificationData: 'google_play_valid_purchase_token_shared',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('grants 30-day Pro to both inviter and invitee once and blocks self/duplicate/deleted abuse', async () => {
    const existingFuture = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const inviter: any = {
      id: 'inviter-1',
      userId: 'gildong',
      email: 'inviter@example.com',
      password: 'hashed-password',
      proExpiresAt: existingFuture,
      proPlan: 'referral_1_month',
      proPlatform: 'referral',
      autoTranslateEnabled: true,
    };
    const invitee: any = {
      id: 'invitee-1',
      userId: 'chulsoo',
      email: 'invitee@example.com',
      phone: '8201099998888',
      password: 'hashed-password',
      proExpiresAt: null,
      autoTranslateEnabled: false,
    };
    const deletedAccount: any = {
      id: 'deleted-user',
      userId: 'recycled',
      email: 'recycled@example.com',
      phone: '8201077776666',
      password: 'hashed-password',
      proExpiresAt: null,
      autoTranslateEnabled: false,
    };
    const rewardsStore: any[] = [];
    const users = [inviter, invitee, deletedAccount];

    const userRepo: any = {
      findOne: jest.fn(async ({ where }: any) => {
        if (where?.id) return users.find((u) => u.id === where.id) ?? null;
        if (where?.userId) return users.find((u) => u.userId === where.userId) ?? null;
        return null;
      }),
      save: jest.fn(async (rows: any[]) => rows),
    };
    const referralRepo: any = {
      findOne: jest.fn(async ({ where }: any) => {
        return rewardsStore.find((r) => r.inviteeUserId === where?.inviteeUserId) ?? null;
      }),
      create: jest.fn((v: any) => v),
      save: jest.fn(async (v: any) => {
        rewardsStore.push(v);
        return v;
      }),
    };
    const deletedRepo: any = {
      findOne: jest.fn(async ({ where }: any) => {
        const list = Array.isArray(where) ? where : [where];
        if (list.some((c) => c?.email === 'recycled@example.com')) {
          return { id: 'old-deleted', email: 'recycled@example.com' };
        }
        return null;
      }),
    };

    const service = new SubscriptionsService(
      userRepo,
      {} as any,
      { isInitialized: false } as any,
      { get: () => undefined } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      referralRepo,
      deletedRepo,
    );

    const granted = await service.grantReferralReward({
      inviterHandle: '@gildong',
      inviteeUser: invitee,
      source: 'invite_link',
    });

    expect(granted.granted).toBe(true);
    expect(granted.grantedDays).toBe(30);
    // Inviter extended cleanly by 30 days on top of remaining 10 days (~40 days total).
    const inviterDiffDays =
      (inviter.proExpiresAt.getTime() - existingFuture.getTime()) / (24 * 60 * 60 * 1000);
    expect(inviterDiffDays).toBeCloseTo(30, 1);
    expect(invitee.proPlan).toBe('referral_1_month');
    expect(invitee.proPlatform).toBe('referral');
    expect(invitee.autoTranslateEnabled).toBe(true);
    expect(rewardsStore).toHaveLength(1);

    // Second trigger for the same invitee (e.g. pending phone match) must be ignored.
    const dup = await service.grantReferralReward({
      inviterUserId: inviter.id,
      inviteeUser: invitee,
      source: 'pending_phone',
    });
    expect(dup.granted).toBe(false);
    expect(dup.reason).toBe('already_rewarded');

    // Self referral & bot referral blocked.
    const self = await service.grantReferralReward({
      inviterUserId: inviter.id,
      inviteeUser: inviter,
      source: 'invite_link',
    });
    expect(self).toEqual({ granted: false, reason: 'self_referral' });

    const bot = await service.grantReferralReward({
      inviterHandle: 'lidybot',
      inviteeUser: deletedAccount,
      source: 'invite_link',
    });
    expect(bot).toEqual({ granted: false, reason: 'bot_inviter_not_eligible' });

    // Deleted-account identity re-registration blocked.
    const recycled = await service.grantReferralReward({
      inviterHandle: 'gildong',
      inviteeUser: deletedAccount,
      source: 'invite_link',
    });
    expect(recycled).toEqual({ granted: false, reason: 'recycled_deleted_identity' });
  });
});
