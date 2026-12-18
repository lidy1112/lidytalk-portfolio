const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const {
  monitoringPage,
  monitoringDashboardHtml,
  collectMonitoringTelemetry,
} = require('./monitoring-directory.cjs');

function createMockPool() {
  return {
    execute: async (sql) => {
      if (sql.includes('SELECT 1')) return [[{ ok: 1 }]];
      if (sql.includes('SHOW GLOBAL STATUS')) {
        return [
          [
            { Variable_name: 'Threads_connected', Value: '14' },
            { Variable_name: 'Threads_running', Value: '2' },
          ],
        ];
      }
      if (sql.includes('FROM users')) return [[{ userCount: 42 }]];
      if (sql.includes('FROM chat_messages')) return [[{ msg24h: 128 }]];
      return [[]];
    },
  };
}

function createMockMongo(items = [], total = items.length) {
  let capturedFilter = null;
  const collection = {
    countDocuments: async (filter) => (Object.keys(filter).length === 0 ? 250 : total),
    aggregate: () => ({
      toArray: async () => [
        { _id: 'error', count: 3 },
        { _id: 'warn', count: 7 },
        { _id: 'info', count: 40 },
      ],
    }),
    find: (filter) => {
      capturedFilter = filter;
      return {
        sort: () => ({
          skip: () => ({
            limit: () => ({
              toArray: async () => items,
            }),
          }),
        }),
      };
    },
  };
  return { collection, getFilter: () => capturedFilter };
}

