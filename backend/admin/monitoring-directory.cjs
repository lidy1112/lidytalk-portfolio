'use strict';

const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const os = require('node:os');
const mongoose = require('mongoose');
const { createClient } = require('redis');
const { collectSecurityStatus, persistSecurityAuditEvent } = require('./security-monitor.cjs');

const execFileAsync = promisify(execFile);
const ALLOWED_LEVELS = new Set(['error', 'warn', 'info', 'debug']);
const DEFAULT_PAGE_SIZE = 30;
const PROBE_TIMEOUT_MS = 2500;
const MAX_RING_SAMPLES = 60;
const SAMPLER_INTERVAL_MS = 10000;
const RANGE_CONFIG = {
  '1h': { windowMs: 60 * 60 * 1000, bucketMs: 5 * 60 * 1000, bucketCount: 12, label: '최근 1시간 (5분 단위)' },
  '6h': { windowMs: 6 * 60 * 60 * 1000, bucketMs: 30 * 60 * 1000, bucketCount: 12, label: '최근 6시간 (30분 단위)' },
  '24h': { windowMs: 24 * 60 * 60 * 1000, bucketMs: 60 * 60 * 1000, bucketCount: 24, label: '최근 24시간 (1시간 단위)' },
};

const metricHistory = [];
let samplerTimer = null;
let samplingInFlight = false;

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'short',
  timeStyle: 'medium',
  timeZone: 'Asia/Seoul',
});
const numberFormat = new Intl.NumberFormat('ko-KR');

let cachedMongoClient = null;
let cachedMongoUri = '';
let cachedRedisClient = null;
let cachedRedisKey = '';

function escapeHtml(value) {
  return String(value ?? '—').replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function truncateText(text, max = 500) {
  if (!text || text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

function formatBytesMb(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function formatUptime(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}일 ${hours}시간`;
  if (hours > 0) return `${hours}시간 ${mins}분`;
  return `${mins}분`;
}

async function getMongoCollection(config) {
  const uri = `${config.MONGODB_URL || ''}${config.MONGODB_NAME || ''}`.trim();
  if (!uri) {
    throw new Error('MONGODB_URL not configured');
  }
  if (cachedMongoClient && cachedMongoUri === uri) {
    return cachedMongoClient.db().collection('logs');
  }
  if (cachedMongoClient) {
    await cachedMongoClient.close().catch(() => {});
  }
  const MongoClient = mongoose.mongo.MongoClient;
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 2000,
    connectTimeoutMS: 2000,
    socketTimeoutMS: 3000,
  });
  await client.connect();
  cachedMongoClient = client;
  cachedMongoUri = uri;
  return client.db().collection('logs');
}

async function getRedisClient(config) {
  const host = config.REDIS_HOST || 'localhost';
  const port = Number(config.REDIS_PORT || 6379);
  const password = config.REDIS_PASSWORD || undefined;
  const key = `${host}:${port}:${Boolean(password)}`;
  if (cachedRedisClient?.isOpen && cachedRedisKey === key) {
    return cachedRedisClient;
  }
  if (cachedRedisClient?.isOpen) {
    await cachedRedisClient.quit().catch(() => {});
  }
  const client = createClient({
    url: `redis://${host}:${port}`,
    password,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: () => false,
    },
  });
  client.on('error', () => {});
  await client.connect();
  cachedRedisClient = client;
  cachedRedisKey = key;
  return client;
}

/** Probe MariaDB connectivity, connection status, and 24h message/user counts. */
async function probeMariaDb(pool) {
  const started = Date.now();
  try {
    await pool.execute('SELECT 1 AS ok');
    const latencyMs = Date.now() - started;
    const [[statusRows], [userRows], [msgRows]] = await Promise.all([
      pool.execute(
        "SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected', 'Threads_running')",
      ),
      pool.execute('SELECT COUNT(*) AS userCount FROM users'),
      pool.execute(
        'SELECT COUNT(*) AS msg24h FROM chat_messages WHERE UNIX_TIMESTAMP(createdAt) >= UNIX_TIMESTAMP() - 86400',
      ),
    ]);
    const statusMap = {};
    for (const row of statusRows || []) {
      statusMap[row.Variable_name] = Number(row.Value ?? 0);
    }
    return {
      ok: true,
      latencyMs,
      threadsConnected: statusMap.Threads_connected ?? 0,
      threadsRunning: statusMap.Threads_running ?? 0,
      userCount: Number(userRows?.[0]?.userCount ?? 0),
      msg24h: Number(msgRows?.[0]?.msg24h ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err?.code || err?.message || 'DB check failed',
    };
  }
}

/** Probe Redis health, key count, and memory usage in O(1). */
async function probeRedis(config, injectedRedis) {
  const started = Date.now();
  try {
    const client = injectedRedis || (await getRedisClient(config));
    const pong = await client.ping();
    const [dbSize, memoryInfo] = await Promise.all([
      client.dbSize(),
      client.info('memory'),
    ]);
    const memMatch = /used_memory_human:([^\r\n]+)/.exec(String(memoryInfo || ''));
    return {
      ok: pong === 'PONG',
      latencyMs: Date.now() - started,
      dbSize: Number(dbSize ?? 0),
      usedMemoryHuman: memMatch ? memMatch[1].trim() : '—',
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err?.message || 'Redis check failed',
    };
  }
}

async function probeHttp(url, timeoutMs = PROBE_TIMEOUT_MS) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const latencyMs = Date.now() - started;
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // Non-JSON responses such as HTML /docs still count when res.ok is true.
    }
    return { ok: res.ok, status: res.status, latencyMs, json };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      error: err?.name === 'AbortError' ? 'Timeout' : err?.message || 'Fetch error',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function probePm2(execOverride) {
  try {
    const run = execOverride || execFileAsync;
    const { stdout } = await run('pm2', ['jlist'], { timeout: 1500 });
    const list = JSON.parse(stdout);
    if (!Array.isArray(list)) return null;
    return list
      .filter((proc) => typeof proc?.name === 'string' && proc.name.startsWith('lidytalk'))
      .map((proc) => ({
        name: proc.name,
        pmId: proc.pm_id,
        execMode: proc.pm2_env?.exec_mode || 'fork',
        status: proc.pm2_env?.status || 'unknown',
        cpu: Number(proc.monit?.cpu ?? 0),
        memoryMb: formatBytesMb(proc.monit?.memory ?? 0),
        restarts: Number(proc.pm2_env?.restart_time ?? 0),
        uptime: proc.pm2_env?.pm_uptime
          ? formatUptime(Date.now() - Number(proc.pm2_env.pm_uptime))
          : '—',
      }));
  } catch {
    return null;
  }
}

