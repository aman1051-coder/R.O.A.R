// Mobile menu: opens with a short slide-in, and closes on a link, a tap anywhere else on the page, or Escape
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('nav');
if (toggle && nav) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const isOpen = () => nav.classList.contains('open') && !nav.classList.contains('closing');
  const openNav = () => {
    nav.classList.remove('closing');
    nav.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
  };
  const closeNav = () => {
    if (!isOpen()) return;
    toggle.setAttribute('aria-expanded', 'false');
    if (calm.matches || getComputedStyle(nav).animationName === 'none') { nav.classList.remove('open'); return; }
    nav.classList.add('closing');
    nav.addEventListener('animationend', () => { if (nav.classList.contains('closing')) nav.classList.remove('open', 'closing'); }, { once: true });
  };
  toggle.addEventListener('click', () => (isOpen() ? closeNav() : openNav()));
  nav.addEventListener('click', e => { if (e.target.closest('a')) closeNav(); });   // the menu is redrawn when someone signs in
  document.addEventListener('click', e => { if (isOpen() && !nav.contains(e.target) && !toggle.contains(e.target)) closeNav(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { closeNav(); toggle.focus(); } });
}

// "Become an Ambassador" button pre-ticks the ambassador box
document.querySelectorAll('[data-ambassador]').forEach(btn =>
  btn.addEventListener('click', () => { const box = document.getElementById('ambassador'); if (box) box.checked = true; })
);

// "Create an account" buttons open the portal on its sign-up tab
document.addEventListener('click', e => { if (e.target.closest('[data-signup]')) { try { sessionStorage.setItem('roar-signup', '1'); } catch (err) { } } });

// Current year in footer
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

// Invite links (membership.html?ref=CODE): remember who invited this visitor for their application
try {
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref && /^[A-Fa-f0-9]{8}$/.test(ref)) localStorage.setItem('roar-ref', JSON.stringify(ref.toUpperCase()));
} catch (e) { /* private mode */ }

// Page counts and error reports for the Founders' console (Site health). No cookies, nothing stored in the browser,
// no personal data: only the page address, and for errors the message and file. Off on your own computer.
(() => {
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const call = (fn, body) => {
    const c = window.ROAR_CONFIG || {};
    if (LOCAL || !c.supabaseUrl || !c.supabaseAnonKey) return;
    try {
      fetch(c.supabaseUrl + '/rest/v1/rpc/' + fn, { method: 'POST', keepalive: true,
        headers: { apikey: c.supabaseAnonKey, Authorization: 'Bearer ' + c.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
    } catch (e) { /* never break the page */ }
  };
  const path = () => {
    const base = (document.querySelector('script[src*="main.js"]') || {}).src || '';
    const root = base ? new URL('.', base).pathname : '/';
    let p = location.pathname.startsWith(root) ? '/' + location.pathname.slice(root.length) : location.pathname;
    return p.endsWith('/') ? p + 'index.html' : p;
  };
  window.addEventListener('load', () => call('count_view', { p_path: path() }));
  let sent = 0;
  const report = (message, source) => {
    if (sent >= 3 || !message) return;
    sent++;
    call('log_client_error', { p_path: path(), p_message: String(message).slice(0, 500), p_source: String(source || '').slice(0, 300), p_agent: navigator.userAgent.slice(0, 200) });
  };
  window.addEventListener('error', e => { if (e.message) report(e.message, (e.filename || '').replace(location.origin, '') + ':' + (e.lineno || '')); });
  window.addEventListener('unhandledrejection', e => report(e.reason && (e.reason.message || e.reason), 'promise'));
})();

// Forms that only calculate on the page never submit
document.addEventListener('submit', e => { if (e.target.matches('.calc-form')) e.preventDefault(); });
