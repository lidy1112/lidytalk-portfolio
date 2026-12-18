'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { createServer } = require('node:http');
const {
  deriveAdminKeys,
  extractClientIp,
  sanitizeNextPath,
  createRateLimiter,
  createSessionManager,
} = require('./security.cjs');
const { createAdminRequestHandler } = require('./server.cjs');

const passwordHash = createHash('sha256').update('admin:secret-pass-123', 'utf8').digest();

async function withServer(handler, fn) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function extractHidden(html, name) {
  const match = new RegExp(`name="${name}" value="([^"]+)"`).exec(html);
  return match ? match[1] : '';
}

function cookiePair(setCookieHeader) {
  if (!setCookieHeader) return '';
  return String(setCookieHeader).split(';')[0];
}

test('deriveAdminKeys produces independent keys distinct from passwordHash', () => {
  const keys = deriveAdminKeys(passwordHash);
  assert.equal(keys.sessionKey.length, 32);
  assert.equal(keys.csrfKey.length, 32);
  assert.equal(keys.loginCsrfKey.length, 32);
  assert.notEqual(keys.sessionKey.toString('hex'), passwordHash.toString('hex'));
  assert.notEqual(keys.csrfKey.toString('hex'), passwordHash.toString('hex'));
  assert.notEqual(keys.sessionKey.toString('hex'), keys.csrfKey.toString('hex'));
});

test('extractClientIp only trusts forwarded IP from loopback proxy and sanitizeNextPath blocks open redirects', () => {
  assert.equal(
    extractClientIp({ socket: { remoteAddress: '127.0.0.1' }, headers: { 'x-admin-client-ip': '203.0.113.10' } }),
    '203.0.113.10',
  );
  assert.equal(
    extractClientIp({ socket: { remoteAddress: '198.51.100.9' }, headers: { 'x-admin-client-ip': '203.0.113.10' } }),
    '198.51.100.9',
  );
  assert.equal(
    extractClientIp({
      socket: { remoteAddress: '127.0.0.1' },
      headers: { 'x-real-ip': '127.0.0.1', 'x-forwarded-for': '127.0.0.1, 203.0.113.44' },
    }),
    '203.0.113.44',
  );
  assert.equal(sanitizeNextPath('//evil.com'), '/admin/');
  assert.equal(sanitizeNextPath('https://evil.com/admin/'), '/admin/');
  assert.equal(sanitizeNextPath('/admin/?tab=chats&page=2'), '/admin/?tab=chats&page=2');
});

test('createRateLimiter applies 5-attempt lockout with exponential backoff and resets on success', () => {
  let clock = 1_000_000;
  const limiter = createRateLimiter({ now: () => clock });
  const ip = '203.0.113.77';

  for (let i = 1; i <= 4; i++) {
    const r = limiter.recordFailure(ip);
    assert.equal(r.locked, false);
    assert.equal(r.remainingAttempts, 5 - i);
  }
  const fifth = limiter.recordFailure(ip);
  assert.equal(fifth.locked, true);
  assert.equal(fifth.retryAfterSec, 60);
  assert.equal(limiter.check(ip).allowed, false);

  clock += 61_000;
  assert.equal(limiter.check(ip).allowed, true);
  const escalated = limiter.recordFailure(ip);
  assert.equal(escalated.locked, true);
  assert.equal(escalated.retryAfterSec, 300);

  limiter.reset(ip);
  assert.equal(limiter.check(ip).allowed, true);
  assert.equal(limiter.check(ip).remainingAttempts, 5);
});

test('createSessionManager enforces idle timeout without refresh on non-touching polls', () => {
  let clock = 10_000;
  const keys = deriveAdminKeys(passwordHash);
  const sessions = createSessionManager({ ...keys, idleTimeoutMs: 60_000, absoluteTimeoutMs: 300_000, now: () => clock });
  const { token } = sessions.create('admin', '127.0.0.1');

  clock += 50_000;
  assert.equal(sessions.authenticate({ headers: { cookie: `lidytalk_admin_session=${token}` } }, { touch: false }).ok, true);

  clock += 20_000; // 70s since creation, never touched -> expired
  const expired = sessions.authenticate({ headers: { cookie: `lidytalk_admin_session=${token}` } }, { touch: true });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'expired');
});

