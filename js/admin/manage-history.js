/* ==========================================================
   js/admin/manage-history.js — Tournament History Manager
   ========================================================== */

(async function () {
  let historyData = [];
  let editingId   = null;
  let photoFile   = null;

  /* --- Init --- */
  async function init() {
    historyData = await History.getAll();
    renderList();
    setupFormHandlers();
  }

  /* --- Render existing editions --- */
  function renderList() {
    const el = document.getElementById('historyAdminList');
    if (!historyData.length) {
      el.innerHTML = `<div class="empty-state"><p class="empty-icon">🏆</p><p class="empty-text">Belum ada data. Klik "+ Tambah Edisi" untuk mulai.</p></div>`;
      return;
    }

    el.innerHTML = `
      <div class="admin-table-wrapper">
        <table class="admin-table">
          <thead><tr><th>Edisi</th><th>Tahun</th><th>Juara</th><th>Foto</th><th>Aksi</th></tr></thead>
          <tbody>
            ${historyData.map(h => `
              <tr>
                <td style="font-weight:700;">${esc(h.edition)}</td>
                <td>${h.year}</td>
                <td>${h.champion_name ? `🏆 ${esc(h.champion_name)}` : '<em style="color:var(--c-text-dim);">—</em>'}</td>
                <td>${h.photo_url ? `<img src="${esc(h.photo_url)}" style="width:40px;height:40px;object-fit:cover;border-radius:var(--r-sm);" alt="Foto"/>` : '—'}</td>
                <td style="display:flex;gap:var(--sp-2);">
                  <button class="btn btn-ghost btn-sm edit-btn" data-id="${h.id}">✏️ Edit</button>
                  <button class="btn btn-danger btn-sm delete-btn" data-id="${h.id}">🗑</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    el.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', () => openEditForm(parseInt(btn.dataset.id)));
    });
    el.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', () => handleDelete(parseInt(btn.dataset.id)));
    });
  }

  /* --- Form handlers --- */
  function setupFormHandlers() {
    document.getElementById('btnAddEdition').addEventListener('click', () => openAddForm());
    document.getElementById('btnCancelForm').addEventListener('click', () => hideForm());
    document.getElementById('btnSaveEdition').addEventListener('click', handleSave);

    // Photo file preview
    const fileInput = document.getElementById('fPhoto');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast('Foto melebihi 5MB.', 'error');
        fileInput.value = '';
        return;
      }
      photoFile = file;
      const url = URL.createObjectURL(file);
      document.getElementById('photoPreview').style.display = '';
      document.getElementById('photoPreviewImg').src = url;
    });

    // Drag highlight
    const area = document.getElementById('photoUploadArea');
    area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('dragover'); });
    area.addEventListener('dragleave', () => area.classList.remove('dragover'));
    area.addEventListener('drop', e => {
      e.preventDefault();
      area.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) {
        photoFile = file;
        const url = URL.createObjectURL(file);
        document.getElementById('photoPreview').style.display = '';
        document.getElementById('photoPreviewImg').src = url;
      }
    });
  }

  function openAddForm() {
    editingId = null;
    photoFile = null;
    clearForm();
    document.getElementById('formTitle').textContent = 'Tambah Edisi Baru';
    document.getElementById('editionForm').style.display = '';
    document.getElementById('editionForm').scrollIntoView({ behavior: 'smooth' });
  }

  function openEditForm(id) {
    const h = historyData.find(x => x.id === id);
    if (!h) return;
    editingId = id;
    photoFile = null;

    document.getElementById('fEdition').value     = h.edition || '';
    document.getElementById('fYear').value         = h.year || '';
    document.getElementById('fFinalDate').value    = h.final_date || '';
    document.getElementById('fChampion').value     = h.champion_name || '';
    document.getElementById('fRunnerUp').value     = h.runner_up_name || '';
    document.getElementById('fThirdPlace').value   = h.third_place_name || '';
    document.getElementById('fNote').value         = h.note || '';

    if (h.photo_url) {
      document.getElementById('photoPreview').style.display = '';
      document.getElementById('photoPreviewImg').src = h.photo_url;
    } else {
      document.getElementById('photoPreview').style.display = 'none';
    }

    document.getElementById('formTitle').textContent = `Edit: ${h.edition}`;
    document.getElementById('editionForm').style.display = '';
    document.getElementById('editionForm').scrollIntoView({ behavior: 'smooth' });
  }

  function hideForm() {
    document.getElementById('editionForm').style.display = 'none';
    clearForm();
    editingId = null;
    photoFile = null;
  }

  function clearForm() {
    ['fEdition','fYear','fFinalDate','fChampion','fRunnerUp','fThirdPlace','fNote'].forEach(id => {
      document.getElementById(id).value = '';
    });
    document.getElementById('fPhoto').value = '';
    document.getElementById('photoPreview').style.display = 'none';
    document.getElementById('formProgress').style.display = 'none';
  }

  async function handleSave() {
    const edition   = document.getElementById('fEdition').value.trim();
    const year      = parseInt(document.getElementById('fYear').value);
    const finalDate = document.getElementById('fFinalDate').value || null;
    const champion  = document.getElementById('fChampion').value.trim() || null;
    const runnerUp  = document.getElementById('fRunnerUp').value.trim() || null;
    const third     = document.getElementById('fThirdPlace').value.trim() || null;
    const note      = document.getElementById('fNote').value.trim() || null;

    if (!edition || !year) {
      showToast('Nama edisi dan tahun wajib diisi.', 'error'); return;
    }

    const btn = document.getElementById('btnSaveEdition');
    const progress = document.getElementById('formProgress');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    try {
      let photoUrl = editingId ? (historyData.find(h=>h.id===editingId)?.photo_url || null) : null;

      // Upload foto jika ada
      if (photoFile) {
        progress.style.display = '';
        progress.textContent = 'Mengupload foto...';
        photoUrl = await History.uploadPhoto(photoFile);
      }

      const payload = {
        edition,
        year,
        final_date:       finalDate,
        champion_name:    champion,
        runner_up_name:   runnerUp,
        third_place_name: third,
        photo_url:        photoUrl,
        note,
      };

      if (editingId) {
        await History.update(editingId, payload);
        showToast('Data edisi berhasil diperbarui!', 'success');
      } else {
        await History.create(payload);
        showToast('Edisi baru berhasil ditambahkan!', 'success');
      }

      historyData = await History.getAll();
      renderList();
      hideForm();
    } catch(err) {
      showToast('Gagal menyimpan: ' + (err.message || err), 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '💾 Simpan Edisi';
    }
  }

  async function handleDelete(id) {
    const h = historyData.find(x => x.id === id);
    if (!h) return;
    if (!confirm(`Hapus "${h.edition}"? Data dan foto akan dihapus permanen.`)) return;

    const { error } = await History.delete(id);
    if (error) {
      showToast('Gagal hapus: ' + error.message, 'error');
    } else {
      showToast('Edisi dihapus.', 'success');
      historyData = await History.getAll();
      renderList();
    }
  }

  /* --- Helpers --- */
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
