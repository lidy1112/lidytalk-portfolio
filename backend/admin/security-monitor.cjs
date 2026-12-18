'use strict';

const nodemailer = require('nodemailer');

const BLOCKED_IP_PREFIX = 'security:blocked_ip:';
const SAFE_IP_RE = /^[0-9a-fA-F:.]{2,64}$/;
const DEFAULT_BLOCK_TTL_SEC = 3600;
const ALERT_COOLDOWN_MS = 15 * 60 * 1000;
const WINDOW_5M_MS = 5 * 60 * 1000;
const WINDOW_15M_MS = 15 * 60 * 1000;

const alertCooldowns = new Map();
let cachedTransporter = null;
let cachedTransportKey = '';

function normalizeIp(rawIp) {
  const ip = String(rawIp || '').trim().replace(/^::ffff:/, '');
  return SAFE_IP_RE.test(ip) ? ip : '';
}

function isProtectedIp(rawIp) {
  const ip = normalizeIp(rawIp);
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (/^10\./.test(ip) || /^192\.168\./.test(ip)) return true;
  const m172 = /^172\.(\d+)\./.exec(ip);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

async function blockIp(redisClient, rawIp, opts = {}) {
  const ip = normalizeIp(rawIp);
  if (!ip || isProtectedIp(ip)) {
    return { ok: false, reason: 'protected_or_invalid_ip' };
  }
  if (!redisClient) {
    return { ok: false, reason: 'redis_unavailable' };
  }
  const ttlSeconds = Math.max(60, Math.min(7 * 86400, Number(opts.ttlSeconds || DEFAULT_BLOCK_TTL_SEC)));
  const record = {
    ip,
    reason: String(opts.reason || 'Suspicious activity').slice(0, 200),
    source: String(opts.source || 'manual').slice(0, 32),
    actor: String(opts.actor || '').slice(0, 64),
    blockedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
  };
  await redisClient.set(`${BLOCKED_IP_PREFIX}${ip}`, JSON.stringify(record), { EX: ttlSeconds });
  return { ok: true, record, ttlSeconds };
}

async function unblockIp(redisClient, rawIp) {
  const ip = normalizeIp(rawIp);
  if (!ip || !redisClient) return { ok: false };
  const removed = await redisClient.del(`${BLOCKED_IP_PREFIX}${ip}`);
  return { ok: true, removed: Number(removed || 0) > 0, ip };
}

async function isIpBlocked(redisClient, rawIp) {
  const ip = normalizeIp(rawIp);
  if (!ip || isProtectedIp(ip) || !redisClient) return false;
  try {
    const val = await redisClient.get(`${BLOCKED_IP_PREFIX}${ip}`);
    return val !== null;
  } catch {
    return false;
  }
}

async function listBlockedIps(redisClient) {
  if (!redisClient) return [];
  try {
    const keys = [];
    let cursor = 0;
    do {
      const reply = await redisClient.scan(cursor, { MATCH: `${BLOCKED_IP_PREFIX}*`, COUNT: 100 });
      cursor = Number(reply?.cursor ?? 0);
      if (Array.isArray(reply?.keys)) {
        for (const k of reply.keys) {
          keys.push(k);
          if (keys.length >= 200) break;
        }
      }
    } while (cursor !== 0 && keys.length < 200);

    if (keys.length === 0) return [];
    const results = await Promise.all(
      keys.map(async (key) => {
        const [raw, ttl] = await Promise.all([redisClient.get(key), redisClient.ttl(key)]);
        const ip = key.slice(BLOCKED_IP_PREFIX.length);
        let parsed = {};
        if (raw) {
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = {};
          }
        }
        return {
          ip,
          reason: parsed.reason || 'Blocked',
          source: parsed.source || 'manual',
          actor: parsed.actor || '',
          blockedAt: parsed.blockedAt || null,
          ttlSec: Number(ttl ?? 0),
        };
      }),
    );
    return results.sort((a, b) => String(b.blockedAt || '').localeCompare(String(a.blockedAt || '')));
  } catch {
    return [];
  }
}

