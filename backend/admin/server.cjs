'use strict';

const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parse } = require('dotenv');
const mysql = require('mysql2/promise');
const { reports, updateReport } = require('./report-directory.cjs');
const { messageList, roomMessages } = require('./chat-directory.cjs');
const { callList, callDetail, serveCallMedia } = require('./call-directory.cjs');
const { userDirectory } = require('./user-directory.cjs');
const {
  monitoringDashboardHtml,
  collectMonitoringTelemetry,
  startMonitoringSampler,
  fetchAdminLogs,
  getMongoCollection,
  getRedisClient,
  persistSecurityAuditEvent,
} = require('./monitoring-directory.cjs');
const {
  blockIp,
  unblockIp,
  isIpBlocked,
  collectSecurityStatus,
} = require('./security-monitor.cjs');
const {
  buildSecurityHeaders,
  createAuditLogger,
  createRateLimiter,
  createSessionManager,
  deriveAdminKeys,
  extractClientIp,
  isHttpsRequest,
  isSameOriginPost,
  readFormBody,
  sanitizeNextPath,
  verifyAdminCredentials,
} = require('./security.cjs');

const port = 3372;

function escapeHtml(value) {
  return String(value ?? '—').replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

const tabTitles = {
  users: '사용자 관리',
  chats: '대화 관리',
  'audio-calls': '음성통화 관리',
  'video-calls': '영상통화 관리',
  reports: '신고 관리',
};

function layout(body, tab = 'users', logoutCsrf = '') {
  const subtitle = tabTitles[tab] || '운영 관리';
  const logoutHtml = logoutCsrf
    ? `<form method="post" action="/admin/logout" class="nav-logout-form"><input type="hidden" name="csrf" value="${escapeHtml(logoutCsrf)}"><button type="submit" class="nav-logout">로그아웃</button></form>`
    : '';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(subtitle)} · 리디톡 관리자</title><link rel="stylesheet" href="/admin/style.css">
</head><body><header class="admin-header"><div class="shell admin-top"><div class="brand"><span class="mark" aria-hidden="true">L</span><div><strong>LidyTalk 관리자</strong><div class="header-sub">${escapeHtml(subtitle)}</div></div></div><nav class="dash-nav" aria-label="관리자 메뉴"><a class="nav-pill${tab === 'users' ? ' active' : ''}" href="/admin/"${tab === 'users' ? ' aria-current="page"' : ''}>사용자</a><a class="nav-pill${tab === 'chats' ? ' active' : ''}" href="/admin/?tab=chats"${tab === 'chats' ? ' aria-current="page"' : ''}>대화</a><a class="nav-pill${tab === 'audio-calls' ? ' active' : ''}" href="/admin/?tab=audio-calls"${tab === 'audio-calls' ? ' aria-current="page"' : ''}>음성</a><a class="nav-pill${tab === 'video-calls' ? ' active' : ''}" href="/admin/?tab=video-calls"${tab === 'video-calls' ? ' aria-current="page"' : ''}>영상</a><a class="nav-pill${tab === 'reports' ? ' active' : ''}" href="/admin/?tab=reports"${tab === 'reports' ? ' aria-current="page"' : ''}>신고</a><a class="nav-pill" href="/admin/monitoring">대시보드</a>${logoutHtml}</nav></div></header><main class="shell admin-main">${body}</main></body></html>`;
}

function formatRetryWait(seconds) {
  if (seconds >= 60) {
    const mins = Math.ceil(seconds / 60);
    return `${mins}분`;
  }
  return `${seconds}초`;
}

function renderLoginPage({ csrf, nextPath = '/admin/', error = '', notice = '', username = '' }) {
  const safeNext = sanitizeNextPath(nextPath);
  const banner = error
    ? `<div class="login-alert error" role="alert">${escapeHtml(error)}</div>`
    : notice
      ? `<div class="login-alert info" role="status">${escapeHtml(notice)}</div>`
      : '';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>관리자 로그인 · 리디톡</title><link rel="stylesheet" href="/admin/style.css">
</head><body><main class="login-shell"><section class="login-card" aria-labelledby="login-title">
<div class="login-head"><span class="mark" aria-hidden="true">L</span><div><h1 id="login-title">LidyTalk 관리자 로그인</h1><p>운영 페이지 접근을 위해 인증이 필요합니다.</p></div></div>
${banner}
<form class="login-form" method="post" action="/admin/login">
<input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
<input type="hidden" name="next" value="${escapeHtml(safeNext)}">
<label for="admin-username">아이디<input id="admin-username" name="username" type="text" autocomplete="username" maxlength="128" value="${escapeHtml(username)}" required autofocus></label>
<label for="admin-password">비밀번호<input id="admin-password" name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
<button type="submit" class="btn-primary login-btn">로그인</button>
</form>
<p class="login-foot">세션은 유휴 2시간 또는 최대 8시간 후 자동 만료됩니다.</p>
</section></main></body></html>`;
}