test('admin HTTP handler enforces login, brute-force lockout, cookies, headers, CSRF, audit logs, and logout', async () => {
  let clock = 1_000_000;
  const auditEvents = [];
  const pool = {
    execute: async () => [[{ total: 0 }], []],
  };
  const handler = createAdminRequestHandler({
    pool,
    passwordHash,
    css: 'body { color: #111; }',
    monitoringCss: '',
    monitoringJs: '',
    now: () => clock,
    auditWriter: (line) => auditEvents.push(JSON.parse(line.replace('[ADMIN-AUDIT] ', ''))),
  });

  await withServer(handler, async (baseUrl) => {
    // 1. Unauthenticated /admin/ returns 401 HTML login form (compatible with boot-nas.sh, no WWW-Authenticate)
    const rootRes = await fetch(`${baseUrl}/admin/?tab=chats`, {
      headers: { 'x-forwarded-proto': 'https', 'x-admin-client-ip': '203.0.113.5' },
    });
    assert.equal(rootRes.status, 401);
    assert.equal(rootRes.headers.get('www-authenticate'), null);
    assert.equal(rootRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(rootRes.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
    const loginHtml = await rootRes.text();
    assert.ok(loginHtml.includes('action="/admin/login"'));
    const csrf = extractHidden(loginHtml, 'csrf');
    assert.ok(csrf.length > 20);

    // 2. Unauthenticated monitoring API returns 401 JSON, public stylesheet returns 200 CSS
    const api401 = await fetch(`${baseUrl}/admin/monitoring/api`);
    assert.equal(api401.status, 401);
    const css200 = await fetch(`${baseUrl}/admin/style.css`);
    assert.equal(css200.status, 200);

    // 3. Cross-site login POST or untrusted Origin: null without same-origin fetch metadata is rejected with 403
    const crossSite = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'sec-fetch-site': 'cross-site',
        'x-admin-client-ip': '203.0.113.5',
      },
      body: new URLSearchParams({ username: 'admin', password: 'wrong', csrf }).toString(),
    });
    assert.equal(crossSite.status, 403);

    const nullOriginNoMeta = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'null',
        'x-admin-client-ip': '203.0.113.5',
      },
      body: new URLSearchParams({ username: 'admin', password: 'wrong', csrf }).toString(),
    });
    assert.equal(nullOriginNoMeta.status, 403);

    // Chromium `Origin: null` with `Sec-Fetch-Site: same-origin` is allowed to reach CSRF/auth check (401/403 token check, not cross-origin block)
    const nullOriginSameSite = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'null',
        'sec-fetch-site': 'same-origin',
        'x-admin-client-ip': '203.0.113.6',
      },
      body: new URLSearchParams({ username: 'admin', password: 'wrong', csrf: 'invalid-csrf-token' }).toString(),
    });
    assert.equal(nullOriginSameSite.status, 403);
    assert.ok((await nullOriginSameSite.text()).includes('보안 토큰이 만료되었습니다'));

    // 4. Five failed logins lock out the offending IP (429 + Retry-After) without blocking another IP
    let currentCsrf = csrf;
    for (let i = 1; i <= 5; i++) {
      const failRes = await fetch(`${baseUrl}/admin/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'x-forwarded-proto': 'https',
          'x-admin-client-ip': '203.0.113.5',
        },
        body: new URLSearchParams({ username: 'admin', password: 'wrong', csrf: currentCsrf }).toString(),
      });
      const text = await failRes.text();
      currentCsrf = extractHidden(text, 'csrf');
      if (i < 5) {
        assert.equal(failRes.status, 401);
      } else {
        assert.equal(failRes.status, 429);
        assert.equal(failRes.headers.get('retry-after'), '60');
      }
    }

    // 5. Separate IP can still sign in cleanly and receive HttpOnly Secure SameSite=Strict cookie
    const getLogin = await fetch(`${baseUrl}/admin/login`, {
      headers: { 'x-forwarded-proto': 'https', 'x-admin-client-ip': '198.51.100.22' },
    });
    const loginCsrf2 = extractHidden(await getLogin.text(), 'csrf');
    const okRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '198.51.100.22',
      },
      body: new URLSearchParams({
        username: 'admin',
        password: 'secret-pass-123',
        csrf: loginCsrf2,
        next: '/admin/?tab=chats',
      }).toString(),
    });
    assert.equal(okRes.status, 303);
    assert.equal(okRes.headers.get('location'), '/admin/?tab=chats');
    const setCookie = okRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.includes('SameSite=Strict'));
    assert.ok(setCookie.includes('Secure'));
    assert.ok(setCookie.includes('Path=/admin'));
    const cookie = cookiePair(setCookie);

    // 6. Authenticated request renders page with Logout form; logout revokes session immediately
    const authedPage = await fetch(`${baseUrl}/admin/`, {
      headers: { cookie, 'x-forwarded-proto': 'https', 'x-admin-client-ip': '198.51.100.22' },
    });
    assert.equal(authedPage.status, 200);
    const authedHtml = await authedPage.text();
    const logoutCsrf = extractHidden(authedHtml, 'csrf');
    assert.ok(logoutCsrf.length > 20);

    const logoutRes = await fetch(`${baseUrl}/admin/logout`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        cookie,
        'content-type': 'application/x-www-form-urlencoded',
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '198.51.100.22',
      },
      body: new URLSearchParams({ csrf: logoutCsrf }).toString(),
    });
    assert.equal(logoutRes.status, 303);
    assert.ok((logoutRes.headers.get('set-cookie') || '').includes('Max-Age=0'));

    // Reusing old cookie after logout fails with 401
    const afterLogout = await fetch(`${baseUrl}/admin/`, {
      headers: { cookie, 'x-forwarded-proto': 'https', 'x-admin-client-ip': '198.51.100.22' },
    });
    assert.equal(afterLogout.status, 401);

    const eventNames = auditEvents.map((e) => e.event);
    assert.ok(eventNames.includes('CSRF_REJECTED'));
    assert.ok(eventNames.includes('LOGIN_FAILURE'));
    assert.ok(eventNames.includes('LOGIN_LOCKED'));
    assert.ok(eventNames.includes('LOGIN_SUCCESS'));
    assert.ok(eventNames.includes('LOGOUT'));
  });
});

test('GET /admin/logs requires authenticated admin session and serves logs JSON only after sign-in', async () => {
  const auditEvents = [];
  const fakeLogs = [{ timestamp: '2026-12-18T00:00:00.000Z', level: 'info', message: 'ok' }];
  const handler = createAdminRequestHandler({
    pool: { execute: async () => [[]] },
    passwordHash,
    now: () => 5_000_000,
    auditWriter: (line) => auditEvents.push(JSON.parse(line.replace(/^\[ADMIN-AUDIT\]\s*/, ''))),
    logsFetcher: async (_cfg, url) => {
      assert.equal(url.searchParams.get('limit'), '5');
      return fakeLogs;
    },
  });

  await withServer(handler, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/admin/logs?limit=5`, {
      headers: {
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '127.0.0.1',
      },
    });
    assert.equal(unauth.status, 401);
    const unauthJson = await unauth.json();
    assert.equal(unauthJson.error, 'Authentication required');

    const loginPage = await fetch(`${baseUrl}/admin/login`, {
      headers: { 'x-forwarded-proto': 'https', 'x-admin-client-ip': '198.51.100.33' },
    });
    const loginCsrf = extractHidden(await loginPage.text(), 'csrf');
    const loginRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '198.51.100.33',
      },
      body: new URLSearchParams({
        username: 'admin',
        password: 'secret-pass-123',
        csrf: loginCsrf,
        next: '/admin/',
      }).toString(),
    });
    assert.equal(loginRes.status, 303);
    const cookie = cookiePair(loginRes.headers.get('set-cookie'));

    const authed = await fetch(`${baseUrl}/admin/logs?limit=5`, {
      headers: {
        cookie,
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '198.51.100.33',
      },
    });
    assert.equal(authed.status, 200);
    assert.deepEqual(await authed.json(), fakeLogs);
    assert.ok(auditEvents.some((e) => e.event === 'LOGS_ACCESS'));
  });
});
