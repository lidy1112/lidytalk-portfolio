'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { Writable } = require('node:stream');
const {
  callList,
  callDetail,
  serveCallMedia,
  attachmentRootDir,
  resolveCallMediaPath,
  formatDuration,
  formatBytes,
} = require('./call-directory.cjs');

const ROOM_ID = '11111111-1111-4111-8111-111111111111';
const CALL_ID = '22222222-2222-4222-8222-222222222222';

function database(results) {
  const queries = [];
  let index = 0;
  return {
    queries,
    async execute(sql, params) {
      queries.push({ sql, params });
      return results[index++] ?? [[]];
    },
  };
}

function mockResponse() {
  const chunks = [];
  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });
  const res = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(Buffer.from(chunk));
      callback();
    },
  });
  res.statusCode = null;
  res.headers = {};
  res.writeHead = (status, headers = {}) => {
    res.statusCode = status;
    res.headers = headers;
    return res;
  };
  const origEnd = res.end.bind(res);
  res.end = (...args) => {
    const result = origEnd(...args);
    resolveDone();
    return result;
  };
  res.on('finish', resolveDone);
  return {
    res,
    done,
    bodyBuffer: () => Buffer.concat(chunks),
    bodyText: () => Buffer.concat(chunks).toString('utf8'),
  };
}

test('callList renders voice calls with inline audio player, download link, search binding, and escapes HTML', async () => {
  const db = database([
    [[{ total: 1 }]],
    [[{ total: 1 }]],
    [[
      {
        id: CALL_ID,
        roomId: ROOM_ID,
        senderId: 'sender-1',
        content: '음성통화 녹음 (01:25)',
        messageType: 'audio',
        filePath: `/api/chat-settings/attachments/${ROOM_ID}/voice-call-123.mp3`,
        fileName: 'voice-call-123.mp3',
        fileSize: 2048,
        mimeType: 'audio/mpeg',
        metadata: JSON.stringify({ callRecording: true, callType: 'audio', durationSeconds: 85 }),
        createdAt: new Date('2026-12-09T01:00:00Z'),
        roomName: '<script>alert(1)</script>',
        nickname: '<b>발신자</b>',
        userId: 'caller1',
        name: 'Caller One',
      },
    ]],
    [[
      { roomId: ROOM_ID, id: 'sender-1', nickname: '<b>발신자</b>', userId: 'caller1', name: 'Caller One' },
      { roomId: ROOM_ID, id: 'peer-2', nickname: '수신자', userId: 'callee2', name: 'Callee Two' },
    ]],
  ]);

  const html = await callList(db, 'audio', 'caller1', 2);
  assert.match(html, /음성통화 관리/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;b&gt;발신자&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /01:25 \(85초\)/);
  assert.match(html, /2\.0 KB/);
  assert.match(html, new RegExp(`<audio class="call-audio" controls preload="none" src="/admin/\\?media=${CALL_ID}"></audio>`));
  assert.match(html, new RegExp(`href="/admin/\\?media=${CALL_ID}&amp;download=1"`));
  assert.match(html, new RegExp(`href="/admin/\\?tab=audio-calls&amp;view=${CALL_ID}"`));
  assert.match(html, new RegExp(`href="/admin/\\?tab=chats&amp;room=${ROOM_ID}"`));

  // Verify query parameters for audio filtering + search binding + clamped page offset (0)
  assert.equal(db.queries[0].params[0], 'audio');
  assert.equal(db.queries[1].params.slice(-8).every((p) => p === 'caller1'), true);
  assert.deepEqual(db.queries[2].params.slice(-2), [30, 0]);
});

