'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeVerification,
  buildUserUrl,
  buildUserWhere,
  userDirectory,
} = require('./user-directory.cjs');

function database(results) {
  const calls = [];
  return {
    calls,
    async execute(sql, params = []) {
      assert.match(sql, /^SELECT /);
      calls.push({ sql, params });
      assert.ok(results.length, 'Unexpected query');
      return [results.shift()];
    },
  };
}

test('userDirectory defaults to verified-only filter and hides unverified users', async () => {
  const db = database([
    [{ total: 15, verifiedTotal: 10 }],
    [{ total: 10 }],
    [
      {
        nickname: '<b>Alice</b>',
        userId: 'alice',
        email: 'alice@example.com',
        isEmailVerified: 1,
        createdAt: '2026-12-15T00:00:00Z',
      },
    ],
  ]);

  const html = await userDirectory(db, new URL('http://127.0.0.1/admin/'));

  assert.match(db.calls[1].sql, /WHERE isEmailVerified = 1$/);
  assert.deepEqual(db.calls[1].params, []);
  assert.match(db.calls[2].sql, /WHERE isEmailVerified = 1/);
  assert.deepEqual(db.calls[2].params, [30, 0]);
  assert.ok(html.includes('&lt;b&gt;Alice&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Alice</b>'));
  assert.ok(html.includes('인증 10명 · 미인증 5명'));
  assert.ok(html.includes('href="/admin/" aria-current="page">인증 완료</a>'));
  assert.ok(html.includes('href="/admin/?verification=all">미인증 포함</a>'));
  assert.ok(html.includes('href="/admin/?verification=unverified">미인증만</a>'));
});

test('userDirectory supports verification=all and verification=unverified options', async () => {
  const allDb = database([
    [{ total: 4, verifiedTotal: 2 }],
    [{ total: 4 }],
    [
      {
        nickname: 'PendingUser',
        userId: 'pending1',
        email: 'pending@example.com',
        isEmailVerified: 0,
        createdAt: '2026-12-15T00:00:00Z',
      },
    ],
  ]);

  const allHtml = await userDirectory(
    allDb,
    new URL('http://127.0.0.1/admin/?verification=all'),
  );
  assert.ok(!allDb.calls[1].sql.includes('WHERE'));
  assert.ok(allHtml.includes('미인증'));
  assert.ok(allHtml.includes('href="/admin/?verification=all" aria-current="page">미인증 포함</a>'));
  assert.ok(allHtml.includes('<input type="hidden" name="verification" value="all">'));

  const unverifiedDb = database([
    [{ total: 4, verifiedTotal: 2 }],
    [{ total: 2 }],
    [
      {
        nickname: 'OnlyPending',
        userId: null,
        email: 'onlypending@example.com',
        isEmailVerified: 0,
        createdAt: '2026-12-15T00:00:00Z',
      },
    ],
  ]);

  const unverifiedHtml = await userDirectory(
    unverifiedDb,
    new URL('http://127.0.0.1/admin/?verification=unverified&q=pending'),
  );
  assert.match(
    unverifiedDb.calls[1].sql,
    /WHERE COALESCE\(isEmailVerified, 0\) = 0 AND \(LOCATE\(\?, nickname\) > 0 OR LOCATE\(\?, userId\) > 0 OR LOCATE\(\?, email\) > 0\)/,
  );
  assert.deepEqual(unverifiedDb.calls[1].params, ['pending', 'pending', 'pending']);
  assert.ok(
    unverifiedHtml.includes(
      'href="/admin/?verification=unverified&amp;q=pending" aria-current="page">미인증만</a>',
    ),
  );
  assert.ok(
    unverifiedHtml.includes('href="/admin/?verification=unverified">초기화</a>'),
  );
});

test('buildUserWhere parenthesizes search predicates and rejects invalid filter values', () => {
  assert.equal(normalizeVerification(null), 'verified');
  assert.equal(normalizeVerification('bogus'), 'verified');
  assert.equal(normalizeVerification('all'), 'all');
  assert.equal(normalizeVerification('unverified'), 'unverified');

  const queryWhere = buildUserWhere({
    query: 'alice',
    verification: 'invalid-filter',
  });
  assert.equal(queryWhere.verification, 'verified');
  assert.equal(
    queryWhere.whereClause,
    'WHERE isEmailVerified = 1 AND (LOCATE(?, nickname) > 0 OR LOCATE(?, userId) > 0 OR LOCATE(?, email) > 0)',
  );
  assert.deepEqual(queryWhere.params, ['alice', 'alice', 'alice']);

  assert.equal(buildUserUrl(), '/admin/');
  assert.equal(buildUserUrl({ verification: 'all', page: 2, query: 'kim' }), '/admin/?verification=all&q=kim&page=2');
});