async function persistSecurityAuditEvent(col, event, fields = {}, warn = false) {
  if (!col || typeof col.insertOne !== 'function') return;
  try {
    await col.insertOne({
      level: warn ? 'warn' : 'info',
      message: `Admin security event: ${event}`,
      source: 'AdminSecurity',
      operation: `admin-security:${event}`,
      tags: ['security', 'admin', String(event).toLowerCase()],
      context: {
        event,
        ...fields,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } catch {
    // Non-fatal: never interrupt admin auth/response path.
  }
}

function summarizeThreatRules({ counts5m, counts15m, suspectIps, servicesOk }) {
  const alerts = [];

  if (counts5m.adminLockouts >= 1 || counts15m.adminFailures >= 5) {
    alerts.push({
      rule: 'ADMIN_BRUTE_FORCE',
      severity: counts5m.adminLockouts >= 2 ? 'critical' : 'high',
      title: '관리자 로그인 무차별 대입 시도 감지',
      detail: `최근 5분 잠금 ${counts5m.adminLockouts}회 · 15분 로그인 실패 ${counts15m.adminFailures}회`,
      actorKey: suspectIps.find((x) => x.adminFails > 0)?.ip || 'global',
    });
  }

  if (counts15m.adminCsrf >= 3) {
    alerts.push({
      rule: 'ADMIN_CSRF_PROBE',
      severity: 'high',
      title: '관리자 CSRF/교차출처 요청 시도 감지',
      detail: `최근 15분 CSRF 거부 ${counts15m.adminCsrf}회`,
      actorKey: suspectIps[0]?.ip || 'global',
    });
  }

  const authReject5m = counts5m.http401 + counts5m.http403;
  if (authReject5m >= 25) {
    alerts.push({
      rule: 'HTTP_401_403_SPIKE',
      severity: authReject5m >= 60 ? 'critical' : 'high',
      title: '인증/권한 거부(401·403) 급증',
      detail: `최근 5분 401 ${counts5m.http401}건 · 403 ${counts5m.http403}건`,
      actorKey: suspectIps[0]?.ip || 'global',
    });
  }

  if (counts5m.http429 >= 10) {
    alerts.push({
      rule: 'HTTP_429_FLOOD',
      severity: counts5m.http429 >= 30 ? 'high' : 'elevated',
      title: 'Rate Limit(429) 초과 급증',
      detail: `최근 5분 429 차단 ${counts5m.http429}건`,
      actorKey: suspectIps[0]?.ip || 'global',
    });
  }

  if (counts5m.http5xx >= 10) {
    alerts.push({
      rule: 'HTTP_5XX_SPIKE',
      severity: 'critical',
      title: '서버 5xx 오류 급증',
      detail: `최근 5분 5xx 응답 ${counts5m.http5xx}건`,
      actorKey: 'server',
    });
  }

  for (const s of suspectIps) {
    if (!isProtectedIp(s.ip) && (s.total >= 30 || s.adminLockouts >= 2)) {
      alerts.push({
        rule: 'SINGLE_IP_ABUSE',
        severity: 'high',
        title: `단일 IP 비정상 집중 공격 (${s.ip})`,
        detail: `최근 15분 거부/실패 ${s.total}건 (401:${s.c401}, 403:${s.c403}, 429:${s.c429}, 관리자실패:${s.adminFails})`,
        actorKey: s.ip,
        autoBlockIp: s.ip,
      });
    }
  }

  if (servicesOk && (!servicesOk.api || !servicesOk.db || !servicesOk.redis)) {
    const down = [
      !servicesOk.api ? 'API' : null,
      !servicesOk.db ? 'MariaDB' : null,
      !servicesOk.redis ? 'Redis' : null,
    ].filter(Boolean);
    alerts.push({
      rule: 'CORE_SERVICE_DOWN',
      severity: 'critical',
      title: `핵심 서비스 응답 이상 (${down.join(', ')})`,
      detail: `상태 점검 실패: ${down.join(', ')}`,
      actorKey: down.join(','),
    });
  }

  const rank = { normal: 0, elevated: 1, high: 2, critical: 3 };
  let threatLevel = 'normal';
  for (const a of alerts) {
    if ((rank[a.severity] ?? 0) > rank[threatLevel]) {
      threatLevel = a.severity;
    }
  }

  return { threatLevel, alerts };
}

async function getMailerTransporter(config) {
  const host = String(config.MAIL_SERVER || '').trim();
  const port = Number(config.MAIL_PORT || 587);
  const user = String(config.MAIL_USERNAME || '').trim();
  const pass = String(config.MAIL_PASSWORD || '').trim();
  if (!host || !user || !pass) return null;

  const key = `${host}:${port}:${user}`;
  if (cachedTransporter && cachedTransportKey === key) {
    return cachedTransporter;
  }
  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false,
      checkServerIdentity: () => undefined,
    },
  });
  cachedTransportKey = key;
  return cachedTransporter;
}