test('callList renders video calls with video player and pagination', async () => {
  const db = database([
    [[{ total: 45 }]],
    [[
      {
        id: CALL_ID,
        roomId: ROOM_ID,
        senderId: 'sender-1',
        content: '영상통화 녹화 (00:32)',
        messageType: 'video',
        filePath: null,
        fileName: 'video-call-456.mp4',
        fileSize: 3 * 1024 * 1024,
        mimeType: 'video/mp4',
        metadata: null,
        createdAt: new Date('2026-12-09T02:00:00Z'),
        roomName: null,
        nickname: '이민호',
        userId: 'minho',
        name: 'Minho',
      },
    ]],
    [[
      { roomId: ROOM_ID, id: 'sender-1', nickname: '이민호', userId: 'minho', name: 'Minho' },
      { roomId: ROOM_ID, id: 'peer-2', nickname: '김지영', userId: 'jiyoung', name: 'Jiyoung' },
    ]],
  ]);

  const html = await callList(db, 'video', '', 2);
  assert.match(html, /영상통화 관리/);
  assert.match(html, /45.*건/);
  assert.match(html, /<span>2 \/ 2<\/span>/);
  assert.match(html, /00:32/);
  assert.match(html, /3\.00 MB/);
  assert.match(html, new RegExp(`<video class="call-player" controls preload="none" playsinline src="/admin/\\?media=${CALL_ID}"></video>`));
  assert.deepEqual(db.queries[1].params.slice(-2), [30, 30]);
});

test('callDetail returns 400 for invalid UUID, 404 when missing, and 200 with metadata and room link', async () => {
  const bad = await callDetail(database([]), 'audio', 'not-a-uuid');
  assert.equal(bad.status, 400);
  assert.match(bad.body, /올바르지 않은 음성통화 주소입니다/);

  const missing = await callDetail(database([[[]]]), 'video', CALL_ID);
  assert.equal(missing.status, 404);
  assert.match(missing.body, /영상통화 기록을 찾을 수 없습니다/);

  const okDb = database([
    [[
      {
        id: CALL_ID,
        roomId: ROOM_ID,
        senderId: 'sender-1',
        content: '영상통화 녹화 (00:15)',
        messageType: 'video',
        filePath: `/api/chat-settings/attachments/${ROOM_ID}/video-call-999.mp4`,
        fileName: 'video-call-999.mp4',
        fileSize: 1048576,
        mimeType: 'video/mp4',
        metadata: { egressId: 'EG_test123', durationSeconds: 15, callType: 'video' },
        createdAt: new Date('2026-12-09T03:00:00Z'),
        roomName: '테스트 통화방',
        nickname: '테스터',
        userId: 'tester1',
        name: 'Tester',
      },
    ]],
    [[
      { roomId: ROOM_ID, id: 'sender-1', nickname: '테스터', userId: 'tester1', name: 'Tester' },
      { roomId: ROOM_ID, id: 'peer-2', nickname: '상대방', userId: 'peer2', name: 'Peer' },
    ]],
  ]);
  const ok = await callDetail(okDb, 'video', CALL_ID);
  assert.equal(ok.status, 200);
  assert.match(ok.body, /영상통화 열람/);
  assert.match(ok.body, /EG_test123/);
  assert.match(ok.body, /00:15 \(15초\)/);
  assert.match(ok.body, /video-call-999\.mp4 \(1\.00 MB\)/);
  assert.match(ok.body, /class="call-player-large"/);
  assert.match(ok.body, new RegExp(`href="/admin/\\?tab=chats&amp;room=${ROOM_ID}"`));
});

test('resolveCallMediaPath derives private-chat-files path and blocks traversal or hidden filenames', () => {
  assert.equal(
    attachmentRootDir('/volume1/lidytalk/uploads'),
    '/volume1/lidytalk/private-chat-files',
  );
  assert.equal(
    resolveCallMediaPath('/volume1/lidytalk/uploads', { roomId: 'bad-room', fileName: 'voice-call-1.mp3' }),
    null,
  );
  assert.equal(
    resolveCallMediaPath('/volume1/lidytalk/uploads', { roomId: ROOM_ID, fileName: '.env' }),
    null,
  );
  // basename strips leading directories; verify legitimate path resolution
  assert.deepEqual(
    resolveCallMediaPath('/volume1/lidytalk/uploads', {
      roomId: ROOM_ID,
      fileName: 'voice-call-1.mp3',
    }),
    {
      filePath: `/volume1/lidytalk/private-chat-files/${ROOM_ID}/voice-call-1.mp3`,
      fileName: 'voice-call-1.mp3',
    },
  );
});

