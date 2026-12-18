import { HttpException, HttpStatus } from '@nestjs/common';
import * as dnsPromises from 'node:dns/promises';

export type MailDeliveryErrorCode =
  | 'MAILBOX_FULL'
  | 'INVALID_RECIPIENT'
  | 'EMAIL_RATE_LIMITED'
  | 'EMAIL_DELIVERY_FAILED';

export interface ClassifiedMailError {
  code: MailDeliveryErrorCode;
  httpStatus: number;
  message: string;
  smtpCode?: number;
  command?: string;
  rejectedRecipients?: string[];
  rawMessage: string;
}

const MAILBOX_FULL_PATTERNS = [
  '5.2.2',
  'mailbox full',
  'over quota',
  'quota exceeded',
  'exceeded storage',
  'insufficient system storage',
  'user quota',
  'mailbox size',
];

const INVALID_RECIPIENT_PATTERNS = [
  '5.1.0',
  '5.1.1',
  '5.1.2',
  '5.1.3',
  'user unknown',
  'no such user',
  'does not exist',
  'invalid recipient',
  'mailbox unavailable',
  'recipient address rejected',
  'address rejected',
  'suppression list',
  'bad destination mailbox',
];

const RATE_LIMIT_PATTERNS = [
  '4.7.0',
  '4.7.1',
  'throttl',
  'rate limit',
  'too many',
  'daily sending quota',
  'maximum send rate',
];

function collectErrorStrings(err: Record<string, any>): string {
  const parts: string[] = [];
  for (const field of ['message', 'response', 'code', 'command']) {
    if (typeof err[field] === 'string' && err[field].trim()) {
      parts.push(err[field].trim());
    }
  }
  if (Array.isArray(err.rejectedErrors)) {
    for (const nested of err.rejectedErrors) {
      if (nested && typeof nested === 'object') {
        if (typeof nested.response === 'string') parts.push(nested.response);
        if (typeof nested.message === 'string') parts.push(nested.message);
      }
    }
  }
  return parts.join(' | ');
}

function extractSmtpCode(err: Record<string, any>, combinedText: string): number | undefined {
  const direct = Number(err.responseCode ?? err.statusCode);
  if (Number.isInteger(direct) && direct >= 400 && direct <= 599) {
    return direct;
  }
  const match = /\b([45]\d{2})\b/.exec(combinedText);
  if (match) {
    return Number(match[1]);
  }
  return undefined;
}

function extractRejectedRecipients(err: Record<string, any>): string[] | undefined {
  if (!Array.isArray(err.rejected) || err.rejected.length === 0) {
    return undefined;
  }
  return err.rejected
    .map((entry: unknown) => {
      if (typeof entry === 'string') return entry;
      if (entry && typeof entry === 'object' && 'address' in entry) {
        return String((entry as { address: unknown }).address);
      }
      return String(entry);
    })
    .filter(Boolean);
}

/**
 * Classifies Nodemailer/SMTP exceptions or Amazon SES bounce diagnostics
 * into structured client-facing delivery error codes.
 */
export function classifyMailDeliveryError(error: unknown): ClassifiedMailError {
  const record = (error && typeof error === 'object' ? error : {}) as Record<string, any>;
  const rawMessage =
    typeof error === 'string'
      ? error
      : collectErrorStrings(record) || String(error ?? 'Unknown mail error');
  const lower = rawMessage.toLowerCase();
  const smtpCode = extractSmtpCode(record, rawMessage);
  const command = typeof record.command === 'string' ? record.command : undefined;
  const rejectedRecipients = extractRejectedRecipients(record);

  if (
    smtpCode === 552 ||
    MAILBOX_FULL_PATTERNS.some((pattern) => lower.includes(pattern))
  ) {
    return {
      code: 'MAILBOX_FULL',
      httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
      message:
        'Cannot deliver verification email because the recipient mailbox is full.',
      smtpCode,
      command,
      rejectedRecipients,
      rawMessage,
    };
  }

  if (
    smtpCode === 550 ||
    smtpCode === 551 ||
    smtpCode === 553 ||
    INVALID_RECIPIENT_PATTERNS.some((pattern) => lower.includes(pattern))
  ) {
    return {
      code: 'INVALID_RECIPIENT',
      httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
      message:
        'Cannot deliver verification email because the recipient email address was rejected.',
      smtpCode,
      command,
      rejectedRecipients,
      rawMessage,
    };
  }

  if (
    smtpCode === 421 ||
    smtpCode === 454 ||
    RATE_LIMIT_PATTERNS.some((pattern) => lower.includes(pattern))
  ) {
    return {
      code: 'EMAIL_RATE_LIMITED',
      httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'Email delivery is temporarily rate limited. Please try again shortly.',
      smtpCode,
      command,
      rejectedRecipients,
      rawMessage,
    };
  }

  return {
    code: 'EMAIL_DELIVERY_FAILED',
    httpStatus: HttpStatus.BAD_GATEWAY,
    message: 'Failed to send verification email. Please check the email address and try again.',
    smtpCode,
    command,
    rejectedRecipients,
    rawMessage,
  };
}

/**
 * Throws a structured HttpException if Nodemailer resolved cleanly but still
 * reported rejected recipients in its SMTP response.
 */