async function sendAlertEmail(config, alert, extra = {}) {
  if (process.env.NODE_ENV === 'test' || config.SECURITY_ALERTS_ENABLED === 'false') {
    return false;
  }
  const to = String(config.SECURITY_ALERT_EMAIL || config.MAIL_FROM || config.MAIL_USERNAME || '').trim();
  if (!to) return false;
  const transporter = await getMailerTransporter(config);
  if (!transporter) return false;

  const fromName = config.MAIL_FROM_NAME || 'LidyTalk Security';
  const fromAddr = config.MAIL_FROM || config.MAIL_USERNAME;
  const kstTime = new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Asia/Seoul',
  }).format(new Date());

  const subject = `[LidyTalk 보안경보][${alert.severity.toUpperCase()}] ${alert.title}`;
  const text = [
    `발생 시각(KST): ${kstTime}`,
    `규칙: ${alert.rule}`,
    `심각도: ${alert.severity}`,
    `상세: ${alert.detail}`,
    extra.autoBlocked ? `자동 대응: ${extra.autoBlocked} (1시간 임시 차단)` : '자동 대응: 없음',
    `대시보드: https://lidytalk.com/admin/monitoring`,
  ].join('\n');

  await transporter.sendMail({
    from: `"${fromName}" <${fromAddr}>`,
    to,
    subject,
    text,
  });
  return true;
}

