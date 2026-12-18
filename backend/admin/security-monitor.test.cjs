'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { createServer } = require('node:http');
const {
  isProtectedIp,
  blockIp,
  unblockIp,
  isIpBlocked,
  listBlockedIps,
  collectSecurityStatus,
  clearAlertCooldowns,
} = require('./security-monitor.cjs');
const { createAdminRequestHandler } = require('./server.cjs');

function createMockRedis() {
  const store = new Map();
  return {
    store,
    set: async (key, val, opts) => {
      store.set(key, { val, ttl: opts?.EX ?? -1 });
      return 'OK';
    },
    get: async (key) => (store.has(key) ? store.get(key).val : null),
    del: async (key) => (store.delete(key) ? 1 : 0),
    ttl: async (key) => (store.has(key) ? store.get(key).ttl : -2),
    scan: async (_cursor, opts) => {
      const prefix = String(opts?.MATCH || '').replace(/\*$/, '');
      const keys = Array.from(store.keys()).filter((k) => k.startsWith(prefix));
      return { cursor: 0, keys };
    },
  };
}

test('isProtectedIp protects loopback/private ranges and blockIp/unblockIp manage public IPs in Redis', async () => {
  assert.equal(isProtectedIp('127.0.0.1'), true);
  assert.equal(isProtectedIp('::ffff:127.0.0.1'), true);
  assert.equal(isProtectedIp('127.0.0.1'), true);
  assert.equal(isProtectedIp('10.0.0.5'), true);
  assert.equal(isProtectedIp('172.16.0.9'), true);
  assert.equal(isProtectedIp('203.0.113.55'), false);

  const redis = createMockRedis();
  const denied = await blockIp(redis, '127.0.0.1', { reason: 'should fail' });
  assert.equal(denied.ok, false);

  const ok = await blockIp(redis, '203.0.113.55', { reason: 'Brute force', ttlSeconds: 3600 });
  assert.equal(ok.ok, true);
  assert.equal(await isIpBlocked(redis, '203.0.113.55'), true);

  const list = await listBlockedIps(redis);
  assert.equal(list.length, 1);
  assert.equal(list[0].ip, '203.0.113.55');

  await unblockIp(redis, '203.0.113.55');
  assert.equal(await isIpBlocked(redis, '203.0.113.55'), false);
});

test('collectSecurityStatus detects brute force + single IP abuse, auto-blocks IP, and deduplicates alerts', async () => {
  clearAlertCooldowns();
  const nowMs = Date.now();
  const redis = createMockRedis();
  const insertedAlerts = [];
  const emailsSent = [];
  const webhooksSent = [];

  const attackLogs = [
    ...Array.from({ length: 30 }, () => ({
      source: 'RequestLogger',
      context: { statusCode: 401, ip: '198.51.100.77', url: '/auth/login' },
      createdAt: new Date(nowMs - 60_000),
    })),
    {
      source: 'AdminSecurity',
      context: { event: 'LOGIN_LOCKED', ip: '198.51.100.77', path: '/admin/login' },
      createdAt: new Date(nowMs - 30_000),
    },
  ];

  let findIdx = 0;
  const mongoCollection = {
    find: () => ({
      sort: () => ({
        limit: () => ({
          toArray: async () => {
            findIdx += 1;
            return findIdx % 2 === 1 ? attackLogs : insertedAlerts;
          },
        }),
      }),
    }),
    insertOne: async (doc) => {
      insertedAlerts.push(doc);
      return { insertedId: 'alert-1' };
    },
  };

  const status1 = await collectSecurityStatus(
    { MAIL_SERVER: 'smtp.example.com', MAIL_USERNAME: 'alert@example.com' },
    {
      now: () => nowMs,
      mongoCollection,
      redisClient: redis,
      dispatchAlerts: true,
      sendEmail: async (_cfg, alert, extra) => {
        emailsSent.push({ rule: alert.rule, autoBlocked: extra.autoBlocked });
        return true;
      },
      sendWebhook: async (_cfg, alert) => {
        webhooksSent.push(alert.rule);
        return true;
      },
    },
  );

  assert.equal(status1.threatLevel, 'high');
  assert.equal(status1.counts5m.http401, 30);
  assert.equal(status1.counts5m.adminLockouts, 1);
  assert.ok(status1.activeAlerts.some((a) => a.rule === 'ADMIN_BRUTE_FORCE'));
  assert.ok(status1.activeAlerts.some((a) => a.rule === 'HTTP_401_403_SPIKE'));
  assert.ok(status1.activeAlerts.some((a) => a.rule === 'SINGLE_IP_ABUSE'));
  assert.equal(await isIpBlocked(redis, '198.51.100.77'), true);
  assert.ok(emailsSent.length >= 3);
  assert.ok(webhooksSent.length >= 3);

  // Cooldown prevents duplicate email flood on subsequent poll 10s later
  const emailCountBefore = emailsSent.length;
  await collectSecurityStatus(
    { MAIL_SERVER: 'smtp.example.com', MAIL_USERNAME: 'alert@example.com' },
    {
      now: () => nowMs + 10_000,
      mongoCollection,
      redisClient: redis,
      dispatchAlerts: true,
      sendEmail: async () => {
        emailsSent.push({ rule: 'dup' });
        return true;
      },
      sendWebhook: async () => true,
    },
  );
  assert.equal(emailsSent.length, emailCountBefore);
});