export function assertSendMailAccepted(result: unknown): void {
  if (!result || typeof result !== 'object') return;
  const info = result as Record<string, any>;
  const hasRejected = Array.isArray(info.rejected) && info.rejected.length > 0;
  const hasRejectedErrors =
    Array.isArray(info.rejectedErrors) && info.rejectedErrors.length > 0;
  if (!hasRejected && !hasRejectedErrors) {
    return;
  }
  const classified = classifyMailDeliveryError({
    message: typeof info.response === 'string' ? info.response : 'Recipient rejected',
    response: info.response,
    rejected: info.rejected,
    rejectedErrors: info.rejectedErrors,
  });
  throw toMailHttpException(classified);
}

export function toMailHttpException(classified: ClassifiedMailError): HttpException {
  return new HttpException(
    {
      statusCode: classified.httpStatus,
      code: classified.code,
      message: classified.message,
      ...(classified.smtpCode ? { smtpCode: classified.smtpCode } : {}),
    },
    classified.httpStatus,
  );
}

export function classifySesBounceSubType(
  bounceSubType?: string,
  diagnosticCode?: string,
): MailDeliveryErrorCode {
  const sub = (bounceSubType ?? '').toLowerCase();
  if (sub === 'mailboxfull' || sub === 'messageTooLarge'.toLowerCase()) {
    return 'MAILBOX_FULL';
  }
  if (
    sub === 'noemail' ||
    sub === 'suppressed' ||
    sub === 'onaccountsuppressionlist' ||
    sub === 'general'
  ) {
    if (diagnosticCode) {
      return classifyMailDeliveryError(diagnosticCode).code;
    }
    return sub === 'general' ? 'EMAIL_DELIVERY_FAILED' : 'INVALID_RECIPIENT';
  }
  if (diagnosticCode) {
    return classifyMailDeliveryError(diagnosticCode).code;
  }
  return 'EMAIL_DELIVERY_FAILED';
}

export interface EmailDomainResolver {
  resolveMx: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;
  resolve4: (domain: string) => Promise<string[]>;
  resolve6: (domain: string) => Promise<string[]>;
}

const RESERVED_NON_DELIVERABLE_TLDS = ['.invalid', '.local', '.localhost', '.internal', '.arpa'];

/**
 * Validates that an email's domain has deliverable MX (or A/AAAA) records
 * before delegating to Amazon SES SMTP (which otherwise returns 250 OK and
 * bounces asynchronously). Fails open on transient DNS timeouts/SERVFAIL.
 */
export async function assertDeliverableEmailDomain(
  email: string,
  resolver?: EmailDomainResolver,
): Promise<void> {
  const atIndex = email.lastIndexOf('@');
  if (atIndex < 1 || atIndex === email.length - 1) {
    throw toMailHttpException({
      code: 'INVALID_RECIPIENT',
      httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
      message: 'Cannot deliver verification email because the email address format is invalid.',
      rawMessage: 'Malformed email domain',
    });
  }

  const domain = email.slice(atIndex + 1).trim().toLowerCase();
  if (RESERVED_NON_DELIVERABLE_TLDS.some((tld) => domain.endsWith(tld) || domain === tld.slice(1))) {
    throw toMailHttpException({
      code: 'INVALID_RECIPIENT',
      httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
      message:
        'Cannot deliver verification email because the recipient domain cannot receive mail.',
      rawMessage: `Reserved non-deliverable domain: ${domain}`,
    });
  }

  if (!resolver && (process.env.JEST_WORKER_ID || process.env.NODE_ENV === 'test')) {
    return;
  }

  const dns = resolver ?? dnsPromises;
  const withTimeout = <T>(p: Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject({ code: 'ETIMEOUT' }), 2500);
      p.then(
        (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        },
      );
    });

  try {
    const mx = await withTimeout(dns.resolveMx(domain));
    if (Array.isArray(mx) && mx.length > 0) {
      // RFC 7505 Null MX ("0 .") explicitly signals domain accepts no email.
      const hasValidMx = mx.some((rec) => rec.exchange && rec.exchange !== '.');
      if (!hasValidMx) {
        throw toMailHttpException({
          code: 'INVALID_RECIPIENT',
          httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
          message:
            'Cannot deliver verification email because the recipient domain does not accept email.',
          rawMessage: `Null MX record for ${domain}`,
        });
      }
      return;
    }
  } catch (err: any) {
    if (err instanceof HttpException) throw err;
    const code = String(err?.code ?? '');
    if (code !== 'ENOTFOUND' && code !== 'ENODATA') {
      // Transient DNS issue (ETIMEOUT/ESERVFAIL): allow SMTP send attempt rather than false negative.
      return;
    }
  }

  // RFC 5321 fallback: check A/AAAA when MX is absent.
  for (const lookup of [() => withTimeout(dns.resolve4(domain)), () => withTimeout(dns.resolve6(domain))]) {
    try {
      const ips = await lookup();
      if (Array.isArray(ips) && ips.length > 0) return;
    } catch (err: any) {
      const code = String(err?.code ?? '');
      if (code !== 'ENOTFOUND' && code !== 'ENODATA') {
        return;
      }
    }
  }

  throw toMailHttpException({
    code: 'INVALID_RECIPIENT',
    httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      'Cannot deliver verification email because the recipient email domain does not exist or cannot receive mail.',
    rawMessage: `No MX/A/AAAA DNS records for ${domain}`,
  });
}