test('monitoringPage renders service health cards, PM2 workers, and escapes XSS in logs', async () => {
  const { collection } = createMockMongo([
    {
      createdAt: new Date('2026-12-14T03:00:00Z'),
      level: 'error',
      source: '<script>HTTP</script>',
      operation: 'GET /bad',
      message: '<img src=x onerror=alert(1)> timeout',
      context: { detail: '<script>xss</script>' },
      userId: 'u-<script>1</script>',
    },
  ]);

  const html = await monitoringPage(
    createMockPool(),
    { PORT: '3002', OLLAMA_MODEL: 'zongwei/gemma3-translator:4b' },
    new URL('https://example.com/admin/?tab=monitoring'),
    {
      redisClient: {
        ping: async () => 'PONG',
        dbSize: async () => 19,
        info: async () => 'used_memory_human:2.10M\r\n',
      },
      mongoCollection: collection,
      probeHttp: async (url) => {
        if (url.includes('/api/ps')) {
          return {
            ok: true,
            status: 200,
            latencyMs: 5,
            json: { models: [{ name: 'zongwei/gemma3-translator:4b', expires_at: '2319-03-26T00:00:00Z' }] },
          };
        }
        return { ok: true, status: 200, latencyMs: 12, json: { ok: true } };
      },
      execFile: async () => ({
        stdout: JSON.stringify([
          {
            name: 'lidytalk',
            pm_id: 0,
            pm2_env: { exec_mode: 'cluster_mode', status: 'online', restart_time: 0, pm_uptime: Date.now() - 60000 },
            monit: { cpu: 1.5, memory: 120 * 1024 * 1024 },
          },
        ]),
      }),
    },
  );

  assert.ok(html.includes('서버 모니터링'));
  assert.ok(html.includes('lidytalk#0'));
  assert.ok(html.includes('2.10M'));
  assert.ok(html.includes('상시 상주'));
  assert.ok(html.includes('에러 3'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;script&gt;HTTP&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; timeout'));
});

test('monitoringPage degrades cleanly when dependencies fail and preserves filters in pagination', async () => {
  const manyItems = Array.from({ length: 30 }, (_, i) => ({
    createdAt: new Date(),
    level: 'warn',
    source: 'LivekitService',
    message: `slow-${i}`,
  }));
  const { collection, getFilter } = createMockMongo(manyItems, 45);

  const html = await monitoringPage(
    { execute: async () => { throw new Error('DB down'); } },
    {},
    new URL('https://example.com/admin/?tab=monitoring&level=warn&source=Livekit&q=slow&page=2'),
    {
      redisClient: {
        ping: async () => { throw new Error('Redis down'); },
        dbSize: async () => 0,
        info: async () => '',
      },
      mongoCollection: collection,
      probeHttp: async () => ({ ok: false, status: 0, latencyMs: 2500, error: 'Timeout' }),
      execFile: async () => { throw new Error('pm2 missing'); },
    },
  );

  assert.equal(getFilter().level, 'warn');
  assert.ok(getFilter().source instanceof RegExp);
  assert.ok(Array.isArray(getFilter().$or));
  assert.ok(html.includes('2 / 2'));
  assert.ok(html.includes('tab=monitoring&amp;page=1&amp;level=warn&amp;source=Livekit&amp;q=slow'));
  assert.ok(html.includes('오류'));
});

test('collectMonitoringTelemetry builds chart buckets, activity, top sources, and history', async () => {
  let aggregateCall = 0;
  let findCall = 0;
  const col = {
    countDocuments: async () => 120,
    aggregate: () => ({
      toArray: async () => {
        aggregateCall++;
        if (aggregateCall === 1) return [{ _id: 'error', count: 2 }, { _id: 'warn', count: 5 }];
        if (aggregateCall === 2) return [{ _id: { idx: 0, level: 'error' }, count: 2 }];
        return [{ _id: 'ChatRoomsService', total: 12, errors: 1, warns: 2 }];
      },
    }),
    find: () => {
      findCall++;
      const rows = findCall === 1
        ? [{ message: 'GET /slow', context: { method: 'GET', url: '/slow', statusCode: 200, durationMs: 920 }, createdAt: new Date() }]
        : [{ _id: '1', level: 'error', source: 'TranslatorService', message: 'boom', createdAt: new Date() }];
      return {
        sort: () => ({
          limit: () => ({ toArray: async () => rows }),
        }),
      };
    },
  };

  const telemetry = await collectMonitoringTelemetry(
    createMockPool(),
    { PORT: '3002' },
    new URL('https://example.com/admin/monitoring/api?range=1h&level=error'),
    {
      redisClient: { ping: async () => 'PONG', dbSize: async () => 8, info: async () => 'used_memory_human:1.5M\r\n' },
      mongoCollection: col,
      probeHttp: async () => ({ ok: true, status: 200, latencyMs: 14, json: { models: [] } }),
      execFile: async () => ({ stdout: '[]' }),
      fetchMariaDbActivity: async () => ({ ok: true, totalMessagesWindow: 42, series: [{ ts: Date.now(), messages: 42 }] }),
    },
  );

  assert.equal(telemetry.range.key, '1h');
  assert.equal(telemetry.mongoAnalytics.buckets.length, 12);
  assert.equal(telemetry.mongoAnalytics.buckets[0].error, 2);
  assert.equal(telemetry.mongoAnalytics.topSources[0].source, 'ChatRoomsService');
  assert.equal(telemetry.mongoAnalytics.slowRequests[0].durationMs, 920);
  assert.equal(telemetry.messageActivity.totalMessagesWindow, 42);
  assert.equal(telemetry.logs[0].source, 'TranslatorService');
  assert.ok(telemetry.history.length >= 1);
});

test('monitoringDashboardHtml and monitoring.js obey strict CSP without inline style attributes', () => {
  const html = monitoringDashboardHtml();
  const js = readFileSync(join(__dirname, 'monitoring.js'), 'utf8');
  assert.ok(html.includes('href="/admin/monitoring.css"'));
  assert.ok(html.includes('src="/admin/monitoring.js"'));
  assert.ok(html.includes('viewport-fit=cover'));
  assert.ok(!/style\s*=/.test(html));
  assert.ok(!/style\s*=/.test(js));
});
