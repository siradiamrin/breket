/* ==========================================================
   js/admin/manage-scores.js — Score Input Logic
   ========================================================== */

(async function () {
  let pools          = [];
  let allTeams       = [];
  let allPoolMatches = [];
  let bracketMatches = [];
  let currentPool    = null;
  let currentBRound  = 'r16';
  let currentSection = 'pool';

  /* --- Init --- */
  async function init() {
    [pools, allTeams, allPoolMatches, bracketMatches] = await Promise.all([
      Pools.getAll(),
      Teams.getAll(),
      PoolMatches.getAll(),
      BracketMatches.getAll(),
    ]);

    currentPool = pools[0];
    buildPoolTabs();
    renderPoolMatches();
    buildBracketRoundTabs();
    renderBracketMatches();
    setupSectionTabs();

    // Check URL hash for direct bracket link
    if (window.location.hash === '#bracket') {
      switchSection('bracket');
    }
  }

  /* --- Section tabs (Pool / Bracket) --- */
  function setupSectionTabs() {
    document.getElementById('scoreTabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-section]');
      if (!btn) return;
      switchSection(btn.dataset.section);
    });
  }

  function switchSection(sec) {
    currentSection = sec;
    document.querySelectorAll('#scoreTabs .tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.section === sec);
    });
    document.getElementById('section-pool').style.display    = sec === 'pool'    ? '' : 'none';
    document.getElementById('section-bracket').style.display = sec === 'bracket' ? '' : 'none';
  }

  /* --- Pool tabs --- */
  function buildPoolTabs() {
    const tabs = document.getElementById('poolScoreTabs');
    tabs.innerHTML = '';
    pools.forEach((pool, idx) => {
      const btn = document.createElement('button');
      btn.className = `tab-btn${idx === 0 ? ' active' : ''}`;
      btn.textContent = `Pool ${pool.name}`;
      btn.addEventListener('click', () => {
        currentPool = pool;
        tabs.querySelectorAll('.tab-btn').forEach((b,i) => b.classList.toggle('active', i===idx));
        renderPoolMatches();
      });
      tabs.appendChild(btn);
    });
  }

  /* --- Render pool matches --- */
  function renderPoolMatches() {
    const matches = allPoolMatches.filter(m => m.pool_id === currentPool?.id);
    const el      = document.getElementById('poolMatchList');

    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:var(--sp-4);">
        ${matches.map(m => renderPoolScoreCard(m)).join('')}
      </div>
    `;

    // Attach handlers
    el.querySelectorAll('.save-pool-score').forEach(btn => {
      btn.addEventListener('click', () => handleSavePoolScore(btn));
    });
    el.querySelectorAll('.set-live-btn').forEach(btn => {
      btn.addEventListener('click', () => handleSetLive(btn));
    });
  }

  function renderPoolScoreCard(m) {
    const t1 = m.team1 || { name: 'Tim 1' };
    const t2 = m.team2 || { name: 'Tim 2' };
    const done = m.status === 'finished';
    const live = m.status === 'live';

    const s1 = m.score1 ?? '';
    const s2 = m.score2 ?? '';

    return `
      <div class="card" id="pool-match-${m.id}">
        <div class="match-header" style="margin-bottom:var(--sp-4);">
          <span style="font-weight:700;color:var(--c-text);">Pool ${currentPool?.name}</span>
          <span class="status-badge ${m.status}">${statusLabel(m.status)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:var(--sp-4);flex-wrap:wrap;">
          <span style="font-weight:700;flex:1;min-width:80px;">${esc(t1.name)}</span>
          <div class="inline-score-form">
            <input type="number" min="0" max="99" value="${s1}"
                   class="score-field" data-field="score1" data-id="${m.id}"
                   ${done?'':''}
                   placeholder="0" aria-label="Skor ${t1.name}"/>
            <span class="score-sep">–</span>
            <input type="number" min="0" max="99" value="${s2}"
                   class="score-field" data-field="score2" data-id="${m.id}"
                   placeholder="0" aria-label="Skor ${t2.name}"/>
          </div>
          <span style="font-weight:700;flex:1;min-width:80px;text-align:right;">${esc(t2.name)}</span>
        </div>
        <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-4);flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm save-pool-score"
                  data-id="${m.id}">
            ${done ? '✏️ Edit Skor' : '💾 Simpan Skor'}
          </button>
          ${!done ? `<button class="btn btn-ghost btn-sm set-live-btn" data-id="${m.id}" style="${live?'color:var(--c-live);border-color:var(--c-live);':''}">
            ${live ? '⏹ Stop Live' : '▶ Set Live'}
          </button>` : ''}
        </div>
      </div>
    `;
  }

  async function handleSavePoolScore(btn) {
    const id  = parseInt(btn.dataset.id);
    const card = document.getElementById(`pool-match-${id}`);
    const s1  = card.querySelector('[data-field="score1"]').value;
    const s2  = card.querySelector('[data-field="score2"]').value;

    if (s1 === '' || s2 === '') {
      showToast('Isi kedua skor terlebih dahulu.', 'error'); return;
    }

    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    const { error } = await PoolMatches.updateScore(id, s1, s2);
    if (error) {
      showToast('Gagal menyimpan: ' + error.message, 'error');
      btn.disabled = false;
      btn.textContent = '💾 Simpan Skor';
    } else {
      showToast('Skor berhasil disimpan! Klasemen diperbarui.', 'success');
      // Refresh local data
      allPoolMatches = await PoolMatches.getAll();
      renderPoolMatches();
    }
  }

  async function handleSetLive(btn) {
    const id = parseInt(btn.dataset.id);
    const match = allPoolMatches.find(m => m.id === id);
    const newStatus = match?.status === 'live' ? 'scheduled' : 'live';
    await PoolMatches.setStatus(id, newStatus);
    allPoolMatches = await PoolMatches.getAll();
    renderPoolMatches();
  }

  /* --- Bracket round tabs --- */
  function buildBracketRoundTabs() {
    const tabs = document.getElementById('bracketRoundTabs');
    tabs.addEventListener('click', e => {
      const btn = e.target.closest('[data-round]');
      if (!btn) return;
      currentBRound = btn.dataset.round;
      tabs.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.round === currentBRound));
      renderBracketMatches();
    });
  }

  /* --- Render bracket matches --- */
  function renderBracketMatches() {
    const ROUND_LABEL = { r16:'16 Besar', qf:'Perempat Final', sf:'Semifinal', final:'Grand Final', '3rd':'Perebutan Juara 3' };
    const matches = bracketMatches.filter(m => m.round === currentBRound).sort((a,b) => a.position - b.position);
    const el = document.getElementById('bracketMatchList');

    if (!matches.length) {
      el.innerHTML = `<div class="empty-state"><p class="empty-icon">⏳</p><p class="empty-text">Belum ada match di ronde ini.</p></div>`;
      return;
    }

    el.innerHTML = `<div style="display:flex;flex-direction:column;gap:var(--sp-4);">
      ${matches.map(m => renderBracketScoreCard(m, ROUND_LABEL[currentBRound])).join('')}
    </div>`;

    el.querySelectorAll('.save-bracket-score').forEach(btn => {
      btn.addEventListener('click', () => handleSaveBracketScore(btn));
    });
  }

  function renderBracketScoreCard(m, roundLabel) {
    const t1   = m.team1;
    const t2   = m.team2;
    const done = m.status === 'finished';
    const t1win = done && m.winner_id === t1?.id;
    const t2win = done && m.winner_id === t2?.id;

    return `
      <div class="card" id="bracket-match-${m.id}">
        <div class="match-header" style="margin-bottom:var(--sp-4);">
          <span class="round-label round-${m.round}">${roundLabel} — Slot ${m.position}</span>
          <span class="status-badge ${m.status}">${statusLabel(m.status)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:var(--sp-4);flex-wrap:wrap;">
          <span style="font-weight:700;flex:1;min-width:80px;color:${t1win?'var(--c-primary)':''};">
            ${t1 ? esc(t1.name) : '<em style="color:var(--c-text-dim);">TBD</em>'}
          </span>
          <div class="inline-score-form">
            <input type="number" min="0" max="99" value="${m.score1??''}"
                   class="score-field" data-field="score1" data-id="${m.id}"
                   placeholder="0" ${!t1||!t2?'disabled':''} aria-label="Skor tim 1"/>
            <span class="score-sep">–</span>
            <input type="number" min="0" max="99" value="${m.score2??''}"
                   class="score-field" data-field="score2" data-id="${m.id}"
                   placeholder="0" ${!t1||!t2?'disabled':''} aria-label="Skor tim 2"/>
          </div>
          <span style="font-weight:700;flex:1;min-width:80px;text-align:right;color:${t2win?'var(--c-primary)':''};">
            ${t2 ? esc(t2.name) : '<em style="color:var(--c-text-dim);">TBD</em>'}
          </span>
        </div>
        ${done && m.winner ? `<div style="margin-top:var(--sp-3);font-size:var(--fs-xs);color:var(--c-primary);text-align:center;">🏆 Pemenang: <strong>${esc(m.winner.name)}</strong> — otomatis masuk ronde berikutnya</div>` : ''}
        ${!t1 || !t2 ? `<div class="alert alert-warning" style="margin-top:var(--sp-3);font-size:var(--fs-xs);">⏳ Menunggu tim dari ronde sebelumnya</div>` : ''}
        <div style="margin-top:var(--sp-4);">
          <button class="btn btn-primary btn-sm save-bracket-score"
                  data-id="${m.id}"
                  ${!t1||!t2?'disabled':''}>
            ${done ? '✏️ Edit Skor' : '💾 Simpan & Advance'}
          </button>
        </div>
      </div>
    `;
  }

  async function handleSaveBracketScore(btn) {
    const id   = parseInt(btn.dataset.id);
    const card = document.getElementById(`bracket-match-${id}`);
    const s1   = card.querySelector('[data-field="score1"]').value;
    const s2   = card.querySelector('[data-field="score2"]').value;

    if (s1 === '' || s2 === '') {
      showToast('Isi kedua skor terlebih dahulu.', 'error'); return;
    }
    if (parseInt(s1) === parseInt(s2)) {
      showToast('Babak gugur tidak boleh seri! Masukkan hasil adu penalti.', 'error'); return;
    }

    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    try {
      const { winnerId } = await BracketMatches.saveScore(id, s1, s2);
      showToast('Skor disimpan! Pemenang otomatis masuk ronde berikutnya.', 'success');
      bracketMatches = await BracketMatches.getAll();
      renderBracketMatches();
    } catch(err) {
      showToast('Gagal: ' + (err.message || err), 'error');
      btn.disabled = false;
      btn.textContent = '💾 Simpan & Advance';
    }
  }

  /* --- Helpers --- */
  function statusLabel(status) {
    if (status === 'live')     return '<span class="live-dot"></span>LIVE';
    if (status === 'finished') return '✓ Selesai';
    return 'Terjadwal';
  }

  function esc(s) { return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  function showToast(msg, type = 'success') {
    const c = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span>${type === 'success' ? '✓' : '✕'}</span> ${msg}`;
    c.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  init();
})();
