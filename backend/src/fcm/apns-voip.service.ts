import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as http2 from 'node:http2';

export interface ApnsVoipResult {
  ok: boolean;
  status?: number;
  reason?: string;
  invalidToken?: boolean;
}

/**
 * Sends Apple PushKit VoIP pushes over HTTP/2 using an APNs .p8 Auth Key.
 * Keeps iOS call ringing reliable even when the app is backgrounded or terminated.
 */
@Injectable()
export class ApnsVoipService implements OnModuleInit {
  private readonly logger = new Logger(ApnsVoipService.name);
  private keyId = '';
  private teamId = '';
  private bundleId = 'com.lidy.lidytalk';
  private privateKeyPem = '';
  private useSandbox = false;
  private cachedJwt = '';
  private cachedJwtIssuedAt = 0;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    this.keyId = (this.configService.get<string>('APNS_KEY_ID') || '').trim();
    this.teamId = (this.configService.get<string>('APNS_TEAM_ID') || '').trim();
    this.bundleId = (this.configService.get<string>('APNS_BUNDLE_ID') || 'com.lidy.lidytalk').trim();
    this.useSandbox = this.configService.get<string>('APNS_SANDBOX') === 'true';

    const inlineKey = (this.configService.get<string>('APNS_AUTH_KEY') || '').trim();
    const keyPath = (this.configService.get<string>('APNS_KEY_PATH') || '').trim();

    if (inlineKey) {
      this.privateKeyPem = inlineKey.replace(/\\n/g, '\n');
    } else if (keyPath) {
      try {
        this.privateKeyPem = readFileSync(keyPath, 'utf8').trim();
      } catch (err: any) {
        this.logger.warn(`Failed reading APNS_KEY_PATH (${keyPath}): ${err?.message ?? err}`);
      }
    }

    if (this.isConfigured()) {
      this.logger.log(
        `APNs VoIP push enabled (${this.useSandbox ? 'sandbox' : 'production'}, topic=${this.bundleId}.voip)`,
      );
    } else {
      this.logger.warn('APNs VoIP push disabled (APNS_KEY_ID / APNS_TEAM_ID / APNS_AUTH_KEY not configured).');
    }
  }

  isConfigured(): boolean {
    return Boolean(this.keyId && this.teamId && this.privateKeyPem);
  }

  private getAuthJwt(): string {
    const nowSec = Math.floor(Date.now() / 1000);
    if (this.cachedJwt && nowSec - this.cachedJwtIssuedAt < 45 * 60) {
      return this.cachedJwt;
    }
    const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid: this.keyId })).toString('base64url');
    const claims = Buffer.from(JSON.stringify({ iss: this.teamId, iat: nowSec })).toString('base64url');
    const unsigned = `${header}.${claims}`;
    const signature = createSign('SHA256')
      .update(unsigned)
      .sign({ key: this.privateKeyPem, dsaEncoding: 'ieee-p1363' })
      .toString('base64url');
    this.cachedJwt = `${unsigned}.${signature}`;
    this.cachedJwtIssuedAt = nowSec;
    return this.cachedJwt;
  }

  async sendVoipPush(
    voipToken: string,
    payload: Record<string, any>,
    ttlSeconds = 35,
  ): Promise<ApnsVoipResult> {
    const cleanToken = voipToken.replace(/[^a-fA-F0-9]/g, '');
    if (!this.isConfigured() || !cleanToken) {
      return { ok: false, reason: 'not_configured_or_empty_token' };
    }

    const host = this.useSandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
    const body = JSON.stringify(payload);
    const expiration = Math.floor(Date.now() / 1000) + ttlSeconds;

    return new Promise((resolve) => {
      let settled = false;
      const finish = (res: ApnsVoipResult) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };

      const client = http2.connect(host);
      client.setTimeout(5000, () => {
        client.close();
        finish({ ok: false, reason: 'timeout' });
      });
      client.on('error', (err) => {
        client.close();
        finish({ ok: false, reason: err?.message ?? 'http2_error' });
      });

      const req = client.request({
        ':method': 'POST',
        ':path': `/3/device/${cleanToken}`,
        authorization: `bearer ${this.getAuthJwt()}`,
        'apns-topic': `${this.bundleId}.voip`,
        'apns-push-type': 'voip',
        'apns-priority': '10',
        'apns-expiration': String(expiration),
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
      });

      let status = 0;
      let rawResp = '';
      req.on('response', (headers) => {
        status = Number(headers[':status'] ?? 0);
      });
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        rawResp += chunk;
      });
      req.on('end', () => {
        client.close();
        if (status >= 200 && status < 300) {
          return finish({ ok: true, status });
        }
        let reason = `HTTP ${status}`;
        try {
          const parsed = rawResp ? JSON.parse(rawResp) : null;
          if (parsed?.reason) reason = String(parsed.reason);
        } catch {}
        const invalidToken =
          status === 410 ||
          reason === 'BadDeviceToken' ||
          reason === 'Unregistered' ||
          reason === 'DeviceTokenNotForTopic';
        finish({ ok: false, status, reason, invalidToken });
      });
      req.on('error', (err) => {
        client.close();
        finish({ ok: false, reason: err?.message ?? 'request_error' });
      });

      req.write(body);
      req.end();
    });
  }
}
