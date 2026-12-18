'use strict';

const { createHmac, hkdfSync, randomBytes, timingSafeEqual } = require('node:crypto');

const SESSION_COOKIE_NAME = 'lidytalk_admin_session';
const SAFE_IP_RE = /^[0-9a-fA-F:.]{2,64}$/;
const DEFAULT_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const DEFAULT_ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
const DEFAULT_LOGIN_CSRF_TTL_MS = 30 * 60 * 1000;
const DEFAULT_ACTION_CSRF_TTL_MS = 2 * 60 * 60 * 1000;
const BACKOFF_STAGES_SEC = [60, 300, 900, 3600];

/** Normalize an IP address by stripping whitespace and IPv4-mapped IPv6 prefixes. */
function normalizeIp(rawIp) {
  const trimmed = String(rawIp || '').trim();
  if (!trimmed) return 'unknown';
  return trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
}

/** Return true when the socket peer address is the local host loopback interface. */
function isLoopbackAddress(rawIp) {
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(String(rawIp || '').trim());
}

/**
 * Resolve the client IP from a trusted local reverse proxy when available,
 * preventing external callers from spoofing forwarded headers directly.
 */
function extractClientIp(req) {
  const remote = req?.socket?.remoteAddress;
  if (isLoopbackAddress(remote)) {
    const forwarded = String(req?.headers?.['x-admin-client-ip'] ?? '').trim();
    if (SAFE_IP_RE.test(forwarded)) {
      return normalizeIp(forwarded);
    }
    const rawXff = req?.headers?.['x-forwarded-for'];
    const xffStr = Array.isArray(rawXff) ? rawXff.join(',') : String(rawXff ?? '');
    const rightmostXff = xffStr
      .split(',')
      .map((part) => part.trim())
      .filter((part) => SAFE_IP_RE.test(part))
      .pop();
    if (rightmostXff) {
      return normalizeIp(rightmostXff);
    }
    const realIp = String(req?.headers?.['x-real-ip'] ?? '').trim();
    if (SAFE_IP_RE.test(realIp)) {
      return normalizeIp(realIp);
    }
  }
  return normalizeIp(remote);
}

