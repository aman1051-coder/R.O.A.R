// Moved out of certificate.html so the Content Security Policy can forbid inline scripts
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = v => v ? new Date(String(v).length === 10 ? v + 'T00:00:00+05:30' : v).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';
  const box = document.getElementById('result'), input = document.getElementById('no');
  const isMembership = no => /^ROAR-M\d+-[0-9A-F]{6}$/.test(no);
  const CAT = { resident: 'Ordinary Member (Resident)', young_ro: 'Ordinary Member (Young Radiation Oncologist)', senior: 'Senior Member', honorary: 'Honorary Member', mentor: 'Mentor' };
  async function lookup(no) {
    const cfg = window.ROAR_CONFIG || {};
    const R = window.ROAR_RULES;
    if (isMembership(no)) {
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
        const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/verify_membership', { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_no: no }) });
        const v = r.ok ? await r.json() : null;
        return v ? { ...v, type: 'membership' } : null;
      }
      const s = JSON.parse(localStorage.getItem('roar-council-demo-v3') || 'null') || {};
      const m = (s.members || []).find(x => ['approved', 'lapsed'].includes(x.status) && R && R.demoCertificateNo(x) === no);
      return m ? { type: 'membership', certificate_no: no, name: m.full_name, member_no: m.member_no, category: CAT[m.category] || 'Member', founding: m.plan === 'founding',
        life: ['lifetime', 'founding', 'mentor'].includes(m.plan), since: m.approved_at || m.created_at, paid_until: m.paid_until, status: m.status, current: m.status === 'approved' && R.isCurrent(m) } : null;
    }
    if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
      const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/verify_certificate', { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_no: no }) });
      return r.ok ? r.json() : null;
    }
    const s = JSON.parse(localStorage.getItem('roar-council-demo-v3') || 'null') || {};
    const a = (s.attendance || []).find(x => x.certificate_no === no.toUpperCase());
    const e = a && (s.events || []).find(x => x.id === a.event_id);
    return a && e ? { certificate_no: a.certificate_no, name: a.name_on_certificate, event: e.title, kind: e.kind, starts_on: e.starts_on, ends_on: e.ends_on, format: e.format, cme_hours: e.cme_hours, issued: a.created_at } : null;
  }
  async function show(no) {
    no = String(no || '').trim().toUpperCase();
    if (!no) { box.innerHTML = ''; return; }
    box.innerHTML = '<p class="muted">Checking…</p>';
    let c = null;
    try { c = await lookup(no); } catch (e) { }
    if (!c) { box.innerHTML = `<div class="verdict bad">No ROAR certificate has the number ${esc(no)}. Check the number and try again.</div>`; return; }
    if (c.type === 'membership') return showMembership(c);
    const range = c.ends_on && c.ends_on !== c.starts_on ? `${fmt(c.starts_on)} – ${fmt(c.ends_on)}` : fmt(c.starts_on);
    const logo = (document.querySelector('.site-footer .brand-full') || {}).innerHTML || '<b>ROAR</b>';
    box.innerHTML = `<div class="verdict ok">✓ Genuine. This certificate was issued by ROAR on ${fmt(c.issued)}.</div>
      <article class="cert" aria-label="Certificate of attendance">
        <div class="cert-logo">${logo}</div>
        <div class="cert-body">
          <div class="cert-kicker">Certificate of attendance</div>
          <p class="cert-text">This is to certify that</p>
          <div class="cert-name">${esc(c.name)}</div>
          <p class="cert-text">attended the ROAR ${esc(String(c.kind || 'session').toLowerCase())}</p>
          <p class="cert-event">${esc(c.event)}</p>
          <p class="cert-text">${range}${c.format ? ' · ' + esc(c.format) : ''}${c.cme_hours ? ` · ${esc(c.cme_hours)} CME hour${+c.cme_hours === 1 ? '' : 's'}` : ''}</p>
        </div>
        <div class="cert-foot">
          <div class="cert-sign">Founders' Council<br>Rising Oncologists' Alliance in Radiation Oncology</div>
          <div class="cert-no">Certificate <b>${esc(c.certificate_no)}</b><br>Check at ${esc(location.host + location.pathname)}</div>
        </div>
      </article>
      <div class="cert-actions"><button class="btn btn-primary" data-print>Print or save as PDF</button><button class="btn btn-glass" id="copy">Copy link</button></div>`;
    document.getElementById('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); document.getElementById('copy').textContent = 'Link copied'; } catch (e) { } });
  }
  function showMembership(c) {
    const logo = (document.querySelector('.site-footer .brand-full') || {}).innerHTML || '<b>ROAR</b>';
    const verdict = c.current
      ? `<div class="verdict ok">✓ Genuine. ${esc(c.name)} is a current member of ROAR.</div>`
      : `<div class="verdict warn">This certificate is genuine, but the membership is not current${c.status === 'lapsed' ? ' (it has lapsed)' : ''}.</div>`;
    box.innerHTML = `${verdict}
      <article class="cert" aria-label="Certificate of membership">
        <div class="cert-logo">${logo}</div>
        <div class="cert-body">
          <div class="cert-kicker">Certificate of membership</div>
          <p class="cert-text">This is to certify that</p>
          <div class="cert-name">${esc(c.name)}</div>
          <p class="cert-text">is a member of the</p>
          <p class="cert-event">Rising Oncologists' Alliance in Radiation Oncology</p>
          <p class="cert-text">${esc(c.category)}${c.founding ? ' · Founding Member' : ''}</p>
          <p class="cert-text">Member ${esc(c.member_no)} · member since ${fmt(c.since)} · ${c.life ? 'life membership' : c.paid_until ? 'valid until ' + fmt(c.paid_until) : 'annual membership'}</p>
        </div>
        <div class="cert-foot">
          <div class="cert-sign">Founders' Council<br>Rising Oncologists' Alliance in Radiation Oncology</div>
          <div class="cert-no">Certificate <b>${esc(c.certificate_no)}</b><br>Check at ${esc(location.host + location.pathname)}</div>
        </div>
      </article>
      <div class="cert-actions"><button class="btn btn-primary" data-print>Print or save as PDF</button><button class="btn btn-glass" id="copy">Copy link</button></div>`;
    document.getElementById('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); document.getElementById('copy').textContent = 'Link copied'; } catch (e) { } });
  }
  document.getElementById('verify').addEventListener('submit', e => {
    e.preventDefault();
    const no = input.value.trim().toUpperCase();
    history.replaceState(null, '', '?no=' + encodeURIComponent(no) + (/[?&]offline\b/.test(location.search) ? '&offline' : ''));
    show(no);
  });
  const start = () => { const no = new URLSearchParams(location.search).get('no'); if (no) { input.value = no; show(no); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
document.addEventListener('click', e => { if (e.target.closest('[data-print]')) window.print(); });
