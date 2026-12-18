'use strict';

const { createReadStream, statSync } = require('node:fs');
const { basename, dirname, join, resolve, sep } = require('node:path');
const { buildSecurityHeaders } = require('./security.cjs');
const {
  paging,
  escapeHtml,
  participants,
  nameOf,
  userLabel,
  timeOf,
} = require('./chat-directory.cjs');

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function tabOfKind(kind) {
  return kind === 'video' ? 'video-calls' : 'audio-calls';
}

function titleOfKind(kind) {
  return kind === 'video' ? '영상통화' : '음성통화';
}

function callUrl(kind, params = {}) {
  return '/admin/?' + escapeHtml(new URLSearchParams({ tab: tabOfKind(kind), ...params }).toString());
}

function pager(kind, page, lastPage, params = {}) {
  return `<nav class="pagination" aria-label="페이지 이동">${page > 1 ? `<a href="${callUrl(kind, { ...params, page: page - 1 })}">이전</a>` : '<span aria-disabled="true">이전</span>'}<span>${page} / ${lastPage}</span>${page < lastPage ? `<a href="${callUrl(kind, { ...params, page: page + 1 })}">다음</a>` : '<span aria-disabled="true">다음</span>'}</nav>`;
}

function searchForm(kind, query) {
  return `<form action="/admin/" method="get" role="search"><input type="hidden" name="tab" value="${tabOfKind(kind)}"><label for="q">${titleOfKind(kind)} 검색</label><div class="search"><input type="search" id="q" name="q" maxlength="100" value="${escapeHtml(query)}" placeholder="대화방, 참여자, 파일명"><button type="submit">검색</button>${query ? `<a href="${callUrl(kind)}">초기화</a>` : ''}</div></form>`;
}

function callWhere(kind) {
  const isVideo = kind === 'video';
  const filePrefix = isVideo ? 'video-call-%' : 'voice-call-%';
  const contentPrefix = isVideo ? '영상통화 녹화%' : '음성통화 녹음%';
  const callType = isVideo ? 'video' : 'audio';
  return {
    clause: `m.deletedAt IS NULL AND m.messageType=? AND (m.fileName LIKE ? OR m.filePath LIKE ? OR m.content LIKE ? OR JSON_UNQUOTE(JSON_EXTRACT(m.metadata, '$.callType'))=?)`,
    params: [callType, filePrefix, `%${filePrefix}`, contentPrefix, callType],
  };
}

function allCallsWhere() {
  return `(m.deletedAt IS NULL AND ((m.messageType='audio' AND (m.fileName LIKE 'voice-call-%' OR m.filePath LIKE '%voice-call-%' OR m.content LIKE '음성통화 녹음%' OR JSON_UNQUOTE(JSON_EXTRACT(m.metadata, '$.callType'))='audio')) OR (m.messageType='video' AND (m.fileName LIKE 'video-call-%' OR m.filePath LIKE '%video-call-%' OR m.content LIKE '영상통화 녹화%' OR JSON_UNQUOTE(JSON_EXTRACT(m.metadata, '$.callType'))='video'))))`;
}

function parseMetadata(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return {};
  }
}

