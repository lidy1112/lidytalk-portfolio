const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reports, updateReport, token } = require('./report-directory.cjs');
const id = '00000000-0000-4000-8000-000000000001',
  key = Buffer.from('test-only-key');
test('report actions require a valid token and a supported status', async () => {
  let writes = 0;
  const pool = {
    execute: async () => {
      writes++;
      return [];
    },
  };
  assert.equal(
    await updateReport(
      pool,
      key,
      new URLSearchParams({
        id,
        status: 'resolved',
        csrf: 'invalid',
      }).toString(),
    ),
    false,
  );
  assert.equal(writes, 0);
  assert.equal(
    await updateReport(
      pool,
      key,
      new URLSearchParams({
        id,
        status: 'resolved',
        csrf: token(key, id),
        note: 'done',
      }).toString(),
    ),
    true,
  );
  assert.equal(writes, 1);
});
test('report tokens expire and are bound to the issuing session', async () => {
  const pool = {
    execute: async () => [],
  };
  let now = 1_000_000;
  const issued = token(key, id, { sid: 'sess-a', now });
  assert.equal(
    await updateReport(
      pool,
      key,
      new URLSearchParams({ id, status: 'resolved', csrf: issued }).toString(),
      { sid: 'sess-b', now },
    ),
    false,
  );
  assert.equal(
    await updateReport(
      pool,
      key,
      new URLSearchParams({ id, status: 'resolved', csrf: issued }).toString(),
      { sid: 'sess-a', now: now + 3 * 60 * 60 * 1000 },
    ),
    false,
  );
  assert.equal(
    await updateReport(
      pool,
      key,
      new URLSearchParams({ id, status: 'resolved', csrf: issued }).toString(),
      { sid: 'sess-a', now: now + 60_000 },
    ),
    true,
  );
});
test('report snapshot and administrator notes cannot inject markup', async () => {
  const pool = {
    execute: async () => [
      [
        {
          id,
          reason: 'spam',
          status: 'open',
          createdAt: new Date(),
          snapshot: '<script>bad</script>',
          adminNote: '</textarea><script>bad</script>',
        },
      ],
    ],
  };
  const html = await reports(
    pool,
    key,
    new URL('https://example.com/admin/?tab=reports'),
  );
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});