/** Query MongoDB logs collection with 24h level breakdown and pagination. */
async function fetchMongoLogs(config, filterOpts, injectedCollection) {
  const started = Date.now();
  try {
    const col = injectedCollection || (await getMongoCollection(config));
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const filter = {};
    if (filterOpts.level && ALLOWED_LEVELS.has(filterOpts.level)) {
      filter.level = filterOpts.level;
    }
    if (filterOpts.source) {
      filter.source = new RegExp(escapeRegex(filterOpts.source), 'i');
    }
    if (filterOpts.q) {
      const regex = new RegExp(escapeRegex(filterOpts.q), 'i');
      filter.$or = [
        { message: regex },
        { source: regex },
        { operation: regex },
        { userId: regex },
        { roomId: regex },
      ];
    }

    const [totalAll, totalFiltered, levelCountsRaw, items] = await Promise.all([
      col.countDocuments({}),
      col.countDocuments(filter),
      col
        .aggregate([
          { $match: { createdAt: { $gte: since24h } } },
          { $group: { _id: '$level', count: { $sum: 1 } } },
        ])
        .toArray(),
      col
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((filterOpts.page - 1) * filterOpts.pageSize)
        .limit(filterOpts.pageSize)
        .toArray(),
    ]);

    const counts24h = { error: 0, warn: 0, info: 0, debug: 0 };
    for (const row of levelCountsRaw || []) {
      if (row?._id && row._id in counts24h) {
        counts24h[row._id] = Number(row.count ?? 0);
      }
    }
    return {
      ok: true,
      latencyMs: Date.now() - started,
      totalAll: Number(totalAll ?? 0),
      totalFiltered: Number(totalFiltered ?? 0),
      counts24h,
      items: items || [],
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err?.message || 'MongoDB query failed',
      totalAll: 0,
      totalFiltered: 0,
      counts24h: { error: 0, warn: 0, info: 0, debug: 0 },
      items: [],
    };
  }
}

function statusPill(ok, okLabel = '정상', failLabel = '오류') {
  return `<span class="status ${ok ? 'verified' : 'danger'}">${ok ? okLabel : failLabel}</span>`;
}

function levelPill(level) {
  const safe = ALLOWED_LEVELS.has(level) ? level : 'info';
  const cls = safe === 'error' ? 'danger' : safe === 'warn' ? 'warning' : 'verified';
  return `<span class="status ${cls}">${escapeHtml(safe)}</span>`;
}

