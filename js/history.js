/* ==========================================================
   js/history.js — Tournament History / Champions Gallery
   ========================================================== */

(async function () {
  let historyData = [];

  /* --- Init --- */
  async function init() {
    try {
      historyData = await History.getAll();
      render();
    } catch(err) {
      console.error(err);
      document.getElementById('historyContent').innerHTML =
        `<div class="empty-state"><p class="empty-icon">⚠️</p><p class="empty-text">Gagal memuat data sejarah.</p></div>`;
    }

    // Modal close handlers
    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('photoModal').addEventListener('click', e => {
      if (e.target === e.currentTarget) closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
    });
  }

  /* --- Render grid --- */
  function render() {
    const el = document.getElementById('historyContent');

    if (!historyData.length) {
      el.innerHTML = `
        <div class="empty-state">
          <p class="empty-icon">🏆</p>
          <p class="empty-text">Belum ada data sejarah juara.<br/>Data akan ditambahkan setelah turnamen selesai.</p>
        </div>
      `;
      return;
    }

    el.innerHTML = `<div class="history-grid">${historyData.map(h => historyCard(h)).join('')}</div>`;

    // Attach click handlers
    el.querySelectorAll('.history-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = parseInt(card.dataset.id);
        const h  = historyData.find(x => x.id === id);
        if (h) openModal(h);
      });
    });
  }

  /* --- Render single card --- */
  function historyCard(h) {
    const photoHtml = h.photo_url
      ? `<img src="${esc(h.photo_url)}" alt="Foto ${esc(h.edition)}" loading="lazy"/>`
      : `<div class="no-photo">⚽</div>`;

    const finalDateStr = h.final_date
      ? new Date(h.final_date).toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })
      : h.year;

    return `
      <div class="history-card" data-id="${h.id}" role="button" tabindex="0"
           aria-label="Lihat detail ${esc(h.edition)}"
           onkeydown="if(event.key==='Enter'||event.key===' ')this.click()">
        <div class="history-card-photo">
          ${photoHtml}
          <span class="history-edition-badge">${esc(h.edition)}</span>
        </div>
        <div class="history-card-body">
          <div class="history-champion">
            <span class="trophy-icon">🏆</span>
            <span class="champion-name">${h.champion_name ? esc(h.champion_name) : '—'}</span>
          </div>
          <div class="history-meta">
            <span>📅 ${finalDateStr}</span>
            ${h.runner_up_name    ? `<span>🥈 Runner-up: ${esc(h.runner_up_name)}</span>`    : ''}
            ${h.third_place_name  ? `<span>🥉 Juara 3: ${esc(h.third_place_name)}</span>`   : ''}
          </div>
        </div>
      </div>
    `;
  }

  /* --- Modal --- */
  function openModal(h) {
    const modal    = document.getElementById('photoModal');
    const body     = document.getElementById('modalBody');
    const titleEl  = document.getElementById('modalTitle');

    titleEl.textContent = h.edition;

    const photos = h.photos || [];
    const allPhotos = h.photo_url
      ? [{ photo_url: h.photo_url, caption: `Foto Utama ${h.edition}` }, ...photos]
      : photos;

    const finalDateStr = h.final_date
      ? new Date(h.final_date).toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })
      : String(h.year);

    body.innerHTML = `
      ${allPhotos.length > 0 ? `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:var(--sp-2);margin-bottom:var(--sp-5);">
          ${allPhotos.map(p => `
            <div style="border-radius:var(--r-md);overflow:hidden;aspect-ratio:4/3;background:var(--c-surface-2);">
              <img src="${esc(p.photo_url)}" alt="${esc(p.caption||'')}" loading="lazy"
                   style="width:100%;height:100%;object-fit:cover;"/>
            </div>
          `).join('')}
        </div>
      ` : `<div style="text-align:center;padding:var(--sp-8);font-size:2rem;color:var(--c-border-2);">📷</div>`}

      <div style="display:flex;flex-direction:column;gap:var(--sp-3);">
        <div style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3);background:var(--c-surface-2);border-radius:var(--r-md);">
          <span style="font-size:1.4rem;">🏆</span>
          <div>
            <div style="font-size:var(--fs-xs);color:var(--c-text-muted);">JUARA</div>
            <div style="font-weight:700;color:var(--c-accent);">${h.champion_name ? esc(h.champion_name) : '—'}</div>
          </div>
        </div>
        ${h.runner_up_name ? `
          <div style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3);background:var(--c-surface-2);border-radius:var(--r-md);">
            <span style="font-size:1.4rem;">🥈</span>
            <div>
              <div style="font-size:var(--fs-xs);color:var(--c-text-muted);">RUNNER-UP</div>
              <div style="font-weight:600;color:var(--c-silver);">${esc(h.runner_up_name)}</div>
            </div>
          </div>
        ` : ''}
        ${h.third_place_name ? `
          <div style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3);background:var(--c-surface-2);border-radius:var(--r-md);">
            <span style="font-size:1.4rem;">🥉</span>
            <div>
              <div style="font-size:var(--fs-xs);color:var(--c-text-muted);">JUARA 3</div>
              <div style="font-weight:600;color:var(--c-bronze);">${esc(h.third_place_name)}</div>
            </div>
          </div>
        ` : ''}
        <div style="padding:var(--sp-3);background:var(--c-surface-2);border-radius:var(--r-md);">
          <span style="font-size:var(--fs-xs);color:var(--c-text-muted);">📅 Tanggal Final:</span>
          <span style="margin-left:var(--sp-2);font-weight:600;">${finalDateStr}</span>
        </div>
        ${h.note ? `<div style="padding:var(--sp-3);background:var(--c-surface-2);border-radius:var(--r-md);font-size:var(--fs-sm);color:var(--c-text-muted);font-style:italic;">${esc(h.note)}</div>` : ''}
      </div>
    `;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    document.getElementById('photoModal').classList.remove('open');
    document.body.style.overflow = '';
  }

  function esc(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  init();
})();
