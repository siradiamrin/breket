/* ==========================================================
   js/admin/manage-settings.js — Tournament Settings
   ========================================================== */

(async function () {
  let currentSettings = null;
  let logoFile = null;

  /* --- Init --- */
  async function init() {
    currentSettings = await Settings.get();
    renderCurrent();
    setupHandlers();
  }

  /* --- Render current settings --- */
  function renderCurrent() {
    const s = currentSettings;
    if (!s) return;

    document.getElementById('settingName').value = s.tournament_name || '';
    document.getElementById('currentName').textContent = s.tournament_name || '—';

    const logoEl = document.getElementById('currentLogo');
    if (s.logo_url) {
      logoEl.innerHTML = `<img src="${esc(s.logo_url)}" alt="Logo" style="width:64px;height:64px;object-fit:contain;border-radius:var(--r-md);" />`;
    } else {
      // Default SVG
      logoEl.innerHTML = `
        <svg width="48" height="48" viewBox="0 0 56 56" fill="none">
          <circle cx="28" cy="28" r="27" stroke="#2ecc71" stroke-width="2"/>
          <circle cx="28" cy="28" r="14" fill="#2ecc71"/>
          <path d="M28 14 L31 20 L28 26 L25 20 Z" fill="#071a0f"/>
          <path d="M14 28 L20 31 L26 28 L20 25 Z" fill="#071a0f"/>
          <path d="M42 28 L36 31 L30 28 L36 25 Z" fill="#071a0f"/>
          <path d="M28 42 L25 36 L28 30 L31 36 Z" fill="#071a0f"/>
        </svg>
      `;
    }
  }

  /* --- Form handlers --- */
  function setupHandlers() {
    // File preview
    const fileInput = document.getElementById('logoFile');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        showToast('File melebihi 2MB.', 'error');
        fileInput.value = '';
        return;
      }
      logoFile = file;
      const url = URL.createObjectURL(file);
      document.getElementById('logoPreviewWrap').style.display = '';
      document.getElementById('logoPreviewImg').src = url;
    });

    // Save
    document.getElementById('btnSaveSettings').addEventListener('click', handleSave);

    // Reset logo
    document.getElementById('btnResetLogo').addEventListener('click', handleResetLogo);
  }

  async function handleSave() {
    const name = document.getElementById('settingName').value.trim();
    if (!name) { showToast('Nama turnamen tidak boleh kosong.', 'error'); return; }

    const btn = document.getElementById('btnSaveSettings');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    try {
      let logoUrl = currentSettings?.logo_url || null;

      // Upload logo jika ada file baru
      if (logoFile) {
        logoUrl = await Settings.uploadLogo(logoFile);
      }

      const { error } = await Settings.update({
        tournament_name: name,
        logo_url: logoUrl,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;

      showToast('Pengaturan berhasil disimpan!', 'success');
      currentSettings = { ...currentSettings, tournament_name: name, logo_url: logoUrl };
      logoFile = null;
      renderCurrent();
    } catch(err) {
      showToast('Gagal menyimpan: ' + (err.message || err), 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '💾 Simpan Pengaturan';
    }
  }

  async function handleResetLogo() {
    if (!confirm('Hapus logo custom dan kembali ke logo default (SVG)?')) return;

    const { error } = await Settings.update({ logo_url: null });
    if (error) {
      showToast('Gagal hapus logo: ' + error.message, 'error');
    } else {
      showToast('Logo direset ke default.', 'success');
      currentSettings = { ...currentSettings, logo_url: null };
      document.getElementById('logoPreviewWrap').style.display = 'none';
      document.getElementById('logoFile').value = '';
      logoFile = null;
      renderCurrent();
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