/** Return true when the trusted local proxy indicates an HTTPS client connection. */
function isHttpsRequest(req) {
  if (!isLoopbackAddress(req?.socket?.remoteAddress)) return false;
  const proto = String(req?.headers?.['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return proto === 'https';
}

/** Restrict post-login redirect targets to safe relative `/admin` paths on this origin. */
function sanitizeNextPath(rawNext, fallback = '/admin/') {
  const candidate = String(rawNext || '').trim();
  if (!candidate || !candidate.startsWith('/admin')) return fallback;
  if (candidate.startsWith('//') || /[\r\n\\]/.test(candidate)) return fallback;
  try {
    const parsed = new URL(candidate, 'https://lidytalk.local');
    if (parsed.origin !== 'https://lidytalk.local' || !parsed.pathname.startsWith('/admin')) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}

/** Derive independent signing keys so the stored password hash is never reused as an HMAC key. */
function deriveAdminKeys(passwordHash, runtimeSalt = randomBytes(32)) {
  if (!Buffer.isBuffer(passwordHash) || passwordHash.length !== 32) {
    throw new Error('Invalid administrator password hash buffer');
  }
  const salt = Buffer.isBuffer(runtimeSalt) ? runtimeSalt : Buffer.from(runtimeSalt);
  return {
    sessionKey: Buffer.from(hkdfSync('sha256', passwordHash, salt, 'lidytalk-admin-session-v1', 32)),
    csrfKey: Buffer.from(hkdfSync('sha256', passwordHash, salt, 'lidytalk-admin-csrf-v1', 32)),
    loginCsrfKey: Buffer.from(hkdfSync('sha256', randomBytes(32), salt, 'lidytalk-admin-login-csrf-v1', 32)),
  };
}

/** Compare constant-time SHA-256 of `username:password` against `.password-sha256`. */
function verifyAdminCredentials(passwordHash, username, password) {
  if (typeof username !== 'string' || typeof password !== 'string') return false;
  if (!username || !password || Buffer.byteLength(username) > 128 || Buffer.byteLength(password) > 256) {
    return false;
  }
  const { createHash } = require('node:crypto');
  const suppliedHash = createHash('sha256').update(`${username}:${password}`, 'utf8').digest();
  return suppliedHash.length === passwordHash.length && timingSafeEqual(passwordHash, suppliedHash);
}

/** Timing-safe hex HMAC comparison helper. */
function signHex(key, payload) {
  return createHmac('sha256', key).update(payload).digest('hex');
}

function safeEqualHex(expectedHex, suppliedHex) {
  if (typeof suppliedHex !== 'string' || suppliedHex.length !== expectedHex.length) return false;
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(suppliedHex, 'hex');
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Create a sliding-window IP rate limiter with exponential backoff lockouts
 * plus a global burst cap to slow distributed credential stuffing.
 */
function createRateLimiter({
  maxFailures = 5,
  windowMs = 15 * 60 * 1000,
  penaltyResetMs = 24 * 60 * 60 * 1000,
  backoffSeconds = BACKOFF_STAGES_SEC,
  globalMaxFailures = 40,
  globalWindowMs = 10 * 60 * 1000,
  maxTrackedIps = 5000,
  now = () => Date.now(),
} = {}) {
  const byIp = new Map();
  let globalTimestamps = [];

  function prune(currentNow) {
    globalTimestamps = globalTimestamps.filter((ts) => currentNow - ts < globalWindowMs);
    if (byIp.size <= maxTrackedIps) return;
    for (const [key, entry] of byIp) {
      const inactive = currentNow - entry.lastAttemptAt > penaltyResetMs && entry.lockedUntil <= currentNow;
      if (inactive) byIp.delete(key);
      if (byIp.size <= maxTrackedIps) break;
    }
    while (byIp.size > maxTrackedIps) {
      const oldestKey = byIp.keys().next().value;
      if (oldestKey === undefined) break;
      byIp.delete(oldestKey);
    }
  }

  function check(ip) {
    const currentNow = now();
    prune(currentNow);
    const entry = byIp.get(ip);
    if (entry && entry.lockedUntil > currentNow) {
      return {
        allowed: false,
        reason: 'ip_locked',
        retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - currentNow) / 1000)),
        stage: entry.stage,
      };
    }
    if (globalTimestamps.length >= globalMaxFailures) {
      const oldest = globalTimestamps[0];
      return {
        allowed: false,
        reason: 'global_limit',
        retryAfterSec: Math.max(1, Math.ceil((oldest + globalWindowMs - currentNow) / 1000)),
        stage: 0,
      };
    }
    return { allowed: true, retryAfterSec: 0, remainingAttempts: Math.max(0, maxFailures - (entry?.failuresInWindow ?? 0)) };
  }

  function recordFailure(ip) {
    const currentNow = now();
    prune(currentNow);
    globalTimestamps.push(currentNow);

    let entry = byIp.get(ip);
    if (!entry || currentNow - entry.lastAttemptAt > penaltyResetMs) {
      entry = {
        failuresInWindow: 0,
        windowStart: currentNow,
        lastAttemptAt: currentNow,
        lockedUntil: 0,
        stage: 0,
      };
    } else if (currentNow - entry.windowStart > windowMs) {
      entry.failuresInWindow = 0;
      entry.windowStart = currentNow;
    }

    entry.failuresInWindow += 1;
    entry.lastAttemptAt = currentNow;

    let locked = false;
    let retryAfterSec = 0;
    // Trigger initial lock at maxFailures, or escalate immediately if failing again after a prior lock.
    if (entry.failuresInWindow >= maxFailures || entry.stage > 0) {
      const idx = Math.min(entry.stage, backoffSeconds.length - 1);
      retryAfterSec = backoffSeconds[idx];
      entry.lockedUntil = currentNow + retryAfterSec * 1000;
      entry.stage = Math.min(entry.stage + 1, backoffSeconds.length);
      entry.failuresInWindow = 0;
      entry.windowStart = currentNow;
      locked = true;
    }

    byIp.set(ip, entry);
    return {
      locked,
      retryAfterSec,
      remainingAttempts: locked ? 0 : Math.max(0, maxFailures - entry.failuresInWindow),
      stage: entry.stage,
    };
  }

  function reset(ip) {
    byIp.delete(ip);
  }

  return { check, recordFailure, reset };
}

/** Parse Cookie request header safely into a name -> decodedValue map. */
function parseCookies(cookieHeader) {
  const result = Object.create(null);
  if (typeof cookieHeader !== 'string' || !cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawVal);
    } catch {
      result[name] = rawVal;
    }
  }
  return result;
}

