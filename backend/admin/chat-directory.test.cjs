'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { messageList, roomList, roomMessages, paging } = require('./chat-directory.cjs');
const room = '11111111-1111-4111-8111-111111111111';
const sender = '22222222-2222-4222-8222-222222222222';
const recipient = '33333333-3333-4333-8333-333333333333';
const messageId = '44444444-4444-4444-8444-444444444444';
function database(results) {
  const calls = [];
  return { calls, async execute(sql, params = []) {
    assert.match(sql, /^SELECT /);
    calls.push({ sql, params });
    assert.ok(results.length, 'Unexpected query');
    return [results.shift()];
  } };
}
test('message contents are escaped and recipients exclude the sender', async () => {
  const db = database([
    [{ id: room, name: '<script>room</script>' }],
    [{ roomId: room, id: sender, nickname: '발신자' }, { roomId: room, id: recipient, nickname: '수신자' }],
    [{ total: 1 }],
    [{ id: 'message', senderId: sender, nickname: '발신자', content: '<img src=x onerror=alert(1)>\n안녕', messageType: 'text', createdAt: '2026-11-18T01:00:00Z' }],
  ]);
  const result = await roomMessages(db, room, '', 1);
  assert.equal(result.status, 200);
  assert.ok(result.body.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!result.body.includes('<script>'));
  assert.match(result.body, /<td>발신자<\/td><td>수신자<\/td>/);
  assert.ok(result.body.includes('현재 대화방 참여자'));
  assert.ok(db.calls.at(-1).sql.includes('m.deletedAt IS NULL'));
});
test('invalid or absent rooms do not expose messages', async () => {
  const invalid = database([]);
  assert.equal((await roomMessages(invalid, "' OR 1=1 --", '', 1)).status, 400);
  assert.equal(invalid.calls.length, 0);
  assert.equal((await roomMessages(database([[]]), room, '', 1)).status, 404);
});
test('room search uses bound parameters and stable pagination', async () => {
  const query = "' OR 1=1 --";
  const db = database([[{ total: 61 }], [{ id: room, name: '20261118 1000', messageCount: 1 }], [{ roomId: room, id: sender, nickname: '<b>사용자</b>' }]]);
  const html = await roomList(db, query, 999);
  assert.ok(db.calls[0].params.every(p => p === query));
  assert.ok(!db.calls[0].sql.includes(query));
  assert.deepEqual(db.calls[1].params.slice(-2), [30, 60]);
  assert.ok(html.includes('&lt;b&gt;사용자&lt;/b&gt;'));
  assert.ok(html.includes('3 / 3'));
  assert.ok(html.includes('메시지 보기'));
});
test('paging rejects invalid numbers and clamps empty results', () => {
  assert.deepEqual(paging(0, 'Infinity'), { page: 1, lastPage: 1, offset: 0 });
  assert.equal(paging(90, -1).page, 1);
});
test('messageList renders messages newest-first with room links and bound search', async () => {
  const query = "' OR 1=1 --";
  const db = database([
    [{ total: 61 }],
    [{ id: messageId, roomId: room, senderId: sender, content: '<img src=x onerror=alert(1)>', messageType: 'text', fileName: null, fileSize: null, createdAt: '2026-12-17T02:00:00Z', roomName: '20261217 1100', nickname: '<b>보낸이</b>', userId: 'sender01', name: 'Sender' }],
    [{ roomId: room, id: sender, nickname: '<b>보낸이</b>', userId: 'sender01', name: 'Sender' }, { roomId: room, id: recipient, nickname: '받는이', userId: 'recv01', name: 'Recv' }],
  ]);
  const html = await messageList(db, query, 999);
  assert.ok(db.calls[0].params.every(p => p === query));
  assert.ok(!db.calls[0].sql.includes(query));
  assert.ok(db.calls[1].sql.includes('ORDER BY m.createdAt DESC, m.id DESC'));
  assert.deepEqual(db.calls[1].params.slice(-2), [30, 60]);
  assert.ok(html.includes('class="message-feed"'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;b&gt;보낸이&lt;/b&gt;'));
  assert.ok(html.includes('3 / 3'));
  assert.ok(html.includes(`/admin/?tab=chats&amp;room=${room}&amp;msg=${messageId}#msg-${messageId}`));
  assert.ok(html.includes('대화방 보기'));
});
test('roomMessages resolves page and highlights selected message when msg id is provided', async () => {
  const db = database([
    [{ id: room, name: '20261217 1100' }],
    [{ roomId: room, id: sender, nickname: '보낸이', userId: 'sender01' }, { roomId: room, id: recipient, nickname: '받는이', userId: 'recv01' }],
    [{ total: 45 }],
    [{ createdAt: '2026-12-16T01:00:00Z' }],
    [{ newerCount: 31 }],
    [{ id: messageId, senderId: sender, nickname: '보낸이', userId: 'sender01', content: '선택 메시지', messageType: 'text', createdAt: '2026-12-16T01:00:00Z' }],
  ]);
  const result = await roomMessages(db, room, '', null, messageId);
  assert.equal(result.status, 200);
  assert.deepEqual(db.calls.at(-1).params.slice(-2), [30, 30]);
  assert.ok(result.body.includes(`id="msg-${messageId}" class="message-selected"`));
  assert.ok(result.body.includes('선택한 메시지'));
  assert.ok(result.body.includes('보낸이, 받는이'));
  assert.ok(result.body.includes('2 / 2'));
});
