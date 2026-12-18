import { UnauthorizedException } from '@nestjs/common';
import { createVerify, X509Certificate } from 'node:crypto';
import * as https from 'node:https';

const SNS_CERT_HOST_RE = /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/i;
const SNS_CERT_PATH_RE = /^\/[A-Za-z0-9_.-]+\.pem$/;
const SNS_TOPIC_ARN_RE = /^arn:aws(?:-[a-z]+)?:sns:[a-z0-9-]+:\d{12}:[A-Za-z0-9_.-]+$/;
const CERT_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CERT_CACHE_SIZE = 32;
const MAX_CERT_BYTES = 64 * 1024;

const certCache = new Map<string, { pem: string; expiresAt: number }>();

export type SnsCertFetcher = (certUrl: string) => Promise<string>;

export interface VerifySnsOptions {
  allowedTopicArns?: string[];
  fetchCert?: SnsCertFetcher;
  now?: number;
}

/** Validate that an AWS SNS SigningCertURL is a safe, official AWS SNS PEM URL (SSRF-safe). */
export function assertValidSnsSigningCertUrl(rawUrl: unknown): URL {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new UnauthorizedException('Missing SNS SigningCertURL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new UnauthorizedException('Invalid SNS SigningCertURL.');
  }
  if (
    parsed.protocol !== 'https:' ||
    parsed.port !== '' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.search !== '' ||
    parsed.hash !== '' ||
    !SNS_CERT_HOST_RE.test(parsed.hostname) ||
    parsed.pathname.includes('..') ||
    !SNS_CERT_PATH_RE.test(parsed.pathname)
  ) {
    throw new UnauthorizedException('Untrusted SNS SigningCertURL.');
  }
  return parsed;
}

/** Build the canonical string-to-sign defined by the AWS SNS specification. */
export function buildSnsStringToSign(payload: Record<string, unknown>): string {
  const type = payload.Type;
  let keys: string[];
  if (type === 'Notification') {
    keys = [
      'Message',
      'MessageId',
      ...(typeof payload.Subject === 'string' ? ['Subject'] : []),
      'Timestamp',
      'TopicArn',
      'Type',
    ];
  } else if (type === 'SubscriptionConfirmation' || type === 'UnsubscribeConfirmation') {
    keys = ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'];
  } else {
    throw new UnauthorizedException('Unsupported SNS message type.');
  }

  let out = '';
  for (const key of keys) {
    const value = payload[key];
    if (typeof value !== 'string') {
      throw new UnauthorizedException(`Missing SNS signed field: ${key}.`);
    }
    out += `${key}\n${value}\n`;
  }
  return out;
}

async function fetchSnsCertificatePem(certUrl: string): Promise<string> {
  const now = Date.now();
  const cached = certCache.get(certUrl);
  if (cached && cached.expiresAt > now) {
    return cached.pem;
  }

  const pem = await new Promise<string>((resolve, reject) => {
    const req = https.get(certUrl, { timeout: 5000 }, (res) => {
      if ((res.statusCode ?? 0) !== 200) {
        res.resume();
        reject(new UnauthorizedException('Failed to fetch SNS signing certificate.'));
        return;
      }
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      res.on('data', (chunk: Buffer) => {
        totalBytes += chunk.length;
        if (totalBytes > MAX_CERT_BYTES) {
          req.destroy();
          reject(new UnauthorizedException('SNS signing certificate exceeds maximum size.'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      res.on('error', () => reject(new UnauthorizedException('Failed to read SNS signing certificate.')));
    });
    req.on('timeout', () => {
      req.destroy();
      reject(new UnauthorizedException('Timed out fetching SNS signing certificate.'));
    });
    req.on('error', () => reject(new UnauthorizedException('Error fetching SNS signing certificate.')));
  });

  if (certCache.size >= MAX_CERT_CACHE_SIZE) {
    const oldest = certCache.keys().next().value;
    if (oldest !== undefined) certCache.delete(oldest);
  }
  certCache.set(certUrl, { pem, expiresAt: now + CERT_CACHE_TTL_MS });
  return pem;
}

/** Verify an AWS SNS HTTP/HTTPS notification payload using its X.509 certificate and RSA signature. */
export async function verifySnsMessageSignature(
  payload: Record<string, unknown>,
  options: VerifySnsOptions = {},
): Promise<void> {
  const topicArn = typeof payload.TopicArn === 'string' ? payload.TopicArn.trim() : '';
  if (!SNS_TOPIC_ARN_RE.test(topicArn)) {
    throw new UnauthorizedException('Invalid SNS TopicArn.');
  }
  if (options.allowedTopicArns && options.allowedTopicArns.length > 0 && !options.allowedTopicArns.includes(topicArn)) {
    throw new UnauthorizedException('SNS TopicArn is not allowed.');
  }

  const signatureVersion = String(payload.SignatureVersion ?? '');
  if (signatureVersion !== '1' && signatureVersion !== '2') {
    throw new UnauthorizedException('Unsupported SNS SignatureVersion.');
  }

  const signature = typeof payload.Signature === 'string' ? payload.Signature.trim() : '';
  if (!signature || signature.length > 4096) {
    throw new UnauthorizedException('Missing SNS Signature.');
  }

  const rawCertUrl = payload.SigningCertURL ?? payload.SigningCertUrl;
  const parsedCertUrl = assertValidSnsSigningCertUrl(rawCertUrl);
  const stringToSign = buildSnsStringToSign(payload);

  const pem = await (options.fetchCert ?? fetchSnsCertificatePem)(parsedCertUrl.toString());

  let cert: X509Certificate;
  try {
    cert = new X509Certificate(pem);
  } catch {
    throw new UnauthorizedException('Invalid SNS X.509 certificate.');
  }

  const nowMs = options.now ?? Date.now();
  const validFromMs = Date.parse(cert.validFrom);
  const validToMs = Date.parse(cert.validTo);
  if (!Number.isFinite(validFromMs) || !Number.isFinite(validToMs) || nowMs < validFromMs || nowMs > validToMs) {
    throw new UnauthorizedException('SNS signing certificate is expired or not yet valid.');
  }

  const algorithm = signatureVersion === '2' ? 'RSA-SHA256' : 'RSA-SHA1';
  const verifier = createVerify(algorithm);
  verifier.update(stringToSign, 'utf8');
  verifier.end();

  let verified = false;
  try {
    verified = verifier.verify(cert.publicKey, signature, 'base64');
  } catch {
    verified = false;
  }

  if (!verified) {
    throw new UnauthorizedException('Invalid SNS message signature.');
  }
}

export function clearSnsCertCache(): void {
  certCache.clear();
}