function renderHostAndAiCards({ db, redis, mongo, apiHealth, ollamaTags, ollamaPs, whisper, pm2List }) {
  const ollamaUrlLabel = escapeHtml(ollamaTags.modelLabel || '—');
  const loadedModels = Array.isArray(ollamaPs?.json?.models) ? ollamaPs.json.models : [];
  const warmLabel = loadedModels.length > 0
    ? `${escapeHtml(loadedModels[0].name || loadedModels[0].model)} (${String(loadedModels[0].expires_at || '').startsWith('23') || String(loadedModels[0].expires_at || '').startsWith('9999') ? '상시 상주' : '상주 중'})`
    : '메모리 미상주';

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMemPct = totalMem > 0 ? Math.round(((totalMem - freeMem) / totalMem) * 100) : 0;
  const loadAvg = os.loadavg().map((v) => v.toFixed(2)).join(' / ');

  const pm2Summary = pm2List && pm2List.length > 0
    ? pm2List
        .map(
          (w) =>
            `<li><code>${escapeHtml(w.name)}#${escapeHtml(w.pmId)}</code> ${statusPill(w.status === 'online', 'online', w.status)} · CPU ${escapeHtml(w.cpu)}% · ${escapeHtml(w.memoryMb)} · 업타임 ${escapeHtml(w.uptime)}</li>`,
        )
        .join('')
    : `<li>호스트 부하(1/5/15m): ${escapeHtml(loadAvg)} · RAM ${usedMemPct}% 사용 중 (${os.cpus().length} 코어)</li>`;

  return `<section class="monitor-grid" aria-label="서비스 상태 요약">
  <article class="monitor-card">
    <div class="monitor-head"><strong>NestJS API / 런타임</strong>${statusPill(apiHealth.ok)}</div>
    <p class="monitor-metric">${apiHealth.ok ? `${apiHealth.latencyMs} ms` : escapeHtml(apiHealth.error || '연결 실패')}</p>
    <ul class="monitor-meta">${pm2Summary}</ul>
  </article>
  <article class="monitor-card">
    <div class="monitor-head"><strong>MariaDB</strong>${statusPill(db.ok)}</div>
    <p class="monitor-metric">${db.ok ? `${db.latencyMs} ms` : escapeHtml(db.error)}</p>
    <ul class="monitor-meta">
      <li>커넥션: ${db.ok ? `${numberFormat.format(db.threadsConnected)} (실행 중 ${numberFormat.format(db.threadsRunning)})` : '—'}</li>
      <li>사용자 ${db.ok ? numberFormat.format(db.userCount) : '—'}명 · 24h 메시지 ${db.ok ? numberFormat.format(db.msg24h) : '—'}건</li>
    </ul>
  </article>
  <article class="monitor-card">
    <div class="monitor-head"><strong>Redis</strong>${statusPill(redis.ok)}</div>
    <p class="monitor-metric">${redis.ok ? `${redis.latencyMs} ms` : escapeHtml(redis.error)}</p>
    <ul class="monitor-meta">
      <li>저장 키: ${redis.ok ? numberFormat.format(redis.dbSize) : '—'}개</li>
      <li>사용 메모리: ${redis.ok ? escapeHtml(redis.usedMemoryHuman) : '—'}</li>
    </ul>
  </article>
  <article class="monitor-card">
    <div class="monitor-head"><strong>MongoDB (Logs)</strong>${statusPill(mongo.ok)}</div>
    <p class="monitor-metric">${mongo.ok ? `${mongo.latencyMs} ms` : escapeHtml(mongo.error)}</p>
    <ul class="monitor-meta">
      <li>전체 로그: ${numberFormat.format(mongo.totalAll)}건</li>
      <li>24h 에러 ${numberFormat.format(mongo.counts24h.error)} · 경고 ${numberFormat.format(mongo.counts24h.warn)}건</li>
    </ul>
  </article>
  <article class="monitor-card">
    <div class="monitor-head"><strong>Ollama 번역 AI</strong>${statusPill(ollamaTags.ok)}</div>
    <p class="monitor-metric">${ollamaTags.ok ? `${ollamaTags.latencyMs} ms` : escapeHtml(ollamaTags.error || '연결 실패')}</p>
    <ul class="monitor-meta">
      <li>기본 모델: ${ollamaUrlLabel}</li>
      <li>상주 상태: ${ollamaPs.ok ? warmLabel : '확인 불가'}</li>
    </ul>
  </article>
  <article class="monitor-card">
    <div class="monitor-head"><strong>Whisper STT (:8000)</strong>${statusPill(whisper.ok)}</div>
    <p class="monitor-metric">${whisper.ok ? `${whisper.latencyMs} ms` : escapeHtml(whisper.error || '연결 실패')}</p>
    <ul class="monitor-meta">
      <li>HTTP 상태: ${whisper.status || '응답 없음'}</li>
      <li>음성→텍스트 변환 서버</li>
    </ul>
  </article>
</section>`;
}

