// Member spotlight on the home page (schema PART 27: public_spotlight()). Hidden until a founder publishes one
// with the member's consent. Demo: reads the demo console store on this computer.
(() => {
  'use strict';
  const cfg = window.ROAR_CONFIG || {};
  const sec = document.getElementById('spotlight');
  if (!sec) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v || ''; };
  const month = m => { try { return new Date(m + (m.length === 7 ? '-01' : '')).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
  async function load() {
    if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
      const h = { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey, 'Content-Type': 'application/json' };
      const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/public_spotlight', { method: 'POST', headers: h, body: '{}' });
      if (!r.ok) return null;
      const s = await r.json();
      if (!s || !s.name) return null;
      if (s.avatar_path) {
        const sg = await (await fetch(cfg.supabaseUrl + '/storage/v1/object/sign/community', { method: 'POST', headers: h, body: JSON.stringify({ expiresIn: 6 * 3600, paths: [s.avatar_path] }) })).json().catch(() => null);
        const u = Array.isArray(sg) && sg[0] && sg[0].signedURL;
        if (u) s.url = cfg.supabaseUrl + '/storage/v1' + u;
      }
      return s;
    }
    if (window.ROAR_DEMO_OK) {
      const st = JSON.parse(localStorage.getItem('roar-council-demo-v3') || 'null');
      const s = st && (st.spotlights || []).filter(x => x.published && x.consent).sort((a, b) => String(b.month).localeCompare(String(a.month)))[0];
      return s || null;
    }
    return null;
  }
  load().then(s => {
    if (!s) return;
    set('spot-month', month(String(s.month || '')));
    set('spotlight-h', s.title); set('spot-name', s.name); set('spot-role', s.role_line); set('spot-story', s.story);
    const ph = document.getElementById('spot-photo');
    if (s.url) { const i = new Image(); i.alt = ''; i.src = s.url; ph.appendChild(i); }
    else ph.textContent = String(s.name).replace(/^Dr\.?\s+/i, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    sec.hidden = false;
  }).catch(() => { });
})();
