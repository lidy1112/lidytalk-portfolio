jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));

import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createSign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AuthService } from './auth.service';
import { clearSnsCertCache, buildSnsStringToSign } from './sns-signature.verifier';
import {
  assertDeliverableEmailDomain,
  assertSendMailAccepted,
  classifyMailDeliveryError,
} from './mail-error.util';

describe('Mail bounce classification and AuthService mail delivery errors', () => {
  function makeAuthService(opts?: {
    user?: any;
    sendMail?: jest.Mock;
  }) {
    const userRepo = {
      findOneBy: jest.fn().mockResolvedValue(opts?.user ?? null),
      save: jest.fn().mockImplementation(async (u) => u),
    };
    const txUsersRepo = {
      createQueryBuilder: jest.fn().mockReturnValue({
        insert: jest.fn().mockReturnThis(),
        values: jest.fn().mockReturnThis(),
        orIgnore: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue(undefined),
      }),
      findOneOrFail: jest.fn().mockResolvedValue({
        id: 'u-pending',
        email: 'reviewer@apple.com',
        password: null,
        emailVerificationToken: null,
        emailVerificationExpires: null,
      }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: jest.fn(async (cb: any) =>
        cb({ getRepository: () => txUsersRepo }),
      ),
    };
    const mailerService = {
      sendMail: opts?.sendMail ?? jest.fn().mockResolvedValue({ accepted: ['ok@example.com'] }),
    };
    const service = new AuthService(
      userRepo as any,
      {} as any,
      mailerService as any,
      { get: jest.fn((_k: string, fallback?: string) => fallback ?? 'https://lidytalk.com') } as any,
      dataSource as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } as any,
      new JwtService({}),
      { translate: jest.fn((k: string) => k) } as any,
    );
    return { service, mailerService, userRepo };
  }

  it('classifies SMTP 552 mailbox full, 550 invalid recipient, and 421 throttling accurately', () => {
    const full = classifyMailDeliveryError({
      responseCode: 552,
      response: '552 5.2.2 <reviewer@apple.com>: Mailbox full / over quota',
      command: 'RCPT TO',
    });
    expect(full.code).toBe('MAILBOX_FULL');
    expect(full.httpStatus).toBe(HttpStatus.UNPROCESSABLE_ENTITY);

    const invalid = classifyMailDeliveryError({
      responseCode: 550,
      response: '550 5.1.1 The email account does not exist',
    });
    expect(invalid.code).toBe('INVALID_RECIPIENT');
    expect(invalid.httpStatus).toBe(HttpStatus.UNPROCESSABLE_ENTITY);

    const limited = classifyMailDeliveryError({
      responseCode: 421,
      message: '421 Throttling failure: Maximum send rate exceeded',
    });
    expect(limited.code).toBe('EMAIL_RATE_LIMITED');
    expect(limited.httpStatus).toBe(HttpStatus.SERVICE_UNAVAILABLE);

    expect(() =>
      assertSendMailAccepted({
        rejected: ['full@example.com'],
        response: '552 5.2.2 Mailbox full',
      }),
    ).toThrow(HttpException);
  });

  it('requestEmailVerification surfaces MAILBOX_FULL 422 instead of generic 500 on 552 bounce', async () => {
    const { service } = makeAuthService({
      sendMail: jest.fn().mockRejectedValue({
        responseCode: 552,
        response: '552 5.2.2 Mailbox full',
        rejected: ['reviewer@apple.com'],
      }),
    });

    try {
      await service.requestEmailVerification({
        email: 'reviewer@apple.com',
        locale: 'ko',
      });
      fail('Expected HttpException');
    } catch (err: any) {
      expect(err).toBeInstanceOf(HttpException);
      expect(err.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(err.getResponse()).toEqual(
        expect.objectContaining({
          code: 'MAILBOX_FULL',
          smtpCode: 552,
        }),
      );
    }
  });

  it('requestPasswordReset throws MAILBOX_FULL for existing account bounce while keeping missing accounts silent', async () => {
    const missing = makeAuthService({ user: null });
    await expect(
      missing.service.requestPasswordReset({ email: 'nobody@example.com', locale: 'ko' }),
    ).resolves.toBeUndefined();

    const fullUser = makeAuthService({
      user: { id: 'u1', email: 'reviewer@apple.com', locale: 'en', name: 'Reviewer' },
      sendMail: jest.fn().mockRejectedValue({
        responseCode: 552,
        message: '552 5.2.2 Mailbox full',
      }),
    });

    try {
      await fullUser.service.requestPasswordReset({
        email: 'reviewer@apple.com',
        locale: 'ko',
      });
      fail('Expected HttpException');
    } catch (err: any) {
      expect(err).toBeInstanceOf(HttpException);
      expect(err.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(err.getResponse()).toEqual(
        expect.objectContaining({ code: 'MAILBOX_FULL' }),
      );
    }
  });

  it('records asynchronous SES SNS MailboxFull bounce when SNS signature is valid and rejects forged payloads', async () => {
    clearSnsCertCache();
    const certDir = mkdtempSync(join(tmpdir(), 'sns-cert-'));
    const keyPath = join(certDir, 'sns.key');
    const certPath = join(certDir, 'sns.crt');
    let privateKeyPem = '';
    let certPem = '';
    try {
      execFileSync(
        'openssl',
        [
          'req',
          '-x509',
          '-newkey',
          'rsa:2048',
          '-nodes',
          '-keyout',
          keyPath,
          '-out',
          certPath,
          '-days',
          '1',
          '-subj',
          '/CN=sns.amazonaws.com',
        ],
        { stdio: 'ignore' },
      );
      privateKeyPem = readFileSync(keyPath, 'utf8');
      certPem = readFileSync(certPath, 'utf8');
    } finally {
      rmSync(certDir, { recursive: true, force: true });
    }

    const { service } = makeAuthService({
      user: {
        id: 'u1',
        email: 'reviewer@apple.com',
        isEmailVerified: false,
      },
    });

    const unsignedPayload: Record<string, string> = {
      Type: 'Notification',
      MessageId: 'sns-msg-1',
      TopicArn: 'arn:aws:sns:ap-northeast-2:123456789012:ses-bounces',
      Timestamp: new Date().toISOString(),
      SignatureVersion: '2',
      SigningCertURL: 'https://sns.ap-northeast-2.amazonaws.com/SimpleNotificationService-test.pem',
      Message: JSON.stringify({
        notificationType: 'Bounce',
        bounce: {
          bounceType: 'Transient',
          bounceSubType: 'MailboxFull',
          bouncedRecipients: [
            {
              emailAddress: 'reviewer@apple.com',
              diagnosticCode: 'smtp; 552 5.2.2 Over quota',
            },
          ],
        },
      }),
    };

    const signer = createSign('RSA-SHA256');
    signer.update(buildSnsStringToSign(unsignedPayload), 'utf8');
    signer.end();
    const validSignature = signer.sign(privateKeyPem, 'base64');

    const snsTextPayload = JSON.stringify({
      ...unsignedPayload,
      Signature: validSignature,
    });

    const handled = await service.handleSesEventNotification(snsTextPayload, {
      fetchCert: async () => certPem,
    });
    expect(handled).toEqual({ handled: true });

    const status = await service.checkEmailVerificationStatus('reviewer@apple.com');
    expect(status).toEqual({
      isVerified: false,
      bounced: true,
      bounceCode: 'MAILBOX_FULL',
    });

    // Rejects tampered message
    await expect(
      service.handleSesEventNotification(
        JSON.stringify({
          ...unsignedPayload,
          Message: JSON.stringify({ notificationType: 'Bounce', bounce: { bouncedRecipients: [{ emailAddress: 'victim@example.com' }] } }),
          Signature: validSignature,
        }),
        { fetchCert: async () => certPem },
      ),
    ).rejects.toThrow(UnauthorizedException);

    // Rejects untrusted SigningCertURL
    await expect(
      service.handleSesEventNotification(
        JSON.stringify({
          ...unsignedPayload,
          SigningCertURL: 'https://evil.example.com/cert.pem',
          Signature: validSignature,
        }),
        { fetchCert: async () => certPem },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('assertDeliverableEmailDomain rejects nonexistent or Null MX domains and fails open on transient timeouts', async () => {
    await expect(
      assertDeliverableEmailDomain('user@nonexistent.lidytalk-test', {
        resolveMx: jest.fn().mockRejectedValue({ code: 'ENOTFOUND' }),
        resolve4: jest.fn().mockRejectedValue({ code: 'ENOTFOUND' }),
        resolve6: jest.fn().mockRejectedValue({ code: 'ENOTFOUND' }),
      }),
    ).rejects.toMatchObject({
      status: HttpStatus.UNPROCESSABLE_ENTITY,
    });

    await expect(
      assertDeliverableEmailDomain('user@nullmx.example.org', {
        resolveMx: jest.fn().mockResolvedValue([{ exchange: '.', priority: 0 }]),
        resolve4: jest.fn(),
        resolve6: jest.fn(),
      }),
    ).rejects.toMatchObject({
      status: HttpStatus.UNPROCESSABLE_ENTITY,
    });

    await expect(
      assertDeliverableEmailDomain('user@slow-dns.org', {
        resolveMx: jest.fn().mockRejectedValue({ code: 'ETIMEOUT' }),
        resolve4: jest.fn(),
        resolve6: jest.fn(),
      }),
    ).resolves.toBeUndefined();

    await expect(
      assertDeliverableEmailDomain('user@valid-mail.org', {
        resolveMx: jest.fn().mockResolvedValue([{ exchange: 'mx.valid-mail.org', priority: 10 }]),
        resolve4: jest.fn(),
        resolve6: jest.fn(),
      }),
    ).resolves.toBeUndefined();
  });
});
