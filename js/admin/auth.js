/* ==========================================================
   js/admin/auth.js — Auth Guard for Admin Pages
   Include this FIRST on every admin page
   ========================================================== */

(async function () {
  const PUBLIC_PAGE = '../admin/login.html';

  /* Check current session */
  const { data: { session } } = await Auth.getSession();

  if (!session) {
    // Not logged in → redirect to login
    window.location.replace(PUBLIC_PAGE);
    // Throw to stop further JS execution on this page
    throw new Error('Unauthenticated: redirecting to login');
  }

  /* Listen for sign-out events */
  Auth.onStateChange((event, _session) => {
    if (event === 'SIGNED_OUT' || !_session) {
      window.location.replace(PUBLIC_PAGE);
    }
  });

  /* Expose logout helper */
  window.adminLogout = async function () {
    await Auth.signOut();
    window.location.replace(PUBLIC_PAGE);
  };

  /* Show logged-in user email in any element with id="adminEmail" */
  const emailEl = document.getElementById('adminEmail');
  if (emailEl) emailEl.textContent = session.user?.email || 'Admin';
})();