test('POST /admin/security/block and unblock require auth + CSRF and enforce Redis blocklist', async () => {
  const passwordHash = createHash('sha256').update('admin:secret-pass-123', 'utf8').digest();
  const redis = createMockRedis();
  const handler = createAdminRequestHandler({
    pool: { execute: async () => [[], []] },
    config: { REDIS_HOST: '127.0.0.1' },
    passwordHash,
    redisClient: redis,
  });

  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Sign in
    const loginPage = await fetch(`${baseUrl}/admin/login`, {
      headers: { 'x-forwarded-proto': 'https', 'x-admin-client-ip': '203.0.113.10' },
    });
    const loginHtml = await loginPage.text();
    const loginCsrf = /name="csrf" value="([^"]+)"/.exec(loginHtml)?.[1];
    const signInRes = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '203.0.113.10',
        origin: baseUrl,
      },
      body: new URLSearchParams({ username: 'admin', password: 'secret-pass-123', csrf: loginCsrf, next: '/admin/monitoring' }),
    });
    assert.equal(signInRes.status, 303);
    const cookie = String(signInRes.headers.get('set-cookie')).split(';')[0];

    const monRes = await fetch(`${baseUrl}/admin/monitoring`, {
      headers: { cookie, 'x-forwarded-proto': 'https', 'x-admin-client-ip': '203.0.113.10' },
    });
    const monHtml = await monRes.text();
    const secCsrf = /name="security-csrf" content="([^"]+)"/.exec(monHtml)?.[1];
    assert.ok(secCsrf);

    // Block target attacker IP
    const blockRes = await fetch(`${baseUrl}/admin/security/block`, {
      method: 'POST',
      headers: {
        cookie,
        origin: baseUrl,
        'Content-Type': 'application/json',
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '203.0.113.10',
      },
      body: JSON.stringify({ ip: '198.51.100.88', csrf: secCsrf, ttlSeconds: 3600 }),
    });
    assert.equal(blockRes.status, 200);
    assert.equal(await isIpBlocked(redis, '198.51.100.88'), true);

    // Blocked IP receives 403 on admin endpoint
    const blockedReq = await fetch(`${baseUrl}/admin/login`, {
      headers: { 'x-forwarded-proto': 'https', 'x-admin-client-ip': '198.51.100.88' },
    });
    assert.equal(blockedReq.status, 403);

    // Unblock target IP
    const unblockRes = await fetch(`${baseUrl}/admin/security/unblock`, {
      method: 'POST',
      headers: {
        cookie,
        origin: baseUrl,
        'Content-Type': 'application/json',
        'x-forwarded-proto': 'https',
        'x-admin-client-ip': '203.0.113.10',
      },
      body: JSON.stringify({ ip: '198.51.100.88', csrf: secCsrf }),
    });
    assert.equal(unblockRes.status, 200);
    assert.equal(await isIpBlocked(redis, '198.51.100.88'), false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
