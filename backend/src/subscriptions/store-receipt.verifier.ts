import { BadRequestException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import { VerifySubscriptionDto } from './dto/verify-subscription.dto';

export const EXPECTED_APP_ID = 'com.lidy.lidytalk';
export const MONTHLY_PRODUCT_ID = 'lidytalk_pro_monthly';
export const YEARLY_PRODUCT_ID = 'lidytalk_pro_yearly';

// Official Apple Root CA SPKI SHA-256 base64 hashes (Apple Root CA, G2, G3)
const APPLE_ROOT_CA_SPKI_SHA256 = new Set([
  'myGdD7/zal+zIJBXGQa87qaGF8gzo/YbgeliqOZNuK8=', // Apple Root CA - G3
  '60mT76mwieWTQYqok/jpOnN02BDlL8vgHn8dfpKm0CQ=', // Apple Root CA
  'Z0A55HJWGWPIywDSGpepChi7ihxMMXrGfjgqZSu1c8A=', // Apple Root CA - G2
]);

export interface VerifiedPurchaseResult {
  store: 'apple' | 'google';
  productId: string;
  transactionId: string;
  originalTransactionId: string | null;
  purchaseToken: string | null;
  environment: string;
  expiresAt: Date;
  autoRenewing: boolean;
  summary: string;
}

export function fallbackDurationDays(productId: string): number {
  return productId === YEARLY_PRODUCT_ID ? 366 : 31;
}

export function computeFallbackExpiry(productId: string, now = new Date()): Date {
  const days = fallbackDurationDays(productId);
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

function derToPemCertificate(derBase64: string): string {
  const wrapped = derBase64.match(/.{1,64}/g)?.join('\n') ?? derBase64;
  return `-----BEGIN CERTIFICATE-----\n${wrapped}\n-----END CERTIFICATE-----\n`;
}

function decodeBase64UrlJson<T = Record<string, any>>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

export function verifyAppleSignedJws(
  jws: string,
  expectedProductId: string,
  now = new Date(),
): VerifiedPurchaseResult {
  const parts = jws.split('.');
  if (parts.length !== 3) {
    throw new BadRequestException('Invalid StoreKit 2 JWS format.');
  }
  const [headerSeg, payloadSeg, sigSeg] = parts;
  let header: Record<string, any>;
  let payload: Record<string, any>;
  try {
    header = decodeBase64UrlJson(headerSeg);
    payload = decodeBase64UrlJson(payloadSeg);
  } catch {
    throw new BadRequestException('Malformed StoreKit 2 JWS payload.');
  }

  const x5c = Array.isArray(header.x5c) ? (header.x5c as string[]) : [];
  const environment = String(payload.environment ?? 'Production');
  const allowXcode = process.env.NODE_ENV !== 'production';

  if (environment === 'Xcode' && !allowXcode) {
    throw new UnauthorizedException('Xcode test receipts are not accepted in production.');
  }

  if (header.alg !== 'ES256' && header.alg !== 'RS256') {
    throw new UnauthorizedException(`Unsupported StoreKit JWS algorithm: ${String(header.alg ?? '')}`);
  }

  if (x5c.length >= 2) {
    try {
      const certs = x5c.map((der) => new crypto.X509Certificate(derToPemCertificate(der)));
      const nowMs = now.getTime();
      for (const cert of certs) {
        const validFrom = Date.parse(cert.validFrom);
        const validTo = Date.parse(cert.validTo);
        if (!Number.isFinite(validFrom) || !Number.isFinite(validTo) || nowMs < validFrom || nowMs > validTo) {
          throw new Error('Certificate outside validity period');
        }
      }
      for (let i = 0; i < certs.length - 1; i++) {
        if (!certs[i].checkIssued(certs[i + 1]) || !certs[i].verify(certs[i + 1].publicKey)) {
          throw new Error('Certificate chain signature mismatch');
        }
      }
      const root = certs[certs.length - 1];
      const rootSpkiSha256 = crypto
        .createHash('sha256')
        .update(root.publicKey.export({ type: 'spki', format: 'der' }))
        .digest('base64');
      if (
        !(environment === 'Xcode' && allowXcode) &&
        (!root.subject.includes('Apple Root CA') || !APPLE_ROOT_CA_SPKI_SHA256.has(rootSpkiSha256))
      ) {
        throw new Error('Untrusted root CA');
      }
      const algo = header.alg === 'RS256' ? 'RSA-SHA256' : 'sha256';
      const signingInput = Buffer.from(`${headerSeg}.${payloadSeg}`, 'utf8');
      const signature = decodeBase64UrlBuffer(sigSeg);
      const ok = crypto.verify(
        algo,
        signingInput,
        header.alg === 'RS256'
          ? certs[0].publicKey
          : { key: certs[0].publicKey, dsaEncoding: 'ieee-p1363' },
        signature,
      );
      if (!ok) {
        throw new Error('JWS signature check failed');
      }
    } catch (error) {
      throw new UnauthorizedException(
        `Apple JWS verification failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  } else if (!(environment === 'Xcode' && allowXcode)) {
    throw new UnauthorizedException('Apple JWS is missing x5c certificate chain.');
  }

  const bundleId = String(payload.bundleId ?? '');
  if (bundleId !== EXPECTED_APP_ID) {
    throw new BadRequestException(`Unexpected bundleId: ${bundleId || 'missing'}`);
  }
  const productId = String(payload.productId ?? '');
  if (productId !== expectedProductId) {
    throw new BadRequestException(`Product mismatch: expected ${expectedProductId}, got ${productId}`);
  }

  const transactionId = String(payload.transactionId ?? payload.originalTransactionId ?? '');
  if (!transactionId) {
    throw new BadRequestException('Apple transactionId missing in JWS.');
  }

  const expiresMs =
    typeof payload.expiresDate === 'number'
      ? payload.expiresDate
      : Number(payload.expiresDate ?? 0);
  if (!Number.isFinite(expiresMs) || expiresMs <= 0) {
    throw new BadRequestException('Missing or invalid expiration timestamp in Apple JWS.');
  }
  const expiresAt = new Date(expiresMs);

  if (payload.revocationDate) {
    throw new UnauthorizedException('Subscription transaction has been revoked.');
  }

  return {
    store: 'apple',
    productId,
    transactionId,
    originalTransactionId: payload.originalTransactionId
      ? String(payload.originalTransactionId)
      : transactionId,
    purchaseToken: null,
    environment: environment.toLowerCase(),
    expiresAt,
    autoRenewing: payload.expirationIntent == null,
    summary: JSON.stringify({
      type: 'apple_jws',
      environment,
      offerType: payload.offerType ?? null,
      inAppOwnershipType: payload.inAppOwnershipType ?? null,
    }),
  };
}

export class StoreReceiptVerifier {
  async verify(
    dto: VerifySubscriptionDto,
    options?: {
      appleSharedSecret?: string;
      googlePlayServiceAccountPath?: string;
    },
  ): Promise<VerifiedPurchaseResult> {
    if (dto.packageName && dto.packageName !== EXPECTED_APP_ID) {
      throw new BadRequestException(`Invalid packageName: ${dto.packageName}`);
    }
    if (dto.store === 'apple') {
      return this.verifyApple(dto, options?.appleSharedSecret);
    }
    return this.verifyGoogle(dto, options?.googlePlayServiceAccountPath);
  }

  private async verifyApple(
    dto: VerifySubscriptionDto,
    sharedSecret?: string,
  ): Promise<VerifiedPurchaseResult> {
    const raw = dto.verificationData.trim();
    if (raw.split('.').length === 3) {
      return verifyAppleSignedJws(raw, dto.productId);
    }

    if (!sharedSecret) {
      throw new BadRequestException(
        'StoreKit 2 JWS is required when APPLE_SHARED_SECRET is not configured.',
      );
    }

    const requestBody = {
      'receipt-data': raw,
      password: sharedSecret,
      'exclude-old-transactions': true,
    };
    let res = await axios.post('https://buy.itunes.apple.com/verifyReceipt', requestBody, {
      timeout: 10000,
    });
    let env = 'production';
    if (res.data?.status === 21007) {
      res = await axios.post('https://sandbox.itunes.apple.com/verifyReceipt', requestBody, {
        timeout: 10000,
      });
      env = 'sandbox';
    }
    if (res.data?.status !== 0) {
      throw new UnauthorizedException(`Apple verifyReceipt failed with status ${res.data?.status}`);
    }

    const receiptBundleId = res.data?.receipt?.bundle_id;
    if (receiptBundleId && receiptBundleId !== EXPECTED_APP_ID) {
      throw new BadRequestException(`Unexpected Apple bundle_id: ${receiptBundleId}`);
    }

    const latestList: any[] = Array.isArray(res.data?.latest_receipt_info)
      ? res.data.latest_receipt_info
      : [];
    const matching = latestList
      .filter((item) => item?.product_id === dto.productId)
      .sort((a, b) => Number(b.expires_date_ms ?? 0) - Number(a.expires_date_ms ?? 0))[0];

    if (!matching) {
      throw new BadRequestException('No matching subscription found in Apple receipt.');
    }

    const expiresMs = Number(matching.expires_date_ms ?? 0);
    if (!Number.isFinite(expiresMs) || expiresMs <= 0) {
      throw new BadRequestException('Missing expiration timestamp in Apple receipt.');
    }

    const renewal = Array.isArray(res.data?.pending_renewal_info)
      ? res.data.pending_renewal_info.find((r: any) => r?.product_id === dto.productId)
      : undefined;

    return {
      store: 'apple',
      productId: dto.productId,
      transactionId: String(matching.transaction_id ?? dto.transactionId),
      originalTransactionId: matching.original_transaction_id
        ? String(matching.original_transaction_id)
        : dto.transactionId,
      purchaseToken: null,
      environment: env,
      expiresAt: new Date(expiresMs),
      autoRenewing: renewal ? renewal.auto_renew_status === '1' : true,
      summary: JSON.stringify({ type: 'apple_verify_receipt', env }),
    };
  }

  private async verifyGoogle(
    dto: VerifySubscriptionDto,
    serviceAccountPath?: string,
  ): Promise<VerifiedPurchaseResult> {
    let token = dto.verificationData.trim();
    if (token.startsWith('{')) {
      try {
        const parsed = JSON.parse(token) as Record<string, any>;
        if (parsed.packageName && parsed.packageName !== EXPECTED_APP_ID) {
          throw new BadRequestException(`Invalid Google packageName: ${parsed.packageName}`);
        }
        if (parsed.productId && parsed.productId !== dto.productId) {
          throw new BadRequestException(`Invalid Google productId: ${parsed.productId}`);
        }
        token = String(parsed.purchaseToken ?? '');
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException('Malformed Google verificationData JSON.');
      }
    }

    if (!token || token.length < 16) {
      throw new BadRequestException('Invalid Google Play purchaseToken.');
    }

    if (serviceAccountPath) {
      if (!fs.existsSync(serviceAccountPath)) {
        throw new InternalServerErrorException('Configured Google Play service account file does not exist.');
      }
      const accessToken = await this.mintGoogleAccessToken(serviceAccountPath);
      const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${EXPECTED_APP_ID}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`;
      const { data } = await axios.get(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 10000,
      });

      const lineItem = Array.isArray(data?.lineItems) ? data.lineItems[0] : null;
      if (lineItem?.productId && lineItem.productId !== dto.productId) {
        throw new BadRequestException('Google subscription product mismatch.');
      }

      const activeStates = new Set([
        'SUBSCRIPTION_STATE_ACTIVE',
        'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
      ]);
      if (data?.subscriptionState && !activeStates.has(data.subscriptionState)) {
        throw new UnauthorizedException(
          `Google subscription not active (${data.subscriptionState}).`,
        );
      }

      const expiryIso = lineItem?.expiryTime ? Date.parse(String(lineItem.expiryTime)) : NaN;
      const expiresAt = Number.isFinite(expiryIso)
        ? new Date(expiryIso)
        : computeFallbackExpiry(dto.productId);

      return {
        store: 'google',
        productId: dto.productId,
        transactionId: String(data?.latestOrderId ?? dto.transactionId),
        originalTransactionId: dto.transactionId,
        purchaseToken: token,
        environment: data?.testPurchase ? 'sandbox' : 'production',
        expiresAt,
        autoRenewing: Boolean(lineItem?.autoRenewingPlan?.autoRenewEnabled ?? true),
        summary: JSON.stringify({
          type: 'google_androidpublisher_v2',
          state: data?.subscriptionState ?? null,
          acknowledgementState: data?.acknowledgementState ?? null,
        }),
      };
    }

    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_UNVERIFIED_GOOGLE_RECEIPTS !== 'true'
    ) {
      throw new UnauthorizedException(
        'Google Play server-side verification is required in production (configure GOOGLE_PLAY_SERVICE_ACCOUNT_PATH).',
      );
    }

    // Fallback before Play Developer API credentials are linked (non-production / explicit opt-in only).
    return {
      store: 'google',
      productId: dto.productId,
      transactionId: dto.transactionId,
      originalTransactionId: dto.transactionId,
      purchaseToken: token,
      environment: 'unverified_client_token',
      expiresAt: computeFallbackExpiry(dto.productId),
      autoRenewing: true,
      summary: JSON.stringify({
        type: 'google_client_token_only',
        note: 'Configure GOOGLE_PLAY_SERVICE_ACCOUNT_PATH for AndroidPublisher v3 verification',
      }),
    };
  }

  private async mintGoogleAccessToken(serviceAccountPath: string): Promise<string> {
    const raw = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8')) as {
      client_email: string;
      private_key: string;
      token_uri?: string;
    };
    const now = Math.floor(Date.now() / 1000);
    const encodeSeg = (obj: unknown) =>
      Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
    const signingInput = `${encodeSeg({ alg: 'RS256', typ: 'JWT' })}.${encodeSeg({
      iss: raw.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: raw.token_uri ?? 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })}`;
    const signature = crypto
      .sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), raw.private_key)
      .toString('base64url');
    const assertion = `${signingInput}.${signature}`;
    const res = await axios.post(
      raw.token_uri ?? 'https://oauth2.googleapis.com/token',
      new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000,
      },
    );
    return String(res.data.access_token);
  }
}