async function sendAlertWebhook(config, alert, extra = {}) {
  const webhookUrl = String(config.SECURITY_ALERT_WEBHOOK_URL || '').trim();
  if (!webhookUrl || !/^https?:\/\//i.test(webhookUrl)) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const summary = `[LidyTalk Security][${alert.severity.toUpperCase()}] ${alert.title} — ${alert.detail}${
      extra.autoBlocked ? ` (자동 IP 차단: ${extra.autoBlocked})` : ''
    }`;
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: summary, content: summary, alert, ...extra }),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function dispatchAlerts(alerts, config, deps = {}) {
  const nowMs = deps.now ? deps.now() : Date.now();
  const dispatched = [];

  for (const alert of alerts) {
    const cooldownKey = `${alert.rule}:${alert.actorKey || 'global'}`;
    const nextAllowed = alertCooldowns.get(cooldownKey) || 0;
    if (nextAllowed > nowMs) continue;
    alertCooldowns.set(cooldownKey, nowMs + ALERT_COOLDOWN_MS);

    let autoBlocked = null;
    if (alert.autoBlockIp && deps.redisClient) {
      const res = await blockIp(deps.redisClient, alert.autoBlockIp, {
        reason: `${alert.rule}: ${alert.detail}`,
        source: 'auto',
        ttlSeconds: DEFAULT_BLOCK_TTL_SEC,
      });
      if (res.ok) autoBlocked = alert.autoBlockIp;
    }

    if (deps.mongoCollection && typeof deps.mongoCollection.insertOne === 'function') {
      await deps.mongoCollection
        .insertOne({
          level: alert.severity === 'critical' || alert.severity === 'high' ? 'error' : 'warn',
          message: `[${alert.rule}] ${alert.title} - ${alert.detail}`,
          source: 'SecurityMonitor',
          operation: `security-alert:${alert.rule}`,
          tags: ['security', 'alert', alert.rule.toLowerCase()],
          context: {
            rule: alert.rule,
            severity: alert.severity,
            actorKey: alert.actorKey,
            autoBlocked,
          },
          createdAt: new Date(nowMs),
          updatedAt: new Date(nowMs),
        })
        .catch(() => {});
    }

    const emailSender = deps.sendEmail || sendAlertEmail;
    const webhookSender = deps.sendWebhook || sendAlertWebhook;
    await Promise.allSettled([
      emailSender(config, alert, { autoBlocked }),
      webhookSender(config, alert, { autoBlocked }),
    ]);

    dispatched.push({ ...alert, autoBlocked });
  }

  return dispatched;
}

async function collectSecurityStatus(config, deps = {}) {
  const nowMs = deps.now ? deps.now() : Date.now();
  const since5m = new Date(nowMs - WINDOW_5M_MS);
  const since15m = new Date(nowMs - WINDOW_15M_MS);

  const emptyCounts = {
    http401: 0,
    http403: 0,
    http429: 0,
    http5xx: 0,
    adminFailures: 0,
    adminLockouts: 0,
    adminCsrf: 0,
  };

  let counts5m = { ...emptyCounts };
  let counts15m = { ...emptyCounts };
  let suspectIps = [];
  let recentAlerts = [];

  const col = deps.mongoCollection;
  if (col && typeof col.find === 'function') {
    try {
      const [docs, alertDocs] = await Promise.all([
        col
          .find({
            createdAt: { $gte: since15m },
            $or: [
              { source: 'RequestLogger', 'context.statusCode': { $in: [401, 403, 429] } },
              { source: 'RequestLogger', 'context.statusCode': { $gte: 500 } },
              { source: 'AdminSecurity' },
            ],
          })
          .sort({ createdAt: -1 })
          .limit(500)
          .toArray(),
        col
          .find({ source: 'SecurityMonitor' })
          .sort({ createdAt: -1 })
          .limit(10)
          .toArray(),
      ]);

      const ipMap = new Map();
      const bumpIp = (rawIp, kind, url, createdAt) => {
        const ip = normalizeIp(rawIp);
        if (!ip) return;
        let entry = ipMap.get(ip);
        if (!entry) {
          entry = {
            ip,
            total: 0,
            c401: 0,
            c403: 0,
            c429: 0,
            adminFails: 0,
            adminLockouts: 0,
            lastUrl: '',
            lastSeen: null,
          };
          ipMap.set(ip, entry);
        }
        entry.total += 1;
        if (kind === '401') entry.c401 += 1;
        else if (kind === '403') entry.c403 += 1;
        else if (kind === '429') entry.c429 += 1;
        else if (kind === 'admin_fail') entry.adminFails += 1;
        else if (kind === 'admin_lock') {
          entry.adminFails += 1;
          entry.adminLockouts += 1;
        }
        if (!entry.lastUrl && url) entry.lastUrl = String(url).slice(0, 120);
        if (!entry.lastSeen && createdAt) entry.lastSeen = new Date(createdAt).toISOString();
      };

      for (const doc of docs || []) {
        const ts = doc?.createdAt ? new Date(doc.createdAt).getTime() : nowMs;
        const in5m = ts >= since5m.getTime();
        if (doc.source === 'RequestLogger') {
          const status = Number(doc?.context?.statusCode || 0);
          const ip = doc?.context?.ip || doc?.identifiers?.ip;
          const url = doc?.context?.url || doc?.message;
          if (status === 401) {
            counts15m.http401 += 1;
            if (in5m) counts5m.http401 += 1;
            bumpIp(ip, '401', url, doc.createdAt);
          } else if (status === 403) {
            counts15m.http403 += 1;
            if (in5m) counts5m.http403 += 1;
            bumpIp(ip, '403', url, doc.createdAt);
          } else if (status === 429) {
            counts15m.http429 += 1;
            if (in5m) counts5m.http429 += 1;
            bumpIp(ip, '429', url, doc.createdAt);
          } else if (status >= 500) {
            counts15m.http5xx += 1;
            if (in5m) counts5m.http5xx += 1;
          }
        } else if (doc.source === 'AdminSecurity') {
          const ev = doc?.context?.event;
          const ip = doc?.context?.ip;
          const path = doc?.context?.path || '/admin/login';
          if (ev === 'LOGIN_FAILURE') {
            counts15m.adminFailures += 1;
            if (in5m) counts5m.adminFailures += 1;
            bumpIp(ip, 'admin_fail', path, doc.createdAt);
          } else if (ev === 'LOGIN_LOCKED') {
            counts15m.adminLockouts += 1;
            if (in5m) counts5m.adminLockouts += 1;
            bumpIp(ip, 'admin_lock', path, doc.createdAt);
          } else if (ev === 'CSRF_REJECTED') {
            counts15m.adminCsrf += 1;
            if (in5m) counts5m.adminCsrf += 1;
            bumpIp(ip, '403', path, doc.createdAt);
          }
        }
      }

      suspectIps = Array.from(ipMap.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 8);

      recentAlerts = (alertDocs || []).map((a) => ({
        rule: a?.context?.rule || 'ALERT',
        severity: a?.context?.severity || (a.level === 'error' ? 'high' : 'elevated'),
        message: String(a.message || ''),
        autoBlocked: a?.context?.autoBlocked || null,
        createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : null,
      }));
    } catch {
      // Degrade gracefully when MongoDB is temporarily unavailable.
    }
  }

  const blockedIps = await listBlockedIps(deps.redisClient);
  const blockedSet = new Set(blockedIps.map((b) => b.ip));
  suspectIps = suspectIps.map((s) => ({ ...s, isBlocked: blockedSet.has(s.ip), protected: isProtectedIp(s.ip) }));

  const { threatLevel, alerts } = summarizeThreatRules({
    counts5m,
    counts15m,
    suspectIps,
    servicesOk: deps.servicesOk,
  });

  if (deps.dispatchAlerts !== false && alerts.length > 0) {
    await dispatchAlerts(alerts, config, deps);
  }

  return {
    threatLevel,
    counts5m,
    counts15m,
    activeAlerts: alerts,
    suspectIps,
    blockedIps,
    recentAlerts,
  };
}

function clearAlertCooldowns() {
  alertCooldowns.clear();
}

module.exports = {
  BLOCKED_IP_PREFIX,
  normalizeIp,
  isProtectedIp,
  blockIp,
  unblockIp,
  isIpBlocked,
  listBlockedIps,
  persistSecurityAuditEvent,
  summarizeThreatRules,
  dispatchAlerts,
  collectSecurityStatus,
  clearAlertCooldowns,
};
