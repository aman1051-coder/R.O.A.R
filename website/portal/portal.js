// Libraries are served from ROAR's own site (website/vendor), not a third-party CDN
const ROAR_VENDOR_portal_portal_js = new URL('../vendor/', (document.currentScript && document.currentScript.src) || location.href).href;
// ROAR member portal: sign-up, membership application, dashboard and secret-ballot voting.
// Live mode uses Supabase (see supabase/schema.sql, PART 3). Demo mode keeps everything in this
// browser and shares its data with the Founders' console demo, so you can test both sides.
(() => {
  'use strict';
  const cfg = window.ROAR_CONFIG || {};
  const LIVE = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const R = window.ROAR_RULES;
  const DEMO_KEY = 'roar-council-demo-v3';
  const DEMO_USER = 'roar-portal-demo-user';
  const DRAFT_KEY = 'roar-portal-draft';
  const root = document.getElementById('portal-root');

  const $ = s => root.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = v => v ? new Date(String(v).length === 10 ? v + 'T00:00:00+05:30' : v).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '—';
  const fmtTime = v => v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '—';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };
  function toast(msg, err) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), err ? 6000 : 2600);
  }
  const LOST = /failed to fetch|networkerror|load failed|network request failed/i;   // each browser's words for "no connection"
  const words = e => e && e.message ? (LOST.test(e.message) ? 'No connection. Check your internet and try again.' : e.message) : 'Something went wrong';
  const fail = e => { console.error(e); toast(words(e), true); };
  // For the parts a page can do without: the page is drawn, and one line says that something is missing
  let told = 0;
  const missing = () => { if (Date.now() - told > 15e3) { told = Date.now(); toast('Part of this page could not be loaded. Check your connection.', true); } };
  const soft = (p, none) => Promise.resolve(p).catch(e => { console.warn(e); missing(); return none(); });

  // ===================================================================
  // Data layer
  // ===================================================================
  const initialHash = location.hash;
  const sb = LIVE && window.supabase ? window.ROAR_CLIENT() : null;
  const Demo = {
    s: null,
    load() {
      this.s = store.get(DEMO_KEY);
      if (!this.s) { this.s = JSON.parse(JSON.stringify(window.ROAR_DEMO_SEED)); this.save(); }
      ['members', 'elections', 'ballot_receipts', 'ballot_votes', 'settings'].forEach(t => { this.s[t] = this.s[t] || []; });
    },
    save() { store.set(DEMO_KEY, this.s); },
    user() { return store.get(DEMO_USER); },
  };
  if (!LIVE && window.ROAR_DEMO_OK) Demo.load();   // demo data only in demo mode, never for public visitors
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + Math.random().toString(16).slice(2));

  const API = {
    async session() {
      if (!LIVE) return window.ROAR_DEMO_OK ? Demo.user() : null;
      const { data } = await sb.auth.getSession();
      return data.session ? { email: data.session.user.email.toLowerCase(), id: data.session.user.id, tourSeen: !!(data.session.user.user_metadata || {}).tour_seen, startHidden: !!(data.session.user.user_metadata || {}).start_hidden, join: (data.session.user.user_metadata || {}).join || null } : null;
    },
    async signUp(name, email, password, join) {
      const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname, data: { full_name: name, ...(join ? { join } : {}) } } });
      if (error) throw error;
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async reset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw error;
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
    },
    async signOut() {
      if (LIVE) await sb.auth.signOut(); else { store.del(DEMO_USER); store.del('roar-council-demo-user'); }
      store.del('roar-me');
      try { if (window.caches) await caches.delete('roar-files-v2'); } catch (e) { }   // study files and photos kept on this device
      if (window.ROAR_ACCOUNT) window.ROAR_ACCOUNT.refresh();
    },
    async founderStatus(username) {
      const { data, error } = await sb.rpc('founder_login_status', { p_username: username });
      if (error) throw error;
      return data;
    },
    async founderFirstLogin(username, password, code) {
      const { data, error } = await sb.rpc('founder_first_login', { p_username: username, p_password: password, p_code: code });
      if (error) throw error;
      if (data !== 'ok') throw new Error(data || 'Something went wrong. Try again.');
    },

    async membershipOpen() {
      if (!LIVE) { const s = Demo.s.settings.find(x => x.key === 'membership_open'); return s ? !!s.value : true; }
      const { data } = await sb.from('settings').select('value').eq('key', 'membership_open').maybeSingle();
      return !!(data && data.value === true);
    },
    // 'open' (everyone), 'founding' (Founding Members only, while places last) or 'closed'
    async regMode() {
      if (!LIVE) {
        const on = k => { const s = Demo.s.settings.find(x => x.key === k); return !!(s && s.value); };
        if (on('membership_open')) return 'open';
        return on('founding_open') && (await API.foundingLeft()) > 0 ? 'founding' : 'closed';
      }
      const { data, error } = await sb.rpc('registration_mode');
      if (error) throw error;
      return data || 'closed';
    },
    // Senior radiation oncologists register as Mentors; opened and closed separately
    async mentorOpen() {
      if (!LIVE) { const s = Demo.s.settings.find(x => x.key === 'mentor_open'); return s ? !!s.value : true; }
      const { data, error } = await sb.rpc('mentor_registration_open');
      if (error) throw error;
      return !!data;
    },
    async me(sess) {
      if (!LIVE) {
        let m = Demo.s.members.find(x => x.email === sess.email) || null;
        const f = !m && (Demo.s.founders || []).find(x => x.email === sess.email);
        if (f) {   // as on the live database: every Founders' Council member is an approved founding member
          const n = Demo.s.members.filter(x => x.member_no).length + 1;
          m = { id: uid(), user_id: 'demo:' + sess.email, email: sess.email, full_name: f.name, applying_as: 'post_pg', plan: 'founding', status: 'approved', category: null,
            member_no: 'ROAR-' + String(n).padStart(4, '0'), approved_at: new Date().toISOString(), created_at: new Date().toISOString(), paid_until: null, notes: `Founders' Council member (${f.founder_id || ''})` };
          Demo.s.members.push(m); Demo.save();
        }
        return m;
      }
      const { data, error } = await sb.from('members').select('*').eq('user_id', sess.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async create(row, sess) {
      if (!LIVE) {
        const r = { ...row, id: uid(), user_id: 'demo:' + sess.email, email: sess.email, created_at: new Date().toISOString(), status: 'submitted', category: null, member_no: null, approved_at: null, paid_until: null, payment_ref: null, fee_deferred: false, clock_pause_months: 0 };
        if (r.applying_as === 'mentor') {
          if (!(await API.mentorOpen())) throw new Error('Mentor registration is not open right now');
          if (!R.mentorEligible(r.pg_completion)) throw new Error('Mentor registration is for radiation oncologists who completed PG at least 6 years ago');
          r.plan = 'mentor'; Demo.s.members.push(r); Demo.save(); return r;
        }
        const mode = await API.regMode();   // mirrors the database rule
        if (mode === 'closed') throw new Error('Membership registration is not open yet');
        if (mode === 'founding') r.plan = 'founding';
        else if (r.plan === 'founding' && (await API.foundingLeft()) <= 0) r.plan = 'lifetime';
        Demo.s.members.push(r); Demo.save(); return r;
      }
      const { data, error } = await sb.from('members').insert(row).select().single();
      if (error) throw error;
      return data;
    },
    async payReceipts(m) {
      if (!LIVE) {
        // Demo: one receipt for the payment the Treasurer recorded
        if (!m.payment_ref || m.fee_deferred) return [];
        return [{ receipt_no: 'ROAR-R-' + (m.approved_at || m.created_at).slice(0, 4) + '-0001', name: m.full_name, member_no: m.member_no, plan: m.plan,
          amount_inr: R.feeFor(m), period_until: m.plan === 'annual' ? m.paid_until : null, payment_ref: m.payment_ref, issued_at: m.approved_at || m.created_at }];
      }
      const { data, error } = await sb.from('receipts').select('*').order('issued_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    async referrals(sess) {
      if (!LIVE) {
        let h = 0; for (const c of String(sess.email)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
        const code = h.toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
        const mine = Demo.s.members.filter(x => x.referred_by === code);
        return { code, applied: mine.length, approved: mine.filter(x => x.status === 'approved').length };
      }
      const { data, error } = await sb.rpc('my_referrals');
      if (error) throw error;
      return data;
    },
    async certificateNo(m) {
      if (!LIVE) return R.demoCertificateNo(m);
      const { data, error } = await sb.rpc('my_membership_certificate');
      if (error) throw error;
      return data;
    },
    async update(m, patch) {
      if (!LIVE) { Object.assign(Demo.s.members.find(x => x.id === m.id), patch); Demo.save(); return; }
      const { error } = await sb.from('members').update(patch).eq('id', m.id);
      if (error) throw error;
    },
    async upload(kind, file, sess) {
      const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!LIVE) return `demo/${kind}-${file.name}`;
      const path = `${sess.id}/${kind}-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from('member-docs').upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      return path;
    },
    async foundingLeft() {
      if (!LIVE) {   // the Founders' Council doesn't use a place
        const fc = new Set((Demo.s.founders || []).map(f => f.email));
        return Math.max(0, R.FOUNDING_LIMIT - Demo.s.members.filter(m => m.plan === 'founding' && m.status !== 'rejected' && !fc.has(m.email)).length);
      }
      const { data } = await sb.rpc('founding_places_left');
      return data ?? 0;
    },
    async amFounder(sess) {
      if (!LIVE) return (Demo.s.founders || []).some(f => f.email === sess.email);
      const { data, error } = await sb.rpc('am_i_founder');
      if (error) throw error;   // a lost connection must not look like "not a founder"
      return !!data;
    },
    async ballots() {
      if (!LIVE) return Demo.s.elections.filter(e => e.status !== 'draft');
      const { data, error } = await sb.from('elections').select('*').neq('status', 'draft').order('opens_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    async myReceipts(m) {
      if (!LIVE) return new Set(Demo.s.ballot_receipts.filter(r => r.member_id === m.id).map(r => r.election_id));
      const { data } = await sb.from('ballot_receipts').select('election_id').eq('member_id', m.id);
      return new Set((data || []).map(r => r.election_id));
    },
    async cast(e, choice, m, isFounder) {
      if (!LIVE) {
        const now = new Date().toISOString();
        if (e.status !== 'open' || now < e.opens_at || now > e.closes_at) throw new Error('This ballot is not open');
        if (!R.canVote(m, e, { isFounder }).ok) throw new Error('You are not on the electoral roll for this ballot');
        if (Demo.s.ballot_receipts.some(r => r.election_id === e.id && r.member_id === m.id)) throw new Error('You have already voted in this ballot');
        Demo.s.ballot_receipts.push({ election_id: e.id, member_id: m.id });
        Demo.s.ballot_votes.push({ id: uid(), election_id: e.id, choice });
        Demo.save(); return;
      }
      const { error } = await sb.rpc('cast_ballot', { p_election: e.id, p_choice: choice });
      if (error) throw error;
    },
    // Members' area: content (members-only items included once signed in) and career help requests
    async content(table) {
      if (!LIVE) return (Demo.s[table] || []).filter(r => r.published);
      const { data, error } = await sb.from(table).select('*').eq('published', true);
      if (error) throw error;
      return data || [];
    },
    async myRequests(sess) {
      if (!LIVE) return (Demo.s.support_requests || []).filter(r => r.email === sess.email).sort((a, b) => b.created_at.localeCompare(a.created_at));
      const { data, error } = await sb.from('support_requests').select('*').eq('user_id', sess.id).order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    async askForHelp(row, sess) {
      if (!LIVE) {
        Demo.s.support_requests = Demo.s.support_requests || [];
        Demo.s.support_requests.push({ ...row, id: uid(), created_at: new Date().toISOString(), user_id: 'demo:' + sess.email, email: sess.email, status: 'new', assigned_to: null, notes: null });
        Demo.save(); return;
      }
      const { error } = await sb.from('support_requests').insert(row);
      if (error) throw error;
    },
    async results(e) {
      if (!LIVE) {
        const out = {};
        Demo.s.ballot_votes.filter(v => v.election_id === e.id).forEach(v => { out[v.choice] = (out[v.choice] || 0) + 1; });
        return { voted: Demo.s.ballot_receipts.filter(r => r.election_id === e.id).length, results: out };
      }
      const { data } = await sb.rpc('election_stats', { p_election: e.id });
      return data && data[0] ? data[0] : null;
    },
  };

  // ===================================================================
  // Router
  // ===================================================================
  let sess = null, member = null, isFounder = false, full = false;

  // My ROAR: the tabs of the members' area. Home, Learning, Mentorship and Settings live in hub.js,
  // Community in community.js; Membership (application, card, ballots), Careers and Welfare are here.
  const TABS = [['home', 'Home'], ['academy', 'Academy'], ['membership', 'Membership'], ['community', 'Community'], ['learning', 'Learning'], ['careers', 'Careers'],
    ['mentorship', 'Mentorship'], ['welfare', 'Welfare'], ['settings', 'Settings'], ['you', 'You']];
  const ALIAS = { education: 'learning', '': 'home' };   // older links
  const route = () => location.hash.replace('#', '').split('/');
  const currentTab = () => { let t = route()[0]; t = ALIAS[t] !== undefined ? ALIAS[t] : t; return TABS.some(x => x[0] === t) ? t : 'home'; };
  const FOUNDER_DOMAIN = '@' + (cfg.founderLoginDomain || 'founders.roar.invalid');
  const shownName = s => s.email.endsWith(FOUNDER_DOMAIN) ? s.email.slice(0, -FOUNDER_DOMAIN.length) : s.email;
  // Back and forward: remember how far down each page was, so going back returns to the same place (not to the top).
  // Every page opened gets a number in the browser's history; opened again with that number, it was reached by going back.
  const Trail = {
    list: [], at: -1, back: false,
    load() { try { const s = JSON.parse(sessionStorage.getItem('roar-trail') || 'null'); if (s) Object.assign(this, s); } catch (e) { } },
    save() { try { sessionStorage.setItem('roar-trail', JSON.stringify({ list: this.list, at: this.at })); } catch (e) { } },
    stamp() {
      const n = history.state && history.state.roar;
      if (Number.isInteger(n) && this.list[n] && this.list[n].h === (location.hash || '#home')) { this.back = n !== this.at || !this.started; this.at = n; }   // a reload counts as going back: same place
      else { this.back = false; this.at++; this.list.length = this.at; }
      this.list[this.at] = { ...(this.back ? this.list[this.at] : {}), h: location.hash || '#home' };
      this.started = true;
      history.replaceState({ ...(history.state || {}), roar: this.at }, '');
      this.save();
      return this.back ? this.list[this.at].y || 0 : null;
    },
    // The address changes, the page stays: another tab of the page that is open
    swap(hash) { this.list[this.at] = { h: hash, y: 0 }; history.replaceState(history.state, '', hash); this.save(); },
    // Follow a "back" link: step back to that page if it was opened from there, otherwise open it
    go(hash) {
      for (let i = this.at - 1; i >= Math.max(0, this.at - 60); i--) if (this.list[i] && this.list[i].h === hash) { history.go(i - this.at); return; }
      location.hash = hash;
    },
  };
  Trail.load();
  if (!(history.state && Number.isInteger(history.state.roar))) { Trail.list = []; Trail.at = -1; }   // opened afresh from outside
  history.scrollRestoration = 'manual';
  let scrollT = null;
  addEventListener('scroll', () => { if (scrollT) return; scrollT = setTimeout(() => { scrollT = null; const p = Trail.list[Trail.at]; if (p && p.h === (location.hash || '#home') && !Trail.busy) { p.y = scrollY; Trail.save(); } }, 150); }, { passive: true });
  document.addEventListener('click', () => { const p = Trail.list[Trail.at]; if (p && !Trail.busy) { p.y = scrollY; Trail.save(); } }, true);   // the exact place, at the moment a link is followed
  const known = () => { const t = route()[0]; if (t && !t.includes('=') && ALIAS[t] === undefined && !TABS.some(x => x[0] === t)) history.replaceState(history.state, '', '#home'); };   // an address that leads nowhere opens Home
  async function openPage() {
    known();
    const y = Trail.stamp();
    Trail.busy = true;
    const jump = top => window.scrollTo({ top, behavior: 'instant' });
    if (y === null) jump(0);
    if (full && window.ROAR_PHONE) window.ROAR_PHONE.leaving(portalCtx);
    const was = root.firstElementChild, dim = setTimeout(() => { if (root.firstElementChild === was && !root.querySelector('.dm')) root.classList.add('is-waiting'); }, 350);
    const drawn = await render(true);
    clearTimeout(dim); root.classList.remove('is-waiting');
    if (!drawn) return;   // another page was asked for meanwhile
    if (y !== null) jump(y);
    setTimeout(() => { Trail.busy = false; }, 200);
  }
  window.addEventListener('hashchange', () => { if (sess) openPage(); });
  document.addEventListener('roar:phone', () => { if (sess && full) render(); });   // turned to a phone's width, or back: the page is drawn again
  // Everyone lands on the My ROAR home page after signing in
  // (a founder who opened a console link first goes back to it; the console itself never shows a sign-in page)
  async function afterSignIn() {
    let next = null;
    try { next = sessionStorage.getItem('roar-next'); sessionStorage.removeItem('roar-next'); } catch (e) { }
    if (LIVE && next && /^#\/[\w\/-]*$/.test(next)) {
      const s = await API.session();
      if (s && await API.amFounder(s).catch(() => false)) return location.replace('../council/' + next);
    }
    history.replaceState(history.state, '', location.pathname + location.search + '#home');
    return render();
  }

  // The sign-in was refused and couldn't be renewed (js/config.js): show the sign-in page, not an error
  async function ended() {
    if (!LIVE || !sess || await API.session().catch(() => sess)) return false;
    toast('Your sign-in has expired. Please sign in again.', true);
    return true;
  }
  // Pages are drawn one after another, so a slow page can't land on top of the one opened after it. If several were asked
  // for meanwhile, only the last is drawn. Answers false when this page was overtaken.
  // quick: moving between pages. The account was checked when My ROAR opened, so the page is drawn at once (see recheck).
  let asked = 0, turn = Promise.resolve();
  async function render(quick) {
    const me = ++asked, before = turn; let over; turn = new Promise(r => { over = r; });
    await Promise.race([before, new Promise(r => setTimeout(r, 4000))]);
    try {
      if (me !== asked) return false;
      portalCtx.quick = quick === true && full;
      await draw();
      if (me !== asked) return false;
      if (sess && full && window.ROAR_PHONE) window.ROAR_PHONE.page(portalCtx);
      return true;
    } finally { over(); }
  }
  // Is this still a member, still a founder? Asked at every full drawing, and quietly once a minute while moving about.
  // (What a member may read is decided by the database at every request, not here.)
  let checked = 0;
  async function check() {
    const f = await API.amFounder(sess), m = await API.me(sess);
    isFounder = f; member = m; full = f || !!(m && m.status === 'approved'); checked = Date.now();
  }
  function recheck() {
    if (Date.now() - checked < 6e4) return;
    checked = Date.now();
    check().then(() => { shareAccount(); if (!full) render(); }).catch(() => { });
  }
  async function draw() {
    try {
      if (LIVE && /type=recovery/.test(initialHash) && !render.recovered) { render.recovered = true; return authView('newpass'); }
      sess = await API.session();
      const M = window.ROAR_MORE;
      if (portalCtx.quick && sess) recheck();
      else {
        if (sess) await check(); else { isFounder = full = false; }
        if (await ended()) return await draw();
        if (sess) shareAccount(); else if (window.ROAR_ACCOUNT) window.ROAR_ACCOUNT.refresh();   // the sign-in may just have ended
        if (full && window.ROAR_PUSH) window.ROAR_PUSH.live(portalCtx);
        if (full && M && !render.termsOk) { render.termsOk = await M.ensureTerms(portalCtx); }
      }
      if (!sess && render.join) { render.join = false; return authView('mentor'); }
      if (!sess) return authView(sessionStorage.getItem('roar-signup') ? (sessionStorage.removeItem('roar-signup'), 'signup') : 'signin');
      const tab = currentTab();
      if (!full) {   // no free accounts: until an application is approved, only the application itself is open
        if (tab !== 'membership') history.replaceState(history.state, '', '#membership');
        if (!member) return (await canRegister()) ? wizard() : closedView();
        return dashboard();
      }
      const X = window.ROAR_EXTRAS, T = window.ROAR_TOGETHER, K = window.ROAR_TOOLS;
      if (K && K.handles(tab, route()[1])) return await K.view(portalCtx, tab, route().slice(1));
      if (T && T.handles(tab, route()[1])) return await T.view(portalCtx, tab, route().slice(1));
      if (M && M.handles(tab, route()[1])) return await M.view(portalCtx, tab, route().slice(1));
      if (X && X.handles(tab, route()[1])) return await X.view(portalCtx, tab, route().slice(1));
      if (tab === 'academy') {
        if (!window.ROAR_ACADEMY) throw new Error('The Academy failed to load. Refresh the page.');
        return await window.ROAR_ACADEMY.view(portalCtx, route().slice(1));
      }
      if (['home', 'learning', 'mentorship', 'settings'].includes(tab)) {
        if (!window.ROAR_HUB) throw new Error('My ROAR failed to load. Refresh the page.');
        await window.ROAR_HUB.view(portalCtx, tab, route().slice(1));
        if (tab === 'home' && M && !route()[1]) M.tour(portalCtx);
        return;
      }
      const phone = !!(window.ROAR_PHONE && window.ROAR_PHONE.on);   // on phones Careers and You open on a page of their own
      if (!phone && (tab === 'you' || (tab === 'careers' && route()[1] === 'help'))) { location.replace(tab === 'you' ? '#membership' : '#careers'); return; }
      if (tab === 'you') { member = await API.me(sess); return await youView(); }
      if (tab === 'careers' && phone && !route()[1]) return await careersHub();
      if (tab === 'careers') return await careersView();
      if (tab === 'welfare') return await welfareView();
      if (tab === 'community') {
        if (!window.ROAR_COMMUNITY) throw new Error('Community failed to load. Refresh the page.');
        await window.ROAR_COMMUNITY.view(portalCtx, route().slice(1));   // its own left menu links to groups, experts and the directory
        return;
      }
      member = await API.me(sess);
      if (!member) return (await canRegister()) ? wizard() : closedView();
      return dashboard();
    } catch (e) {
      if (await ended()) return await draw();
      console.error(e);
      root.innerHTML = `<div class="card empty-state" id="not-loaded"><h2>This page could not be loaded</h2><p>${esc(words(e))}</p><button type="button" class="btn btn-primary small">Try again</button></div>`;
      root.querySelector('#not-loaded button').addEventListener('click', e => { e.target.disabled = true; e.target.textContent = 'Loading…'; render(); });
    }
  }

  window.addEventListener('online', () => { if (document.getElementById('not-loaded')) render(); });   // the connection is back

  const canRegister = async () => (await API.regMode()) !== 'closed' || (await API.mentorOpen());
  // "Register as a Mentor" links open the portal with ?join=mentor. Remembered here, and with the account when they sign up.
  const JOIN_KEY = 'roar-join';
  const qs = new URLSearchParams(location.search);
  if (qs.get('join') === 'mentor') {
    store.set(JOIN_KEY, 'mentor');
    qs.delete('join');
    history.replaceState(history.state, '', location.pathname + (qs.size ? '?' + qs : '') + location.hash);
    render.join = true;
  }
  const joinMentor = () => store.get(JOIN_KEY) === 'mentor' || !!(sess && sess.join === 'mentor');

  // One account for the whole site: the header on every page reads this to show the account menu
  function shareAccount() {
    let prev = store.get('roar-me') || {};
    if (prev.email !== sess.email) prev = { email: sess.email };
    if (isFounder) prev.founder = true;
    prev.full = full;   // approved members and founders get the members' menu on every page (js/layout.js)
    if (!prev.name && sess.name) prev.name = sess.name;
    store.set('roar-me', prev);
    if (window.ROAR_ACCOUNT) window.ROAR_ACCOUNT.refresh();
  }

  root.addEventListener('click', e => { const b = e.target.closest('#pay-online'); if (b) payOnline(b); });

  // Shared with community.js
  // A page that needs time keeps the one before it on screen (dimmed by openPage, or outlined by phone.js); only an empty screen says "Loading"
  const loading = (text = 'Loading…') => { const was = root.firstElementChild; if (!was || was.matches('.card.empty-state')) root.innerHTML = `<div class="card empty-state">${text}</div>`; };
  const portalCtx = {
    LIVE, cfg, sb, Demo, root, esc, toast, fail, fmt, fmtTime, uid, rerender: () => render(), loading, soft, missing, qrMatrix, qrSvg, trail: Trail,
    get sess() { return sess; }, get isFounder() { return isFounder; }, me: () => API.me(sess),
  };

  // ===================================================================
  // Members' area: Education
  // ===================================================================
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const membersTag = r => r.members_only ? '<span class="tag tag-roar">Members</span>' : '';
  async function educationView() {
    const [res, ev] = await Promise.all([API.content('resources'), API.content('events')]);
    const today = R.todayIST();
    const upcoming = ev.filter(e => (e.ends_on || e.starts_on) >= today).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
    const resSorted = [...res].sort((a, b) => (b.members_only ? 1 : 0) - (a.members_only ? 1 : 0) || a.title.localeCompare(b.title));
    root.innerHTML = `
      <div class="dash-head"><div><span class="eyebrow">Members' area</span><h1>Education</h1></div></div>
      <p class="lead" style="margin-top:-8px">Session recordings, case files and resources for ROAR members, alongside the public learning library.</p>
      <div class="dash">
        <div>
          <div class="panel glass"><h2>Learning library</h2>
            ${resSorted.length ? resSorted.map(r => `<div class="ballot">
              <div class="meta-row"><span class="tag">${esc(r.kind)}</span><span class="tag tag-quiet">${esc(r.level)}</span>${membersTag(r)}</div>
              <h3>${esc(r.title)}</h3>${r.description ? `<p style="font-size:.92rem;margin:0 0 8px">${esc(r.description)}</p>` : ''}
              ${safeUrl(r.url) ? `<a class="more" href="${safeUrl(r.url)}" target="_blank" rel="noopener">Open resource ↗</a>` : ''}
            </div>`).join('') : '<p class="muted" style="margin:0">The Academic Society is preparing the first resources.</p>'}
          </div>
        </div>
        <div>
          <div class="panel glass"><h2>Upcoming sessions</h2>
            ${upcoming.length ? upcoming.slice(0, 8).map(e => `<div class="ballot">
              <div class="meta-row"><span class="tag">${esc(e.kind)}</span><span class="tag tag-quiet">${esc(e.format)}</span>${membersTag(e)}</div>
              <h3>${esc(e.title)}</h3><div class="when">${fmt(e.starts_on)}${e.ends_on && e.ends_on !== e.starts_on ? ' – ' + fmt(e.ends_on) : ''}${e.city ? ' · ' + esc(e.city) : ''}</div>
              ${e.description ? `<p style="font-size:.92rem;margin:0">${esc(e.description)}</p>` : ''}
              ${safeUrl(e.url) ? `<a class="more" href="${safeUrl(e.url)}" target="_blank" rel="noopener">Details ↗</a>` : ''}
            </div>`).join('') : '<p class="muted" style="margin:0">No sessions scheduled yet.</p>'}
            <p style="margin:12px 0 0"><a class="more" href="../events.html">Full public calendar →</a></p>
          </div>
          <div class="panel glass"><h2>Programmes</h2>
            <p style="margin:0 0 10px">Contour Club, ROAR Passport observerships, the Research Collective, ROAR Global and ROAR Wellbeing are being set up for members.</p>
            <a class="more" href="../learn.html#programmes">About the programmes →</a>
          </div>
        </div>
      </div>`;
  }


  // ===================================================================
  // Members' area: Welfare (Member Welfare Charter, Articles 8A-8N)
  // ===================================================================
  function welfareView() {
    const desks = [
      ['Education Standards Desk', 'When your training falls short: no exposure to a technique the curriculum requires, no teaching programme, or being kept from planning or patient care. ROAR records the concern, advises you, and connects you with teaching or observerships elsewhere.'],
      ['Grievance cell', 'Duty hours, unpaid or delayed stipends, senior-resident pay, contracts and bonds, leave, and radiation safety. ROAR advises you, helps you prepare a representation, and links you with legal and contract advisers.'],
      ['Dignity at work desk', 'Bullying, humiliation, harassment or discrimination, including on grounds of gender, caste, religion, region, language or where you trained. ROAR listens, keeps it confidential, and explains your options, including POSH and anti-ragging routes.'],
    ];
    const shown = (window.ROAR_CONFIG || {}).concernsPhone || '', num = shown.replace(/[^+\d]/g, ''), mail = window.ROAR_CONCERNS.mail;
    root.innerHTML = window.ROAR_EXTRAS.frame('welfare', '', `
      <div class="dash-head"><div><span class="eyebrow">Welfare</span><h1>Welfare</h1></div></div>
      <p class="lead" style="margin-top:-8px">Confidential support on training, working conditions and wellbeing.</p>
      <section class="wf-now help-now"><div><h2>Need help right now?</h2><p>Tele-MANAS is India's free mental health helpline, open 24 hours. For harassment, you can also go straight to your institution's Internal Committee under the POSH Act, or its anti-ragging committee.</p></div>
        <div class="wf-call"><a class="btn btn-primary" href="tel:14416">Call 14416</a><a class="btn btn-glass" href="tel:112">Emergency: 112</a></div></section>
      <div class="dash wf">
        <div>
          <section class="panel glass" id="raise"><h2>Raise a concern</h2>
            <ol class="wf-steps">
              <li><b>${num ? 'Call or text ROAR' : 'Send your phone number'}</b><span>${num ? '' : 'By email. '}You don't need to describe the problem${num ? ' in a text' : ' in the email'}.</span></li>
              <li><b>${num ? 'Tell us what happened' : 'ROAR texts or calls you'}</b><span>Please leave out patient details.</span></li>
              <li><b>You decide what happens next</b><span>You and your institution are never named without your written consent.</span></li>
            </ol>
            <div class="wf-call">${num ? `<a class="btn btn-primary" href="tel:${num}">Call ${shown}</a><a class="btn btn-glass" href="sms:${num}">Send a text</a>` : `<a class="btn btn-primary" href="mailto:${mail}?subject=Please%20call%20me">Email ROAR</a>`}</div>
            ${num ? '' : `<p class="muted wf-mail">${mail}</p>`}
          </section>
          <section class="panel glass"><h2>What you can bring to ROAR</h2><p class="muted" style="margin:0 0 6px">These three desks open in full once ROAR is registered.</p>
            <div class="wf-desks">${desks.map(([t, d]) => `<details><summary>${t}</summary><p>${d}</p></details>`).join('')}</div></section>
        </div>
        <div>
          <section class="panel glass"><h2>Our promise to you</h2>
            <ul class="promise">
              <li><b>Anonymised.</b> Concerns and survey answers are anonymised (Article 8G).</li>
              <li><b>Never named without consent.</b> No member or institution is named in connection with a concern without written consent.</li>
              <li><b>No exposure.</b> An office-bearer who reveals a reporter's identity is removed from office (Article 8K).</li>
            </ul>
          </section>
          <section class="panel glass"><h2>National survey</h2>
            <p style="margin:0 0 14px">Help build the first national picture of training, pay, hours and wellbeing. It's anonymous and takes about 15 minutes.</p>
            <a class="btn btn-glass" href="../survey/">Go to the survey</a>
          </section>
        </div>
      </div>`);
  }

  // ===================================================================
  // Phones: Careers and You each open on one page that leads to the rest
  // ===================================================================
  async function careersHub() {
    const P = window.ROAR_PHONE, X = window.ROAR_EXTRAS, today = R.todayIST();
    const [apps, opps] = await Promise.all([X.myApps(portalCtx).catch(() => []), API.content('opportunities').catch(() => [])]);
    const open = opps.filter(o => !o.deadline || o.deadline >= today).length;
    root.innerHTML = `<h1 class="sr-only">Careers</h1>
      <a class="p-world" href="#careers/fellowships">${P.GLOBE}<span><b>Fellowships</b><small>${X.posts()} posts in ${X.countries()} countries, with what each one asks for</small></span></a>
      ${P.sec('Your applications', apps.length ? '<a href="#careers/applications">All</a>' : '')}
      ${apps.length ? `<div class="p-apps">${apps.map(a => `<a class="p-app" href="${esc(a.href)}"><b>${esc(a.title)}</b><small>${a.date ? `Apply by ${fmt(a.date)}` : esc(a.stage || 'No deadline set')}</small>${a.of ? `<i class="p-bar5"><i style="width:${Math.round(a.done / a.of * 100)}%"></i></i><small>${a.next ? 'Next: ' + esc(a.next) : `${a.done} of ${a.of} done`}</small>` : ''}</a>`).join('')}</div>`
        : `<div class="p-none"><p>Choose a fellowship and ROAR makes a checklist for it: documents, tests and dates.</p><a class="btn btn-primary" href="#careers/fellowships">Find a fellowship</a></div>`}
      ${P.sec('Find work')}
      <div class="p-tls">${P.tile('careers/help', open ? `${open} open ${open === 1 ? 'post' : 'posts'}` : 'Ask ROAR for advice')}${P.tile('careers/passport', 'Short visits to other departments')}${P.tile('careers/pay', 'What residents are paid')}${P.tile('careers/reviews', 'By residents who trained there')}</div>
      ${P.sec('Apply well')}
      <div class="p-rows">${P.row('careers/templates', 'Letters and statements to start from')}${P.row('careers/cv', 'Fill it in once, print it any time')}${P.row('mentorship', 'Talk to a consultant about what comes next')}</div>
      ${P.sec('Research')}
      <div class="p-rows">${P.row('careers/research', 'Find people for a study')}${P.row('careers/publications', 'What ROAR members have published')}${P.row('careers/conferences', 'Abstract and early-bird dates')}</div>`;
  }

  async function youView() {
    const P = window.ROAR_PHONE, m = member, today = R.todayIST(), me = store.get('roar-me') || {}, T = window.ROAR_THEME;
    const card = m ? memberCard(m, R.votingWindow(m), today, isPaid(m, today)) : null, s = await window.ROAR_ACADEMY.mine(portalCtx).catch(() => null);
    root.innerHTML = `<h1 class="sr-only">You</h1>${card ? `<div class="p-you">${card.html}</div>` : ''}
      ${s ? `<div class="p-st3"><a href="#academy"><b>${s.read}</b><small>${s.read === 1 ? 'note' : 'notes'} read</small></a><a href="#academy/quiz"><b>${s.answered}</b><small>questions</small></a><a href="#home/year"><b>${s.streak}</b><small>${s.streak === 1 ? 'day' : 'days'} in a row</small></a></div>` : ''}
      <div class="p-rows">${me.username ? P.row('', 'As other members see it', { href: '#community/u/' + encodeURIComponent(me.username), icon: 'person', label: 'Your profile' }) : ''}${P.row('membership', 'Plan, certificate, details and ballots')}${P.row('learning', 'Sessions you attended, with their certificates')}${P.row('community/saved', 'Posts you kept')}${P.row('home/year', 'Notes, questions and cases so far')}</div>
      ${P.sec('Support')}
      <div class="p-rows">${P.row('welfare', 'Confidential')}${P.row('welfare/listeners', 'Talk to a colleague in confidence')}${P.row('welfare/checkin', 'Two questions, answered anonymously')}</div>
      ${P.sec('This phone')}
      <div class="p-set"><span id="you-th">Appearance</span><nav class="p-seg" id="you-theme" aria-labelledby="you-th">${[['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button type="button" data-t="${k}"${T.get() === k ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${l}</button>`).join('')}</nav></div>
      <div class="p-rows">${P.row('settings', 'Notifications, privacy and your account')}${isFounder ? P.row('', 'Approvals, minutes and votes', { href: '../council/', icon: 'council', label: "Founders' console" }) : ''}${P.row('', 'News, events and the public pages', { href: '../index.html', icon: 'globe', label: 'ROAR website' })}${P.row('', '', { href: '../privacy.html', icon: 'shield', label: 'Privacy and terms' })}
        <button type="button" class="p-rw" id="out"><i class="p-ri">${P.ic('out')}</i><span><b>Sign out</b><small>${esc(shownName(sess))}</small></span></button></div>`;
    if (card) card.bind();
    const seg = $('#you-theme'); window.ROAR_FLOW.rubber(seg);
    seg.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b || b.classList.contains('on')) return; T.set(b.dataset.t); seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); seg._aim(); });
    $('#out').addEventListener('click', async () => { await API.signOut(); render(); });
  }

  // ===================================================================
  // Members' area: Careers help (Article 8O)
  // ===================================================================
  const HELP_KINDS = [['CV review', 'Feedback on your CV for jobs or fellowships'], ['Fellowship guidance', 'Choosing and applying for fellowships in India or abroad'],
    ['Job search', 'Senior residency and consultant posts, and what to check in a contract'], ['Exam preparation', 'MD/DNB and other exam guidance'],
    ['Observership placement', 'Finding a centre to observe a technique you lack'], ['Research mentorship', 'Help with a thesis, paper or project'], ['Other', 'Anything else about your career']];
  async function careersView() {
    const [reqs, opps] = await Promise.all([API.myRequests(sess), API.content('opportunities')]);
    const today = R.todayIST();
    const open = opps.filter(o => !o.deadline || o.deadline >= today).sort((a, b) => (b.members_only ? 1 : 0) - (a.members_only ? 1 : 0) || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    const ST = { new: 'Received', assigned: 'Assigned to a mentor', in_progress: 'In progress', closed: 'Closed' };
    root.innerHTML = window.ROAR_EXTRAS.frame('careers', '', `
      <div class="dash-head"><div><span class="eyebrow">Careers</span><h1>Careers help</h1></div></div>
      <p class="lead" style="margin-top:-8px">One-to-one guidance from ROAR founders and mentors on jobs, fellowships, exams and research. Tell us what you need and we'll match you with someone who can help.</p>
      <div class="dash">
        <div>
          <form class="panel glass pform" id="help-form">
            <h2>Ask for help</h2>
            <label>What do you need help with?</label>
            <div class="opts-help">${HELP_KINDS.map(([k, d], i) => `<label class="o"><input type="radio" name="kind" value="${esc(k)}"${i === 0 ? ' checked' : ''}><span><b>${esc(k)}</b><br><small class="muted">${esc(d)}</small></span></label>`).join('')}</div>
            <div class="row one" style="margin-top:14px"><div><label for="h-name">Your name</label><input id="h-name" required value="${esc((member && member.full_name) || sess.name || '')}"></div></div>
            <div class="row one"><div><label for="h-details">Tell us about it</label><textarea id="h-details" required minlength="10" maxlength="4000" placeholder="Your stage of training, what you are aiming for, and any deadlines."></textarea></div></div>
            <div class="row one"><div><label for="h-contact">How should we contact you?</label><input id="h-contact" placeholder="Email is fine, or add a WhatsApp number"></div></div>
            <button class="btn btn-primary" type="submit">Send request</button>
            <p class="msg" id="h-msg" role="status"></p>
          </form>
          <div class="panel glass"><h2>Your requests</h2>
            ${reqs.length ? reqs.map(r => `<div class="ballot"><div class="meta-row"><span class="tag">${esc(r.kind)}</span><span class="tag tag-quiet">${esc(ST[r.status] || r.status)}</span></div>
              <p style="margin:0 0 4px;font-size:.92rem">${esc(r.details)}</p><div class="when">Sent ${fmt(r.created_at)}${r.assigned_to ? ' · with ' + esc(r.assigned_to) : ''}</div></div>`).join('') : '<p class="muted" style="margin:0">You haven\'t asked for help yet.</p>'}
          </div>
        </div>
        <div>
          <div class="panel glass"><h2>Open positions</h2>
            ${open.length ? open.slice(0, 10).map(o => `<div class="ballot">
              <div class="meta-row"><span class="tag">${esc(o.kind)}</span>${o.deadline ? `<span class="tag tag-quiet">Apply by ${fmt(o.deadline)}</span>` : ''}${membersTag(o)}</div>
              <h3>${esc(o.title)}</h3><div class="when">${[o.organisation, o.location].filter(Boolean).map(esc).join(' · ')}</div>
              ${safeUrl(o.url) ? `<a class="more" href="${safeUrl(o.url)}" target="_blank" rel="noopener">View ↗</a>` : ''}
            </div>`).join('') : '<p class="muted" style="margin:0">No open positions listed right now.</p>'}
            <p style="margin:12px 0 0"><a class="more" href="../opportunities.html">All careers listings →</a></p>
          </div>
        </div>
      </div>`);
    $('#help-form').addEventListener('submit', async e => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      const m = $('#h-msg');
      try {
        await API.askForHelp({ name: $('#h-name').value.trim(), kind: (root.querySelector('[name="kind"]:checked') || {}).value || 'Other', details: $('#h-details').value.trim(), contact_pref: $('#h-contact').value.trim() || null }, sess);
        toast('Request sent. A founder will be in touch.');
        careersView();
      } catch (err) { m.textContent = err.message; m.className = 'msg err'; }
    });
  }
  if (LIVE && sb) sb.auth.onAuthStateChange(evt => { if (evt === 'PASSWORD_RECOVERY') authView('newpass'); });

  // ===================================================================
  // Sign-in / sign-up
  // ===================================================================
  function authView(mode) {
    if (!LIVE && !window.ROAR_DEMO_OK) {
      root.innerHTML = `<div class="auth glass" style="text-align:center"><span class="eyebrow">Member portal</span><h1>Member accounts open soon.</h1>
        ${wantedSection()}<p>ROAR is setting up member accounts. Register your interest and we'll tell you when you can sign in.</p>
        <p style="margin:0"><a class="btn btn-primary" href="../index.html#join">Keep me updated</a></p></div>`;
      return;
    }
    if (!LIVE) return demoAuth();
    const isSignup = mode === 'signup' || mode === 'mentor';
    let start = {}; try { start = (isSignup && JSON.parse(sessionStorage.getItem('roar-start') || 'null')) || {}; } catch (e) { }   // from the Join form on the home page
    if (isSignup) { if (mode === 'mentor') store.set(JOIN_KEY, 'mentor'); else store.del(JOIN_KEY); }
    const title = { signin: 'Member login', signup: 'Apply for membership', mentor: 'Register as a Mentor', reset: 'Reset your password', newpass: 'Choose a new password' }[mode];
    root.innerHTML = `<div class="auth glass pform">
      <span class="eyebrow">Member portal</span>
      <h1>${title}</h1>
      ${wantedSection()}
      ${['signin', 'signup', 'mentor'].includes(mode) ? `<div class="tabs" role="tablist">
        <button type="button" class="${mode === 'signin' ? 'on' : ''}" data-mode="signin">Sign in</button>
        <button type="button" class="${mode === 'signup' ? 'on' : ''}" data-mode="signup">Apply for membership</button>
        <button type="button" class="${mode === 'mentor' ? 'on' : ''}" data-mode="mentor">Register as a Mentor</button></div>` : '<p class="muted">We\'ll email you a link.</p>'}
      <form id="auth-form" novalidate>
        ${mode === 'signup' ? '<p class="muted" style="margin:0 0 14px">ROAR accounts are member accounts. Set your login here, then fill in the application. My ROAR opens once a founder has verified it.</p>' : ''}
        ${mode === 'mentor' ? `<p class="muted" style="margin:0 0 14px">For radiation oncologists who completed PG at least 6 years ago. Set your login here, then tell us how you would like to help. Once a founder has verified your registration, the same login opens the whole members' area. ${R.MENTOR_FEE_TEXT}; you pay only after approval.</p>` : ''}
      ${isSignup ? `<div class="row one"><div><label for="a-name">Full name</label><input id="a-name" required autocomplete="name" value="${esc(start.name)}"></div></div>` : ''}
        ${mode !== 'newpass' ? `<div class="row one"><div><label for="a-email">${mode === 'signin' ? 'Email or username' : 'Email'}</label><input id="a-email" type="${mode === 'signin' ? 'text' : 'email'}" required autocomplete="${mode === 'signin' ? 'username' : 'email'}" autocapitalize="none" spellcheck="false" value="${esc(start.email)}"></div></div>` : ''}
        ${mode !== 'reset' ? `<div class="row one"><div><label for="a-pass">${mode === 'signin' ? 'Password' : 'Password (at least 10 characters)'}</label><input id="a-pass" type="password"${mode === 'signin' ? '' : ' required minlength="10"'} autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}"></div></div>` : ''}
        <button class="btn btn-primary wide" type="submit">${{ signin: 'Sign in', signup: 'Continue to the application', mentor: 'Continue to registration', reset: 'Send reset link', newpass: 'Save password' }[mode]}</button>
        <p class="msg" id="a-msg" role="status"></p>
      </form>
      ${mode === 'signin' ? '<p style="margin:6px 0 0;font-size:.9rem"><button class="linklike" data-mode="reset">Forgot your password?</button></p>' : ''}
      ${mode === 'reset' ? '<p style="margin:6px 0 0;font-size:.9rem"><button class="linklike" data-mode="signin">Back to sign in</button></p>' : ''}
    </div>`;
    root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => authView(b.dataset.mode)));
    const msg = (t, k) => { const el = $('#a-msg'); el.textContent = t; el.className = 'msg ' + (k || ''); };
    $('#auth-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      if (!ev.target.reportValidity()) return;
      let email = ($('#a-email') || {}).value?.trim().toLowerCase();
      const pass = ($('#a-pass') || {}).value;
      try {
        msg('Please wait…');
        if (mode === 'signin' && email && !email.includes('@')) return founderSignIn(email, pass, msg);   // founders: username or Founder ID
        if (mode === 'signin' && !pass) return msg('Enter your password.', 'err');
        if (mode === 'signin') { await API.signIn(email, pass); return afterSignIn(); }
        if (isSignup) {
          await API.signUp($('#a-name').value.trim(), email, pass, mode === 'mentor' ? 'mentor' : null);
          if (start.stage && !store.get(DRAFT_KEY)) store.set(DRAFT_KEY, { full_name: $('#a-name').value.trim(), phone: start.phone || '', applying_as: mode === 'mentor' ? 'mentor' : /after PG/.test(start.stage) ? 'post_pg' : 'resident', course: 'MD', plan: 'annual' });
          ev.target.querySelector('[type=submit]').disabled = true;   // a second press would only use up another email
          return msg(`We've sent a link to ${email}. Click it to confirm your email, then sign in here. If it hasn't arrived in a few minutes, look in your spam folder.`, 'ok');
        }
        if (mode === 'reset') { await API.reset(email); return msg('If that email has an account, a reset link is on its way.', 'ok'); }
        if (mode === 'newpass') { await API.setPassword(pass); history.replaceState(null, '', location.pathname); toast('Password saved'); return render(); }
      } catch (e) { msg(authError(e), 'err'); }
    });
  }

  // Supabase's email limits, in plain words
  function authError(e) {
    if (e.code !== 'over_email_send_rate_limit' && !/email rate limit/i.test(e.message || '')) return e.message;
    const wait = (e.message.match(/after (\d+) seconds?/) || [])[1];
    return wait
      ? `We've just emailed that address. Look in your inbox and spam folder. You can ask for another email in ${wait} seconds.`
      : "We can't send any more emails for the moment, so this didn't go through. Please try again in about an hour.";
  }

  // Founders: username or Founder ID. First sign-in (or after the Chairman resets it): choose a password.
  async function founderSignIn(id, pass, msg) {
    const list = cfg.founderUsernames || [];
    const m = id.match(/^fc-?0?([1-9])$/);
    const { data: known } = await sb.rpc('founder_username', { p_login: id });   // the database knows about renames
    const username = known || (m && list[+m[1] - 1] ? list[+m[1] - 1] : id);
    const st = await API.founderStatus(username);
    if (st === 'unknown') return msg("We don't recognise that username. Check the spelling, or sign in with your email address.", 'err');
    if (st === 'choose_password') return founderChooseView(username);
    if (!pass) return msg('Enter your password.', 'err');
    try { await API.signIn(username + FOUNDER_DOMAIN, pass); }
    catch (e) { return msg(/invalid/i.test(e.message) ? 'That password is not right. Try again, or ask the Chairman to reset it.' : e.message, 'err'); }
    return afterSignIn();
  }
  function founderChooseView(username) {
    root.innerHTML = `<div class="auth glass pform">
      <span class="eyebrow">Founders' Council</span>
      <h1>Choose your password</h1>
      <p>Welcome, <b>${esc(username)}</b>. This is your first sign-in, so choose your own password. You'll use it for the whole site: the members' area, Community and the Founders' console.</p>
      <form id="fc-form" novalidate>
        <div class="row one"><div><label for="fc-code">Setup code</label><input id="fc-code" type="text" required autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="e.g. K7M2-9QXD"><small class="hint">The setup code comes from the Chairman (it is shown to them when they reset your password or add you). It works once and lasts 3 days.</small></div></div>
        <div class="row one"><div><label for="fc-p1">Password (at least 10 characters)</label><input id="fc-p1" type="password" required minlength="10" autocomplete="new-password"></div></div>
        <div class="row one"><div><label for="fc-p2">Type it again</label><input id="fc-p2" type="password" required minlength="10" autocomplete="new-password"></div></div>
        <button class="btn btn-primary wide" type="submit">Save password and sign in</button>
        <p class="msg" id="fc-msg" role="status"></p>
      </form>
      <p style="margin:6px 0 0;font-size:.9rem"><button class="linklike" id="fc-back">Back</button></p>
    </div>`;
    const say = (t, k) => { const el = $('#fc-msg'); el.textContent = t; el.className = 'msg ' + (k || ''); };
    $('#fc-back').addEventListener('click', () => authView('signin'));
    $('#fc-code').focus();
    $('#fc-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const p1 = $('#fc-p1').value, p2 = $('#fc-p2').value, code = $('#fc-code').value.trim();
      if (!code) return say('Enter the setup code from the Chairman.', 'err');
      if (p1.length < 10) return say('Use at least 10 characters.', 'err');
      if (p1 !== p2) return say('The two passwords do not match.', 'err');
      try {
        say('Saving your password…');
        await API.founderFirstLogin(username, p1, code);
        await API.signIn(username + FOUNDER_DOMAIN, p1);
        toast('Password saved. Use it every time you sign in.');
        afterSignIn();
      } catch (e) { say(e.message, 'err'); }
    });
  }

  function wantedSection() {
    const t = location.hash.replace('#', '');
    const label = { academy: 'ROAR Academy', education: 'Learning', learning: 'Learning', careers: 'Careers', welfare: 'Welfare', community: 'ROAR Community', mentorship: 'Mentorship', settings: 'Settings', home: 'My ROAR' }[t.split('/')[0]];
    return label ? `<div class="notice">${label} is for ROAR members. Sign in with your member account, or apply for membership.</div>` : '';
  }

  function demoAuth() {
    const example = Demo.s.members.find(m => m.status === 'approved');
    root.innerHTML = `<div class="auth glass pform">
      <span class="eyebrow">Member portal · demo</span>
      <h1>Member login</h1>
      ${wantedSection()}
      <div class="notice">Demo mode: no database is connected, so nothing leaves this browser. Applications you make here appear in the Founders' console demo for verification.</div>
      <form id="demo-new">
        <div class="row one"><div><label for="d-name">Your name</label><input id="d-name" required value="Dr. Demo Applicant"></div></div>
        <div class="row one"><div><label for="d-email">Email</label><input id="d-email" type="email" required value="applicant@demo.roar"></div></div>
        <button class="btn btn-primary wide" type="submit">${joinMentor() ? 'Start a demo Mentor registration' : 'Start a demo application'}</button>
      </form>
      ${example ? `<div class="divider">or</div><button class="btn btn-glass wide" id="d-example">Sign in as ${esc(example.full_name)} (approved member)</button>` : ''}
    </div>`;
    $('#demo-new').addEventListener('submit', ev => {
      ev.preventDefault();
      store.set(DEMO_USER, { email: $('#d-email').value.trim().toLowerCase(), name: $('#d-name').value.trim() });
      render();
    });
    const ex = $('#d-example');
    if (ex) ex.addEventListener('click', () => { store.set(DEMO_USER, { email: example.email, name: example.full_name }); afterSignIn(); });
  }

  function closedView() {
    root.innerHTML = `<div class="auth glass" style="max-width:620px;text-align:center">
      <span class="eyebrow">Membership</span>
      <h1>Membership opens soon.</h1>
      <p>Founding Member registration is closed and general membership hasn't opened yet. ROAR opens membership once it is legally registered and has a bank account. Your login is ready: we'll email you the moment you can apply.</p>
      <p><a class="btn btn-glass" href="../membership.html">How membership works</a></p>
      <p style="margin:0"><button class="linklike" id="out">Sign out</button></p>
    </div>`;
    $('#out').addEventListener('click', async () => { await API.signOut(); render(); });
  }

  // ===================================================================
  // Application wizard (Article 10)
  // ===================================================================
  const STEP_LABEL = { about: 'About you', training: 'Training', help: 'How you can help', docs: 'Documents', plan: 'Plan & declarations' };
  let files = { id_card: null, proof: null };

  async function wizard(step = 0) {
    const d = store.get(DRAFT_KEY) || { full_name: (sess.name || ''), applying_as: joinMentor() ? 'mentor' : 'resident', course: 'MD', plan: 'annual' };
    const save = patch => { Object.assign(d, patch); store.set(DRAFT_KEY, d); };
    const [mode, mentorOpen] = await Promise.all([API.regMode(), API.mentorOpen()]);
    if (mentorOpen && (mode === 'closed' || (render.join && step === 0))) d.applying_as = 'mentor';
    render.join = false;
    if (!mentorOpen && d.applying_as === 'mentor') d.applying_as = 'resident';
    const isMentor = d.applying_as === 'mentor';
    const keys = isMentor ? ['about', 'training', 'help', 'docs', 'plan'] : ['about', 'training', 'docs', 'plan'];
    const key = keys[step], last = keys.length - 1;
    const foundingOnly = mode === 'founding' && !isMentor;
    if (foundingOnly) { d.plan = 'founding'; if (d.applying_as === 'honorary') d.applying_as = 'resident'; }
    const left = !isMentor && (key === 'plan' || foundingOnly) ? await API.foundingLeft() : null;
    const isHon = d.applying_as === 'honorary';
    const mf = d.mentor_form || {};
    const yesNo = (name, q, val, hint) => `<fieldset class="yn"><legend>${q}</legend>${hint ? `<div class="hint">${hint}</div>` : ''}
        <div class="yn-opts"><label><input type="radio" name="${name}" value="yes" required${val === true ? ' checked' : ''}> Yes</label><label><input type="radio" name="${name}" value="no"${val === false ? ' checked' : ''}> No</label></div></fieldset>`;

    const bodies = {
      about: () => `<h2>About you</h2>
        <div class="row"><div><label for="w-name">Full name (as on your documents)</label><input id="w-name" required value="${esc(d.full_name)}"></div>
          <div><label for="w-phone">WhatsApp number</label><input id="w-phone" type="tel" required maxlength="40" value="${esc(d.phone)}" autocomplete="tel"><div class="hint">ROAR uses this to reach you about your application. You can change it later in your profile.</div></div></div>
        <label>I am applying as</label>
        <div class="choice-grid">
          ${[...(mode === 'closed' ? [] : [['resident', 'RO resident', 'Currently in MD/DNB Radiation Oncology'], ['post_pg', 'Young RO', 'Completed PG (MD/DNB) in the last 6 years']]), ...(mentorOpen ? [['mentor', 'Mentor', 'Senior radiation oncologist, at least 6 years after completing PG']] : []), ...(mode === 'open' ? [['honorary', 'Honorary member', 'RO more than 6 years after PG, or an allied oncology specialist']] : [])].map(([v, b, s]) =>
            `<label class="choice-card"><input type="radio" name="w-as" value="${v}"${d.applying_as === v ? ' checked' : ''}><b>${b}</b><span>${s}</span></label>`).join('')}
        </div>
        <div class="row one" id="w-spec-row"${isHon ? '' : ' hidden'}><div><label for="w-spec">Specialty</label>
          <select id="w-spec">${['Radiation oncology (more than 6 years after PG)', 'Medical oncology', 'Surgical oncology', 'Pathology', 'Radiology'].map(o => `<option${d.specialty === o ? ' selected' : ''}>${o}</option>`).join('')}</select>
          <div class="hint">Honorary Members are admitted on the recommendation of the President and the Executive Council, and don't vote.</div></div></div>`,
      training: () => isMentor ? `<h2>Your training and current post</h2>
        ${yesNo('w-six', 'Did you complete your PG in radiation oncology at least 6 years ago?', d.six_years)}
        <div class="row"><div><label for="w-course">PG course</label><select id="w-course">${['MD', 'DNB', 'Equivalent abroad', 'Other'].map(o => `<option${d.course === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
          <div><label for="w-end">PG completion date</label><input id="w-end" type="date" required max="${R.todayIST()}" value="${esc(d.pg_completion)}"><div class="hint">As on your degree certificate. If you only remember the year, use 1 January.</div></div></div>
        <div class="row"><div><label for="w-desig">Current designation</label><input id="w-desig" required maxlength="150" placeholder="e.g. Professor, Senior Consultant" value="${esc(mf.designation)}"></div>
          <div><label for="w-inst">Current institute</label><input id="w-inst" required maxlength="200" value="${esc(d.institution)}"></div></div>
        <div class="row"><div><label for="w-city">City</label><input id="w-city" required value="${esc(d.city)}"></div>
          <div><label for="w-state">State / UT</label><select id="w-state" required><option value="">Choose</option>${R.STATES.map(s => `<option${d.state === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div></div>`
      : `<h2>Your training</h2>
        <div class="row"><div><label for="w-course">PG course</label><select id="w-course">${['MD', 'DNB', 'Equivalent abroad', 'Other'].map(o => `<option${d.course === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
          <div><label for="w-inst">PG institution</label><input id="w-inst" required value="${esc(d.institution)}"></div></div>
        <div class="row"><div><label for="w-city">City</label><input id="w-city" value="${esc(d.city)}"></div>
          <div><label for="w-state">State / UT</label><select id="w-state"><option value="">Choose</option>${R.STATES.map(s => `<option${d.state === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div></div>
        <div class="row"><div><label for="w-start">PG start date</label><input id="w-start" type="date" ${isHon ? '' : 'required'} value="${esc(d.pg_start)}"><div class="hint">As shown on your allotment letter.</div></div>
          <div><label for="w-end">PG completion date</label><input id="w-end" type="date" value="${esc(d.pg_completion)}" ${d.applying_as === 'post_pg' ? 'required' : ''}><div class="hint">${d.applying_as === 'resident' ? 'Leave empty while you are still in PG.' : 'The date of the final result declaring you qualified.'}</div></div></div>
        <div id="w-window"></div>`,
      help: () => `<h2>How you would like to help</h2>
        <p class="muted">Answer as it suits you today. You can change your answers later in My ROAR.</p>
        ${R.MENTOR_QUESTIONS.map(([k, q]) => yesNo('w-q-' + k, q, mf[k], k === 'mentoring' ? 'If yes, your name, designation and institute are listed for members under Mentorship once you are approved. You can edit or pause the listing at any time.' : '')).join('')}
        <div class="row one"><div><label for="w-note">Anything you would like to add (optional)</label><textarea id="w-note" rows="3" maxlength="1000" placeholder="For example, topics you would like to teach, your research interests, or when observers could visit.">${esc(mf.note)}</textarea></div></div>`,
      docs: () => isMentor ? `<h2>Documents</h2>
        <p class="muted">One document is required, so we can verify your qualification. PDF, JPG or PNG, up to 5 MB each. Only the Treasurer & Memberships secretary and the founders can see them.</p>
        <label class="drop"><b>PG degree certificate or medical council registration</b><input type="file" id="w-proof" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">${files.proof ? `<div class="file-ok">✓ ${esc(files.proof.name)}</div>` : ''}</label>
        <label class="drop"><b>Institute ID card (optional)</b><input type="file" id="w-id" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">${files.id_card ? `<div class="file-ok">✓ ${esc(files.id_card.name)}</div>` : ''}</label>`
      : `<h2>Documents</h2>
        <p class="muted">Both are required (Article 10). PDF, JPG or PNG, up to 5 MB each. Only the Treasurer & Memberships secretary and the founders can see them.</p>
        <label class="drop"><b>PG college identity card</b><input type="file" id="w-id" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">${files.id_card ? `<div class="file-ok">✓ ${esc(files.id_card.name)}</div>` : ''}</label>
        <label class="drop"><b>PG allotment letter or degree certificate</b><input type="file" id="w-proof" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">${files.proof ? `<div class="file-ok">✓ ${esc(files.proof.name)}</div>` : ''}</label>`,
      plan: () => `<h2>${isMentor ? 'Registration fee &amp; declarations' : 'Plan &amp; declarations'}</h2>
        ${isMentor ? `<div class="choice-grid one">
          <label class="choice-card"><input type="radio" name="w-plan" value="mentor" checked><b>Mentor, for life</b><span>${R.MENTOR_FEE_TEXT}. Includes the whole members' area: the Academy, Community, mentorship, sessions and your membership certificate. Mentors serve in an advisory role and don't vote.</span></label>
        </div>` : foundingOnly ? `<div class="choice-grid one">
          <label class="choice-card"><input type="radio" name="w-plan" value="founding" checked><b>Founding Member</b><span>${left} of 20 places left. Lifetime membership, recognised permanently as one of ROAR's first 20 members. ${R.FOUNDING_FEE_TEXT}.</span></label>
        </div>
        <p class="muted" style="margin:10px 0 0">Annual and lifetime membership open later, once ROAR is registered.</p>` : `<div class="choice-grid">
          <label class="choice-card"><input type="radio" name="w-plan" value="annual"${d.plan === 'annual' ? ' checked' : ''}><b>Annual</b><span>Renew each year.</span></label>
          <label class="choice-card"><input type="radio" name="w-plan" value="lifetime"${d.plan === 'lifetime' ? ' checked' : ''}><b>Lifetime</b><span>Pay once, member for life.</span></label>
          <label class="choice-card"><input type="radio" name="w-plan" value="founding"${d.plan === 'founding' ? ' checked' : ''}${left > 0 ? '' : ' disabled'}><b>Founding Member</b><span>${left > 0 ? `${left} of 20 places left. Lifetime, recognised permanently. ${R.FOUNDING_FEE_TEXT}.` : 'All 20 places are taken.'}</span></label>
        </div>`}
        <div class="notice">ROAR isn't collecting any payment yet. The amount shown is for information, and the Treasurer will write to you before anything is due.</div>
        <div class="check"><input type="checkbox" id="w-d1" required><label for="w-d1">The information and documents I've given are true. I understand that a false declaration is misconduct and can lead to removal (Article 11).</label></div>
        <div class="check"><input type="checkbox" id="w-d2" required><label for="w-d2">I will follow ROAR's <a href="../terms.html" target="_blank">terms of use, community guidelines and code of conduct</a> (Article 39).</label></div>
        <div class="check"><input type="checkbox" id="w-d3" required><label for="w-d3">ROAR may store and verify these details and documents to process my membership. Once approved, I am listed in the member directory, which only members can see; I can take myself out at any time. See the <a href="../privacy.html" target="_blank">privacy note</a>.</label></div>`,
    };

    root.innerHTML = `<div class="wizard">
      <span class="eyebrow">${isMentor ? 'Mentor registration' : foundingOnly ? `Founding Member registration · ${left} of 20 places left` : 'Membership application'}</span>
      <h1 style="font-size:clamp(2rem,4.5vw,3rem);margin:0">${isMentor ? 'Register as a Mentor' : foundingOnly ? 'Become a Founding Member' : 'Join ROAR'}</h1>
      <ol class="stepper">${keys.map(k => isMentor && k === 'plan' ? 'Fee & declarations' : STEP_LABEL[k]).map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'on' : ''}"><span>${i + 1}. ${s}</span></li>`).join('')}</ol>
      <form class="step-card glass pform" id="w-form" novalidate>
        ${bodies[key]()}
        <p class="msg" id="w-msg" role="status"></p>
        <div class="step-actions">
          ${step > 0 ? '<button type="button" class="btn btn-glass" id="w-back">Back</button>' : '<button type="button" class="btn btn-glass" id="w-out">Sign out</button>'}
          <button type="submit" class="btn btn-primary">${step < last ? 'Continue' : isMentor ? 'Submit registration' : 'Submit application'}</button>
        </div>
      </form>
    </div>`;

    const msg = (t, k) => { const el = $('#w-msg'); el.textContent = t; el.className = 'msg ' + (k || ''); };
    const back = $('#w-back');
    if (back) back.addEventListener('click', () => { collect(); wizard(step - 1); });
    const out = $('#w-out');
    if (out) out.addEventListener('click', async () => { await API.signOut(); render(); });

    // choosing Mentor changes the steps, so draw the form again
    if (step === 0) root.querySelectorAll('[name="w-as"]').forEach(r => r.addEventListener('change', () => { $('#w-spec-row').hidden = r.value !== 'honorary'; if ((r.value === 'mentor') !== isMentor) { collect(); wizard(0).then(() => { const on = root.querySelector('[name="w-as"]:checked'); if (on) on.focus(); }); } }));
    if (key === 'training' && !isMentor) {
      const preview = () => {
        const w = R.votingWindow({ pg_start: $('#w-start').value, pg_completion: $('#w-end').value || null });
        const cat = R.category({ applying_as: d.applying_as, pg_completion: $('#w-end').value || null });
        $('#w-window').innerHTML = !w || isHon ? '' : `<div class="notice${cat === 'senior' ? ' warn' : ''}">
          ${cat === 'senior' ? 'You are more than 6 years after PG, so you would join as a <b>Senior Member without a vote</b>. Consider applying as an Honorary Member instead.'
            : `Your voting window: <b>${fmt(w.from)}</b> to <b>${fmt(w.until)}</b>${w.estimated ? ' (estimated from a 3-year course until your completion date is known)' : ''}.`}</div>`;
      };
      ['#w-start', '#w-end'].forEach(s => $(s).addEventListener('input', preview));
      preview();
    }
    if (key === 'docs') {
      [['#w-id', 'id_card'], ['#w-proof', 'proof']].forEach(([s, k]) => $(s).addEventListener('change', e => {
        const f = e.target.files[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) { e.target.value = ''; return msg('That file is over 5 MB. Please upload a smaller scan.', 'err'); }
        if (!/^(application\/pdf|image\/(jpeg|png))$/.test(f.type)) { e.target.value = ''; return msg('Please upload a PDF, JPG or PNG.', 'err'); }
        files[k] = f; msg('');
        e.target.parentElement.querySelector('.file-ok')?.remove();
        e.target.insertAdjacentHTML('afterend', `<div class="file-ok">✓ ${esc(f.name)}</div>`);
      }));
    }

    function collect() {
      const v = s => { const el = $(s); return el ? el.value.trim() : undefined; };
      if (step === 0) save({ full_name: v('#w-name'), phone: v('#w-phone'), applying_as: (root.querySelector('[name="w-as"]:checked') || {}).value || 'resident', specialty: v('#w-spec') });
      const yn = n => { const el = root.querySelector(`[name="${n}"]:checked`); return el ? el.value === 'yes' : undefined; };
      if (key === 'training' && isMentor) save({ six_years: yn('w-six'), course: v('#w-course'), pg_completion: v('#w-end'), institution: v('#w-inst'), city: v('#w-city'), state: v('#w-state'), mentor_form: { ...mf, designation: v('#w-desig') } });
      if (key === 'help') save({ mentor_form: { ...mf, ...Object.fromEntries(R.MENTOR_QUESTIONS.map(([k]) => [k, yn('w-q-' + k)])), note: v('#w-note') } });
      if (key === 'training' && !isMentor) save({ course: v('#w-course'), institution: v('#w-inst'), city: v('#w-city'), state: v('#w-state'), pg_start: v('#w-start'), pg_completion: v('#w-end') });
      if (key === 'plan') save({ plan: isMentor ? 'mentor' : foundingOnly ? 'founding' : (root.querySelector('[name="w-plan"]:checked') || {}).value || 'annual' });
    }

    $('#w-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      collect();
      if (!ev.target.reportValidity()) return;
      if (step === 0 && (!d.full_name || d.full_name.length < 2)) return msg('Please enter your full name.', 'err');
      if ((step === 0 || step === last) && !R.phoneOk(d.phone)) return msg(`Please enter your WhatsApp number${step ? ' in step 1' : ''}, with at least 10 digits.`, 'err');
      if (key === 'training' && isMentor) {
        if (d.six_years === false || !R.mentorEligible(d.pg_completion)) return msg('Mentor registration is for radiation oncologists who completed PG at least 6 years ago. If it has been less than 6 years, go back and choose "Young RO" instead.', 'err');
      } else if (key === 'training') {
        if (!isHon && !d.pg_start) return msg('Please enter your PG start date.', 'err');
        if (d.pg_completion && d.pg_start && d.pg_completion <= d.pg_start) return msg('The completion date must be after the start date.', 'err');
        if (d.pg_start && d.pg_start > R.todayIST()) return msg('The PG start date can\'t be in the future.', 'err');
      }
      if (key === 'docs' && isMentor && !files.proof) return msg('Please upload your degree certificate or medical council registration.', 'err');
      if (key === 'docs' && !isMentor && (!files.id_card || !files.proof)) return msg('Please upload both documents.', 'err');
      if (isMentor && step === last) {   // a page refresh clears the chosen files, and an old draft may miss an answer
        if (!files.proof) return msg('Please choose your document again in the Documents step.', 'err');
        if (R.MENTOR_QUESTIONS.some(([k]) => typeof mf[k] !== 'boolean')) return msg('Please answer every question in the "How you can help" step.', 'err');
      }
      if (step < last) return wizard(step + 1);

      // Submit
      const btn = ev.submitter; btn.disabled = true; btn.textContent = 'Uploading…';
      try {
        const id_card_path = files.id_card ? await API.upload('id-card', files.id_card, sess) : null;
        const proof_path = await API.upload('proof', files.proof, sess);
        btn.textContent = 'Submitting…';
        await API.create({
          full_name: d.full_name, phone: d.phone, applying_as: d.applying_as, specialty: isHon ? d.specialty : null,
          course: d.course, institution: d.institution, city: d.city || null, state: d.state || null,
          pg_start: (!isMentor && d.pg_start) || null, pg_completion: d.pg_completion || null,
          id_card_path, proof_path, plan: d.plan, ...(isMentor ? { mentor_form: { ...mf, note: mf.note || null } } : {}),
          declarations_at: new Date().toISOString(), redeclared_at: new Date().toISOString(),
          referred_by: (store.get('roar-ref') || '').toUpperCase().slice(0, 8) || null,
        }, sess);
        store.del(DRAFT_KEY); store.del(JOIN_KEY); files = { id_card: null, proof: null };
        toast(isMentor ? 'Registration submitted' : 'Application submitted');
        render();
      } catch (e) { btn.disabled = false; btn.textContent = isMentor ? 'Submit registration' : 'Submit application'; msg(e.message, 'err'); }
    });
  }

  // ===================================================================
  // Dashboard
  // ===================================================================
  // Online payment (Razorpay), shown only once payments.razorpayKeyId is set in config.js
  async function payOnline(btn) {
    btn.disabled = true; btn.textContent = 'Starting payment…';
    try {
      const { data, error } = await sb.functions.invoke('razorpay-order', { body: {} });
      if (error || !data || data.error) throw new Error((data && data.error) || (error && error.message) || 'Could not start the payment.');
      await new Promise((res, rej) => { if (window.Razorpay) return res(); const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js'; sc.onload = res; sc.onerror = () => rej(new Error('Could not load Razorpay.')); document.head.appendChild(sc); });
      const rz = new window.Razorpay({
        key: data.key_id, order_id: data.order_id, amount: data.amount, currency: data.currency, name: 'ROAR', description: 'Membership fee',
        prefill: { email: data.email }, theme: { color: '#F2553A' },
        handler: () => { toast('Payment received. Your membership will update in a minute.'); setTimeout(render, 4000); },
        modal: { ondismiss: () => { btn.disabled = false; btn.textContent = 'Pay online'; } },
      });
      rz.open();
    } catch (e) { fail(e); btn.disabled = false; btn.textContent = 'Pay online'; }
  }

  // ---- Receipts, QR code and card image
  function printReceipt(r) {
    const w = window.open('', '_blank');
    if (!w) { toast('Allow pop-ups for this site to print.', true); return; }
    const plan = R.PLAN_LABEL[r.plan] ? R.PLAN_LABEL[r.plan].split(' (')[0] : r.plan;
    w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Receipt ${esc(r.receipt_no)}</title><style>
      body{font:14px/1.5 "IBM Plex Sans",Arial,sans-serif;color:#0A1230;max-width:640px;margin:40px auto;padding:0 24px}
      h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin:24px 0}td{padding:8px 0;border-bottom:1px solid #dde3ea}td:first-child{color:#5b6b80;width:40%}
      .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0A1230;padding-bottom:16px}.small{font-size:12px;color:#5b6b80}</style></head><body>
      <div class="top"><div><h1>Receipt</h1><div class="small">Rising Oncologists' Alliance in Radiation Oncology (ROAR), India</div></div><div style="text-align:right"><b>${esc(r.receipt_no)}</b><br><span class="small">${esc(fmt(r.issued_at))}</span></div></div>
      <table><tr><td>Received from</td><td>${esc(r.name)}</td></tr><tr><td>Member number</td><td>${esc(r.member_no || '')}</td></tr>
      <tr><td>For</td><td>${esc(plan)} membership${r.period_until ? ', valid until ' + esc(fmt(r.period_until)) : ''}</td></tr>
      <tr><td>Amount</td><td><b>₹${esc(r.amount_inr)}</b></td></tr><tr><td>Payment reference</td><td>${esc(r.payment_ref || '')}</td></tr></table>
      <p class="small">This receipt was issued electronically by ROAR and does not need a signature.</p>
      <script>window.onload=function(){window.print()}<\/script></body></html>`);
    w.document.close();
  }
  async function qrMatrix(text) {
    if (!window.qrcode) await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = ROAR_VENDOR_portal_portal_js + 'qrcode-generator-1.4.4.js';
      s.integrity = 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k';
      s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = () => rej(new Error('QR library did not load'));
      document.head.appendChild(s);
    });
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
  }
  function qrSvg(mx) {
    const n = mx.length, q = 2;
    let d = '';
    mx.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + q} ${r + q}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0A1230"/></svg>`;
  }
  function saveCardImage(m, qr, approved, paid, isFounder) {
    const W = 1012, H = 638, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const grad = g.createLinearGradient(0, 0, W, H); grad.addColorStop(0, '#0A1230'); grad.addColorStop(1, '#22365c');
    g.fillStyle = grad; g.beginPath(); g.roundRect ? g.roundRect(0, 0, W, H, 36) : g.rect(0, 0, W, H); g.fill();
    g.fillStyle = '#fff'; g.font = '600 46px "IBM Plex Sans", Arial, sans-serif'; g.fillText('ROAR', 56, 92);
    g.fillStyle = '#F2553A'; g.font = '500 20px "IBM Plex Sans", Arial, sans-serif'; g.fillText("RISING ONCOLOGISTS' ALLIANCE IN RADIATION ONCOLOGY · INDIA", 56, 128);
    if (m.plan === 'founding' || m.plan === 'mentor') { g.fillStyle = '#F2553A'; g.font = '600 22px "IBM Plex Sans", Arial, sans-serif'; g.fillText(m.plan === 'mentor' ? 'MENTOR' : 'FOUNDING MEMBER', m.plan === 'mentor' ? W - 160 : W - 300, 92); }
    g.fillStyle = '#fff'; g.font = '600 54px "IBM Plex Sans", Arial, sans-serif'; g.fillText(m.full_name, 56, 340, W - 340);
    g.fillStyle = '#c9d3e2'; g.font = '400 26px "IBM Plex Sans", Arial, sans-serif'; g.fillText(R.CATEGORY_LABEL[m.category] || (m.plan === 'founding' ? "Founders' Council" : ''), 56, 386, W - 340);
    const cell = (label, val, x) => { g.fillStyle = '#9fb0c8'; g.font = '500 20px "IBM Plex Sans", Arial, sans-serif'; g.fillText(label.toUpperCase(), x, 500);
      g.fillStyle = '#fff'; g.font = '600 32px "IBM Plex Sans", Arial, sans-serif'; g.fillText(val, x, 542); };
    cell('Member no.', m.member_no || '', 56);
    cell('Valid until', m.plan === 'annual' ? (m.paid_until ? fmt(m.paid_until) : 'Awaiting payment') : (paid ? 'Life' : 'Awaiting payment'), 330);
    if (qr) {
      const n = qr.length, size = 220, s = size / (n + 4), x0 = W - 56 - size, y0 = H - 56 - size;
      g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size); g.fillStyle = '#0A1230';
      qr.forEach((row, r) => row.forEach((on, c) => { if (on) g.fillRect(x0 + (c + 2) * s, y0 + (r + 2) * s, Math.ceil(s), Math.ceil(s)); }));
    }
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `roar-card-${(m.member_no || 'member').toLowerCase()}.png`; a.click(); }, 'image/png');
  }

  // The membership card: two sides, turned with a drag, a tap or the button; the code on the back opens the certificate
  function memberCard(m, w, today, paid) {
    const approved = m.status === 'approved';
    const facts = [['Member no.', m.member_no || '—'], ['Membership', approved && isFounder ? "Founders' Council" : String(R.PLAN_LABEL[m.plan] || '').split(' (')[0]],
      ['Valid until', !approved ? '—' : m.plan === 'annual' ? (m.paid_until ? fmt(m.paid_until) : 'Awaiting payment') : (paid ? 'Life' : 'Awaiting payment')],
      ['Vote', approved && isFounder ? 'For life' : approved && w && today >= w.from && today <= w.until && ['resident', 'young_ro'].includes(m.category) ? 'Yes' : 'No'], ...(m.institution ? [['Institution', m.institution]] : [])];
    const FX = window.ROAR_FLOW, mine = store.get('roar-me') || {}, says = approved ? R.CATEGORY_LABEL[m.category] || (m.plan === 'founding' ? "Founders' Council" : 'Member') : 'Pending verification';
    const html = `<div class="flip${approved ? '' : ' pending'}" id="mcard" tabindex="0" role="group" aria-label="Your membership card. Press Enter to turn it over">
      <div class="flip-in"><div class="mc-front"><svg class="mc-l" viewBox="-160 -190 320 456" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${FX.rosette(212, [1, 1.35, 1.8, 2.4, 3.1, 4, 5, 6.1, 7.4])}</svg><i class="mc-gl" aria-hidden="true"></i>
          <div class="mc-lg"><svg class="logo-svg" viewBox="-6 -56 880 282" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M0 0H106A64 64 0 0 1 132 122L176 200H124L84 128H46V200H0ZM46 44H104A20 20 0 0 1 104 84H46ZM465 200L539 0H591L665 200H615L600 158H530L515 200ZM544 118H586L565 58ZM691 0H797A64 64 0 0 1 823 122L867 200H815L775 128H737V200H691ZM737 44H795A20 20 0 0 1 795 84H737Z"/><path d="M320 -8L331 -47L295 -47L306 -8Z" fill="#F2553A" fill-opacity="1.0"/><path d="M421 107L460 118L460 82L421 93Z" fill="#F2553A" fill-opacity="0.9"/><path d="M205 93L166 82L166 118L205 107Z" fill="#F2553A" fill-opacity="0.9"/><path d="M377.06 187.23L393.7 224.18L421.28 201.04L387.78 178.23Z" fill="#F2553A" fill-opacity="0.62"/><path d="M238.22 178.23L204.72 201.04L232.3 224.18L248.94 187.23Z" fill="#F2553A" fill-opacity="0.62"/><path fill="currentColor" fill-rule="evenodd" d="M211 100a102 102 0 1 0 204 0a102 102 0 1 0-204 0ZM251 100a62 62 0 1 0 124 0a62 62 0 1 0-124 0Z"/><path d="M314 85L318 43L308 43L312 85Z" fill="#F2553A" fill-opacity="1"/><path d="M328 101L370 105L370 95L328 99Z" fill="#F2553A" fill-opacity="1"/><path d="M298 99L256 95L256 105L298 101Z" fill="#F2553A" fill-opacity="1"/><path d="M321.88 112.13L345.81 146.88L353.47 140.45L323.41 110.85Z" fill="#F2553A" fill-opacity="0.72"/><path d="M302.59 110.85L272.53 140.45L280.19 146.88L304.12 112.13Z" fill="#F2553A" fill-opacity="0.72"/><circle cx="313" cy="100" r="31" fill="none" stroke="#F2553A" stroke-opacity=".45" stroke-width="2.5" stroke-dasharray="5 6"/><path d="M289 100H337M313 76V124" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><circle cx="313" cy="100" r="10" fill="#F2553A"/></svg></div>
          <div class="mc-n">${FX.face({ name: m.full_name, photo: mine.avatar })}<h2>${esc(m.full_name)}</h2><p>${esc(says)}</p></div><p class="mc-no">${esc(m.member_no || '')}</p></div>
        <div class="mc-back"><i class="mc-gl" aria-hidden="true"></i><h2>${esc(m.full_name)}</h2><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          ${approved ? '<div class="mc-q"><div id="mc-qr" aria-hidden="true"></div><span>Scan to check this card on roarin.org</span></div>' : ''}</div></div>
    </div>
    <div class="mcard-actions"><button class="btn btn-glass small" type="button" id="card-turn">Turn the card over</button>${approved ? '<button class="btn btn-glass small" type="button" id="card-png">Save card as image</button>' : ''}
      ${approved ? '<span class="muted">The code on the back opens your membership certificate, so anyone can check that the card is genuine.</span>' : ''}</div>`;
    const bind = () => {
      const flip = $('#mcard'); FX.lean(flip, 7, 1.02);
      const turner = FX.flipCard(flip); $('#card-turn').addEventListener('click', () => turner.turn());
      if (approved) (async () => {
        const no = await API.certificateNo(m);
        if (!no) return;
        const url = new URL('../certificate.html?no=' + encodeURIComponent(no), location.href).href;
        const qr = await qrMatrix(url);
        const holder = $('#mc-qr');
        if (holder && qr) holder.innerHTML = qrSvg(qr);
        const btn = $('#card-png');
        if (btn) btn.addEventListener('click', () => saveCardImage(m, qr, approved, paid, isFounder));
      })().catch(err => console.warn('card qr', err));
    };
    return { html, bind };
  }
  const isPaid = (m, today) => isFounder || (m.plan === 'annual' ? (m.paid_until && m.paid_until >= today) : !!m.payment_ref);   // the Founders' Council never pays

  async function dashboard() {
    const m = member;
    const approved = m.status === 'approved';
    const w = R.votingWindow(m);
    const today = R.todayIST();
    const [ballots, receipts] = approved ? await Promise.all([API.ballots(), API.myReceipts(m)]) : [[], new Set()];
    const results = {};
    await Promise.all(ballots.filter(b => b.status === 'closed').map(async b => { results[b.id] = await API.results(b); }));
    const firstName = m.full_name.replace(/^Dr\.?\s*/i, '').split(' ')[0];
    const paid = isPaid(m, today);
    const due = new Date(new Date(m.created_at).getTime() + R.VERIFY_DAYS * 864e5).toISOString();
    const voteState = !w ? null : today < w.from ? 'Not yet: your vote starts on ' + fmt(w.from) : today > w.until ? 'Ended: you passed the 6-year limit' : 'Within your voting window';

    const statusPanel = approved ? '' : `<div class="panel glass">
      <h2>Your application</h2>
      ${m.status === 'rejected' ? `<div class="notice bad"><b>Not approved.</b> Reason: ${esc(m.rejection_reason || '—')}</div>
        <form class="pform" id="appeal-form"><label for="appeal">Appeal to the Executive Council (Article 10), or explain what you've corrected</label>
        <textarea id="appeal" required maxlength="4000">${esc(m.appeal)}</textarea>
        <button class="btn btn-primary" style="margin-top:12px" type="submit">Send appeal and resubmit</button></form>` : `
      <ol class="timeline-steps">
        <li class="done"><div><b>Submitted</b><br><span class="muted">${fmtTime(m.created_at)}</span></div></li>
        <li class="${m.status === 'under_review' ? 'now' : m.status === 'submitted' ? 'now' : 'done'}"><div><b>Verification of your documents</b><br><span class="muted">By the Treasurer &amp; Memberships secretary, due by ${fmt(due)}</span></div></li>
        <li><div><b>Approved and payment</b><br><span class="muted">You'll get your member number and payment details</span></div></li>
      </ol>`}
    </div>`;

    const card = memberCard(m, w, today, paid);

    const payPanel = !approved ? '' : isFounder ? `<div class="panel glass">
      <h2>Membership</h2>
      <dl class="kv"><dt>Plan</dt><dd>Founders' Council · life member</dd><dt>Voting</dt><dd>For life (Article 15A)</dd></dl>
      <div class="mcert-row" id="mcert-row"></div>
    </div>` : `<div class="panel glass">
      <h2>Membership &amp; payment</h2>
      <dl class="kv"><dt>Plan</dt><dd>${esc(R.PLAN_LABEL[m.plan])}</dd>
        ${m.plan === 'founding' ? `<dt>Term</dt><dd>For life</dd><dt>Planned fee</dt><dd>${R.FOUNDING_FEE_TEXT}</dd>` : m.plan === 'mentor' ? `<dt>Term</dt><dd>For life</dd><dt>Planned fee</dt><dd>${R.MENTOR_FEE_TEXT}</dd>` : ''}
        <dt>Status</dt><dd>${m.fee_deferred ? 'Fee deferred (Article 8J)' : paid ? (m.plan === 'annual' ? 'Paid until ' + fmt(m.paid_until) : m.plan === 'founding' ? 'Payment recorded. See your receipts' : 'Paid for life') : 'Nothing due yet'}</dd></dl>
      ${!paid && !m.fee_deferred && approved && LIVE && cfg.payments && cfg.payments.razorpayKeyId
        ? `<div class="pay-online"><button class="btn btn-primary" id="pay-online" type="button">Pay online</button><span class="muted">UPI, cards or net banking, through Razorpay. Your membership updates within a minute.</span></div>`
        : !paid && !m.fee_deferred ? `<div class="notice" style="margin-top:14px">ROAR isn't collecting any payment yet. The Treasurer will write to you before anything is due.</div>` : ''}
      ${m.plan === 'annual' && m.paid_until && m.paid_until <= R.addMonths(today, 1) ? `<div class="notice warn" style="margin-top:14px">${m.paid_until < today ? `Your membership ended on ${fmt(m.paid_until)}. Renew within three months of that date to keep it.` : `Your membership ends on ${fmt(m.paid_until)}.`}
        ${LIVE && cfg.payments && cfg.payments.razorpayKeyId ? '<div style="margin-top:10px"><button class="btn btn-primary small" id="pay-online" type="button">Renew online</button></div>'
          : `<br>To renew, pay the annual fee as the Treasurer's email describes, quoting your member number <b>${esc(m.member_no)}</b>. Your receipt appears here once the payment is recorded.`}</div>` : ''}
      <div class="mcert-row" id="mcert-row"></div>
    </div>`;

    const payReceipts = approved ? await API.payReceipts(m).catch(() => []) : [];
    const receiptsPanel = !payReceipts.length ? '' : `<div class="panel glass" id="receipts">
      <h2>Receipts</h2>
      ${payReceipts.map((r, i) => `<div class="hub-row"><div><b>${esc(r.receipt_no)}</b><div class="when">${fmt(r.issued_at)} · ₹${esc(r.amount_inr)} · ${esc(R.PLAN_LABEL[r.plan] ? R.PLAN_LABEL[r.plan].split(' (')[0] : r.plan)}${r.period_until ? ' · until ' + fmt(r.period_until) : ''}</div></div>
        <button class="btn btn-glass small" type="button" data-receipt="${i}">Print</button></div>`).join('')}
    </div>`;
    const invitePanel = `<div class="panel glass" id="invite"><h2>Invite a colleague</h2><p class="muted" style="margin:0">Loading your invite link…</p></div>`;

    const vwPanel = !w || ['honorary', 'mentor'].includes(m.applying_as) ? '' : (() => {
      const span = Date.parse(w.until) - Date.parse(m.pg_start);
      const pos = d => Math.max(0, Math.min(100, (Date.parse(d) - Date.parse(m.pg_start)) / span * 100));
      return `<div class="panel glass">
        <h2>Your voting window</h2>
        <p style="margin:0">${isFounder ? "As a founder you keep voting rights for life (Article 15A)." : esc(voteState)}</p>
        <div class="vw-bar"><i style="left:${pos(w.from)}%;right:0"></i><span class="now" style="left:${pos(today)}%" title="Today"></span></div>
        <div class="vw-labels"><span>PG start ${fmt(m.pg_start)}</span><span>Vote from ${fmt(w.from)}</span><span>Until ${fmt(w.until)}</span></div>
        ${w.estimated ? '<p class="hint muted" style="font-size:.82rem;margin:10px 0 0">The end date is estimated from a 3-year course. It will be fixed when your completion date is added.</p>' : ''}
        ${m.clock_pause_months ? `<p style="font-size:.88rem;margin:10px 0 0">Approved pause: ${m.clock_pause_months} months.</p>` : ''}
        <details style="margin-top:14px"><summary class="linklike" style="text-decoration:none">Request a pause on the 6-year clock</summary>
          <form class="pform" id="pause-form" style="margin-top:12px"><label for="pause">Reason and dates: parental leave, documented serious illness, or a full-time research degree (up to 24 months in total)</label>
          <textarea id="pause" required maxlength="2000">${esc(m.clock_pause_request)}</textarea>
          <button class="btn btn-glass small" style="margin-top:10px" type="submit">Send request</button></form>
        </details>
      </div>`;
    })();

    const ballotHTML = b => {
      const voted = receipts.has(b.id);
      const now = new Date().toISOString();
      const live = b.status === 'open' && now >= b.opens_at && now <= b.closes_at;
      const elig = R.canVote(m, b, { isFounder });
      let action = '';
      if (b.status === 'closed') {
        const r = results[b.id];
        const res = (r && r.results) || {};
        const total = Object.values(res).reduce((a, c) => a + c, 0) || 1;
        action = `<div>${b.options.map(o => `<div class="res-row"><span>${esc(o)}</span><span class="bar"><i style="width:${(res[o] || 0) / total * 100}%"></i></span><span>${res[o] || 0}</span></div>`).join('')}</div>`;
      } else if (voted) action = '<div class="notice" style="margin:0">✓ Your vote is recorded. Ballots are secret: nobody, not even the founders, can see how you voted.</div>';
      else if (!live) action = `<p class="muted" style="margin:0">Opens ${fmtTime(b.opens_at)}.</p>`;
      else if (!elig.ok) action = `<div class="notice warn" style="margin:0">${esc(elig.reason)}${elig.needsRedeclare ? ' <button class="btn btn-glass small" data-redeclare style="margin-left:8px">My PG dates are correct</button>' : ''}</div>`;
      else action = `<div class="opts">${b.options.map(o => `<button class="btn btn-glass" data-vote="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
      return `<div class="ballot" data-id="${esc(b.id)}">
        <div class="meta-row"><span class="tag">${esc(b.kind)}</span><span class="tag tag-quiet">${b.status === 'closed' ? 'Closed' : live ? 'Voting open' : 'Upcoming'}</span></div>
        <h3>${esc(b.title)}</h3>
        <div class="when">${fmtTime(b.opens_at)} – ${fmtTime(b.closes_at)}</div>
        ${b.description ? `<p style="font-size:.92rem">${esc(b.description)}</p>` : ''}
        ${action}
      </div>`;
    };
    const ballotsPanel = !approved ? '' : `<div class="panel glass">
      <h2>Ballots</h2>
      ${ballots.length ? ballots.map(ballotHTML).join('') : '<p class="muted" style="margin:0">No ballots yet. Elections and consultations will appear here.</p>'}
    </div>`;

    const profilePanel = `<div class="panel glass">
      <h2>Your details</h2>
      <dl class="kv">
        <dt>Email</dt><dd>${esc(m.email)}</dd>
        <dt>Applying as</dt><dd>${esc({ resident: 'RO resident', post_pg: 'Young RO', honorary: 'Honorary member', mentor: 'Mentor' }[m.applying_as])}${m.specialty ? ' · ' + esc(m.specialty) : ''}</dd>
        <dt>Course</dt><dd>${esc(m.course || '—')}</dd>
        ${m.plan === 'mentor' ? `<dt>PG completed</dt><dd>${fmt(m.pg_completion)}</dd>` : `<dt>PG dates</dt><dd>${fmt(m.pg_start)} to ${m.pg_completion ? fmt(m.pg_completion) : 'in progress'}</dd>`}
        <dt>Documents</dt><dd>${m.plan === 'mentor' ? (m.proof_path ? 'Uploaded' : 'Missing') : m.id_card_path && m.proof_path ? 'ID card and proof uploaded' : 'Missing'}</dd>
      </dl>
      <form class="pform" id="profile-form" style="margin-top:16px">
        <div class="row"><div><label for="p-phone">WhatsApp number</label><input id="p-phone" type="tel" maxlength="40" autocomplete="tel"${isFounder ? '' : ' required'} value="${esc(m.phone)}"></div>
          <div><label for="p-alt">Alternate number (optional)</label><input id="p-alt" type="tel" maxlength="40" value="${esc(m.alt_phone)}"></div></div>
        <div class="row one"><div><label for="p-inst">Current institution</label><input id="p-inst" value="${esc(m.institution)}"></div></div>
        <div class="row"><div><label for="p-city">City</label><input id="p-city" value="${esc(m.city)}"></div>
          <div><label for="p-state">State / UT</label><select id="p-state"><option value="">—</option>${R.STATES.map(s => `<option${m.state === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div></div>
        <button class="btn btn-glass small" type="submit">Save changes</button>
        <p class="hint">PG dates are locked after verification. To correct them, <a href="../contact.html?topic=Membership">contact us</a>.</p>
      </form>
    </div>`;

    // Mentors: what they offered, which they can change at any time
    const offers = m.mentor_form || {};
    const mentorPanel = m.plan !== 'mentor' ? '' : `<div class="panel glass">
      <h2>How I'd like to help</h2>
      <form class="pform" id="mform">
        <div class="hub-checks stack">${R.MENTOR_QUESTIONS.map(([k, , l]) => `<label><input type="checkbox" name="${k}"${offers[k] ? ' checked' : ''}> ${l.replace('their', 'my')}</label>`).join('')}</div>
        <div class="row one" style="margin-top:14px"><div><label for="mf-note">Notes for the Founders' Council (optional)</label><textarea id="mf-note" rows="2" maxlength="1000">${esc(offers.note)}</textarea></div></div>
        <button class="btn btn-glass small" type="submit">Save changes</button>
        ${approved ? '<p class="hint">Your listing for members, with your areas and how many mentees you take, is under <a href="#mentorship">Mentorship</a>. You can add, edit or pause it there.</p>' : ''}
      </form></div>`;

    const P = window.ROAR_PHONE && window.ROAR_PHONE.on && full ? window.ROAR_PHONE : null;   // on phones the card is on You
    root.innerHTML = `
      ${!LIVE ? '<div class="notice">Demo mode: this member lives only in this browser. Verify the application in the <a href="../council/#/members">Founders\' console</a> (sign in as the Treasurer).</div>' : ''}
      <div class="dash-head">
        <div><span class="eyebrow">Member portal</span><h1>${P ? 'Membership' : `Hello, ${esc(firstName)}.`}</h1></div>
        <button class="btn btn-glass small" id="out">Sign out</button>
      </div>
      <div class="dash${P ? ' p-noflip' : ''}">
        <div>${statusPanel}${card.html}${payPanel}${mentorPanel}${receiptsPanel}${profilePanel}</div>
        <div>${invitePanel}${vwPanel}${ballotsPanel}</div>
      </div>`;

    $('#out').addEventListener('click', async () => { await API.signOut(); render(); });

    // Membership certificate: the number has a check code, so it comes from the database
    const certRow = $('#mcert-row');
    if (certRow && m.status === 'approved') (async () => {
      let no = null;
      if (LIVE) { const { data, error } = await sb.rpc('my_membership_certificate'); if (error) throw error; no = data; }
      else no = R.demoCertificateNo(m);
      if (no) certRow.innerHTML = `<h3>Membership certificate</h3><p class="muted">A printable certificate with your name and member number. Anyone can check it online with the number <b>${esc(no)}</b>.</p>
        <a class="btn btn-glass small" href="../certificate.html?no=${encodeURIComponent(no)}${LIVE ? "" : "&offline"}" target="_blank" rel="noopener">Open my certificate</a>`;
    })().catch(err => console.warn('certificate', err));

    // Receipts: print one in a new window
    root.querySelectorAll('[data-receipt]').forEach(b => b.addEventListener('click', () => printReceipt(payReceipts[+b.dataset.receipt])));

    // Invite a colleague
    (async () => {
      const r = await API.referrals(sess);
      const link = new URL('../membership.html?ref=' + r.code, location.href).href;
      const text = 'I am a member of ROAR, the national body for radiation oncology residents and young radiation oncologists in India. Join here: ' + link;
      $('#invite').innerHTML = `<h2>Invite a colleague</h2>
        <p style="margin:0 0 10px">Share your link. Applications made from it are counted here.</p>
        <div class="invite-link"><input readonly value="${esc(link)}" aria-label="Your invite link" id="inv-link"><button class="btn btn-glass small" type="button" id="inv-copy">Copy</button></div>
        <p style="margin:10px 0 0"><a class="btn btn-glass small" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Share on WhatsApp</a>
          <a class="btn btn-glass small" href="mailto:?subject=${encodeURIComponent('Join ROAR')}&body=${encodeURIComponent(text)}">Email</a></p>
        <p class="muted" style="margin:12px 0 0">${r.applied ? `${r.applied} ${r.applied === 1 ? 'colleague has' : 'colleagues have'} applied from your link; ${r.approved} approved.` : 'Nobody has applied from your link yet.'}</p>`;
      $('#inv-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { $('#inv-link').select(); } });
    })().catch(err => { const el = $('#invite'); if (el) el.remove(); console.warn('invite', err); });

    card.bind();

    const mform = $('#mform');
    if (mform) mform.addEventListener('submit', async e => {
      e.preventDefault();
      const next = { ...offers, ...Object.fromEntries(R.MENTOR_QUESTIONS.map(([k]) => [k, mform.elements[k].checked])), note: $('#mf-note').value.trim() || null };
      try { await API.update(m, { mentor_form: next }); toast('Saved'); render(); } catch (err) { fail(err); }
    });
    const af = $('#appeal-form');
    if (af) af.addEventListener('submit', async e => {
      e.preventDefault();
      try { await API.update(m, { appeal: $('#appeal').value.trim(), status: 'submitted' }); toast('Appeal sent'); render(); } catch (err) { fail(err); }
    });
    const pf = $('#pause-form');
    if (pf) pf.addEventListener('submit', async e => {
      e.preventDefault();
      try { await API.update(m, { clock_pause_request: $('#pause').value.trim() }); toast('Request sent to the Membership Committee'); render(); } catch (err) { fail(err); }
    });
    $('#profile-form').addEventListener('submit', async e => {
      e.preventDefault();
      const v = s => $(s).value.trim() || null;
      if (v('#p-phone') ? !R.phoneOk(v('#p-phone')) : !isFounder) return toast('Please enter a WhatsApp number with at least 10 digits.', true);
      if (v('#p-alt') && !R.phoneOk(v('#p-alt'))) return toast('The alternate number needs at least 10 digits.', true);
      try { await API.update(m, { phone: v('#p-phone'), alt_phone: v('#p-alt'), institution: v('#p-inst'), city: v('#p-city'), state: v('#p-state') }); toast('Saved'); render(); } catch (err) { fail(err); }
    });
    root.querySelectorAll('.ballot').forEach(el => {
      const b = ballots.find(x => x.id === el.dataset.id);
      el.querySelectorAll('[data-vote]').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm(`Cast your vote for "${btn.dataset.vote}"? You can't change it afterwards.`)) return;
        try { await API.cast(b, btn.dataset.vote, m, isFounder); toast('Vote cast'); render(); } catch (err) { fail(err); }
      }));
      const rd = el.querySelector('[data-redeclare]');
      if (rd) rd.addEventListener('click', async () => {
        try { await API.update(m, { redeclared_at: new Date().toISOString() }); toast('Thank you. Your PG dates are confirmed.'); render(); } catch (err) { fail(err); }
      });
    });
  }

  openPage();
})();
