'use strict';

const { paging, escapeHtml } = require('./chat-directory.cjs');

const pageSize = 30;
const number = new Intl.NumberFormat('ko-KR');
const date = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});

const verificationOptions = {
  verified: '인증 완료',
  all: '미인증 포함',
  unverified: '미인증만',
};

function normalizeVerification(raw) {
  return Object.hasOwn(verificationOptions, raw) ? raw : 'verified';
}

function buildUserUrl({ query = '', verification = 'verified', page = 1 } = {}) {
  const params = new URLSearchParams();
  if (verification !== 'verified') {
    params.set('verification', verification);
  }
  if (query) {
    params.set('q', query);
  }
  if (page > 1) {
    params.set('page', String(page));
  }
  const qs = params.toString();
  return qs ? `/admin/?${qs}` : '/admin/';
}

function buildUserWhere({ query = '', verification = 'verified' } = {}) {
  const safeVerification = normalizeVerification(verification);
  const cleanQuery = String(query ?? '').trim().slice(0, 100);
  const conditions = [];
  const params = [];

  if (safeVerification === 'verified') {
    conditions.push('isEmailVerified = 1');
  } else if (safeVerification === 'unverified') {
    conditions.push('COALESCE(isEmailVerified, 0) = 0');
  }

  if (cleanQuery) {
    conditions.push(
      '(LOCATE(?, nickname) > 0 OR LOCATE(?, userId) > 0 OR LOCATE(?, email) > 0)',
    );
    params.push(cleanQuery, cleanQuery, cleanQuery);
  }

  return {
    verification: safeVerification,
    query: cleanQuery,
    whereClause: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function renderUserDashboard({
  users,
  total,
  verifiedTotal,
  filtered,
  query,
  verification,
  page,
  lastPage,
}) {
  const filterLabel = verificationOptions[verification];
  const unverifiedTotal = Math.max(0, total - verifiedTotal);
  const rows = users
    .map(
      (user) => `<tr>
<td><strong>${escapeHtml(user.nickname)}</strong></td>
<td>${escapeHtml(user.userId)}</td>
<td>${escapeHtml(user.email)}</td>
<td><span class="status ${user.isEmailVerified ? 'verified' : ''}">${user.isEmailVerified ? '인증 완료' : '미인증'}</span></td>
<td class="nowrap">${user.createdAt ? escapeHtml(date.format(new Date(user.createdAt))) : '—'}</td>
</tr>`,
    )
    .join('');

  const pageUrl = (target) =>
    escapeHtml(buildUserUrl({ query, verification, page: target }));

  const filterTabs = Object.entries(verificationOptions)
    .map(
      ([value, label]) =>
        `<a href="${escapeHtml(buildUserUrl({ query, verification: value }))}"${
          value === verification ? ' aria-current="page"' : ''
        }>${escapeHtml(label)}</a>`,
    )
    .join('');

  const hiddenVerificationInput =
    verification !== 'verified'
      ? `<input type="hidden" name="verification" value="${escapeHtml(verification)}">`
      : '';

  return `<div class="page-head"><h1>사용자 관리</h1></div>
<nav class="tabs" aria-label="이메일 인증 필터">${filterTabs}</nav>
<section class="kpi-strip" aria-label="가입 계정 집계">
<article class="kpi-card summary"><div class="kpi-top"><span class="kpi-title">전체 가입 계정</span><span class="badge brand">전체</span></div><strong class="kpi-val">${number.format(total)} <small>명</small></strong><span class="kpi-sub">인증 ${number.format(verifiedTotal)}명 · 미인증 ${number.format(unverifiedTotal)}명</span></article>
<article class="kpi-card"><div class="kpi-top"><span class="kpi-title">${query ? '검색 결과' : escapeHtml(filterLabel)}</span><span class="badge ok">${page} / ${lastPage}</span></div><strong class="kpi-val">${number.format(filtered)} <small>명</small></strong><span class="kpi-sub">${query ? `필터: ${escapeHtml(filterLabel)} · 검색어: ${escapeHtml(query)}` : `${escapeHtml(filterLabel)} · 페이지당 최대 30명`}</span></article>
</section>
<section class="panel" aria-labelledby="list-title"><div class="toolbar">
<div><h2 id="list-title">사용자 목록</h2><p>${escapeHtml(filterLabel)} · ${query ? '검색 결과 ' : ''}${number.format(filtered)}명 · 최근 가입순</p></div>
<form action="/admin/" method="get" role="search">${hiddenVerificationInput}<label for="q">사용자 검색</label>
<div class="search"><input type="search" id="q" name="q" maxlength="100" value="${escapeHtml(query)}" placeholder="닉네임, 사용자 ID, 이메일">
<button type="submit">검색</button>${query ? `<a href="${escapeHtml(buildUserUrl({ verification }))}">초기화</a>` : ''}</div></form></div>
<div class="table-scroll" tabindex="0" role="region" aria-label="사용자 목록 표"><table class="users-table"><thead><tr>
<th scope="col">닉네임</th><th scope="col">사용자 ID</th><th scope="col">이메일</th>
<th scope="col">이메일 인증</th><th scope="col">가입일 (한국 시간)</th>
</tr></thead><tbody>${rows || '<tr><td class="empty" colspan="5">조건에 맞는 사용자가 없습니다.</td></tr>'}</tbody></table></div>
<nav aria-label="페이지 이동" class="pagination">
${page > 1 ? `<a href="${pageUrl(page - 1)}">이전</a>` : '<span aria-disabled="true">이전</span>'}
<span>${page} / ${lastPage}</span>
${page < lastPage ? `<a href="${pageUrl(page + 1)}">다음</a>` : '<span aria-disabled="true">다음</span>'}
</nav></section>`;
}

async function userDirectory(pool, url) {
  const requestedQuery = url.searchParams.get('q') ?? '';
  const requestedVerification = url.searchParams.get('verification');
  const requestedPage = Number(url.searchParams.get('page') ?? '1');

  const { verification, query, whereClause, params } = buildUserWhere({
    query: requestedQuery,
    verification: requestedVerification,
  });

  const [[summaryRow]] = await pool.execute(
    'SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN isEmailVerified = 1 THEN 1 ELSE 0 END), 0) AS verifiedTotal FROM users',
  );
  const total = Number(summaryRow?.total ?? 0);
  const verifiedTotal = Number(summaryRow?.verifiedTotal ?? 0);

  const [[filteredRow]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM users ${whereClause}`,
    params,
  );
  const filtered = Number(filteredRow?.total ?? 0);

  const { page, lastPage, offset } = paging(filtered, requestedPage);
  const [users] = await pool.execute(
    `SELECT nickname, userId, email, isEmailVerified, createdAt FROM users
       ${whereClause} ORDER BY createdAt DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );

  return renderUserDashboard({
    users,
    total,
    verifiedTotal,
    filtered,
    query,
    verification,
    page,
    lastPage,
  });
}

module.exports = {
  verificationOptions,
  normalizeVerification,
  buildUserUrl,
  buildUserWhere,
  renderUserDashboard,
  userDirectory,
};
