'use strict';

const pageSize = 30;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Seoul' });
const escapeHtml = (value) => String(value ?? '—').replace(/[&<>"']/g,
  char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const nameOf = user => user.nickname || user.userId || user.name || user.id || '탈퇴한 사용자';
const userLabel = user => `${nameOf(user)}${user.userId ? ` (@${user.userId})` : ''}`;
const timeOf = value => value ? escapeHtml(date.format(new Date(value))) : '—';
const url = params => '/admin/?' + escapeHtml(new URLSearchParams({ tab: 'chats', ...params }).toString());

function paging(total, requested) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const n = Number(requested || 1);
  const page = Number.isSafeInteger(n) ? Math.max(1, Math.min(lastPage, n)) : 1;
  return { page, lastPage, offset: (page - 1) * pageSize };
}
function pager(page, lastPage, params) {
  return `<nav class="pagination" aria-label="페이지 이동">${page > 1 ? `<a href="${url({ ...params, page: page - 1 })}">이전</a>` : '<span aria-disabled="true">이전</span>'}<span>${page} / ${lastPage}</span>${page < lastPage ? `<a href="${url({ ...params, page: page + 1 })}">다음</a>` : '<span aria-disabled="true">다음</span>'}</nav>`;
}
function search(query, room) {
  return `<form action="/admin/" method="get" role="search"><input type="hidden" name="tab" value="chats">${room ? `<input type="hidden" name="room" value="${escapeHtml(room)}">` : ''}<label for="q">${room ? '방 내 메시지 검색' : '메시지 검색'}</label><div class="search"><input type="search" id="q" name="q" maxlength="100" value="${escapeHtml(query)}" placeholder="${room ? '메시지 내용, 보낸 사람' : '메시지 내용, 보낸 사람, 대화방·참여자'}"><button type="submit">검색</button>${query ? `<a href="${url(room ? { room } : {})}">초기화</a>` : ''}</div></form>`;
}
function roomTitleOf(roomName, members) {
  const generatedName = !roomName || /^\d{8}\s?\d{4}$/.test(roomName);
  return generatedName ? members.map(nameOf).join(', ') || '참여자 없는 대화방' : roomName;
}
function renderMessageBody(message, { maxLength = 0, badge = '' } = {}) {
  const rawContent = message.content || (message.fileName ? '' : '(텍스트 내용 없음)');
  const displayContent = maxLength > 0 && rawContent.length > maxLength
    ? `${rawContent.slice(0, maxLength)}…`
    : rawContent;
  const attachment = message.fileName
    ? `<small class="muted block">첨부: ${escapeHtml(message.fileName)}${message.fileSize == null ? '' : ` · ${Number(message.fileSize).toLocaleString('ko-KR')} bytes`}</small>`
    : '';
  return `<span class="status">${escapeHtml(message.messageType)}</span>${badge}<span class="message-content block">${escapeHtml(displayContent)}</span>${attachment}`;
}
async function participants(pool, roomIds) {
  if (!roomIds.length) return [];
  const [rows] = await pool.execute(`SELECT p.roomId, p.userId AS id, u.nickname, u.name, u.userId FROM chat_participants p LEFT JOIN users u ON u.id=p.userId WHERE p.roomId IN (${roomIds.map(() => '?').join(',')}) ORDER BY p.joinedAt, p.id`, roomIds);
  return rows;
}
async function messageList(pool, query, requestedPage) {
  const filter = `m.deletedAt IS NULL AND r.deletedAt IS NULL${query ? ` AND (LOCATE(?, m.content)>0 OR LOCATE(?, m.fileName)>0 OR LOCATE(?, r.name)>0 OR LOCATE(?, u.nickname)>0 OR LOCATE(?, u.userId)>0 OR LOCATE(?, u.name)>0 OR EXISTS (SELECT 1 FROM chat_participants p JOIN users pu ON pu.id=p.userId WHERE p.roomId=m.roomId AND (LOCATE(?, pu.nickname)>0 OR LOCATE(?, pu.userId)>0 OR LOCATE(?, pu.name)>0)))` : ''}`;
  const params = query ? [query, query, query, query, query, query, query, query, query] : [];
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM chat_messages m JOIN chat_rooms r ON r.id=m.roomId LEFT JOIN users u ON u.id=m.senderId WHERE ${filter}`, params);
  const { page, lastPage, offset } = paging(total, requestedPage);
  const [messages] = await pool.execute(`SELECT m.id, m.roomId, m.senderId, m.content, m.messageType, m.fileName, m.fileSize, m.createdAt, r.name AS roomName, u.nickname, u.userId, u.name FROM chat_messages m JOIN chat_rooms r ON r.id=m.roomId LEFT JOIN users u ON u.id=m.senderId WHERE ${filter} ORDER BY m.createdAt DESC, m.id DESC LIMIT ? OFFSET ?`, [...params, pageSize, offset]);
  const roomIds = [...new Set(messages.map(m => m.roomId))];
  const people = await participants(pool, roomIds);
  const rows = messages.map(message => {
    const members = people.filter(p => p.roomId === message.roomId);
    const title = roomTitleOf(message.roomName, members);
    const sender = message.senderId ? userLabel({ ...message, id: message.senderId }) : '시스템 또는 탈퇴한 사용자';
    const targetHref = `${url({ room: message.roomId, msg: message.id })}#msg-${encodeURIComponent(message.id)}`;
    return `<tr><td class="nowrap">${timeOf(message.createdAt)}</td><td>${escapeHtml(sender)}</td><td><a class="room-link" href="${targetHref}"><strong>${escapeHtml(title)}</strong></a><small class="muted block">${escapeHtml(members.map(userLabel).join(', ') || '현재 참여자 없음')}</small></td><td><a class="message-select-link" href="${targetHref}">${renderMessageBody(message, { maxLength: 300 })}</a></td><td><a class="table-action" href="${targetHref}">대화방 보기</a></td></tr>`;
  }).join('');
  return `<div class="page-head"><h1>대화 목록</h1></div><section class="panel"><div class="toolbar"><div><h2>메시지 ${Number(total).toLocaleString('ko-KR')}개</h2><p>최신 메시지순 · 메시지를 선택하면 해당 대화방 화면으로 전환됩니다</p></div>${search(query)}</div><div class="table-scroll" tabindex="0" role="region" aria-label="메시지 목록"><table class="message-feed"><thead><tr><th>보낸 시간</th><th>보낸 사람</th><th>대화방 / 참여자</th><th>메시지 내용</th><th>대화방</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="empty">메시지가 없습니다.</td></tr>'}</tbody></table></div>${pager(page, lastPage, { q: query })}</section>`;
}
async function roomList(pool, query, requestedPage) {
  const filter = `r.deletedAt IS NULL${query ? ` AND (LOCATE(?, r.name)>0 OR EXISTS (SELECT 1 FROM chat_participants p JOIN users u ON u.id=p.userId WHERE p.roomId=r.id AND (LOCATE(?, u.nickname)>0 OR LOCATE(?, u.userId)>0 OR LOCATE(?, u.name)>0)))` : ''}`;
  const params = query ? [query, query, query, query] : [];
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM chat_rooms r WHERE ${filter}`, params);
  const { page, lastPage, offset } = paging(total, requestedPage);
  const [rooms] = await pool.execute(`SELECT r.id, r.name, r.createdAt, (SELECT COUNT(*) FROM chat_messages m WHERE m.roomId=r.id AND m.deletedAt IS NULL) AS messageCount, (SELECT MAX(m.createdAt) FROM chat_messages m WHERE m.roomId=r.id AND m.deletedAt IS NULL) AS latestAt FROM chat_rooms r WHERE ${filter} ORDER BY COALESCE(latestAt, r.createdAt) DESC, r.id DESC LIMIT ? OFFSET ?`, [...params, pageSize, offset]);
  const people = await participants(pool, rooms.map(r => r.id));
  const rows = rooms.map(room => {
    const members = people.filter(p => p.roomId === room.id);
    const title = roomTitleOf(room.name, members);
    return `<tr><td><a href="${url({ room: room.id })}"><strong>${escapeHtml(title)}</strong></a><small class="muted block">${escapeHtml(room.id)}</small></td><td>${escapeHtml(members.map(userLabel).join(', ') || '현재 참여자 없음')}</td><td class="nowrap">${Number(room.messageCount).toLocaleString('ko-KR')}</td><td class="nowrap">${timeOf(room.latestAt)}</td><td><a class="table-action" href="${url({ room: room.id })}">메시지 보기</a></td></tr>`;
  }).join('');
  return `<div class="page-head"><h1>대화방 목록</h1></div><section class="panel"><div class="toolbar"><div><h2>대화방 ${Number(total).toLocaleString('ko-KR')}개</h2><p>최근 메시지순 · 삭제되지 않은 대화방</p></div>${search(query)}</div><div class="table-scroll" tabindex="0" role="region" aria-label="대화방 목록"><table class="rooms-table"><thead><tr><th>대화방</th><th>현재 참여자</th><th>메시지 수</th><th>최근 메시지 (한국 시간)</th><th>내역</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="empty">대화방이 없습니다.</td></tr>'}</tbody></table></div>${pager(page, lastPage, { q: query })}</section>`;
}
async function resolveMessagePage(pool, roomId, selectedMsgId) {
  if (!uuid.test(selectedMsgId)) return null;
  const [[target]] = await pool.execute('SELECT createdAt FROM chat_messages WHERE id=? AND roomId=? AND deletedAt IS NULL', [selectedMsgId, roomId]);
  if (!target) return null;
  const [[{ newerCount }]] = await pool.execute('SELECT COUNT(*) AS newerCount FROM chat_messages WHERE roomId=? AND deletedAt IS NULL AND (createdAt > ? OR (createdAt = ? AND id > ?))', [roomId, target.createdAt, target.createdAt, selectedMsgId]);
  return Math.floor(Number(newerCount) / pageSize) + 1;
}
async function roomMessages(pool, roomId, query, requestedPage, selectedMsgId = '') {
  if (!uuid.test(roomId)) return { status: 400, body: `<section class="panel error-card"><h1>올바르지 않은 대화방 주소입니다</h1><a class="back-link" href="${url({})}">← 메시지 목록</a></section>` };
  const [[room]] = await pool.execute('SELECT id, name, createdAt FROM chat_rooms WHERE id=? AND deletedAt IS NULL', [roomId]);
  if (!room) return { status: 404, body: `<section class="panel error-card"><h1>대화방을 찾을 수 없습니다</h1><a class="back-link" href="${url({})}">← 메시지 목록</a></section>` };
  const people = await participants(pool, [roomId]);
  const filter = `m.roomId=? AND m.deletedAt IS NULL${query ? ' AND (LOCATE(?, m.content)>0 OR LOCATE(?, m.fileName)>0 OR LOCATE(?, u.nickname)>0 OR LOCATE(?, u.userId)>0)' : ''}`;
  const params = query ? [roomId, query, query, query, query] : [roomId];
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM chat_messages m LEFT JOIN users u ON u.id=m.senderId WHERE ${filter}`, params);
  const autoPage = (requestedPage == null && !query && selectedMsgId) ? await resolveMessagePage(pool, roomId, selectedMsgId) : null;
  const { page, lastPage, offset } = paging(total, autoPage ?? requestedPage ?? 1);
  const [messages] = await pool.execute(`SELECT m.id, m.senderId, m.content, m.messageType, m.fileName, m.fileSize, m.createdAt, u.nickname, u.userId, u.name FROM chat_messages m LEFT JOIN users u ON u.id=m.senderId WHERE ${filter} ORDER BY m.createdAt DESC, m.id DESC LIMIT ? OFFSET ?`, [...params, pageSize, offset]);
  const highlightId = uuid.test(selectedMsgId) ? selectedMsgId.toLowerCase() : '';
  const rows = messages.map(message => {
    const sender = message.senderId ? userLabel({ ...message, id: message.senderId }) : '시스템 또는 탈퇴한 사용자';
    const recipients = message.senderId ? people.filter(p => p.id !== message.senderId) : people;
    const isSelected = Boolean(highlightId && String(message.id || '').toLowerCase() === highlightId);
    const badge = isSelected ? ' <span class="badge verified">선택한 메시지</span>' : '';
    const rowAttrs = ` id="msg-${escapeHtml(message.id)}"${isSelected ? ' class="message-selected"' : ''}`;
    return `<tr${rowAttrs}><td class="nowrap">${timeOf(message.createdAt)}</td><td>${escapeHtml(sender)}</td><td>${escapeHtml(recipients.map(userLabel).join(', ') || '현재 다른 참여자 없음')}</td><td>${renderMessageBody(message, { badge })}</td></tr>`;
  }).join('');
  const title = roomTitleOf(room.name, people);
  const pagerParams = highlightId ? { room: roomId, q: query, msg: highlightId } : { room: roomId, q: query };
  return { status: 200, body: `<a class="back-link" href="${url({})}">← 메시지 목록</a><div class="page-head"><div><h1 class="room-heading">${escapeHtml(title)}</h1><small class="muted block">${escapeHtml(room.id)}</small></div></div><section class="panel room-info"><strong>현재 대화방 참여자</strong><p>${escapeHtml(people.map(userLabel).join(', ') || '없음')}</p><p class="muted">받는 사람은 현재 대화방 참여자에서 발신자를 제외한 목록입니다. 과거 입장·퇴장 이력이 없어 발송 당시의 수신자나 실제 읽음 여부를 의미하지 않습니다.</p></section><section class="panel"><div class="toolbar"><div><h2>메시지 ${Number(total).toLocaleString('ko-KR')}개</h2><p>최신 메시지부터 표시 · 한국 시간</p></div>${search(query, roomId)}</div><div class="table-scroll" tabindex="0" role="region" aria-label="메시지 내역"><table class="messages"><thead><tr><th>보낸 시간</th><th>보낸 사람</th><th>받는 사람 (현재 참여자 기준)</th><th>메시지 내용</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="empty">메시지가 없습니다.</td></tr>'}</tbody></table></div>${pager(page, lastPage, pagerParams)}</section>` };
}
module.exports = { messageList, roomList, roomMessages, paging, escapeHtml, participants, nameOf, userLabel, timeOf, roomTitleOf };
