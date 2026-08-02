/* ==========================================================
   js/standings.js — Pool Standings Logic
   ========================================================== */

(async function () {
  const POOL_NAMES = ['A','B','C','D','E','F','G','H'];
  let currentPoolIdx = 0;
  let allTeams   = [];
  let allMatches = [];
  let pools      = [];
  let realtimeChannel = null;

  /* --- Init --- */
  async function init() {
    try {
      [pools, allTeams, allMatches] = await Promise.all([
        Pools.getAll(),
        Teams.getAll(),
        PoolMatches.getAll(),
      ]);
      buildTabs();
      renderCurrentPool();
      setupRealtime();
    } catch (err) {
      console.error(err);
      document.getElementById('standingsContent').innerHTML =
        `<div class="empty-state"><p class="empty-icon">⚠️</p><p class="empty-text">Gagal memuat data. Periksa koneksi atau konfigurasi Supabase.</p></div>`;
    }
  }

  /* --- Build pool tabs --- */
  function buildTabs() {
    const tabsEl = document.getElementById('poolTabs');
    tabsEl.innerHTML = '';
    pools.forEach((pool, idx) => {
      const btn = document.createElement('button');
      btn.className = `tab-btn${idx === currentPoolIdx ? ' active' : ''}`;
      btn.textContent = `Pool ${pool.name}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', idx === currentPoolIdx);
      btn.setAttribute('aria-controls', 'standingsContent');
      btn.id = `tab-pool-${pool.name}`;
      btn.addEventListener('click', () => {
        currentPoolIdx = idx;
        // Update active state
        tabsEl.querySelectorAll('.tab-btn').forEach((b, i) => {
          b.classList.toggle('active', i === idx);
          b.setAttribute('aria-selected', i === idx);
        });
        renderCurrentPool();
      });
      tabsEl.appendChild(btn);
    });
  }

  /* --- Render current pool --- */
  function renderCurrentPool() {
    if (!pools.length) return;
    const pool = pools[currentPoolIdx];
    const poolTeams   = allTeams.filter(t => t.pool_id === pool.id);
    const poolMatches = allMatches.filter(m => m.pool_id === pool.id);
    const standings   = calculateStandings(poolTeams, poolMatches);
    const content = document.getElementById('standingsContent');

    content.innerHTML = `
      <div class="card" style="padding:0;overflow:hidden;">
        <div class="standings-table-wrapper">
          <table class="standings-table" role="table" aria-label="Klasemen Pool ${pool.name}">
            <thead>
              <tr>
                <th class="col-team">#  Tim</th>
                <th title="Main">M</th>
                <th title="Menang">Mn</th>
                <th title="Seri">Sr</th>
                <th title="Kalah">K</th>
                <th title="Gol Masuk">GM</th>
                <th title="Gol Kemasukan">GK</th>
                <th title="Selisih Gol">SG</th>
                <th class="col-pts" title="Poin">Pts</th>
              </tr>
            </thead>
            <tbody id="standingsTbody-${pool.id}">
              ${standings.map((s, i) => renderRow(s, i)).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="mt-6">
        <h2 class="section-title">Pertandingan Pool ${pool.name}</h2>
        <div class="matches-grid">
          ${poolMatches.map(m => renderMatchCard(m, pool)).join('')}
        </div>
      </div>
    `;
  }

  function renderRow(s, i) {
    const rowClass = i === 0 ? 'qualified-champ' : i === 1 ? 'qualified-runner' : '';
    const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : 'rank-3';
    const gdStr = s.GD > 0 ? `+${s.GD}` : s.GD;
    return `
      <tr class="${rowClass}">
        <td class="col-team">
          <span class="rank-badge ${rankClass}">${i+1}</span>
          ${escHtml(s.team.name)}
        </td>
        <td>${s.P}</td>
        <td>${s.W}</td>
        <td>${s.D}</td>
        <td>${s.L}</td>
        <td>${s.GF}</td>
        <td>${s.GA}</td>
        <td style="color:${s.GD>0?'var(--c-primary)':s.GD<0?'var(--c-danger)':'var(--c-text-muted)'};">${gdStr}</td>
        <td class="col-pts">${s.Pts}</td>
      </tr>
    `;
  }

  function renderMatchCard(m, pool) {
    const s = statusBadge(m.status);
    const t1 = m.team1 || { name: 'Tim 1' };
    const t2 = m.team2 || { name: 'Tim 2' };
    const finished = m.status === 'finished';
    const t1win = finished && m.score1 > m.score2;
    const t2win = finished && m.score2 > m.score1;

    const scoreHtml = finished
      ? `<div class="match-score">
           <div class="score-box">${m.score1}</div>
           <span class="score-dash">–</span>
           <div class="score-box">${m.score2}</div>
         </div>`
      : `<div class="match-score">
           <div class="score-box" style="color:var(--c-text-dim);">-</div>
           <span class="score-dash">vs</span>
           <div class="score-box" style="color:var(--c-text-dim);">-</div>
         </div>`;

    return `
      <div class="match-card">
        <div class="match-header">
          <span class="match-pool-label">Pool ${pool.name}</span>
          ${s}
        </div>
        <div class="match-body">
          <div class="match-team home">
            <span class="team-name${t1win?' winner':''}">${escHtml(t1.name)}</span>
          </div>
          ${scoreHtml}
          <div class="match-team away">
            <span class="team-name${t2win?' winner':''}">${escHtml(t2.name)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function statusBadge(status) {
    if (status === 'live')     return `<span class="status-badge live"><span class="live-dot"></span>LIVE</span>`;
    if (status === 'finished') return `<span class="status-badge finished">✓ Selesai</span>`;
    return `<span class="status-badge scheduled">Terjadwal</span>`;
  }

  /* --- Real-time setup --- */
  function setupRealtime() {
    const indicator = document.getElementById('realtimeIndicator');
    const rtText    = document.getElementById('realtimeText');

    realtimeChannel = Realtime.subscribe('pool_matches', async (payload) => {
      // Refresh data
      allMatches = await PoolMatches.getAll();
      renderCurrentPool();
      flashIndicator(indicator);
    });

    // Visual feedback
    indicator.style.background = 'var(--c-primary)';
    indicator.style.boxShadow  = '0 0 6px var(--c-primary)';
    rtText.textContent = 'Real-time aktif';
  }

  function flashIndicator(el) {
    el.style.background = 'var(--c-accent)';
    setTimeout(() => { el.style.background = 'var(--c-primary)'; }, 800);
  }

  /* --- Utils --- */
  function escHtml(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  init();
})();
