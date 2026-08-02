/* ==========================================================
   js/admin/manage-teams.js — Team Name Editor
   ========================================================== */

(async function () {
  let pools    = [];
  let allTeams = [];
  let currentPool = null;

  async function init() {
    [pools, allTeams] = await Promise.all([Pools.getAll(), Teams.getAll()]);
    currentPool = pools[0];
    buildTabs();
    renderTeams();
  }

  function buildTabs() {
    const tabs = document.getElementById('teamPoolTabs');
    tabs.innerHTML = '';
    pools.forEach((pool, idx) => {
      const btn = document.createElement('button');
      btn.className = `tab-btn${idx === 0 ? ' active' : ''}`;
      btn.textContent = `Pool ${pool.name}`;
      btn.addEventListener('click', () => {
        currentPool = pool;
        tabs.querySelectorAll('.tab-btn').forEach((b,i) => b.classList.toggle('active', i===idx));
        renderTeams();
      });
      tabs.appendChild(btn);
    });
  }

  function renderTeams() {
    const teams = allTeams.filter(t => t.pool_id === currentPool?.id);
    const el    = document.getElementById('teamsList');

    el.innerHTML = `
      <div class="card" style="padding:0;overflow:hidden;">
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Nama Tim</th>
                <th>Pool</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${teams.map((t, i) => `
                <tr id="team-row-${t.id}">
                  <td style="color:var(--c-text-muted);">${i + 1}</td>
                  <td>
                    <input type="text" class="form-input team-name-input"
                           id="team-name-${t.id}"
                           value="${esc(t.name)}"
                           data-original="${esc(t.name)}"
                           style="max-width:220px;"
                           aria-label="Nama tim ${esc(t.name)}"/>
                  </td>
                  <td><span class="round-label round-qf">Pool ${currentPool?.name}</span></td>
                  <td>
                    <button class="btn btn-primary btn-sm save-team-btn" data-id="${t.id}">
                      💾 Simpan
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Handlers
    el.querySelectorAll('.save-team-btn').forEach(btn => {
      btn.addEventListener('click', () => handleSaveTeam(parseInt(btn.dataset.id)));
    });

    // Save on Enter key
    el.querySelectorAll('.team-name-input').forEach(input => {
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          const id = parseInt(input.id.replace('team-name-', ''));
          handleSaveTeam(id);
        }
      });
    });
  }

  async function handleSaveTeam(teamId) {
    const input    = document.getElementById(`team-name-${teamId}`);
    const newName  = input.value.trim();
    const original = input.dataset.original;

    if (!newName) { showToast('Nama tim tidak boleh kosong.', 'error'); return; }
    if (newName === original) { showToast('Nama tidak berubah.', 'success'); return; }

    const { error } = await Teams.update(teamId, newName);
    if (error) {
      showToast('Gagal menyimpan: ' + error.message, 'error');
    } else {
      input.dataset.original = newName;
      showToast(`Nama tim diperbarui menjadi "${newName}".`, 'success');
      // Update local cache
      const t = allTeams.find(x => x.id === teamId);
      if (t) t.name = newName;
    }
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