/** Issue and verify time-bound HMAC-signed CSRF tokens scoped to a session or action. */
function createCsrfToken(key, scope, { sid = '', ttlMs = DEFAULT_ACTION_CSRF_TTL_MS, now = Date.now() } = {}) {
  const expiresAt = now + ttlMs;
  const nonce = randomBytes(12).toString('hex');
  const sig = signHex(key, `${sid}:${scope}:${expiresAt}:${nonce}`);
  return `${expiresAt}.${nonce}.${sig}`;
}

function verifyCsrfToken(key, scope, submittedToken, { sid = '', now = Date.now() } = {}) {
  if (typeof submittedToken !== 'string') return false;
  const parts = submittedToken.split('.');
  if (parts.length !== 3) return false;
  const [expiresStr, nonce, sig] = parts;
  if (!/^\d+$/.test(expiresStr) || !/^[0-9a-f]{24}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(sig)) {
    return false;
  }
  const expiresAt = Number(expiresStr);
  if (!Number.isSafeInteger(expiresAt) || now > expiresAt) return false;
  const expectedSig = signHex(key, `${sid}:${scope}:${expiresAt}:${nonce}`);
  return safeEqualHex(expectedSig, sig);
}

/**
 * Manage signed server-backed HttpOnly admin sessions with idle + absolute expiration
 * and immediate revocation on logout.
 */