function formatDuration(row) {
  const meta = parseMetadata(row.metadata);
  const rawSeconds = meta.durationSeconds;
  const seconds = rawSeconds == null || rawSeconds === '' ? NaN : Number(rawSeconds);
  if (Number.isFinite(seconds) && seconds >= 0) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} (${Math.floor(seconds)}초)`;
  }
  const match = /\((\d{2,}:\d{2})\)/.exec(String(row.content ?? ''));
  return match ? match[1] : '—';
}

function formatBytes(bytes) {
  if (bytes == null || bytes === '') return '—';
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${n.toLocaleString('ko-KR')} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function roomTitle(roomName, members) {
  const generatedName = !roomName || /^\d{8}\s?\d{4}$/.test(roomName);
  return generatedName ? members.map(nameOf).join(', ') || '참여자 없는 대화방' : roomName;
}

function mediaPlayerHtml(kind, messageId, large = false) {
  const src = escapeHtml(`/admin/?media=${encodeURIComponent(messageId)}`);
  if (kind === 'video') {
    return `<video class="${large ? 'call-player-large' : 'call-player'}" controls preload="${large ? 'metadata' : 'none'}" playsinline src="${src}"></video>`;
  }
  return `<audio class="${large ? 'call-audio-large' : 'call-audio'}" controls preload="${large ? 'metadata' : 'none'}" src="${src}"></audio>`;
}

function attachmentRootDir(uploadsPath) {
  const resolved = resolve(uploadsPath);
  const parent = dirname(resolved);
  return join(parent === resolve('public') ? dirname(parent) : parent, 'private-chat-files');
}

function resolveCallMediaPath(uploadsPath, row) {
  if (!row || !uuid.test(String(row.roomId || ''))) return null;
  const rawName = row.fileName || basename(String(row.filePath || ''));
  const safeName = basename(String(rawName || ''));
  if (!safeName || /[/\\\x00-\x1f]/.test(safeName) || safeName.startsWith('.')) return null;
  const roomDir = resolve(attachmentRootDir(uploadsPath), row.roomId);
  const filePath = resolve(roomDir, safeName);
  if (!filePath.startsWith(roomDir + sep)) return null;
  return { filePath, fileName: safeName };
}

function contentTypeForCall(row) {
  if (row.mimeType && /^(audio|video)\//i.test(row.mimeType)) return row.mimeType;
  return row.messageType === 'video' ? 'video/mp4' : 'audio/mpeg';
}

async function callList(pool, kind, query, requestedPage) {
  const title = titleOfKind(kind);
  const base = callWhere(kind);
  const searchClause = query
    ? ` AND (LOCATE(?, r.name)>0 OR LOCATE(?, m.content)>0 OR LOCATE(?, m.fileName)>0 OR LOCATE(?, u.nickname)>0 OR LOCATE(?, u.userId)>0 OR EXISTS (SELECT 1 FROM chat_participants p JOIN users pu ON pu.id=p.userId WHERE p.roomId=m.roomId AND (LOCATE(?, pu.nickname)>0 OR LOCATE(?, pu.userId)>0 OR LOCATE(?, pu.name)>0)))`
    : '';
  const searchParams = query ? Array(8).fill(query) : [];

  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM chat_messages m WHERE ${base.clause}`,
    base.params,
  );
  const filtered = query
    ? (await pool.execute(
        `SELECT COUNT(*) AS total FROM chat_messages m LEFT JOIN chat_rooms r ON r.id=m.roomId LEFT JOIN users u ON u.id=m.senderId WHERE ${base.clause}${searchClause}`,
        [...base.params, ...searchParams],
      ))[0][0].total
    : total;

  const { page, lastPage, offset } = paging(filtered, requestedPage);
  const pageSize = 30;
  const [calls] = await pool.execute(
    `SELECT m.id, m.roomId, m.senderId, m.content, m.messageType, m.filePath, m.fileName, m.fileSize, m.mimeType, m.metadata, m.createdAt, r.name AS roomName, u.nickname, u.userId, u.name
     FROM chat_messages m
     LEFT JOIN chat_rooms r ON r.id=m.roomId
     LEFT JOIN users u ON u.id=m.senderId
     WHERE ${base.clause}${searchClause}
     ORDER BY m.createdAt DESC, m.id DESC LIMIT ? OFFSET ?`,
    [...base.params, ...searchParams, pageSize, offset],
  );

  const roomIds = [...new Set(calls.map((c) => c.roomId).filter(Boolean))];
  const people = await participants(pool, roomIds);

  const rows = calls
    .map((call) => {
      const members = people.filter((p) => p.roomId === call.roomId);
      const roomLabel = roomTitle(call.roomName, members);
      const caller = call.senderId ? userLabel({ ...call, id: call.senderId }) : '시스템 또는 탈퇴한 사용자';
      const others = call.senderId ? members.filter((p) => p.id !== call.senderId) : members;
      const roomHref = '/admin/?' + escapeHtml(new URLSearchParams({ tab: 'chats', room: call.roomId }).toString());
      const detailHref = callUrl(kind, { view: call.id });
      const downloadHref = escapeHtml(`/admin/?media=${encodeURIComponent(call.id)}&download=1`);
      const hasFile = Boolean(call.filePath || call.fileName);

      return `<tr>
<td class="nowrap">${timeOf(call.createdAt)}</td>
<td><a href="${roomHref}"><strong>${escapeHtml(roomLabel)}</strong></a><small class="muted block">${escapeHtml(call.roomId)}</small></td>
<td><div><strong>${escapeHtml(caller)}</strong></div><small class="muted block">${escapeHtml(others.map(userLabel).join(', ') || '다른 참여자 없음')}</small></td>
<td><div>${escapeHtml(formatDuration(call))}</div><small class="muted block">${escapeHtml(call.fileName || '파일 없음')} · ${escapeHtml(formatBytes(call.fileSize))}</small></td>
<td>${hasFile ? `${mediaPlayerHtml(kind, call.id, false)}<div class="call-actions"><a href="${detailHref}">상세 열람</a><a href="${downloadHref}">다운로드</a></div>` : '<span class="muted">녹음 파일 없음</span>'}</td>
</tr>`;
    })
    .join('');

  return `<div class="page-head"><h1>${title} 관리</h1></div>
<section class="kpi-strip" aria-label="${title} 집계">
<article class="kpi-card summary"><div class="kpi-top"><span class="kpi-title">전체 ${title}</span><span class="badge brand">전체</span></div><strong class="kpi-val">${Number(total).toLocaleString('ko-KR')} <small>건</small></strong><span class="kpi-sub">녹음·녹화 기록</span></article>
<article class="kpi-card"><div class="kpi-top"><span class="kpi-title">${query ? '검색 결과' : '현재 조회'}</span><span class="badge ok">${page} / ${lastPage}</span></div><strong class="kpi-val">${Number(filtered).toLocaleString('ko-KR')} <small>건</small></strong><span class="kpi-sub">${query ? `검색어: ${escapeHtml(query)}` : '최신순 정렬 (한국 시간)'}</span></article>
</section>
<section class="panel"><div class="toolbar"><div><h2>${title} 목록</h2><p>${query ? '검색 결과 ' : ''}${Number(filtered).toLocaleString('ko-KR')}건 · 최신순 (한국 시간)</p></div>${searchForm(kind, query)}</div>
<div class="table-scroll" tabindex="0" role="region" aria-label="${title} 목록"><table class="calls-table"><thead><tr><th>통화 일시</th><th>대화방</th><th>발신자 / 참여자</th><th>길이 / 파일</th><th>열람 (재생·다운로드)</th></tr></thead><tbody>${rows || `<tr><td colspan="5" class="empty">${title} 내역이 없습니다.</td></tr>`}</tbody></table></div>
${pager(kind, page, lastPage, query ? { q: query } : {})}</section>`;
}

