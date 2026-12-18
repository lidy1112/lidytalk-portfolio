const { escapeHtml: e, timeOf } = require('./chat-directory.cjs');
const { createCsrfToken, verifyCsrfToken } = require('./security.cjs');
const statuses = {
  open: '접수',
  reviewing: '검토 중',
  resolved: '처리 완료',
  dismissed: '종결',
};
const badgeClasses = {
  open: 'err',
  reviewing: 'warn',
  resolved: 'ok',
  dismissed: 'neutral',
};
function token(key, id, opts = {}) {
  return createCsrfToken(key, `report:${id}`, opts);
}
async function reports(pool, key, url, opts = {}) {
  const status = url.searchParams.get('status') || 'open';
  const filter = Object.hasOwn(statuses, status) ? status : 'open';
  const page = Math.max(
    1,
    Math.min(10000, parseInt(url.searchParams.get('page'), 10) || 1),
  );
  const [rows] = await pool.execute(
    `SELECT r.*,a.nickname reporter,b.nickname target FROM safety_reports r LEFT JOIN users a ON a.id COLLATE utf8mb4_unicode_ci = r.reporterId COLLATE utf8mb4_unicode_ci LEFT JOIN users b ON b.id COLLATE utf8mb4_unicode_ci = r.targetUserId COLLATE utf8mb4_unicode_ci WHERE r.status=? ORDER BY r.createdAt DESC,r.id DESC LIMIT 31 OFFSET ?`,
    [filter, (page - 1) * 30],
  );
  const items = rows
    .slice(0, 30)
    .map((r) => {
      const safeStatus = Object.hasOwn(statuses, r.status) ? r.status : 'open';
      const badgeClass = badgeClasses[safeStatus] || 'neutral';
      return `<section class="panel report-card status-${safeStatus}"><div class="report-head"><h2>${e(r.reason)}</h2><span class="badge ${badgeClass}">${e(statuses[safeStatus])}</span></div><div class="report-meta"><span>신고자: <strong>${e(r.reporter || '탈퇴 사용자')}</strong> → 대상: <strong>${e(r.target || '탈퇴 사용자')}</strong></span><span>${timeOf(r.createdAt)}</span></div>${r.details ? `<p class="report-details">${e(r.details)}</p>` : ''}<pre class="report-snapshot">${e(r.snapshot || '사용자 신고 (메시지 첨부 없음)')}</pre><form class="report-form" action="/admin/?tab=reports&amp;status=${filter}&amp;page=${page}" method="post"><input type="hidden" name="id" value="${e(r.id)}"><input type="hidden" name="csrf" value="${token(key, r.id, opts)}"><label>처리 상태<select name="status">${Object.entries(
        statuses,
      )
        .map(
          ([v, n]) =>
            `<option value="${v}" ${v === safeStatus ? 'selected' : ''}>${n}</option>`,
        )
        .join(
          '',
        )}</select></label><label>관리자 메모<textarea name="note" maxlength="2000" placeholder="조치 내용을 기록하세요">${e(r.adminNote || '')}</textarea></label><div class="report-form-actions"><button type="submit">저장</button></div></form></section>`;
    })
    .join('');
  return `<div class="page-head"><h1>신고 관리</h1></div><nav class="tabs" aria-label="신고 상태 필터">${Object.entries(
    statuses,
  )
    .map(
      ([v, n]) =>
        `<a href="?tab=reports&status=${v}" ${v === filter ? 'aria-current="page"' : ''}>${n}</a>`,
    )
    .join('')}</nav><div class="report-list">${
    items || '<section class="panel empty-card">해당 상태의 신고가 없습니다.</section>'
  }</div><nav class="pagination" aria-label="페이지 이동">${
    page > 1
      ? `<a href="?tab=reports&status=${filter}&page=${page - 1}">이전</a>`
      : '<span aria-disabled="true">이전</span>'
  }<span>${page}</span>${
    rows.length > 30
      ? `<a href="?tab=reports&status=${filter}&page=${page + 1}">다음</a>`
      : '<span aria-disabled="true">다음</span>'
  }</nav>`;
}
async function updateReport(pool, key, body, opts = {}) {
  const p = new URLSearchParams(body);
  const id = p.get('id') || '',
    supplied = p.get('csrf') || '',
    status = p.get('status'),
    note = p.get('note') || '';
  if (
    !/^[a-f0-9-]{36}$/i.test(id) ||
    !Object.hasOwn(statuses, status) ||
    note.length > 2000 ||
    !verifyCsrfToken(key, `report:${id}`, supplied, opts)
  )
    return false;
  await pool.execute(
    'UPDATE safety_reports SET status=?,adminNote=?,updatedAt=NOW() WHERE id=?',
    [status, note, id],
  );
  return true;
}
module.exports = { reports, updateReport, token };