/** Render the Server Monitoring & MongoDB Log Viewer tab. */
async function monitoringPage(pool, config, url, deps = {}) {
  const levelParam = (url.searchParams.get('level') ?? '').trim().toLowerCase();
  const level = ALLOWED_LEVELS.has(levelParam) ? levelParam : '';
  const source = (url.searchParams.get('source') ?? '').trim().slice(0, 60);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
  const requestedPage = Number(url.searchParams.get('page') ?? '1');
  const pageSize = DEFAULT_PAGE_SIZE;

  const apiPort = Number(config.PORT || 3002);
  const ollamaBase = (config.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, '');
  const whisperBase = (config.WHISPER_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const httpProbe = deps.probeHttp || probeHttp;

  const [db, redis, apiHealth, ollamaTags, ollamaPs, whisper, pm2List, mongoInit] = await Promise.all([
    deps.probeMariaDb ? deps.probeMariaDb(pool) : probeMariaDb(pool),
    probeRedis(config, deps.redisClient),
    httpProbe(`http://127.0.0.1:${apiPort}/translator/health`),
    httpProbe(`${ollamaBase}/api/tags`),
    httpProbe(`${ollamaBase}/api/ps`),
    httpProbe(`${whisperBase}/docs`),
    probePm2(deps.execFile),
    fetchMongoLogs(
      config,
      { level, source, q, page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1, pageSize },
      deps.mongoCollection,
    ),
  ]);

  ollamaTags.modelLabel = config.OLLAMA_MODEL || apiHealth?.json?.model || 'gemma3-translator:4b';

  const lastPage = Math.max(1, Math.ceil(mongoInit.totalFiltered / pageSize));
  const page = Number.isSafeInteger(requestedPage)
    ? Math.max(1, Math.min(lastPage, requestedPage))
    : 1;

  // If clamped beyond lastPage, re-query final valid page cleanly
  const mongo =
    page !== (Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1) && mongoInit.ok
      ? await fetchMongoLogs(config, { level, source, q, page, pageSize }, deps.mongoCollection)
      : mongoInit;

  const pageUrl = (target) => {
    const params = new URLSearchParams({ tab: 'monitoring', page: String(target) });
    if (level) params.set('level', level);
    if (source) params.set('source', source);
    if (q) params.set('q', q);
    return escapeHtml(`/admin/?${params.toString()}`);
  };

  const rows = mongo.items
    .map((item) => {
      const created = item.createdAt ? dateFormat.format(new Date(item.createdAt)) : '—';
      const detailParts = [];
      if (item.context && Object.keys(item.context).length > 0) {
        try {
          detailParts.push(truncateText(JSON.stringify(item.context), 500));
        } catch {}
      }
      if (item.errorStack) {
        detailParts.push(truncateText(String(item.errorStack), 600));
      }
      const detailsHtml =
        detailParts.length > 0
          ? `<details class="log-details"><summary>상세 보기</summary><pre>${escapeHtml(detailParts.join('\n'))}</pre></details>`
          : '';
      const targetParts = [item.userId ? `user:${item.userId}` : '', item.roomId ? `room:${item.roomId}` : '']
        .filter(Boolean)
        .join(' / ');

      return `<tr>
<td class="nowrap">${escapeHtml(created)}</td>
<td>${levelPill(item.level)}</td>
<td><strong>${escapeHtml(item.source || '—')}</strong>${item.operation ? `<span class="block muted">${escapeHtml(item.operation)}</span>` : ''}</td>
<td><div class="log-message">${escapeHtml(item.message)}</div>${detailsHtml}</td>
<td class="muted">${escapeHtml(targetParts || '—')}</td>
</tr>`;
    })
    .join('');

  const summaryBanner = `<section class="summary monitor-summary" aria-label="24시간 로그 집계">
  <div><span>최근 24시간 로그 · 전체 ${numberFormat.format(mongo.totalAll)}건</span>
  <strong>에러 ${numberFormat.format(mongo.counts24h.error)} · 경고 ${numberFormat.format(mongo.counts24h.warn)} <small>/ 정보 ${numberFormat.format(mongo.counts24h.info)}건</small></strong></div>
  <a class="refresh-btn" href="${pageUrl(page)}">새로고침</a>
</section>`;

  const filterForm = `<section class="panel" aria-labelledby="log-title"><div class="toolbar">
<div><h2 id="log-title">MongoDB 운영 로그</h2><p>${mongo.ok ? `검색 결과 ${numberFormat.format(mongo.totalFiltered)}건 · 최신순` : `조회 실패 (${escapeHtml(mongo.error)})`}</p></div>
<form action="/admin/" method="get" role="search" class="monitor-filter">
  <input type="hidden" name="tab" value="monitoring">
  <div><label for="level">레벨</label><select id="level" name="level">
    <option value="" ${!level ? 'selected' : ''}>전체</option>
    <option value="error" ${level === 'error' ? 'selected' : ''}>error</option>
    <option value="warn" ${level === 'warn' ? 'selected' : ''}>warn</option>
    <option value="info" ${level === 'info' ? 'selected' : ''}>info</option>
    <option value="debug" ${level === 'debug' ? 'selected' : ''}>debug</option>
  </select></div>
  <div><label for="source">출처 (Source)</label><input type="search" id="source" name="source" maxlength="60" value="${escapeHtml(source)}" placeholder="HTTP, LivekitService..."></div>
  <div><label for="q">검색어</label><div class="search"><input type="search" id="q" name="q" maxlength="100" value="${escapeHtml(q)}" placeholder="메시지, userId, roomId">
  <button type="submit">조회</button>${level || source || q ? '<a href="/admin/?tab=monitoring">초기화</a>' : ''}</div></div>
</form></div>`;

  const table = `<div class="table-scroll" tabindex="0" role="region" aria-label="MongoDB 로그 목록"><table><thead><tr>
<th scope="col">시각 (한국 시간)</th><th scope="col">레벨</th><th scope="col">출처 / 작업</th>
<th scope="col">메시지</th><th scope="col">대상 ID</th>
</tr></thead><tbody>${rows || '<tr><td class="empty" colspan="5">조건에 맞는 로그가 없습니다.</td></tr>'}</tbody></table></div>
<nav aria-label="페이지 이동" class="pagination">
${page > 1 ? `<a href="${pageUrl(page - 1)}">이전</a>` : '<span aria-disabled="true">이전</span>'}
<span>${page} / ${lastPage}</span>
${page < lastPage ? `<a href="${pageUrl(page + 1)}">다음</a>` : '<span aria-disabled="true">다음</span>'}
</nav></section>`;

  return `<h1>서버 모니터링</h1>
${summaryBanner}
${renderHostAndAiCards({ db, redis, mongo, apiHealth, ollamaTags, ollamaPs, whisper, pm2List })}
${filterForm}
${table}`;
}

async function fetchMongoAnalytics(config, rangeKey, filterOpts, injectedCollection) {
  const started = Date.now();
  const cfg = RANGE_CONFIG[rangeKey] || RANGE_CONFIG['6h'];
  const bucketCount = cfg.bucketCount;
  const bucketMs = cfg.bucketMs;
  const nowMs = Date.now();
  const alignedEnd = Math.ceil(nowMs / bucketMs) * bucketMs;
  const since = new Date(alignedEnd - bucketCount * bucketMs);

  const buckets = Array.from({ length: bucketCount }, (_, i) => ({
    ts: since.getTime() + i * bucketMs,
    error: 0,
    warn: 0,
    info: 0,
    debug: 0,
  }));

  try {
    const col = injectedCollection || (await getMongoCollection(config));
    const logFilter = {};
    if (filterOpts.level && ALLOWED_LEVELS.has(filterOpts.level)) {
      logFilter.level = filterOpts.level;
    }
    if (filterOpts.source) {
      logFilter.source = new RegExp(escapeRegex(filterOpts.source), 'i');
    }
    if (filterOpts.q) {
      const regex = new RegExp(escapeRegex(filterOpts.q), 'i');
      logFilter.$or = [
        { message: regex },
        { source: regex },
        { operation: regex },
        { userId: regex },
        { roomId: regex },
      ];
    }

    const [totalAll, countsRaw, bucketRaw, topSourcesRaw, slowHttpRaw, recentLogs] = await Promise.all([
      col.countDocuments({}),
      col
        .aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$level', count: { $sum: 1 } } },
        ])
        .toArray(),
      col
        .aggregate([
          { $match: { createdAt: { $gte: since } } },
          {
            $group: {
              _id: {
                idx: { $floor: { $divide: [{ $subtract: ['$createdAt', since] }, bucketMs] } },
                level: '$level',
              },
              count: { $sum: 1 },
            },
          },
        ])
        .toArray(),
      col
        .aggregate([
          { $match: { createdAt: { $gte: since }, source: { $exists: true, $ne: null } } },
          {
            $group: {
              _id: '$source',
              total: { $sum: 1 },
              errors: { $sum: { $cond: [{ $eq: ['$level', 'error'] }, 1, 0] } },
              warns: { $sum: { $cond: [{ $eq: ['$level', 'warn'] }, 1, 0] } },
            },
          },
          { $sort: { total: -1 } },
          { $limit: 7 },
        ])
        .toArray(),
      col
        .find({
          source: 'RequestLogger',
          createdAt: { $gte: since },
          'context.durationMs': { $gte: 500 },
          'context.statusCode': { $lt: 400 },
        })
        .sort({ 'context.durationMs': -1 })
        .limit(6)
        .toArray(),
      col
        .find(logFilter)
        .sort({ createdAt: -1 })
        .limit(Number(filterOpts.limit || 25))
        .toArray(),
    ]);

    const countsWindow = { error: 0, warn: 0, info: 0, debug: 0 };
    for (const row of countsRaw || []) {
      if (row?._id && row._id in countsWindow) {
        countsWindow[row._id] = Number(row.count ?? 0);
      }
    }
    for (const row of bucketRaw || []) {
      const idx = Number(row?._id?.idx);
      const lvl = row?._id?.level;
      if (Number.isInteger(idx) && idx >= 0 && idx < bucketCount && lvl && lvl in buckets[idx]) {
        buckets[idx][lvl] = Number(row.count ?? 0);
      }
    }

    const topSources = (topSourcesRaw || []).map((s) => ({
      source: s._id || 'unknown',
      total: Number(s.total ?? 0),
      errors: Number(s.errors ?? 0),
      warns: Number(s.warns ?? 0),
    }));

    const slowRequests = (slowHttpRaw || []).map((item) => ({
      method: item.context?.method || 'GET',
      url: truncateText(item.context?.url || item.message || '', 80),
      statusCode: Number(item.context?.statusCode ?? 0),
      durationMs: Number(item.context?.durationMs ?? 0),
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
    }));

    const logs = (recentLogs || []).map((item) => ({
      id: String(item._id ?? ''),
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
      level: ALLOWED_LEVELS.has(item.level) ? item.level : 'info',
      source: item.source || '—',
      operation: item.operation || '',
      message: truncateText(item.message || '', 300),
      userId: item.userId || '',
      roomId: item.roomId || '',
      contextPreview:
        item.context && Object.keys(item.context).length > 0
          ? truncateText(JSON.stringify(item.context), 500)
          : '',
      errorStack: item.errorStack ? truncateText(String(item.errorStack), 600) : '',
    }));

    return {
      ok: true,
      latencyMs: Date.now() - started,
      totalAll: Number(totalAll ?? 0),
      countsWindow,
      buckets,
      topSources,
      slowRequests,
      logs,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err?.message || 'MongoDB query failed',
      totalAll: 0,
      countsWindow: { error: 0, warn: 0, info: 0, debug: 0 },
      buckets,
      topSources: [],
      slowRequests: [],
      logs: [],
    };
  }
}

