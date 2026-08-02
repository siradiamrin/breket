/* ==========================================================
   js/schedule.js — Schedule & Results Page
   ========================================================== */

(async function () {
  let poolMatches    = [];
  let bracketMatches = [];
  let pools          = [];
  let currentFilter  = 'all';

  /* --- Init --- */
  async function init() {
    try {
      [pools, poolMatches, bracketMatches] = await Promise.all([
        Pools.getAll(),
        PoolMatches.getAll(),
        BracketMatches.getAll(),
      ]);
      setupFilters();
      render();
      setupRealtime();
    } catch(err) {
      console.error(err);
      showError();
    }
  }

  /* --- Filter buttons --- */
  function setupFilters() {
    document.getElementById('filterTabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      currentFilter = btn.dataset.filter;
      document.querySelectorAll('#filterTabs .tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
    });
  }

  /* --- Render --- */
  function render() {
    const content = document.getElementById('scheduleContent');
    let html = '';

    if (currentFilter === 'all' || currentFilter === 'pool') {
      html += renderPoolSection();
    }
    if (currentFilter === 'all' || ['r16','qf','sf','final'].includes(currentFilter)) {
      html += renderKnockoutSection();
    }

    content.innerHTML = html || `<div class="empty-state"><p class="empty-icon">📅</p><p class="empty-text">Tidak ada pertandingan di kategori ini.</p></div>`;
  }

  function renderPoolSection() {
    if (currentFilter !== 'all' && currentFilter !== 'pool') return '';

    // Group by pool
    const byPool = {};
    pools.forEach(p => { byPool[p.id] = { pool: p, matches: [] }; });
    poolMatches.forEach(m => {
      if (byPool[m.pool_id]) byPool[m.pool_id].matches.push(m);
    });

    let html = `<h2 class="section-title">Fase Pool</h2>`;
    Object.values(byPool).forEach(({ pool, matches }) => {
      html += `<div class="pool-section">
        <div style="display:flex;align-items:center;gap:var(--sp-2);margin-bottom:var(--sp-3);">
          <span style="font-size:var(--fs-sm);font-weight:700;color:var(--c-text-muted);">POOL ${pool.name}</span>
        </div>
        <div class="matches-grid">
          ${matches.map(m => renderPoolMatchCard(m, pool)).join('')}
        </div>
      </div>`;
    });
    return html;
  }

  function renderPoolMatchCard(m, pool) {
    const t1 = m.team1 || { name: '?' };
    const t2 = m.team2 || { name: '?' };
    const finished = m.status === 'finished';
    const t1win = finished && m.score1 > m.score2;
    const t2win = finished && m.score2 > m.score1;

    return `
      <div class="match-card">
        <div class="match-header">
          <span class="match-pool-label">Pool ${pool.name}</span>
          ${statusBadge(m.status)}
        </div>
        <div class="match-body">
          <div class="match-team home">
            <span class="team-name${t1win?' winner':''}">${esc(t1.name)}</span>
          </div>
          ${scoreHtml(m)}
          <div class="match-team away">
            <span class="team-name${t2win?' winner':''}">${esc(t2.name)}</span>
          </div>
        </div>
        ${m.venue ? `<div style="text-align:center;font-size:var(--fs-xs);color:var(--c-text-dim);margin-top:var(--sp-2);">📍 ${esc(m.venue)}</div>` : ''}
      </div>
    `;
  }

  function renderKnockoutSection() {
    const ROUND_INFO = {
      r16:   { label: '16 Besar',          class: 'round-r16' },
      qf:    { label: 'Perempat Final',     class: 'round-qf'  },
      sf:    { label: 'Semifinal',          class: 'round-sf'  },
      final: { label: 'GRAND FINAL',        class: 'round-final' },
      '3rd': { label: 'Perebutan Juara 3',  class: 'round-3rd' },
    };

    const rounds = currentFilter === 'all'
      ? ['r16','qf','sf','final','3rd']
      : [currentFilter];

    let html = `<h2 class="section-title" style="margin-top:var(--sp-8);">Babak Gugur</h2>`;

    rounds.forEach(round => {
      const info = ROUND_INFO[round];
      if (!info) return;
      const matches = bracketMatches.filter(m => m.round === round);
      if (!matches.length) return;

      html += `
        <div class="pool-section">
          <div style="display:flex;align-items:center;gap:var(--sp-2);margin-bottom:var(--sp-3);">
            <span class="round-label ${info.class}">${info.label}</span>
          </div>
          <div class="matches-grid">
            ${matches.map(m => renderBracketMatchCard(m, info)).join('')}
          </div>
        </div>
      `;
    });

    return html;
  }

  function renderBracketMatchCard(m, info) {
    const t1 = m.team1 || null;
    const t2 = m.team2 || null;
    const finished = m.status === 'finished';
    const t1win = m.winner_id && t1 && m.winner_id === t1.id;
    const t2win = m.winner_id && t2 && m.winner_id === t2.id;

    return `
      <div class="match-card">
        <div class="match-header">
          <span class="round-label ${info.class}" style="font-size:var(--fs-xs);">${info.label}</span>
          ${statusBadge(m.status)}
        </div>
        <div class="match-body">
          <div class="match-team home">
            <span class="team-name${t1win?' winner':''}">${t1 ? esc(t1.name) : '<em style="color:var(--c-text-dim);font-size:var(--fs-xs);">TBD</em>'}</span>
          </div>
          ${bracketScoreHtml(m)}
          <div class="match-team away">
            <span class="team-name${t2win?' winner':''}">${t2 ? esc(t2.name) : '<em style="color:var(--c-text-dim);font-size:var(--fs-xs);">TBD</em>'}</span>
          </div>
        </div>
        ${m.winner && finished ? `<div style="text-align:center;font-size:var(--fs-xs);color:var(--c-primary);margin-top:var(--sp-2);">🏆 Pemenang: <strong>${esc(m.winner.name)}</strong></div>` : ''}
      </div>
    `;
  }

  /* --- Realtime --- */
  function setupRealtime() {
    Realtime.subscribe('pool_matches', async () => {
      poolMatches = await PoolMatches.getAll();
      render();
    });
    Realtime.subscribe('bracket_matches', async () => {
      bracketMatches = await BracketMatches.getAll();
      render();
    });
  }

  /* --- Helpers --- */
  function scoreHtml(m) {
    if (m.status === 'finished') {
      return `<div class="match-score">
        <div class="score-box">${m.score1}</div>
        <span class="score-dash">–</span>
        <div class="score-box">${m.score2}</div>
      </div>`;
    }
    if (m.status === 'live') {
      return `<div class="match-score">
        <div class="score-box" style="color:var(--c-live);">${m.score1 ?? '-'}</div>
        <span class="score-dash" style="color:var(--c-live);">vs</span>
        <div class="score-box" style="color:var(--c-live);">${m.score2 ?? '-'}</div>
      </div>`;
    }
    return `<div class="match-score">
      <div class="score-box" style="color:var(--c-text-dim);">-</div>
      <span class="score-dash">vs</span>
      <div class="score-box" style="color:var(--c-text-dim);">-</div>
    </div>`;
  }

  function bracketScoreHtml(m) {
    if (m.status === 'finished') {
      return `<div class="match-score">
        <div class="score-box">${m.score1}</div>
        <span class="score-dash">–</span>
        <div class="score-box">${m.score2}</div>
      </div>`;
    }
    return `<div class="match-score">
      <div class="score-box" style="color:var(--c-text-dim);">-</div>
      <span class="score-dash">vs</span>
      <div class="score-box" style="color:var(--c-text-dim);">-</div>
    </div>`;
  }

  function statusBadge(status) {
    if (status === 'live')     return `<span class="status-badge live"><span class="live-dot"></span>LIVE</span>`;
    if (status === 'finished') return `<span class="status-badge finished">✓ Selesai</span>`;
    return `<span class="status-badge scheduled">Terjadwal</span>`;
  }

  function esc(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function showError() {
    document.getElementById('scheduleContent').innerHTML =
      `<div class="empty-state"><p class="empty-icon">⚠️</p><p class="empty-text">Gagal memuat jadwal. Periksa konfigurasi Supabase.</p></div>`;
  }

  init();
})();