function createSessionManager({
  sessionKey,
  csrfKey,
  loginCsrfKey,
  idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  absoluteTimeoutMs = DEFAULT_ABSOLUTE_TIMEOUT_MS,
  loginCsrfTtlMs = DEFAULT_LOGIN_CSRF_TTL_MS,
  maxSessions = 200,
  now = () => Date.now(),
}) {
  const sessions = new Map();

  function evictExpired(currentNow) {
    for (const [sid, s] of sessions) {
      if (currentNow > s.expiresAt || currentNow - s.lastSeenAt > idleTimeoutMs) {
        sessions.delete(sid);
      }
    }
    while (sessions.size >= maxSessions) {
      const oldestSid = sessions.keys().next().value;
      if (oldestSid === undefined) break;
      sessions.delete(oldestSid);
    }
  }

  function create(username, ip) {
    const currentNow = now();
    evictExpired(currentNow);
    const sid = randomBytes(24).toString('base64url');
    const expiresAt = currentNow + absoluteTimeoutMs;
    const sig = signHex(sessionKey, `${sid}.${expiresAt}`);
    const token = `${sid}.${expiresAt}.${sig}`;
    const session = {
      sid,
      username: String(username),
      ip,
      createdAt: currentNow,
      lastSeenAt: currentNow,
      expiresAt,
    };
    sessions.set(sid, session);
    return { token, session };
  }

  function authenticate(req, { touch = true } = {}) {
    const cookies = parseCookies(req?.headers?.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) return { ok: false, reason: 'missing' };

    const parts = String(token).split('.');
    if (parts.length !== 3) return { ok: false, reason: 'malformed' };
    const [sid, expiresStr, sig] = parts;
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(sid) || !/^\d+$/.test(expiresStr) || !/^[0-9a-f]{64}$/.test(sig)) {
      return { ok: false, reason: 'malformed' };
    }

    const expectedSig = signHex(sessionKey, `${sid}.${expiresStr}`);
    if (!safeEqualHex(expectedSig, sig)) {
      return { ok: false, reason: 'bad_signature' };
    }

    const session = sessions.get(sid);
    if (!session) return { ok: false, reason: 'unknown' };

    const currentNow = now();
    if (currentNow > session.expiresAt || currentNow - session.lastSeenAt > idleTimeoutMs) {
      sessions.delete(sid);
      return { ok: false, reason: 'expired' };
    }

    if (touch) {
      session.lastSeenAt = currentNow;
    }
    return { ok: true, session };
  }

  function revoke(sid) {
    if (sid) sessions.delete(sid);
  }

  function buildSetCookie(token, isHttps) {
    const maxAgeSec = Math.max(60, Math.floor(absoluteTimeoutMs / 1000));
    return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${isHttps ? '; Secure' : ''}`;
  }

  function buildClearCookie(isHttps) {
    return `${SESSION_COOKIE_NAME}=; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=0${isHttps ? '; Secure' : ''}`;
  }

  function issueLoginCsrf() {
    return createCsrfToken(loginCsrfKey, 'login', { ttlMs: loginCsrfTtlMs, now: now() });
  }

  function verifyLoginCsrf(token) {
    return verifyCsrfToken(loginCsrfKey, 'login', token, { now: now() });
  }

  function issueActionCsrf(sid, scope) {
    return createCsrfToken(csrfKey, scope, { sid, ttlMs: DEFAULT_ACTION_CSRF_TTL_MS, now: now() });
  }

  function verifyActionCsrf(sid, scope, token) {
    return verifyCsrfToken(csrfKey, scope, token, { sid, now: now() });
  }

  return {
    create,
    authenticate,
    revoke,
    buildSetCookie,
    buildClearCookie,
    issueLoginCsrf,
    verifyLoginCsrf,
    issueActionCsrf,
    verifyActionCsrf,
    activeCount: () => sessions.size,
  };
}

/** Reject cross-site POST submissions using Fetch Metadata and Origin/Host comparison. */
function isSameOriginPost(req) {
  const fetchSite = String(req?.headers?.['sec-fetch-site'] ?? '').trim().toLowerCase();
  if (fetchSite && !['same-origin', 'same-site', 'none'].includes(fetchSite)) {
    return false;
  }
  const rawHost = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const host = rawHost.replace(/:443$/, '');
  const origin = String(req?.headers?.origin ?? '').trim();
  if (origin === 'null') {
    // Chromium sends `Origin: null` on form POSTs when Referrer-Policy is `no-referrer`;
    // only allow null Origin when Fetch Metadata confirms `sec-fetch-site: same-origin`.
    return fetchSite === 'same-origin';
  }
  if (origin) {
    if (!host) return false;
    try {
      const originUrl = new URL(origin);
      if (originUrl.host.toLowerCase() !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** Read and size-limit an allowed request body by byte length. */
async function readFormBody(req, maxBytes = 12_000, allowedTypes = ['application/x-www-form-urlencoded']) {
  const contentType = String(req?.headers?.['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  if (contentType && !allowedTypes.includes(contentType)) {
    const err = new Error('Unsupported Media Type');
    err.status = 415;
    throw err;
  }
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      const err = new Error('Payload Too Large');
      err.status = 413;
      throw err;
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Build baseline defense-in-depth HTTP headers for all admin responses. */
function buildSecurityHeaders(req, extra = {}) {
  const headers = {
    ...extra,
    'Cache-Control': 'no-store, private',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; media-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  };
  if (isHttpsRequest(req)) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

/** Emit structured security audit log lines without recording passwords, cookies, or secrets. */
function createAuditLogger(writer = (line, warn) => (warn ? console.warn(line) : console.log(line))) {
  return function logAudit(event, fields = {}, warn = false) {
    const clean = { ts: new Date().toISOString(), event };
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined || value === null || value === '') continue;
      clean[key] = typeof value === 'string' ? value.replace(/[\r\n]/g, ' ').slice(0, 160) : value;
    }
    writer(`[ADMIN-AUDIT] ${JSON.stringify(clean)}`, warn);
  };
}

module.exports = {
  SESSION_COOKIE_NAME,
  normalizeIp,
  isLoopbackAddress,
  extractClientIp,
  isHttpsRequest,
  sanitizeNextPath,
  deriveAdminKeys,
  verifyAdminCredentials,
  createRateLimiter,
  parseCookies,
  createCsrfToken,
  verifyCsrfToken,
  createSessionManager,
  isSameOriginPost,
  readFormBody,
  buildSecurityHeaders,
  createAuditLogger,
};