async function fetchMariaDbActivity(pool, rangeKey) {
  const cfg = RANGE_CONFIG[rangeKey] || RANGE_CONFIG['6h'];
  const bucketCount = cfg.bucketCount;
  const bucketSec = Math.floor(cfg.bucketMs / 1000);
  const alignedEndSec = Math.ceil(Date.now() / 1000 / bucketSec) * bucketSec;
  const sinceSec = alignedEndSec - bucketCount * bucketSec;
  const series = Array.from({ length: bucketCount }, (_, i) => ({
    ts: (sinceSec + i * bucketSec) * 1000,
    messages: 0,
  }));

  try {
    const [rows] = await pool.execute(
      `SELECT FLOOR((UNIX_TIMESTAMP(createdAt) - ?) / ?) AS bucketIdx, COUNT(*) AS cnt
       FROM chat_messages
       WHERE createdAt >= FROM_UNIXTIME(?)
       GROUP BY bucketIdx
       ORDER BY bucketIdx`,
      [sinceSec, bucketSec, sinceSec],
    );
    let totalMessagesWindow = 0;
    for (const r of rows || []) {
      const idx = Number(r.bucketIdx);
      const cnt = Number(r.cnt ?? 0);
      if (Number.isInteger(idx) && idx >= 0 && idx < bucketCount) {
        series[idx].messages = cnt;
      }
      totalMessagesWindow += cnt;
    }
    return { ok: true, totalMessagesWindow, series };
  } catch (err) {
    return { ok: false, error: err?.code || err?.message || 'Activity query failed', totalMessagesWindow: 0, series };
  }
}

function recordRingSample(sample) {
  const last = metricHistory[metricHistory.length - 1];
  if (last && sample.ts - last.ts < 3000) {
    metricHistory[metricHistory.length - 1] = sample;
  } else {
    metricHistory.push(sample);
    if (metricHistory.length > MAX_RING_SAMPLES) {
      metricHistory.splice(0, metricHistory.length - MAX_RING_SAMPLES);
    }
  }
}

