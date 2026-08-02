/* ==========================================================
   js/bracket.js — Tournament Bracket Visualization
   Builds left-right mirrored bracket with CSS connectors
   ========================================================== */

(async function () {
  let matches = [];

  /* --- Init --- */
  async function init() {
    try {
      matches = await BracketMatches.getAll();
      renderBracket();
      setupRealtime();
    } catch(err) {
      console.error(err);
      document.getElementById('bracketContent').innerHTML =
        `<div class="empty-state"><p class="empty-icon">⚠️</p><p class="empty-text">Gagal memuat bracket.</p></div>`;
    }
  }

  /* --- Get match by position --- */
  function byPos(pos) {
    return matches.find(m => m.position === pos) || null;
  }

  /* --- Render single bracket match card --- */
  function matchCard(pos, extraClass = '') {
    const m = byPos(pos);
    if (!m) return `<div class="b-match ${extraClass}"><div class="b-team"><span class="b-team-name tbd">TBD</span></div><div class="b-team"><span class="b-team-name tbd">TBD</span></div></div>`;

    const t1     = m.team1;
    const t2     = m.team2;
    const t1win  = m.winner_id && t1 && m.winner_id === t1.id;
    const t2win  = m.winner_id && t2 && m.winner_id === t2.id;
    const hasWin = m.status === 'finished';
    const isFinal = m.round === 'final';
    const is3rd   = m.round === '3rd';

    const scoreT1 = m.status === 'finished' ? `<span class="b-team-score">${m.score1}</span>` : '';
    const scoreT2 = m.status === 'finished' ? `<span class="b-team-score">${m.score2}</span>` : '';

    return `
      <div class="b-match ${hasWin?'has-winner':''} ${isFinal?'is-final':''} ${is3rd?'is-3rd':''} ${extraClass}" data-pos="${pos}">
        <div class="b-team${t1win?' winner':''}">
          <span class="b-team-name${!t1?' tbd':''}">${t1 ? esc(t1.name) : 'TBD'}</span>
          ${scoreT1}
        </div>
        <div class="b-team${t2win?' winner':''}">
          <span class="b-team-name${!t2?' tbd':''}">${t2 ? esc(t2.name) : 'TBD'}</span>
          ${scoreT2}
        </div>
      </div>
    `;
  }

  /* --- Build a bracket section (2 matches → 1 connector) --- */
  function bracketSection(posTop, posBottom) {
    return `
      <div class="bracket-section">
        <div class="bracket-match-wrap">
          ${matchCard(posTop)}
        </div>
        <div class="bracket-match-wrap">
          ${matchCard(posBottom)}
        </div>
      </div>
    `;
  }

  /* --- Build single-match round (SF slot) --- */
  function bracketSingle(pos) {
    return `
      <div class="bracket-section">
        <div class="bracket-match-wrap">
          ${matchCard(pos)}
        </div>
      </div>
    `;
  }

  /* --- Render full bracket --- */
  function renderBracket() {
    const final  = byPos(15);
    const third  = byPos(16);
    const champ  = final?.winner;

    const html = `
      <div class="bracket">

        <!-- ====== LEFT HALF: positions 1-4, 9-10, 13 ====== -->
        <div class="bracket-left">

          <!-- R16 left (pos 1-4) -->
          <div class="bracket-round round-r16">
            <div class="bracket-round-header">16 Besar</div>
            ${bracketSection(1, 2)}
            ${bracketSection(3, 4)}
          </div>

          <!-- QF left (pos 9-10) -->
          <div class="bracket-round round-qf">
            <div class="bracket-round-header">Perempat Final</div>
            ${bracketSection(9, 10)}
          </div>

          <!-- SF left (pos 13) -->
          <div class="bracket-round round-sf">
            <div class="bracket-round-header">Semifinal</div>
            ${bracketSingle(13)}
          </div>

        </div>

        <!-- ====== CENTER: Final + 3rd ====== -->
        <div class="bracket-center">
          <div class="final-section">
            <div class="final-title">🏆 Grand Final</div>
            ${matchCard(15, 'is-final')}
          </div>
          <div class="third-section" style="margin-top:var(--sp-6);">
            <div class="third-title">🥉 Perebutan Juara 3</div>
            ${matchCard(16, 'is-3rd')}
          </div>
        </div>

        <!-- ====== RIGHT HALF: positions 14, 11-12, 5-8 (mirrored) ====== -->
        <div class="bracket-right">

          <!-- SF right (pos 14) -->
          <div class="bracket-round round-sf">
            <div class="bracket-round-header">Semifinal</div>
            ${bracketSingle(14)}
          </div>

          <!-- QF right (pos 11-12) -->
          <div class="bracket-round round-qf">
            <div class="bracket-round-header">Perempat Final</div>
            ${bracketSection(11, 12)}
          </div>

          <!-- R16 right (pos 5-8) -->
          <div class="bracket-round round-r16">
            <div class="bracket-round-header">16 Besar</div>
            ${bracketSection(5, 6)}
            ${bracketSection(7, 8)}
          </div>

        </div>
      </div>
    `;

    document.getElementById('bracketContent').innerHTML = html;

    // Champion display
    if (champ && final?.status === 'finished') {
      const champEl = document.getElementById('championDisplay');
      champEl.style.display = '';
      champEl.innerHTML = `
        <div class="champion-trophy">🏆</div>
        <div class="champion-label">JUARA INDARI CUP I 2026</div>
        <div class="champion-name">${esc(champ.name)}</div>
        ${third?.winner ? `<div style="margin-top:var(--sp-3);font-size:var(--fs-xs);color:var(--c-text-muted);">🥉 Juara 3: <strong style="color:var(--c-bronze);">${esc(third.winner.name)}</strong></div>` : ''}
      `;
    }

    // Update realtime indicator
    document.getElementById('rtDot').style.background = 'var(--c-primary)';
    document.getElementById('rtText').textContent = 'Real-time aktif';
  }

  /* --- Realtime --- */
  function setupRealtime() {
    Realtime.subscribe('bracket_matches', async (payload) => {
      matches = await BracketMatches.getAll();

      // Highlight the changed match with animation
      const changedPos = matches.find(m => m.id === payload?.new?.id)?.position;
      renderBracket();

      if (changedPos) {
        setTimeout(() => {
          const el = document.querySelector(`[data-pos="${changedPos}"]`);
          if (el) {
            el.querySelectorAll('.b-team').forEach(t => {
              if (!t.classList.contains('tbd')) t.classList.add('just-filled');
            });
          }
        }, 50);
      }
    });
  }

  function esc(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  init();
})();