test('serveCallMedia streams full file (200), byte range (206), invalid range (416), and error statuses', async () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'lidytalk-call-media-'));
  try {
    const uploadsDir = join(tempBase, 'uploads');
    const roomDir = join(tempBase, 'private-chat-files', ROOM_ID);
    mkdirSync(roomDir, { recursive: true });
    const payload = Buffer.from('0123456789abcdef');
    writeFileSync(join(roomDir, 'voice-call-sample.mp3'), payload);

    // 400 on invalid id
    {
      const mock = mockResponse();
      await serveCallMedia(database([]), uploadsDir, { headers: {} }, mock.res, 'bad-id');
      await mock.done;
      assert.equal(mock.res.statusCode, 400);
    }

    // 404 when DB has no row
    {
      const mock = mockResponse();
      await serveCallMedia(database([[[]]]), uploadsDir, { headers: {} }, mock.res, CALL_ID);
      await mock.done;
      assert.equal(mock.res.statusCode, 404);
    }

    const row = {
      id: CALL_ID,
      roomId: ROOM_ID,
      messageType: 'audio',
      filePath: null,
      fileName: 'voice-call-sample.mp3',
      mimeType: 'audio/mpeg',
    };

    // 200 full stream inline
    {
      const mock = mockResponse();
      await serveCallMedia(database([[[row]]]), uploadsDir, { headers: {} }, mock.res, CALL_ID, false);
      await mock.done;
      assert.equal(mock.res.statusCode, 200);
      assert.equal(mock.res.headers['Content-Type'], 'audio/mpeg');
      assert.equal(mock.res.headers['Content-Length'], '16');
      assert.equal(mock.res.headers['Accept-Ranges'], 'bytes');
      assert.equal(mock.res.headers['Content-Disposition'], 'inline; filename="voice-call-sample.mp3"');
      assert.equal(mock.bodyText(), '0123456789abcdef');
    }

    // 206 byte range + download disposition
    {
      const mock = mockResponse();
      await serveCallMedia(
        database([[[row]]]),
        uploadsDir,
        { headers: { range: 'bytes=4-9' } },
        mock.res,
        CALL_ID,
        true,
      );
      await mock.done;
      assert.equal(mock.res.statusCode, 206);
      assert.equal(mock.res.headers['Content-Range'], 'bytes 4-9/16');
      assert.equal(mock.res.headers['Content-Length'], '6');
      assert.equal(mock.res.headers['Content-Disposition'], 'attachment; filename="voice-call-sample.mp3"');
      assert.equal(mock.bodyText(), '456789');
    }

    // 416 unsatisfiable range
    {
      const mock = mockResponse();
      await serveCallMedia(
        database([[[row]]]),
        uploadsDir,
        { headers: { range: 'bytes=50-60' } },
        mock.res,
        CALL_ID,
        false,
      );
      await mock.done;
      assert.equal(mock.res.statusCode, 416);
      assert.equal(mock.res.headers['Content-Range'], 'bytes */16');
    }
  } finally {
    rmSync(tempBase, { recursive: true, force: true });
  }
});

test('formatDuration and formatBytes handle edge values', () => {
  assert.equal(formatDuration({ metadata: { durationSeconds: 0 } }), '00:00 (0초)');
  assert.equal(formatDuration({ content: '음성통화 녹음 (04:09)' }), '04:09');
  assert.equal(formatDuration({}), '—');
  assert.equal(formatBytes(null), '—');
  assert.equal(formatBytes(undefined), '—');
  assert.equal(formatBytes(''), '—');
  assert.equal(formatBytes(512), '512 B');
});