/** Collect live telemetry, series, charts, and filtered log stream for the monitoring dashboard. */
async function collectMonitoringTelemetry(pool, config, url, deps = {}) {
  const rangeParam = (url.searchParams.get('range') ?? '6h').trim().toLowerCase();
  const rangeKey = rangeParam in RANGE_CONFIG ? rangeParam : '6h';
  const levelParam = (url.searchParams.get('level') ?? '').trim().toLowerCase();
  const level = ALLOWED_LEVELS.has(levelParam) ? levelParam : '';
  const source = (url.searchParams.get('source') ?? '').trim().slice(0, 60);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
  const limitRaw = Number(url.searchParams.get('limit') ?? '25');
  const limit = Number.isFinite(limitRaw) ? Math.max(5, Math.min(50, Math.floor(limitRaw))) : 25;

  const apiPort = Number(config.PORT || 3002);
  const ollamaBase = (config.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, '');
  const whisperBase = (config.WHISPER_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const httpProbe = deps.probeHttp || probeHttp;

  const [db, redis, apiHealth, ollamaTags, ollamaPs, whisper, pm2List, mongo, msgActivity] = await Promise.all([
    deps.probeMariaDb ? deps.probeMariaDb(pool) : probeMariaDb(pool),
    probeRedis(config, deps.redisClient),
    httpProbe(`http://127.0.0.1:${apiPort}/translator/health`),
    httpProbe(`${ollamaBase}/api/tags`),
    httpProbe(`${ollamaBase}/api/ps`),
    httpProbe(`${whisperBase}/docs`),
    probePm2(deps.execFile),
    fetchMongoAnalytics(config, rangeKey, { level, source, q, limit }, deps.mongoCollection),
    deps.fetchMariaDbActivity ? deps.fetchMariaDbActivity(pool, rangeKey) : fetchMariaDbActivity(pool, rangeKey),
  ]);

  let securityCol = deps.mongoCollection || null;
  if (!securityCol && !deps.skipSecurityMongo) {
    try {
      securityCol = await getMongoCollection(config);
    } catch {
      securityCol = null;
    }
  }
  let securityRedis = deps.redisClient || null;
  if (!securityRedis && !deps.skipSecurityRedis) {
    try {
      securityRedis = await getRedisClient(config);
    } catch {
      securityRedis = null;
    }
  }
  const security = await collectSecurityStatus(config, {
    mongoCollection: securityCol,
    redisClient: securityRedis,
    dispatchAlerts: deps.dispatchAlerts === true,
    servicesOk: { api: apiHealth.ok, db: db.ok, redis: redis.ok },
  });

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const memUsedPct = totalMem > 0 ? Math.round(((totalMem - freeMem) / totalMem) * 100) : 0;
  const load1m = Number(os.loadavg()[0].toFixed(2));
  const cpuCores = os.cpus().length || 1;
  const loadedModels = Array.isArray(ollamaPs?.json?.models) ? ollamaPs.json.models : [];

  const liveSample = {
    ts: Date.now(),
    apiMs: apiHealth.ok ? apiHealth.latencyMs : null,
    dbMs: db.ok ? db.latencyMs : null,
    redisMs: redis.ok ? redis.latencyMs : null,
    mongoMs: mongo.ok ? mongo.latencyMs : null,
    ollamaMs: ollamaTags.ok ? ollamaTags.latencyMs : null,
    whisperMs: whisper.ok ? whisper.latencyMs : null,
    memUsedPct,
    load1m,
  };
  if (!deps.skipRingRecord) {
    recordRingSample(liveSample);
  }

  return {
    generatedAt: new Date().toISOString(),
    range: {
      key: rangeKey,
      label: RANGE_CONFIG[rangeKey].label,
      bucketCount: RANGE_CONFIG[rangeKey].bucketCount,
      bucketMs: RANGE_CONFIG[rangeKey].bucketMs,
    },
    host: {
      cpuCores,
      load1m,
      load5m: Number(os.loadavg()[1].toFixed(2)),
      load15m: Number(os.loadavg()[2].toFixed(2)),
      memUsedPct,
      memUsedMb: Math.round((totalMem - freeMem) / (1024 * 1024)),
      memTotalMb: Math.round(totalMem / (1024 * 1024)),
      pm2Workers: pm2List || [],
    },
    services: {
      api: { ok: apiHealth.ok, latencyMs: apiHealth.latencyMs, error: apiHealth.error || null },
      db,
      redis,
      mongo: { ok: mongo.ok, latencyMs: mongo.latencyMs, totalAll: mongo.totalAll, error: mongo.error || null },
      ollama: {
        ok: ollamaTags.ok,
        latencyMs: ollamaTags.latencyMs,
        model: config.OLLAMA_MODEL || apiHealth?.json?.model || 'gemma3-translator:4b',
        warm: loadedModels.length > 0,
        warmModel: loadedModels[0]?.name || loadedModels[0]?.model || null,
        expiresAt: loadedModels[0]?.expires_at || null,
        error: ollamaTags.error || null,
      },
      whisper: { ok: whisper.ok, status: whisper.status, latencyMs: whisper.latencyMs, error: whisper.error || null },
    },
    history: [...metricHistory],
    mongoAnalytics: {
      ok: mongo.ok,
      countsWindow: mongo.countsWindow,
      buckets: mongo.buckets,
      topSources: mongo.topSources,
      slowRequests: mongo.slowRequests,
    },
    messageActivity: msgActivity,
    logs: mongo.logs,
    security,
  };
}

/** Start background sampler so live latency charts always have warm history on load. */
function startMonitoringSampler(pool, config) {
  if (samplerTimer) return;
  let tickCount = 0;
  const runTick = async () => {
    if (samplingInFlight) return;
    samplingInFlight = true;
    try {
      const shouldDispatchAlerts = tickCount % 3 === 0;
      tickCount += 1;
      await collectMonitoringTelemetry(
        pool,
        config,
        new URL('http://127.0.0.1/admin/monitoring/api?limit=5'),
        { dispatchAlerts: shouldDispatchAlerts },
      );
    } catch {
      // Ignore transient probe errors in background sampler.
    } finally {
      samplingInFlight = false;
    }
  };
  void runTick();
  samplerTimer = setInterval(() => {
    void runTick();
  }, SAMPLER_INTERVAL_MS);
  samplerTimer.unref?.();
}

function monitoringDashboardHtml(logoutCsrf = '', securityCsrf = '') {
  const logoutHtml = logoutCsrf
    ? `<form method="post" action="/admin/logout" class="nav-logout-form"><input type="hidden" name="csrf" value="${escapeHtml(logoutCsrf)}"><button type="submit" class="nav-logout">로그아웃</button></form>`
    : '';
  const csrfMeta = securityCsrf
    ? `\n  <meta name="security-csrf" content="${escapeHtml(securityCsrf)}">`
    : '';
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">${csrfMeta}
  <title>실시간 모니터링 · 리디톡</title>
  <link rel="stylesheet" href="/admin/monitoring.css">
  <script src="/admin/monitoring.js" defer></script>
</head>
<body>
  <header class="dash-header">
    <div class="dash-shell dash-top">
      <div class="dash-brand">
        <span class="dash-mark" aria-hidden="true">L</span>
        <div>
          <strong>LidyTalk 실시간 모니터링</strong>
          <div class="dash-sub"><span id="live-dot" class="live-dot" aria-hidden="true"></span><span id="last-updated">연결 중...</span></div>
        </div>
      </div>
      <nav class="dash-nav" aria-label="관리자 메뉴">
        <a class="nav-pill" href="/admin/">사용자</a>
        <a class="nav-pill" href="/admin/?tab=chats">대화</a>
        <a class="nav-pill" href="/admin/?tab=audio-calls">음성</a>
        <a class="nav-pill" href="/admin/?tab=video-calls">영상</a>
        <a class="nav-pill" href="/admin/?tab=reports">신고</a>
        <a class="nav-pill active" href="/admin/monitoring" aria-current="page">대시보드</a>${logoutHtml}
      </nav>
    </div>
    <div class="dash-shell dash-controls">
      <div class="control-group" role="group" aria-label="조회 기간">
        <span class="control-label">기간</span>
        <button type="button" class="seg-btn" data-range="1h">1시간</button>
        <button type="button" class="seg-btn active" data-range="6h">6시간</button>
        <button type="button" class="seg-btn" data-range="24h">24시간</button>
      </div>
      <div class="control-group" role="group" aria-label="자동 갱신 주기">
        <span class="control-label">실시간</span>
        <button type="button" class="seg-btn active" data-interval="5000">5초</button>
        <button type="button" class="seg-btn" data-interval="10000">10초</button>
        <button type="button" class="seg-btn" data-interval="30000">30초</button>
        <button type="button" class="seg-btn" data-interval="0">정지</button>
        <button type="button" id="btn-refresh" class="btn-primary">새로고침</button>
      </div>
    </div>
  </header>

  <main class="dash-shell dash-main">
    <section id="kpi-grid" class="kpi-grid" aria-label="핵심 서비스 상태"></section>

    <section class="chart-grid">
      <article class="card chart-card">
        <div class="card-head">
          <div>
            <h2>실시간 응답 지연 추이 (ms)</h2>
            <p class="card-sub">최근 10분 라이브 샘플 (API · DB · Redis · Ollama · Whisper)</p>
          </div>
          <span id="latency-badge" class="badge neutral">대기 중</span>
        </div>
        <div id="chart-latency" class="chart-box" role="img" aria-label="실시간 응답 지연 라인 차트"></div>
        <div id="legend-latency" class="legend-row"></div>
      </article>

      <article class="card chart-card">
        <div class="card-head">
          <div>
            <h2>시간대별 로그 · 장애 추이</h2>
            <p id="log-series-sub" class="card-sub">MongoDB 기간 버킷 집계</p>
          </div>
          <span id="error-badge" class="badge neutral">—</span>
        </div>
        <div id="chart-logs" class="chart-box" role="img" aria-label="시간대별 로그 막대 차트"></div>
        <div class="legend-row">
          <span class="legend-item"><i class="swatch swatch-err"></i>에러</span>
          <span class="legend-item"><i class="swatch swatch-warn"></i>경고</span>
          <span class="legend-item"><i class="swatch swatch-info"></i>느린 요청 · 정보</span>
        </div>
      </article>

      <article class="card chart-card">
        <div class="card-head">
          <div>
            <h2>메시지 활성도 추이</h2>
            <p id="msg-series-sub" class="card-sub">MariaDB 채팅 메시지 건수</p>
          </div>
          <span id="msg-total-badge" class="badge ok">—</span>
        </div>
        <div id="chart-messages" class="chart-box" role="img" aria-label="채팅 메시지 활성도 차트"></div>
      </article>

      <article class="card chart-card">
        <div class="card-head">
          <div>
            <h2>호스트 리소스 · PM2 워커</h2>
            <p id="host-sub" class="card-sub">실시간 CPU 부하 및 메모리 사용률</p>
          </div>
          <span id="worker-badge" class="badge ok">—</span>
        </div>
        <div id="chart-host" class="chart-box chart-box-sm" role="img" aria-label="호스트 메모리 및 부하 차트"></div>
        <div id="pm2-list" class="pm2-list"></div>
      </article>
    </section>

    <section class="analytics-grid">
      <article class="card">
        <div class="card-head">
          <div>
            <h2>로그 비율 및 주요 발생 모듈</h2>
            <p class="card-sub">선택 기간 내 분포</p>
          </div>
        </div>
        <div class="donut-split">
          <div id="chart-donut" class="donut-box" role="img" aria-label="로그 레벨 비율 도넛 차트"></div>
          <div id="top-sources" class="rank-list"></div>
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <div>
            <h2>느린 HTTP 요청 Top 6</h2>
            <p class="card-sub">선택 기간 내 응답 지연 상위 엔드포인트</p>
          </div>
        </div>
        <div id="slow-requests" class="rank-list"></div>
      </article>
    </section>

    <section class="card security-section" aria-labelledby="security-title">
      <div class="card-head">
        <div>
          <h2 id="security-title">보안 탐지 · 이상 징후 및 IP 대응</h2>
          <p id="security-sub" class="card-sub">최근 5분 · 15분 401/403/429 · 관리자 로그인 시도 · Redis 차단 현황</p>
        </div>
        <span id="threat-badge" class="badge ok">정상</span>
      </div>
      <div id="security-kpis" class="security-kpis"></div>
      <div id="security-alerts" class="security-alerts"></div>
      <div class="security-split">
        <div>
          <h3 class="sub-head">의심 IP Top 8 (최근 15분)</h3>
          <div id="suspect-ips" class="rank-list"></div>
        </div>
        <div>
          <h3 class="sub-head">차단된 IP 및 최근 경보</h3>
          <div id="blocked-ips" class="rank-list"></div>
          <div id="recent-alerts" class="rank-list"></div>
        </div>
      </div>
    </section>

    <section class="card log-section" aria-labelledby="stream-title">
      <div class="stream-toolbar">
        <div>
          <h2 id="stream-title">실시간 이벤트 로그</h2>
          <p id="stream-sub" class="card-sub">최신 25건 자동 갱신</p>
        </div>
        <div class="stream-filters">
          <div class="chip-row" role="group" aria-label="로그 레벨 필터">
            <button type="button" class="chip active" data-level="">전체</button>
            <button type="button" class="chip" data-level="error">error</button>
            <button type="button" class="chip" data-level="warn">warn</button>
            <button type="button" class="chip" data-level="info">info</button>
          </div>
          <div class="search-row">
            <input id="log-q" type="search" maxlength="80" placeholder="출처, 메시지, userId 검색">
            <button type="button" id="btn-search" class="btn-secondary">검색</button>
          </div>
        </div>
      </div>
      <div id="log-stream" class="log-stream"></div>
    </section>
  </main>
  <div id="chart-tooltip" class="chart-tooltip" hidden></div>
</body>
</html>`;
}

/**
 * Query MongoDB logs as flat JSON records matching the legacy /logs API schema
 * for authenticated administrator consumption at /admin/logs.
 */
async function fetchAdminLogs(config, reqUrl, injectedCollection) {
  const params = reqUrl.searchParams;
  const filter = {};

  const level = (params.get('level') ?? '').trim().toLowerCase();
  if (level) {
    if (!ALLOWED_LEVELS.has(level)) {
      const err = new Error('Invalid level');
      err.status = 400;
      throw err;
    }
    filter.level = level;
  }

  for (const field of ['source', 'userId', 'roomId', 'operation']) {
    const val = (params.get(field) ?? '').trim();
    if (val) filter[field] = val.slice(0, 128);
  }

  const tags = params
    .getAll('tags')
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim())
    .filter(Boolean);
  if (tags.length > 0) {
    filter.tags = { $all: tags.slice(0, 20) };
  }

  const from = (params.get('from') ?? '').trim();
  const to = (params.get('to') ?? '').trim();
  if (from || to) {
    filter.createdAt = {};
    if (from) {
      const d = new Date(from);
      if (Number.isNaN(d.getTime())) {
        const err = new Error('Invalid from timestamp');
        err.status = 400;
        throw err;
      }
      filter.createdAt.$gte = d;
    }
    if (to) {
      const d = new Date(to);
      if (Number.isNaN(d.getTime())) {
        const err = new Error('Invalid to timestamp');
        err.status = 400;
        throw err;
      }
      filter.createdAt.$lte = d;
    }
  }

  const q = (params.get('q') ?? '').trim().slice(0, 128);
  const conditions = [filter];
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    conditions.push({ $or: [{ message: regex }, { source: regex }, { operation: regex }] });
  }
  const finalFilter = conditions.length > 1 ? { $and: conditions } : filter;

  const limitRaw = params.get('limit');
  const limit = limitRaw === null ? 500 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000) {
    const err = new Error('Invalid limit');
    err.status = 400;
    throw err;
  }

  const pageRaw = params.get('page');
  const page = pageRaw === null ? 1 : Number(pageRaw);
  if (!Number.isInteger(page) || page < 1 || page > 10000) {
    const err = new Error('Invalid page');
    err.status = 400;
    throw err;
  }

  const sortParam = (params.get('sort') ?? 'desc').trim().toLowerCase();
  if (sortParam !== 'asc' && sortParam !== 'desc') {
    const err = new Error('Invalid sort');
    err.status = 400;
    throw err;
  }
  const sortSpec = { createdAt: sortParam === 'asc' ? 1 : -1 };
  const skip = (page - 1) * limit;

  const col = injectedCollection || (await getMongoCollection(config));
  const docs = await col
    .find(finalFilter)
    .sort(sortSpec)
    .skip(skip)
    .limit(limit)
    .toArray();

  return (docs || []).map((d) => ({
    timestamp: d.createdAt,
    level: d.level,
    source: d.source || null,
    message: d.message,
    userId: d.userId || null,
    roomId: d.roomId || null,
    operation: d.operation || null,
    tags: d.tags || [],
    context: d.context,
    _id: d._id,
  }));
}

module.exports = {
  monitoringPage,
  monitoringDashboardHtml,
  collectMonitoringTelemetry,
  startMonitoringSampler,
  fetchMongoAnalytics,
  fetchMariaDbActivity,
  probeMariaDb,
  probeRedis,
  getMongoCollection,
  getRedisClient,
  persistSecurityAuditEvent,
  fetchMongoLogs,
  fetchAdminLogs,
  escapeHtml,
};