/** Build the hardened HTTP request handler with session auth, brute-force protection, CSRF, and audit logging. */
function createAdminRequestHandler({
  pool,
  config = {},
  passwordHash,
  css = '',
  monitoringCss = '',
  monitoringJs = '',
  now = () => Date.now(),
  auditWriter,
  monitoringCollector = collectMonitoringTelemetry,
  logsFetcher = fetchAdminLogs,
  mediaHandler = serveCallMedia,
  redisClient: injectedRedisClient = null,
  mongoCollection: injectedMongoCollection = null,
}) {
  const keys = deriveAdminKeys(passwordHash);
  const sessions = createSessionManager({ ...keys, now });
  const rateLimiter = createRateLimiter({ now });
  const rawAudit = createAuditLogger(auditWriter);

  const SECURITY_AUDIT_EVENTS = new Set([
    'LOGIN_FAILURE',
    'LOGIN_LOCKED',
    'CSRF_REJECTED',
    'SESSION_REJECTED',
    'IP_BLOCKED',
    'IP_UNBLOCKED',
  ]);

  function audit(event, fields = {}, warn = false) {
    rawAudit(event, fields, warn);
    if (SECURITY_AUDIT_EVENTS.has(event) && (injectedMongoCollection || config.MONGODB_URL)) {
      void (async () => {
        const col = injectedMongoCollection || (await getMongoCollection(config));
        await persistSecurityAuditEvent(col, event, fields, warn);
        if (event === 'LOGIN_LOCKED' || event === 'CSRF_REJECTED') {
          const redis = injectedRedisClient || (config.REDIS_HOST ? await getRedisClient(config).catch(() => null) : null);
          await collectSecurityStatus(config, {
            mongoCollection: col,
            redisClient: redis,
            dispatchAlerts: true,
          });
        }
      })().catch(() => {});
    }
  }

  function send(req, res, status, type, content, headers = {}) {
    res.writeHead(status, buildSecurityHeaders(req, { 'Content-Type': type, ...headers }));
    res.end(content);
  }

  return async (req, res) => {
    const reqUrl = new URL(req.url, 'http://127.0.0.1');
    const ip = extractClientIp(req);
    const https = isHttpsRequest(req);

    // Public stylesheet so the strict CSP login screen renders without inline styles.
    if (req.method === 'GET' && reqUrl.pathname === '/admin/style.css') {
      return send(req, res, 200, 'text/css; charset=utf-8', css);
    }

    if (injectedRedisClient || config.REDIS_HOST) {
      const redis = injectedRedisClient || (await getRedisClient(config).catch(() => null));
      if (redis && (await isIpBlocked(redis, ip))) {
        return send(req, res, 403, 'text/plain; charset=utf-8', 'Access temporarily blocked');
      }
    }

    if (reqUrl.pathname === '/admin/login') {
      if (req.method === 'GET') {
        const existing = sessions.authenticate(req, { touch: false });
        const nextPath = sanitizeNextPath(reqUrl.searchParams.get('next'));
        if (existing.ok) {
          return send(req, res, 303, 'text/plain; charset=utf-8', 'Redirecting', { Location: nextPath });
        }
        const gate = rateLimiter.check(ip);
        if (!gate.allowed) {
          return send(
            req,
            res,
            429,
            'text/html; charset=utf-8',
            renderLoginPage({
              csrf: sessions.issueLoginCsrf(),
              nextPath,
              error: `로그인 시도가 너무 많습니다. ${formatRetryWait(gate.retryAfterSec)} 후 다시 시도해 주세요.`,
            }),
            { 'Retry-After': String(gate.retryAfterSec) },
          );
        }
        const notice = reqUrl.searchParams.get('logged_out') === '1'
          ? '안전하게 로그아웃되었습니다.'
          : reqUrl.searchParams.get('expired') === '1'
            ? '보안을 위해 세션이 만료되었습니다. 다시 로그인해 주세요.'
            : '';
        return send(
          req,
          res,
          200,
          'text/html; charset=utf-8',
          renderLoginPage({ csrf: sessions.issueLoginCsrf(), nextPath, notice }),
        );
      }

      if (req.method === 'POST') {
        if (!isSameOriginPost(req)) {
          audit('CSRF_REJECTED', { ip, path: reqUrl.pathname, reason: 'cross_origin' }, true);
          return send(req, res, 403, 'text/plain; charset=utf-8', 'Cross-site request blocked');
        }
        let body;
        try {
          body = await readFormBody(req, 4096);
        } catch (err) {
          const status = err?.status === 415 ? 415 : 413;
          return send(req, res, status, 'text/plain; charset=utf-8', err?.message || 'Invalid body');
        }

        const params = new URLSearchParams(body);
        const username = String(params.get('username') ?? '');
        const password = String(params.get('password') ?? '');
        const csrf = String(params.get('csrf') ?? '');
        const nextPath = sanitizeNextPath(params.get('next'));

        const gate = rateLimiter.check(ip);
        if (!gate.allowed) {
          audit('LOGIN_LOCKED', { ip, path: reqUrl.pathname, retryAfterSec: gate.retryAfterSec, reason: gate.reason }, true);
          return send(
            req,
            res,
            429,
            'text/html; charset=utf-8',
            renderLoginPage({
              csrf: sessions.issueLoginCsrf(),
              nextPath,
              username,
              error: `로그인 시도가 너무 많습니다. ${formatRetryWait(gate.retryAfterSec)} 후 다시 시도해 주세요.`,
            }),
            { 'Retry-After': String(gate.retryAfterSec) },
          );
        }

        if (!sessions.verifyLoginCsrf(csrf)) {
          audit('CSRF_REJECTED', { ip, path: reqUrl.pathname, reason: 'bad_login_csrf' }, true);
          return send(
            req,
            res,
            403,
            'text/html; charset=utf-8',
            renderLoginPage({
              csrf: sessions.issueLoginCsrf(),
              nextPath,
              username,
              error: '보안 토큰이 만료되었습니다. 다시 로그인해 주세요.',
            }),
          );
        }

        if (!verifyAdminCredentials(passwordHash, username, password)) {
          const fail = rateLimiter.recordFailure(ip);
          if (fail.locked) {
            audit('LOGIN_LOCKED', { ip, username, retryAfterSec: fail.retryAfterSec, stage: fail.stage }, true);
            return send(
              req,
              res,
              429,
              'text/html; charset=utf-8',
              renderLoginPage({
                csrf: sessions.issueLoginCsrf(),
                nextPath,
                username,
                error: `비밀번호 오류가 누적되어 ${formatRetryWait(fail.retryAfterSec)} 동안 로그인이 제한됩니다.`,
              }),
              { 'Retry-After': String(fail.retryAfterSec) },
            );
          }
          audit('LOGIN_FAILURE', { ip, username, remainingAttempts: fail.remainingAttempts }, true);
          return send(
            req,
            res,
            401,
            'text/html; charset=utf-8',
            renderLoginPage({
              csrf: sessions.issueLoginCsrf(),
              nextPath,
              username,
              error: `아이디 또는 비밀번호가 올바르지 않습니다. (남은 시도: ${fail.remainingAttempts}회)`,
            }),
          );
        }

        rateLimiter.reset(ip);
        const { token } = sessions.create(username, ip);
        audit('LOGIN_SUCCESS', { ip, username, next: nextPath });
        return send(req, res, 303, 'text/plain; charset=utf-8', 'Signed in', {
          Location: nextPath,
          'Set-Cookie': sessions.buildSetCookie(token, https),
        });
      }

      return send(req, res, 405, 'text/plain; charset=utf-8', 'Method Not Allowed');
    }

    // Background telemetry polling does not extend the interactive idle timeout.
    const isPollingApi = reqUrl.pathname === '/admin/monitoring/api';
    const isJsonApi = isPollingApi || ['/admin/logs', '/admin/logs/'].includes(reqUrl.pathname);
    const auth = sessions.authenticate(req, { touch: !isPollingApi });
    if (!auth.ok) {
      if (auth.reason !== 'missing') {
        audit('SESSION_REJECTED', { ip, path: reqUrl.pathname, reason: auth.reason }, true);
      }
      const clearHeaders = req.headers.cookie ? { 'Set-Cookie': sessions.buildClearCookie(https) } : {};
      if (isJsonApi) {
        return send(req, res, 401, 'application/json; charset=utf-8', JSON.stringify({ error: 'Authentication required' }), clearHeaders);
      }
      const isHtmlPage = req.method === 'GET' && ['/admin', '/admin/', '/admin/monitoring', '/admin/monitoring/'].includes(reqUrl.pathname);
      if (!isHtmlPage) {
        return send(req, res, 401, 'text/plain; charset=utf-8', 'Administrator sign-in required', clearHeaders);
      }
      const gate = rateLimiter.check(ip);
      const nextTarget = sanitizeNextPath(`${reqUrl.pathname}${reqUrl.search}`);
      if (!gate.allowed) {
        return send(
          req,
          res,
          429,
          'text/html; charset=utf-8',
          renderLoginPage({
            csrf: sessions.issueLoginCsrf(),
            nextPath: nextTarget,
            error: `로그인 시도가 너무 많습니다. ${formatRetryWait(gate.retryAfterSec)} 후 다시 시도해 주세요.`,
          }),
          { ...clearHeaders, 'Retry-After': String(gate.retryAfterSec) },
        );
      }
      return send(
        req,
        res,
        401,
        'text/html; charset=utf-8',
        renderLoginPage({
          csrf: sessions.issueLoginCsrf(),
          nextPath: nextTarget,
          notice: auth.reason === 'expired' ? '세션이 만료되었습니다. 다시 로그인해 주세요.' : '',
        }),
        clearHeaders,
      );
    }

    const session = auth.session;
    const logoutCsrf = sessions.issueActionCsrf(session.sid, 'logout');
    const securityCsrf = sessions.issueActionCsrf(session.sid, 'security');

    if (req.method === 'POST' && reqUrl.pathname === '/admin/logout') {
      if (!isSameOriginPost(req)) {
        audit('CSRF_REJECTED', { ip, username: session.username, path: reqUrl.pathname, reason: 'cross_origin' }, true);
        return send(req, res, 403, 'text/plain; charset=utf-8', 'Cross-site request blocked');
      }
      let body;
      try {
        body = await readFormBody(req, 2048);
      } catch (err) {
        const status = err?.status === 415 ? 415 : 413;
        return send(req, res, status, 'text/plain; charset=utf-8', err?.message || 'Invalid body');
      }
      const csrf = new URLSearchParams(body).get('csrf') || '';
      if (!sessions.verifyActionCsrf(session.sid, 'logout', csrf)) {
        audit('CSRF_REJECTED', { ip, username: session.username, path: reqUrl.pathname, reason: 'bad_logout_csrf' }, true);
        return send(req, res, 403, 'text/plain; charset=utf-8', 'Invalid logout token');
      }
      sessions.revoke(session.sid);
      audit('LOGOUT', { ip, username: session.username });
      return send(req, res, 303, 'text/plain; charset=utf-8', 'Logged out', {
        Location: '/admin/login?logged_out=1',
        'Set-Cookie': sessions.buildClearCookie(https),
      });
    }

    if (req.method === 'POST' && ['/admin', '/admin/'].includes(reqUrl.pathname) && reqUrl.searchParams.get('tab') === 'reports') {
      if (!isSameOriginPost(req)) {
        audit('CSRF_REJECTED', { ip, username: session.username, path: reqUrl.pathname, reason: 'cross_origin' }, true);
        return send(req, res, 403, 'text/plain; charset=utf-8', 'Cross-site request blocked');
      }
      try {
        const body = await readFormBody(req, 12_000);
        const updated = await updateReport(pool, keys.csrfKey, body, { sid: session.sid, now: now() });
        if (!updated) {
          audit('CSRF_REJECTED', { ip, username: session.username, path: `${reqUrl.pathname}${reqUrl.search}`, reason: 'bad_report_csrf_or_input' }, true);
          return send(req, res, 403, 'text/plain; charset=utf-8', 'Invalid request');
        }
        const form = new URLSearchParams(body);
        audit('REPORT_UPDATED', {
          ip,
          username: session.username,
          reportId: form.get('id') || '',
          status: form.get('status') || '',
        });
        return send(req, res, 303, 'text/plain; charset=utf-8', 'Saved', { Location: `${reqUrl.pathname}${reqUrl.search}` });
      } catch (error) {
        if (error?.status === 413 || error?.status === 415) {
          return send(req, res, error.status, 'text/plain; charset=utf-8', error.message);
        }
        console.error('Report update failed:', error.code ?? error.name);
        return send(req, res, 503, 'text/plain; charset=utf-8', 'Unable to save');
      }
    }

    if (req.method === 'POST' && (reqUrl.pathname === '/admin/security/block' || reqUrl.pathname === '/admin/security/unblock')) {
      if (!isSameOriginPost(req)) {
        audit('CSRF_REJECTED', { ip, username: session.username, path: reqUrl.pathname, reason: 'cross_origin' }, true);
        return send(req, res, 403, 'application/json; charset=utf-8', JSON.stringify({ error: 'Cross-site request blocked' }));
      }
      let rawBody = '';
      try {
        rawBody = await readFormBody(req, 4096, ['application/x-www-form-urlencoded', 'application/json']);
      } catch (err) {
        const status = err?.status === 415 ? 415 : 413;
        return send(req, res, status, 'application/json; charset=utf-8', JSON.stringify({ error: err?.message || 'Invalid body' }));
      }
      let targetIp = '';
      let csrf = '';
      let reason = '';
      let ttlSeconds = 3600;
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (contentType.includes('application/json')) {
        try {
          const parsed = JSON.parse(rawBody || '{}');
          targetIp = String(parsed.ip || '').trim();
          csrf = String(parsed.csrf || '').trim();
          reason = String(parsed.reason || '').trim();
          if (parsed.ttlSeconds) ttlSeconds = Number(parsed.ttlSeconds);
        } catch {
          return send(req, res, 400, 'application/json; charset=utf-8', JSON.stringify({ error: 'Invalid JSON' }));
        }
      } else {
        const params = new URLSearchParams(rawBody);
        targetIp = String(params.get('ip') || '').trim();
        csrf = String(params.get('csrf') || '').trim();
        reason = String(params.get('reason') || '').trim();
        if (params.get('ttlSeconds')) ttlSeconds = Number(params.get('ttlSeconds'));
      }

      if (!sessions.verifyActionCsrf(session.sid, 'security', csrf)) {
        audit('CSRF_REJECTED', { ip, username: session.username, path: reqUrl.pathname, reason: 'bad_security_csrf' }, true);
        return send(req, res, 403, 'application/json; charset=utf-8', JSON.stringify({ error: 'Invalid security token' }));
      }

      const redis = injectedRedisClient || (await getRedisClient(config).catch(() => null));
      if (!redis) {
        return send(req, res, 503, 'application/json; charset=utf-8', JSON.stringify({ error: 'Redis unavailable' }));
      }

      if (reqUrl.pathname === '/admin/security/block') {
        const result = await blockIp(redis, targetIp, {
          reason: reason || 'Manual admin block',
          source: 'manual',
          actor: session.username,
          ttlSeconds,
        });
        if (!result.ok) {
          return send(req, res, 400, 'application/json; charset=utf-8', JSON.stringify({ error: result.reason || 'Invalid IP' }));
        }
        audit('IP_BLOCKED', { ip, username: session.username, targetIp, ttlSeconds, reason: reason || 'Manual admin block' }, true);
        return send(req, res, 200, 'application/json; charset=utf-8', JSON.stringify({ ok: true, blocked: result.record }));
      }

      const result = await unblockIp(redis, targetIp);
      audit('IP_UNBLOCKED', { ip, username: session.username, targetIp });
      return send(req, res, 200, 'application/json; charset=utf-8', JSON.stringify({ ok: true, ...result }));
    }

    if (req.method !== 'GET') {
      return send(req, res, 405, 'text/plain; charset=utf-8', 'Method Not Allowed');
    }

    if (reqUrl.pathname === '/admin/monitoring.css') {
      return send(req, res, 200, 'text/css; charset=utf-8', monitoringCss);
    }
    if (reqUrl.pathname === '/admin/monitoring.js') {
      return send(req, res, 200, 'application/javascript; charset=utf-8', monitoringJs);
    }
    if (reqUrl.pathname === '/admin/monitoring' || reqUrl.pathname === '/admin/monitoring/') {
      return send(req, res, 200, 'text/html; charset=utf-8', monitoringDashboardHtml(logoutCsrf, securityCsrf));
    }
    if (reqUrl.pathname === '/admin/monitoring/api') {
      try {
        const payload = await monitoringCollector(pool, config, reqUrl);
        return send(req, res, 200, 'application/json; charset=utf-8', JSON.stringify(payload));
      } catch (error) {
        console.error('Monitoring telemetry failed:', error.code ?? error.name);
        return send(req, res, 503, 'application/json; charset=utf-8', JSON.stringify({ error: 'Telemetry unavailable' }));
      }
    }
    if (reqUrl.pathname === '/admin/logs' || reqUrl.pathname === '/admin/logs/') {
      audit('LOGS_ACCESS', { ip, username: session.username, query: reqUrl.search });
      try {
        const payload = await logsFetcher(config, reqUrl);
        return send(req, res, 200, 'application/json; charset=utf-8', JSON.stringify(payload));
      } catch (error) {
        if (error?.status === 400) {
          return send(req, res, 400, 'application/json; charset=utf-8', JSON.stringify({ error: error.message }));
        }
        console.error('Admin logs query failed:', error.code ?? error.name);
        return send(req, res, 503, 'application/json; charset=utf-8', JSON.stringify({ error: 'Logs unavailable' }));
      }
    }

    const mediaId = reqUrl.pathname === '/admin/media'
      ? reqUrl.searchParams.get('id')
      : (['/admin', '/admin/'].includes(reqUrl.pathname) && reqUrl.searchParams.has('media')
          ? reqUrl.searchParams.get('media')
          : null);
    if (mediaId !== null) {
      const download = reqUrl.searchParams.get('download') === '1';
      audit('CALL_MEDIA_ACCESS', { ip, username: session.username, mediaId, download });
      try {
        return await mediaHandler(
          pool,
          config.PATH_UPLOADS || join(__dirname, '../public/uploads'),
          req,
          res,
          mediaId,
          download,
        );
      } catch (error) {
        console.error('Call media streaming failed:', error.code ?? error.name);
        return send(req, res, 503, 'text/plain; charset=utf-8', 'Unable to load call media');
      }
    }

    if (!['/admin', '/admin/'].includes(reqUrl.pathname)) {
      return send(req, res, 404, 'text/plain; charset=utf-8', 'Not Found');
    }

    if (reqUrl.searchParams.get('tab') === 'monitoring') {
      return send(req, res, 302, 'text/plain; charset=utf-8', 'Redirecting', { Location: '/admin/monitoring' });
    }
    if (reqUrl.searchParams.get('tab') === 'reports') {
      try {
        return send(
          req,
          res,
          200,
          'text/html; charset=utf-8',
          layout(await reports(pool, keys.csrfKey, reqUrl, { sid: session.sid, now: now() }), 'reports', logoutCsrf),
        );
      } catch (error) {
        console.error('Reports failed:', error.code ?? error.name);
        return send(req, res, 503, 'text/plain; charset=utf-8', 'Unable to load reports');
      }
    }

    const query = (reqUrl.searchParams.get('q') ?? '').trim().slice(0, 100);
    const requestedPage = Number(reqUrl.searchParams.get('page') ?? '1');
    const activeTab = reqUrl.searchParams.get('tab');

    if (activeTab === 'chats') {
      try {
        const room = reqUrl.searchParams.get('room');
        const msg = reqUrl.searchParams.get('msg') ?? '';
        const hasExplicitPage = reqUrl.searchParams.has('page');
        const result = room
          ? await roomMessages(pool, room, query, hasExplicitPage ? requestedPage : null, msg)
          : { status: 200, body: await messageList(pool, query, requestedPage) };
        return send(req, res, result.status, 'text/html; charset=utf-8', layout(result.body, 'chats', logoutCsrf));
      } catch (error) {
        console.error('Chat directory query failed:', error.code ?? error.name);
        return send(req, res, 503, 'text/html; charset=utf-8', layout('<section class="panel error-card"><h1>대화 내역을 불러올 수 없습니다</h1><a class="btn-primary" href="/admin/?tab=chats">다시 시도</a></section>', 'chats', logoutCsrf));
      }
    }

    if (activeTab === 'audio-calls' || activeTab === 'video-calls') {
      const kind = activeTab === 'video-calls' ? 'video' : 'audio';
      const label = kind === 'video' ? '영상통화' : '음성통화';
      try {
        const view = reqUrl.searchParams.get('view');
        const result = view
          ? await callDetail(pool, kind, view)
          : { status: 200, body: await callList(pool, kind, query, requestedPage) };
        return send(req, res, result.status, 'text/html; charset=utf-8', layout(result.body, activeTab, logoutCsrf));
      } catch (error) {
        console.error('Call directory query failed:', error.code ?? error.name);
        return send(req, res, 503, 'text/html; charset=utf-8', layout(`<section class="panel error-card"><h1>${label} 내역을 불러올 수 없습니다</h1><a class="btn-primary" href="/admin/?tab=${activeTab}">다시 시도</a></section>`, activeTab, logoutCsrf));
      }
    }

    try {
      return send(req, res, 200, 'text/html; charset=utf-8', layout(await userDirectory(pool, reqUrl), 'users', logoutCsrf));
    } catch (error) {
      console.error('User directory query failed:', error.code ?? error.name);
      return send(req, res, 503, 'text/html; charset=utf-8', layout('<section class="panel error-card"><h1>사용자 목록을 불러올 수 없습니다</h1><a class="btn-primary" href="/admin/">다시 시도</a></section>', 'users', logoutCsrf));
    }
  };
}

