// Shows whether Founding Member registration is open and how many of the 20 places are left.
// Also shows [data-mentor-reg="open|closed"] blocks, for Mentor registration.
// Fills any element with [data-founding-left] (the number) and toggles [data-reg-mode="founding|open|closed"] blocks.
(() => {
  'use strict';
  const cfg = window.ROAR_CONFIG || {};
  const show = (mode, left) => {
    document.querySelectorAll('[data-founding-left]').forEach(el => { el.textContent = left; });
    document.querySelectorAll('[data-reg-mode]').forEach(el => { el.hidden = !el.dataset.regMode.split(' ').includes(mode); });
  };
  const showMentor = open => document.querySelectorAll('[data-mentor-reg]').forEach(el => { el.hidden = el.dataset.mentorReg !== (open ? 'open' : 'closed'); });
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && /[?&]offline\b/.test(location.search);
  if (local || !cfg.supabaseUrl || !cfg.supabaseAnonKey) return show('founding', 20);
  const call = fn => fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey, 'Content-Type': 'application/json' }, body: '{}' })
    .then(r => r.ok ? r.json() : Promise.reject(r.status));
  Promise.all([call('registration_mode'), call('founding_places_left')])
    .then(([mode, left]) => show(mode, left))
    .catch(() => {});   // the page's default text stays
  if (document.querySelector('[data-mentor-reg]')) call('mentor_registration_open').then(showMentor).catch(() => {});
})();