async function callDetail(pool, kind, callId) {
  const title = titleOfKind(kind);
  if (!uuid.test(String(callId || ''))) {
    return { status: 400, body: `<section class="panel error-card"><h1>올바르지 않은 ${title} 주소입니다</h1><a class="back-link" href="${callUrl(kind)}">← ${title} 목록</a></section>` };
  }
  const base = callWhere(kind);
  const [[call]] = await pool.execute(
    `SELECT m.id, m.roomId, m.senderId, m.content, m.messageType, m.filePath, m.fileName, m.fileSize, m.mimeType, m.metadata, m.createdAt, r.name AS roomName, u.nickname, u.userId, u.name
     FROM chat_messages m
     LEFT JOIN chat_rooms r ON r.id=m.roomId
     LEFT JOIN users u ON u.id=m.senderId
     WHERE m.id=? AND ${base.clause}
     LIMIT 1`,
    [callId, ...base.params],
  );
  if (!call) {
    return { status: 404, body: `<section class="panel error-card"><h1>${title} 기록을 찾을 수 없습니다</h1><a class="back-link" href="${callUrl(kind)}">← ${title} 목록</a></section>` };
  }
  const members = await participants(pool, [call.roomId]);
  const meta = parseMetadata(call.metadata);
  const caller = call.senderId ? userLabel({ ...call, id: call.senderId }) : '시스템 또는 탈퇴한 사용자';
  const roomLabel = roomTitle(call.roomName, members);
  const roomHref = '/admin/?' + escapeHtml(new URLSearchParams({ tab: 'chats', room: call.roomId }).toString());
  const downloadHref = escapeHtml(`/admin/?media=${encodeURIComponent(call.id)}&download=1`);
  const hasFile = Boolean(call.filePath || call.fileName);

  return {
    status: 200,
    body: `<a class="back-link" href="${callUrl(kind)}">← ${title} 목록</a>
<div class="page-head"><h1 class="room-heading">${title} 열람</h1></div>
<section class="panel room-info">
  <p><strong>통화 일시 (한국 시간):</strong> ${timeOf(call.createdAt)}</p>
  <p><strong>대화방:</strong> <a href="${roomHref}">${escapeHtml(roomLabel)}</a></p>
  <p><strong>발신자:</strong> ${escapeHtml(caller)}</p>
  <p><strong>참여자:</strong> ${escapeHtml(members.map(userLabel).join(', ') || '없음')}</p>
  <p><strong>통화 길이:</strong> ${escapeHtml(formatDuration(call))}</p>
  <p><strong>파일명 / 크기:</strong> ${escapeHtml(call.fileName || '없음')} (${escapeHtml(formatBytes(call.fileSize))})</p>
  ${meta.egressId ? `<p><strong>Egress ID:</strong> ${escapeHtml(meta.egressId)}</p>` : ''}
</section>
<section class="panel call-detail-media">
  ${hasFile ? `${mediaPlayerHtml(kind, call.id, true)}<div class="call-actions"><a href="${downloadHref}">파일 다운로드</a><a href="${roomHref}">대화방 메시지 보기</a></div>` : '<p class="muted">저장된 미디어 파일이 없습니다.</p>'}
</section>`,
  };
}

