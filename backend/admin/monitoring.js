(() => {
  'use strict';

  const state = {
    range: '6h',
    intervalMs: 5000,
    level: '',
    q: '',
    timer: null,
    inflight: false,
    lastData: null,
  };

  const els = {
    liveDot: document.getElementById('live-dot'),
    lastUpdated: document.getElementById('last-updated'),
    kpiGrid: document.getElementById('kpi-grid'),
    latencyChart: document.getElementById('chart-latency'),
    latencyLegend: document.getElementById('legend-latency'),
    latencyBadge: document.getElementById('latency-badge'),
    logsChart: document.getElementById('chart-logs'),
    logSeriesSub: document.getElementById('log-series-sub'),
    errorBadge: document.getElementById('error-badge'),
    messagesChart: document.getElementById('chart-messages'),
    msgSeriesSub: document.getElementById('msg-series-sub'),
    msgTotalBadge: document.getElementById('msg-total-badge'),
    hostChart: document.getElementById('chart-host'),
    hostSub: document.getElementById('host-sub'),
    workerBadge: document.getElementById('worker-badge'),
    pm2List: document.getElementById('pm2-list'),
    donutChart: document.getElementById('chart-donut'),
    topSources: document.getElementById('top-sources'),
    slowRequests: document.getElementById('slow-requests'),
    threatBadge: document.getElementById('threat-badge'),
    securityKpis: document.getElementById('security-kpis'),
    securityAlerts: document.getElementById('security-alerts'),
    suspectIps: document.getElementById('suspect-ips'),
    blockedIps: document.getElementById('blocked-ips'),
    recentAlerts: document.getElementById('recent-alerts'),
    logStream: document.getElementById('log-stream'),
    streamSub: document.getElementById('stream-sub'),
    logQ: document.getElementById('log-q'),
    tooltip: document.getElementById('chart-tooltip'),
  };

  const LATENCY_SERIES = [
    { key: 'apiMs', label: 'API', color: '#3e80ee' },
    { key: 'dbMs', label: 'MariaDB', color: '#10b981' },
    { key: 'redisMs', label: 'Redis', color: '#f59e0b' },
    { key: 'ollamaMs', label: 'Ollama', color: '#8b5cf6' },
    { key: 'whisperMs', label: 'Whisper', color: '#ec4899' },
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function esc(val) {
    return String(val ?? '').replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('ko-KR');
  }

  function fmtTimeKst(ts, withSeconds = false) {
    if (!ts) return '—';
    return new Date(ts).toLocaleTimeString('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
    });
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function showTooltip(clientX, clientY, html) {
    if (!els.tooltip) return;
    els.tooltip.innerHTML = html;
    els.tooltip.hidden = false;
    const pad = 12;
    const w = els.tooltip.offsetWidth || 180;
    const h = els.tooltip.offsetHeight || 60;
    const x = Math.min(window.innerWidth - w - pad, Math.max(pad, clientX + 12));
    const y = Math.max(pad, clientY - h - 12);
    els.tooltip.style.left = `${x}px`;
    els.tooltip.style.top = `${y}px`;
  }

  function hideTooltip() {
    if (els.tooltip) els.tooltip.hidden = true;
  }

  function attachHoverBand(svg, xStart, xStep, height, count, onPoint) {
    for (let i = 0; i < count; i++) {
      const rx = Math.max(0, xStart + i * xStep - xStep / 2);
      const hit = svgEl('rect', {
        x: rx,
        y: 0,
        width: Math.max(8, xStep),
        height,
        fill: 'transparent',
      });
      const trigger = (e) => {
        const pt = e.touches && e.touches[0] ? e.touches[0] : e;
        onPoint(i, pt.clientX, pt.clientY);
      };
      hit.addEventListener('mouseenter', trigger);
      hit.addEventListener('mousemove', trigger);
      hit.addEventListener('touchstart', trigger, { passive: true });
      svg.appendChild(hit);
    }
    svg.addEventListener('mouseleave', hideTooltip);
  }

  function renderKpis(data) {
    const s = data.services;
    const cnt = data.mongoAnalytics.countsWindow;
    const workers = data.host.pm2Workers || [];
    const onlineWorkers = workers.filter((w) => w.status === 'online').length;
    const cards = [
      {
        title: 'NestJS API',
        ok: s.api.ok,
        val: s.api.ok ? `${s.api.latencyMs} ms` : '오류',
        sub: `PM2 워커 ${workers.length > 0 ? onlineWorkers : '—'}개`,
      },
      {
        title: 'MariaDB',
        ok: s.db.ok,
        val: s.db.ok ? `${s.db.latencyMs} ms` : '오류',
        sub: s.db.ok ? `커넥션 ${s.db.threadsConnected} (실행 ${s.db.threadsRunning})` : (s.db.error || '연결 실패'),
      },
      {
        title: 'Redis',
        ok: s.redis.ok,
        val: s.redis.ok ? `${s.redis.latencyMs} ms` : '오류',
        sub: s.redis.ok ? `${fmtNum(s.redis.dbSize)}키 · ${s.redis.usedMemoryHuman}` : (s.redis.error || '연결 실패'),
      },
      {
        title: 'MongoDB 로그',
        ok: s.mongo.ok,
        val: s.mongo.ok ? `${fmtNum(cnt.error)} 건` : '오류',
        sub: s.mongo.ok ? `기간 내 에러 ${fmtNum(cnt.error)} · 경고 ${fmtNum(cnt.warn)}` : (s.mongo.error || '연결 실패'),
        badgeOverride: !s.mongo.ok ? ['err', '연결 실패'] : (cnt.error > 0 ? ['err', '에러 발생'] : ['ok', '깨끗함']),
      },
      {
        title: 'Ollama 번역 AI',
        ok: s.ollama.ok,
        val: s.ollama.ok ? `${s.ollama.latencyMs} ms` : '오류',
        sub: s.ollama.warm ? `${s.ollama.warmModel || s.ollama.model} 상주` : '모델 대기/미상주',
      },
      {
        title: 'Whisper STT',
        ok: s.whisper.ok,
        val: s.whisper.ok ? `${s.whisper.latencyMs} ms` : '오류',
        sub: s.whisper.ok ? `HTTP ${s.whisper.status} (:8000)` : (s.whisper.error || '연결 실패'),
      },
    ];

    els.kpiGrid.innerHTML = cards
      .map((c) => {
        const badgeClass = c.badgeOverride ? c.badgeOverride[0] : (c.ok ? 'ok' : 'err');
        const badgeText = c.badgeOverride ? c.badgeOverride[1] : (c.ok ? '정상' : '점검');
        return `<article class="kpi-card">
          <div class="kpi-top"><span class="kpi-title">${esc(c.title)}</span><span class="badge ${badgeClass}">${esc(badgeText)}</span></div>
          <div class="kpi-val">${esc(c.val)}</div>
          <div class="kpi-sub">${esc(c.sub)}</div>
        </article>`;
      })
      .join('');
  }

  function renderLatencyChart(history) {
    const box = els.latencyChart;
    box.innerHTML = '';
    if (!history || history.length < 2) {
      box.innerHTML = '<div class="empty-state">실시간 샘플을 수집하는 중입니다...</div>';
      return;
    }

    const latest = history[history.length - 1];
    els.latencyBadge.className = 'badge ok';
    els.latencyBadge.textContent = `API ${latest.apiMs ?? '—'}ms · DB ${latest.dbMs ?? '—'}ms`;

    const W = 560, H = 200;
    const pad = { l: 40, r: 12, t: 14, b: 26 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    let maxVal = 20;
    for (const row of history) {
      for (const s of LATENCY_SERIES) {
        const v = row[s.key];
        if (typeof v === 'number' && v > maxVal) maxVal = v;
      }
    }
    maxVal = Math.ceil(maxVal * 1.15);

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
    for (let g = 0; g <= 4; g++) {
      const y = pad.t + (ph * g) / 4;
      const val = Math.round(maxVal * (1 - g / 4));
      svg.appendChild(svgEl('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#eef2f7', 'stroke-width': 1 }));
      const lbl = svgEl('text', { x: pad.l - 6, y: y + 3, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 10 });
      lbl.textContent = `${val}`;
      svg.appendChild(lbl);
    }

    const xStep = pw / Math.max(1, history.length - 1);
    for (const s of LATENCY_SERIES) {
      const pts = [];
      for (let i = 0; i < history.length; i++) {
        const v = history[i][s.key];
        if (typeof v === 'number') {
          const x = pad.l + i * xStep;
          const y = pad.t + ph - (v / maxVal) * ph;
          pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
        }
      }
      if (pts.length >= 2) {
        svg.appendChild(
          svgEl('polyline', {
            fill: 'none',
            stroke: s.color,
            'stroke-width': 2.2,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            points: pts.join(' '),
          }),
        );
      }
    }

    const labelStep = Math.max(1, Math.floor(history.length / 4));
    for (let i = 0; i < history.length; i += labelStep) {
      const x = pad.l + i * xStep;
      const t = svgEl('text', { x, y: H - 6, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 10 });
      t.textContent = fmtTimeKst(history[i].ts, false);
      svg.appendChild(t);
    }

    attachHoverBand(svg, pad.l, xStep, H, history.length, (i, cx, cy) => {
      const row = history[i];
      const lines = LATENCY_SERIES.map(
        (s, idx) => `<div><span class="dot-s${idx}">●</span> ${s.label}: <b>${row[s.key] ?? '오류'} ms</b></div>`,
      ).join('');
      showTooltip(cx, cy, `<div><b>${fmtTimeKst(row.ts, true)}</b></div>${lines}`);
    });

    box.appendChild(svg);
    els.latencyLegend.innerHTML = LATENCY_SERIES.map(
      (s, idx) => `<span class="legend-item"><i class="swatch swatch-s${idx}"></i>${esc(s.label)} ${latest[s.key] ?? '—'}ms</span>`,
    ).join('');
  }

  function renderLogsBarChart(analytics, range) {
    const box = els.logsChart;
    box.innerHTML = '';
    const buckets = analytics.buckets || [];
    els.logSeriesSub.textContent = range.label;

    const totalErr = analytics.countsWindow.error || 0;
    els.errorBadge.className = `badge ${totalErr > 0 ? 'err' : 'ok'}`;
    els.errorBadge.textContent = `에러 ${fmtNum(totalErr)}건`;

    if (!buckets.length) {
      box.innerHTML = '<div class="empty-state">표시할 로그 데이터가 없습니다.</div>';
      return;
    }

    const W = 560, H = 200;
    const pad = { l: 38, r: 10, t: 14, b: 26 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    let maxVal = 4;
    for (const b of buckets) {
      const sum = (b.error || 0) + (b.warn || 0) + (b.info || 0);
      if (sum > maxVal) maxVal = sum;
    }
    maxVal = Math.ceil(maxVal * 1.15);

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
    for (let g = 0; g <= 4; g++) {
      const y = pad.t + (ph * g) / 4;
      const val = Math.round(maxVal * (1 - g / 4));
      svg.appendChild(svgEl('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#eef2f7', 'stroke-width': 1 }));
      const lbl = svgEl('text', { x: pad.l - 6, y: y + 3, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 10 });
      lbl.textContent = fmtNum(val);
      svg.appendChild(lbl);
    }

    const step = pw / buckets.length;
    const bw = Math.max(6, Math.min(26, step * 0.62));
    buckets.forEach((b, i) => {
      const cx = pad.l + i * step + step / 2;
      const x = cx - bw / 2;
      let yBottom = pad.t + ph;
      const parts = [
        { count: b.info || 0, color: '#3e80ee' },
        { count: b.warn || 0, color: '#f59e0b' },
        { count: b.error || 0, color: '#ef4444' },
      ];
      for (const p of parts) {
        if (p.count <= 0) continue;
        const h = Math.max(2, (p.count / maxVal) * ph);
        yBottom -= h;
        svg.appendChild(svgEl('rect', { x, y: yBottom, width: bw, height: h, rx: 2, fill: p.color }));
      }
      if (i % Math.max(1, Math.floor(buckets.length / 6)) === 0) {
        const lbl = svgEl('text', { x: cx, y: H - 6, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 10 });
        lbl.textContent = fmtTimeKst(b.ts, false);
        svg.appendChild(lbl);
      }
    });

    attachHoverBand(svg, pad.l + step / 2, step, H, buckets.length, (i, cx, cy) => {
      const b = buckets[i];
      showTooltip(
        cx,
        cy,
        `<div><b>${fmtTimeKst(b.ts, false)}</b></div>
         <div>에러: <b>${fmtNum(b.error)}</b></div>
         <div>경고: <b>${fmtNum(b.warn)}</b></div>
         <div>느린/정보: <b>${fmtNum(b.info)}</b></div>`,
      );
    });
    box.appendChild(svg);
  }

  function renderMessageActivityChart(activity, range) {
    const box = els.messagesChart;
    box.innerHTML = '';
    els.msgSeriesSub.textContent = range.label;
    els.msgTotalBadge.textContent = `총 ${fmtNum(activity.totalMessagesWindow)}건`;

    const series = activity.series || [];
    if (!series.length) {
      box.innerHTML = '<div class="empty-state">채팅 메시지 데이터가 없습니다.</div>';
      return;
    }

    const W = 560, H = 200;
    const pad = { l: 42, r: 12, t: 14, b: 26 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    let maxVal = 5;
    for (const s of series) {
      if (s.messages > maxVal) maxVal = s.messages;
    }
    maxVal = Math.ceil(maxVal * 1.15);

    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'msgAreaGrad', x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#10b981', 'stop-opacity': '0.32' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#10b981', 'stop-opacity': '0.02' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    for (let g = 0; g <= 4; g++) {
      const y = pad.t + (ph * g) / 4;
      const val = Math.round(maxVal * (1 - g / 4));
      svg.appendChild(svgEl('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#eef2f7', 'stroke-width': 1 }));
      const lbl = svgEl('text', { x: pad.l - 6, y: y + 3, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 10 });
      lbl.textContent = fmtNum(val);
      svg.appendChild(lbl);
    }

    const xStep = pw / Math.max(1, series.length - 1);
    const pts = series.map((s, i) => {
      const x = pad.l + i * xStep;
      const y = pad.t + ph - (s.messages / maxVal) * ph;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const areaPts = [`${pad.l},${pad.t + ph}`, ...pts, `${pad.l + (series.length - 1) * xStep},${pad.t + ph}`];
    svg.appendChild(svgEl('polygon', { fill: 'url(#msgAreaGrad)', points: areaPts.join(' ') }));
    svg.appendChild(svgEl('polyline', { fill: 'none', stroke: '#10b981', 'stroke-width': 2.5, points: pts.join(' ') }));

    series.forEach((s, i) => {
      const x = pad.l + i * xStep;
      const y = pad.t + ph - (s.messages / maxVal) * ph;
      svg.appendChild(svgEl('circle', { cx: x, cy: y, r: 3, fill: '#10b981' }));
      if (i % Math.max(1, Math.floor(series.length / 6)) === 0) {
        const lbl = svgEl('text', { x, y: H - 6, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 10 });
        lbl.textContent = fmtTimeKst(s.ts, false);
        svg.appendChild(lbl);
      }
    });

    attachHoverBand(svg, pad.l, xStep, H, series.length, (i, cx, cy) => {
      const s = series[i];
      showTooltip(cx, cy, `<div><b>${fmtTimeKst(s.ts, false)}</b></div><div>채팅 메시지: <b>${fmtNum(s.messages)}건</b></div>`);
    });
    box.appendChild(svg);
  }

  function renderHostAndPm2(host, history) {
    els.hostSub.textContent = `CPU Load ${host.load1m} (${host.cpuCores}코어) · RAM ${host.memUsedPct}% (${fmtNum(host.memUsedMb)} / ${fmtNum(host.memTotalMb)} MB)`;
    const workers = host.pm2Workers || [];
    const onlineCount = workers.filter((w) => w.status === 'online').length;
    els.workerBadge.className = `badge ${onlineCount > 0 ? 'ok' : (workers.length > 0 ? 'warn' : 'err')}`;
    els.workerBadge.textContent = workers.length > 0 ? `PM2 ${onlineCount}/${workers.length} online` : `RAM ${host.memUsedPct}%`;

    const box = els.hostChart;
    box.innerHTML = '';
    if (history && history.length >= 2) {
      const W = 560, H = 145;
      const pad = { l: 38, r: 12, t: 12, b: 22 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });

      for (const pct of [0, 50, 100]) {
        const y = pad.t + ph - (pct / 100) * ph;
        svg.appendChild(svgEl('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#eef2f7', 'stroke-width': 1 }));
        const lbl = svgEl('text', { x: pad.l - 6, y: y + 3, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 10 });
        lbl.textContent = `${pct}%`;
        svg.appendChild(lbl);
      }

      const xStep = pw / Math.max(1, history.length - 1);
      const memPts = history.map((h, i) => `${(pad.l + i * xStep).toFixed(1)},${(pad.t + ph - ((h.memUsedPct || 0) / 100) * ph).toFixed(1)}`);
      const cpuScaleMax = Math.max(host.cpuCores || 2, 2);
      const cpuPts = history.map((h, i) => {
        const pct = Math.min(100, ((h.load1m || 0) / cpuScaleMax) * 100);
        return `${(pad.l + i * xStep).toFixed(1)},${(pad.t + ph - (pct / 100) * ph).toFixed(1)}`;
      });

      svg.appendChild(svgEl('polyline', { fill: 'none', stroke: '#3e80ee', 'stroke-width': 2.2, points: memPts.join(' ') }));
      svg.appendChild(svgEl('polyline', { fill: 'none', stroke: '#f59e0b', 'stroke-width': 2, 'stroke-dasharray': '4 3', points: cpuPts.join(' ') }));

      attachHoverBand(svg, pad.l, xStep, H, history.length, (i, cx, cy) => {
        const h = history[i];
        showTooltip(
          cx,
          cy,
          `<div><b>${fmtTimeKst(h.ts, true)}</b></div>
           <div>메모리 사용률: <b>${h.memUsedPct ?? '—'}%</b></div>
           <div>CPU Load (1m): <b>${h.load1m ?? '—'}</b></div>`,
        );
      });
      box.appendChild(svg);
    } else {
      box.innerHTML = '<div class="empty-state">호스트 리소스 샘플 수집 중...</div>';
    }

    if (workers.length > 0) {
      els.pm2List.innerHTML = workers
        .map(
          (w) => `<div class="pm2-item">
            <div class="pm2-head"><span>${esc(w.name)}#${esc(w.pmId)}</span><span class="badge ${w.status === 'online' ? 'ok' : 'err'}">${esc(w.status)}</span></div>
            <div class="pm2-meta">CPU ${esc(w.cpu)}% · ${esc(w.memoryMb)} · ${esc(w.uptime)}</div>
          </div>`,
        )
        .join('');
    } else {
      els.pm2List.innerHTML = `<div class="pm2-item"><div class="pm2-head"><span>호스트 로드 평균</span><span class="badge neutral">1/5/15m</span></div><div class="pm2-meta">${esc(host.load1m)} / ${esc(host.load5m)} / ${esc(host.load15m)}</div></div>`;
    }
  }

  function renderDonutAndRankings(analytics) {
    const cnt = analytics.countsWindow || { error: 0, warn: 0, info: 0, debug: 0 };
    const total = (cnt.error || 0) + (cnt.warn || 0) + (cnt.info || 0) + (cnt.debug || 0);
    const box = els.donutChart;
    box.innerHTML = '';

    const svg = svgEl('svg', { viewBox: '0 0 120 120' });
    const r = 44, c = 2 * Math.PI * r;
    svg.appendChild(svgEl('circle', { cx: 60, cy: 60, r, fill: 'none', stroke: '#eef2f7', 'stroke-width': 14 }));

    if (total > 0) {
      const segs = [
        { val: cnt.error || 0, color: '#ef4444' },
        { val: cnt.warn || 0, color: '#f59e0b' },
        { val: (cnt.info || 0) + (cnt.debug || 0), color: '#3e80ee' },
      ];
      let offset = 0;
      for (const s of segs) {
        if (s.val <= 0) continue;
        const len = (s.val / total) * c;
        svg.appendChild(
          svgEl('circle', {
            cx: 60,
            cy: 60,
            r,
            fill: 'none',
            stroke: s.color,
            'stroke-width': 14,
            'stroke-dasharray': `${len.toFixed(2)} ${c.toFixed(2)}`,
            'stroke-dashoffset': (-offset).toFixed(2),
            transform: 'rotate(-90 60 60)',
          }),
        );
        offset += len;
      }
    }

    const t1 = svgEl('text', { x: 60, y: 57, 'text-anchor': 'middle', fill: '#0f172a', 'font-size': 15, 'font-weight': 800 });
    t1.textContent = fmtNum(total);
    const t2 = svgEl('text', { x: 60, y: 73, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 9.5 });
    t2.textContent = '총 로그';
    svg.appendChild(t1);
    svg.appendChild(t2);
    box.appendChild(svg);

    const sources = analytics.topSources || [];
    if (!sources.length) {
      els.topSources.innerHTML = '<div class="empty-state">기간 내 기록된 모듈 로그가 없습니다.</div>';
    } else {
      const maxSrc = Math.max(...sources.map((s) => s.total), 1);
      els.topSources.innerHTML = sources
        .map((s) => {
          const pct = Math.max(4, Math.round((s.total / maxSrc) * 100));
          const barColor = s.errors > 0 ? '#ef4444' : s.warns > 0 ? '#f59e0b' : '#3e80ee';
          return `<div class="rank-row">
            <div class="rank-top"><span class="rank-name">${esc(s.source)}</span><span class="rank-val">${fmtNum(s.total)}건 (에러 ${fmtNum(s.errors)})</span></div>
            <svg class="rank-bar-svg" viewBox="0 0 100 6" preserveAspectRatio="none"><rect x="0" y="0" width="${pct}" height="6" rx="3" fill="${barColor}"/></svg>
          </div>`;
        })
        .join('');
    }

    const slow = analytics.slowRequests || [];
    if (!slow.length) {
      els.slowRequests.innerHTML = '<div class="empty-state">선택 기간 내 500ms 이상 느린 요청이 없습니다.</div>';
    } else {
      const maxDur = Math.max(...slow.map((r) => r.durationMs), 1);
      els.slowRequests.innerHTML = slow
        .map((r) => {
          const pct = Math.max(5, Math.round((r.durationMs / maxDur) * 100));
          const barColor = r.statusCode >= 500 || r.durationMs >= 2000 ? '#ef4444' : r.durationMs >= 800 ? '#f59e0b' : '#3e80ee';
          return `<div class="rank-row">
            <div class="rank-top"><span class="rank-name">${esc(r.method)} ${esc(r.url)}</span><span class="rank-val">${fmtNum(r.durationMs)} ms (${esc(r.statusCode)})</span></div>
            <svg class="rank-bar-svg" viewBox="0 0 100 6" preserveAspectRatio="none"><rect x="0" y="0" width="${pct}" height="6" rx="3" fill="${barColor}"/></svg>
          </div>`;
        })
        .join('');
    }
  }

  function getSecurityCsrf() {
    return document.querySelector('meta[name="security-csrf"]')?.getAttribute('content') || '';
  }

  function renderSecurityPanel(sec) {
    if (!els.securityKpis || !els.threatBadge) return;
    if (!sec) {
      els.threatBadge.className = 'badge neutral';
      els.threatBadge.textContent = '정보 없음';
      els.securityKpis.innerHTML = '';
      if (els.securityAlerts) els.securityAlerts.innerHTML = '';
      if (els.suspectIps) els.suspectIps.innerHTML = '<div class="empty-state">보안 통계를 불러오지 못했습니다.</div>';
      if (els.blockedIps) els.blockedIps.innerHTML = '';
      if (els.recentAlerts) els.recentAlerts.innerHTML = '';
      return;
    }

    const levelMap = {
      normal: { cls: 'ok', label: '정상' },
      elevated: { cls: 'warn', label: '주의' },
      high: { cls: 'err', label: '경고' },
      critical: { cls: 'err', label: '위험' },
    };
    const lvl = levelMap[sec.threatLevel] || levelMap.normal;
    els.threatBadge.className = `badge ${lvl.cls}`;
    els.threatBadge.textContent = lvl.label;

    const c5 = sec.counts5m || {};
    const c15 = sec.counts15m || {};
    const secCards = [
      { label: '401/403 (5분)', val: fmtNum((c5.http401 || 0) + (c5.http403 || 0)), sub: `15분 ${fmtNum((c15.http401 || 0) + (c15.http403 || 0))}건`, err: (c5.http401 || 0) + (c5.http403 || 0) >= 25 },
      { label: '429 제한 (5분)', val: fmtNum(c5.http429 || 0), sub: `15분 ${fmtNum(c15.http429 || 0)}건`, warn: (c5.http429 || 0) >= 10 },
      { label: '5xx 서버오류 (5분)', val: fmtNum(c5.http5xx || 0), sub: `15분 ${fmtNum(c15.http5xx || 0)}건`, err: (c5.http5xx || 0) >= 10 },
      { label: '관리자 실패/잠금 (15분)', val: `${fmtNum(c15.adminFailures || 0)} / ${fmtNum(c15.adminLockouts || 0)}`, sub: `CSRF 거부 ${fmtNum(c15.adminCsrf || 0)}건`, err: (c15.adminLockouts || 0) > 0 },
      { label: '차단된 IP', val: fmtNum((sec.blockedIps || []).length), sub: 'Redis 활성 차단', warn: (sec.blockedIps || []).length > 0 },
    ];
    els.securityKpis.innerHTML = secCards
      .map((k) => `<div class="sec-kpi${k.err ? ' is-err' : k.warn ? ' is-warn' : ''}">
        <div class="sec-kpi-label">${esc(k.label)}</div>
        <div class="sec-kpi-val">${esc(k.val)}</div>
        <div class="sec-kpi-sub">${esc(k.sub)}</div>
      </div>`)
      .join('');

    const active = sec.activeAlerts || [];
    if (els.securityAlerts) {
      els.securityAlerts.innerHTML = active.length
        ? active
            .map((a) => `<div class="sec-alert ${a.severity === 'critical' || a.severity === 'high' ? 'is-err' : 'is-warn'}">
              <strong>[${esc(a.rule)}] ${esc(a.title)}</strong>
              <span>${esc(a.detail)}</span>
            </div>`)
            .join('')
        : '';
    }

    const suspects = sec.suspectIps || [];
    if (els.suspectIps) {
      els.suspectIps.innerHTML = suspects.length
        ? suspects
            .map((s) => {
              const btn = s.protected
                ? '<span class="badge neutral">내부 IP</span>'
                : s.isBlocked
                  ? `<button type="button" class="btn-sec-unblock" data-unblock-ip="${esc(s.ip)}">차단 해제</button>`
                  : `<button type="button" class="btn-sec-block" data-block-ip="${esc(s.ip)}">1시간 차단</button>`;
              return `<div class="sec-ip-row">
                <div class="sec-ip-info">
                  <strong>${esc(s.ip)}</strong>
                  <span class="sec-ip-meta">총 ${fmtNum(s.total)}건 (401:${fmtNum(s.c401)} · 403:${fmtNum(s.c403)} · 429:${fmtNum(s.c429)} · 관리자:${fmtNum(s.adminFails)})</span>
                  ${s.lastUrl ? `<span class="sec-ip-url">${esc(s.lastUrl)}</span>` : ''}
                </div>
                <div class="sec-ip-action">${btn}</div>
              </div>`;
            })
            .join('')
        : '<div class="empty-state">최근 15분 내 의심 IP가 없습니다.</div>';
    }

    const blocked = sec.blockedIps || [];
    if (els.blockedIps) {
      els.blockedIps.innerHTML = blocked.length
        ? blocked
            .map((b) => `<div class="sec-ip-row is-blocked">
              <div class="sec-ip-info">
                <strong>${esc(b.ip)}</strong>
                <span class="sec-ip-meta">${esc(b.source === 'auto' ? '자동 차단' : '수동 차단')} · 남은시간 ${Math.max(1, Math.ceil((b.ttlSec || 0) / 60))}분 · ${esc(b.reason)}</span>
              </div>
              <div class="sec-ip-action"><button type="button" class="btn-sec-unblock" data-unblock-ip="${esc(b.ip)}">해제</button></div>
            </div>`)
            .join('')
        : '<div class="empty-state">현재 차단 중인 IP가 없습니다.</div>';
    }

    const recent = sec.recentAlerts || [];
    if (els.recentAlerts) {
      els.recentAlerts.innerHTML = recent.length
        ? `<div class="sec-recent-title">최근 자동 경보 이력</div>` +
          recent
            .slice(0, 5)
            .map((r) => `<div class="sec-alert-hist">
              <span class="badge ${r.severity === 'critical' || r.severity === 'high' ? 'err' : 'warn'}">${esc(r.rule)}</span>
              <span class="sec-alert-msg">${esc(r.message)}</span>
              <span class="log-time">${esc(fmtTimeKst(r.createdAt, true))}</span>
            </div>`)
            .join('')
        : '';
    }
  }

  async function postSecurityAction(endpoint, ip) {
    const csrf = getSecurityCsrf();
    if (!csrf || !ip) return;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip, csrf, ttlSeconds: 3600 }),
      });
      if (res.status === 401) {
        window.location.assign('/admin/login?expired=1&next=%2Fadmin%2Fmonitoring');
        return;
      }
      await refreshDashboard();
    } catch {
      // Ignore transient network errors; next poll updates view.
    }
  }

  function renderLogStream(logs) {
    if (!logs || !logs.length) {
      els.logStream.innerHTML = '<div class="empty-state">조건에 맞는 최신 로그가 없습니다.</div>';
      return;
    }
    els.streamSub.textContent = `최신 ${logs.length}건 · 실시간 동기화`;
    els.logStream.innerHTML = logs
      .map((item) => {
        const cls = item.level === 'error' ? 'err' : item.level === 'warn' ? 'warn' : '';
        const bCls = item.level === 'error' ? 'err' : item.level === 'warn' ? 'warn' : 'ok';
        const target = [item.userId ? `user:${item.userId}` : '', item.roomId ? `room:${item.roomId}` : ''].filter(Boolean).join(' · ');
        const detail = [item.contextPreview, item.errorStack].filter(Boolean).join('\n');
        return `<article class="log-item ${cls}">
          <div class="log-item-head">
            <div class="log-item-left"><span class="badge ${bCls}">${esc(item.level)}</span><span class="log-src">${esc(item.source)}</span>${item.operation ? `<span class="log-meta">${esc(item.operation)}</span>` : ''}</div>
            <span class="log-time">${esc(fmtTimeKst(item.createdAt, true))}</span>
          </div>
          <div class="log-msg">${esc(item.message)}</div>
          ${target ? `<div class="log-meta">${esc(target)}</div>` : ''}
          ${detail ? `<details class="log-details"><summary>상세 보기</summary><pre>${esc(detail)}</pre></details>` : ''}
        </article>`;
      })
      .join('');
  }

  async function refreshDashboard() {
    if (state.inflight) return;
    state.inflight = true;
    try {
      const params = new URLSearchParams({ range: state.range, limit: '25' });
      if (state.level) params.set('level', state.level);
      if (state.q) params.set('q', state.q);
      const res = await fetch(`/admin/monitoring/api?${params.toString()}`, { cache: 'no-store' });
      if (res.status === 401) {
        if (state.timer) clearInterval(state.timer);
        window.location.assign('/admin/login?expired=1&next=%2Fadmin%2Fmonitoring');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.lastData = data;

      renderKpis(data);
      renderLatencyChart(data.history);
      renderLogsBarChart(data.mongoAnalytics, data.range);
      renderMessageActivityChart(data.messageActivity, data.range);
      renderHostAndPm2(data.host, data.history);
      renderDonutAndRankings(data.mongoAnalytics);
      renderSecurityPanel(data.security);
      renderLogStream(data.logs);

      els.liveDot.className = state.intervalMs > 0 ? 'live-dot' : 'live-dot paused';
      els.lastUpdated.textContent = `갱신 ${fmtTimeKst(data.generatedAt, true)}`;
    } catch (err) {
      els.liveDot.className = 'live-dot error';
      els.lastUpdated.textContent = `연결 재시도 중 (${err?.message || '오류'})`;
    } finally {
      state.inflight = false;
    }
  }

  function resetPollingTimer() {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    if (state.intervalMs > 0 && document.visibilityState !== 'hidden') {
      state.timer = setInterval(() => {
        void refreshDashboard();
      }, state.intervalMs);
      els.liveDot.className = 'live-dot';
    } else if (state.intervalMs === 0) {
      els.liveDot.className = 'live-dot paused';
    }
  }

  document.querySelectorAll('[data-range]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-range]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.range = btn.getAttribute('data-range') || '6h';
      void refreshDashboard();
    });
  });

  document.querySelectorAll('[data-interval]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-interval]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.intervalMs = Number(btn.getAttribute('data-interval') || '0');
      resetPollingTimer();
      if (state.intervalMs > 0) void refreshDashboard();
    });
  });

  document.getElementById('btn-refresh')?.addEventListener('click', () => {
    void refreshDashboard();
  });

  document.querySelectorAll('[data-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-level]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.level = btn.getAttribute('data-level') || '';
      void refreshDashboard();
    });
  });

  document.getElementById('btn-search')?.addEventListener('click', () => {
    state.q = (els.logQ?.value || '').trim();
    void refreshDashboard();
  });

  els.logQ?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      state.q = (els.logQ.value || '').trim();
      void refreshDashboard();
    }
  });

  document.addEventListener('click', (e) => {
    const blockBtn = e.target?.closest?.('[data-block-ip]');
    if (blockBtn) {
      const ip = blockBtn.getAttribute('data-block-ip');
      if (ip) void postSecurityAction('/admin/security/block', ip);
      return;
    }
    const unblockBtn = e.target?.closest?.('[data-unblock-ip]');
    if (unblockBtn) {
      const ip = unblockBtn.getAttribute('data-unblock-ip');
      if (ip) void postSecurityAction('/admin/security/unblock', ip);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      resetPollingTimer();
      void refreshDashboard();
    } else if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
  });

  resetPollingTimer();
  void refreshDashboard();
})();
