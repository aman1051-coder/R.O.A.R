// Moved out of status.html so the Content Security Policy can forbid inline scripts
(() => {
  const c = window.ROAR_CONFIG || {};
  const h = { apikey: c.supabaseAnonKey, Authorization: 'Bearer ' + c.supabaseAnonKey };
  const checks = {
    site: () => fetch('favicon.svg?' + Date.now(), { cache: 'no-store' }),
    db: () => fetch(c.supabaseUrl + '/rest/v1/events?select=id&limit=1', { headers: h }),
    auth: () => fetch(c.supabaseUrl + '/auth/v1/health', { headers: h }),
    storage: () => fetch(c.supabaseUrl + '/storage/v1/bucket/academy', { headers: h }).then(r => (r.status < 500 ? { ok: true } : r)),
  };
  async function run() {
    document.getElementById('status-again').disabled = true;
    await Promise.all(Object.entries(checks).map(async ([k, f]) => {
      const li = document.querySelector('[data-check="' + k + '"]'), st = li.querySelector('.st');
      li.className = ''; st.textContent = 'Checking…';
      if (k !== 'site' && !c.supabaseUrl) { li.className = 'slow'; st.textContent = 'Not set up'; return; }
      const t0 = performance.now();
      try {
        const r = await Promise.race([f(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
        const ms = Math.round(performance.now() - t0);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        li.className = ms > 3000 ? 'slow' : 'ok'; st.textContent = (ms > 3000 ? 'Slow' : 'Working') + ' · ' + ms + ' ms';
      } catch (e) { li.className = 'bad'; st.textContent = e.message === 'timeout' ? 'Not responding' : 'Problem (' + e.message + ')'; }
    }));
    document.getElementById('status-time').textContent = 'Checked at ' + new Date().toLocaleTimeString('en-IN');
    document.getElementById('status-again').disabled = false;
  }
  document.getElementById('status-again').addEventListener('click', run);
  run();
})();