async function serveCallMedia(pool, uploadsPath, req, res, messageId, download = false) {
  if (!uuid.test(String(messageId || ''))) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Invalid call recording ID');
  }
  const [[row]] = await pool.execute(
    `SELECT m.id, m.roomId, m.messageType, m.filePath, m.fileName, m.mimeType
     FROM chat_messages m
     WHERE m.id=? AND ${allCallsWhere()}
     LIMIT 1`,
    [messageId],
  );
  if (!row) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not Found');
  }
  const target = resolveCallMediaPath(uploadsPath, row);
  if (!target) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('File Not Found');
  }
  let stat;
  try {
    stat = statSync(target.filePath);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('File Not Found');
  }
  if (!stat.isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('File Not Found');
  }

  const total = stat.size;
  const contentType = contentTypeForCall(row);
  const safeDispositionName = target.fileName.replace(/["\\\r\n]/g, '_');
  const baseHeaders = buildSecurityHeaders(req, {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Content-Disposition': download
      ? `attachment; filename="${safeDispositionName}"`
      : `inline; filename="${safeDispositionName}"`,
  });

  const rangeHeader = req.headers.range;
  if (rangeHeader && typeof rangeHeader === 'string') {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match || (match[1] === '' && match[2] === '')) {
      res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${total}` });
      return res.end();
    }
    let start = match[1] ? Number(match[1]) : 0;
    let end = match[2] ? Number(match[2]) : total - 1;
    if (match[1] === '' && match[2]) {
      const suffix = Number(match[2]);
      start = Math.max(0, total - suffix);
      end = total - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
      res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${total}` });
      return res.end();
    }
    end = Math.min(end, total - 1);
    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(end - start + 1),
    });
    const stream = createReadStream(target.filePath, { start, end });
    stream.on('error', () => res.destroy());
    return stream.pipe(res);
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': String(total),
  });
  const stream = createReadStream(target.filePath);
  stream.on('error', () => res.destroy());
  return stream.pipe(res);
}

module.exports = {
  callList,
  callDetail,
  serveCallMedia,
  attachmentRootDir,
  resolveCallMediaPath,
  formatDuration,
  formatBytes,
  callWhere,
};