if (require.main === module) {
  const passwordHash = Buffer.from(readFileSync(join(__dirname, '.password-sha256'), 'utf8').trim(), 'hex');
  if (passwordHash.length !== 32) throw new Error('Missing or invalid administrator password hash');
  const config = parse(readFileSync(join(__dirname, '../.env.production')));
  const pool = mysql.createPool({
    host: config.DATABASE_HOST || 'localhost',
    port: Number(config.DATABASE_PORT || 3306),
    user: config.DATABASE_USERNAME,
    password: config.DATABASE_PASSWORD,
    database: config.DATABASE_NAME,
    charset: 'utf8mb4',
    timezone: 'Z',
    connectionLimit: 3,
  });
  const css = readFileSync(join(__dirname, 'style.css'));
  const monitoringCss = readFileSync(join(__dirname, 'monitoring.css'));
  const monitoringJs = readFileSync(join(__dirname, 'monitoring.js'));

  const server = createServer(
    createAdminRequestHandler({
      pool,
      config,
      passwordHash,
      css,
      monitoringCss,
      monitoringJs,
    }),
  );
  // Protect against Slowloris / stalled header or body connections.
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 64;

  server.listen(port, '127.0.0.1', () => {
    console.log(`LidyTalk Admin listening on 127.0.0.1:${port}`);
    startMonitoringSampler(pool, config);
  });
}

module.exports = {
  createAdminRequestHandler,
  renderLoginPage,
  layout,
};
