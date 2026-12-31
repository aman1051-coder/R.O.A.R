// Messages and notifications in the header: the two round buttons with their counts, and the panel each one opens.
// Works on every page. Inside My ROAR the lists come from Community (live or demo, portal/community.js) and portal/push.js
// keeps the counts current; on the website's own pages they are read once from the database with the member's sign-in.
(() => {
  'use strict';
  const root = document.body.dataset.root || '';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const KINDS = { messages: ['Messages', 'community/messages', 'All messages'], notifications: ['Notifications', 'community/notifications', 'All notifications'] };
  const ago = d => { const m = Math.round((Date.now() - Date.parse(d)) / 6e4); return m < 1 ? 'now' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : m < 10080 ? Math.round(m / 1440) + ' d' : new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
  const ini = n => String(n || '?').replace(/^dr\.?\s+/i, '').split(/\s+/).slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('');
  const cut = (s, n) => { s = String(s || '').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  // What a notification says and where it leads. Community's own page uses this too.
  const SAYS = { like: ['heart', 'liked your post'], comment: ['comment', 'commented on your post'], reply: ['comment', 'replied to you'], follow: ['users', 'followed you'],
    mention: ['hash', 'mentioned you'], quote: ['edit', 'quoted your post'], accepted: ['check', 'accepted your answer'], repost: ['quote', 'reposted your post'], deadline: ['clock', ''], interest: ['users', ''], watch: ['bell', 'replied on a post you follow'],
    pair: ['users', ''], hall: ['clock', ''], meet: ['place', ''], tea: ['cup', ''], part: ['list', ''] };
  const OWN = { deadline: 'careers/conferences', interest: 'careers/research', pair: 'community/partners', hall: 'community/hall', meet: 'community/meet', tea: 'community/tea', part: 'community/fractions' };   // the note is a whole sentence, and this is the page it leads to
  function describe(n) {
    const [icon, verb] = SAYS[n.kind] || ['bell', n.kind], a = n.actor || { display_name: 'Someone', username: '' };
    const own = n.kind in OWN;
    return { icon, verb, own, name: a.display_name, avatar: n.actor && n.actor.avatar_path, note: n.note || '',
      href: own ? '#' + (n.link || OWN[n.kind]) : n.kind === 'follow' ? '#community/u/' + encodeURIComponent(a.username) : '#community/p/' + (n.post_id || ''),
      snip: n.comment ? n.comment.body : n.post ? (n.post.title || n.post.body) : '' };
  }

  // ---------------------------------------------------------------- where the lists come from
  const community = () => window.ROAR_COMMUNITY && window.ROAR_COMMUNITY.peek ? window.ROAR_COMMUNITY : null;
  function rest() {
    const cfg = window.ROAR_CONFIG || {}, me = window.ROAR_ACCOUNT && window.ROAR_ACCOUNT.current(), s = me && me.session;
    const token = s && s.access_token;
    if (!cfg.supabaseUrl || !token || (s.expires_at && s.expires_at * 1000 < Date.now() + 5000)) return null;
    const h = { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    const get = async (path, o) => { const r = await fetch(cfg.supabaseUrl + '/rest/v1/' + path, { headers: h, ...o }); if (!r.ok) throw new Error('Could not load. Open My ROAR to sign in again.'); return r; };
    const WHO = 'id,username,display_name,avatar_path';
    return {
      myId: s.user && s.user.id,
      notifications: async () => (await get(`notifications?select=*,actor:profiles!notifications_actor_id_fkey(${WHO}),post:posts!notifications_post_id_fkey(id,title,body),comment:comments!notifications_comment_id_fkey(id,body)&order=created_at.desc&limit=8`)).json(),
      messages: async () => (await get('rpc/dm_inbox', { method: 'POST', body: '{}' })).json(),
      counts: async () => {
        const [n, d] = await Promise.all([get('notifications?select=id&read=eq.false&limit=1', { headers: { ...h, Prefer: 'count=exact' } }), get('rpc/dm_unread', { method: 'POST', body: '{}' })]);
        const m = await d.json();
        return { notifs: +(n.headers.get('content-range') || '/0').split('/')[1] || 0, chats: (m && m.chats) || 0, requests: (m && m.requests) || 0 };
      },
      markRead: (id = '') => get('notifications?read=eq.false' + (id && '&id=eq.' + id), { method: 'PATCH', keepalive: true, headers: { ...h, Prefer: 'return=minimal' }, body: '{"read":true}' }),
      photos: async () => ({}),
    };
  }
  const source = () => community() ? community().peek : rest();

  // ---------------------------------------------------------------- counts on the buttons
  let last = { notifs: 0, chats: 0, requests: 0 }, painted = false;
  function counts(c) {
    const was = last; last = c || last;
    const n = { messages: last.chats + last.requests, notifications: last.notifs }, before = { messages: was.chats + was.requests, notifications: was.notifs };
    document.querySelectorAll('[data-panel]').forEach(b => {
      const k = b.dataset.panel, el = b.querySelector('.hdr-n'), label = KINDS[k][0];
      if (el) { el.hidden = !n[k]; el.textContent = n[k] > 99 ? '99+' : n[k]; }
      b.classList.toggle('has-new', !!n[k]);
      b.setAttribute('aria-label', n[k] ? `${label}, ${n[k]} new` : label);
      const say = b.querySelector('[data-say]'); if (say) say.textContent = n[k] ? `${n[k]} new` : 'Nothing new';
      if (c && painted && n[k] > before[k]) { b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); }   // something arrived just now
    });
    if (c) painted = true;
  }
  async function websiteCounts() {   // on the website's own pages: at most once a minute
    if (document.body.dataset.page === 'portal' || !document.querySelector('[data-panel]')) return;
    try {
      const kept = JSON.parse(sessionStorage.getItem('roar-inbox') || 'null');
      if (kept && Date.now() - kept.at < 6e4) return counts(kept.c);
      const s = rest(); if (!s) return;
      const c = await s.counts();
      sessionStorage.setItem('roar-inbox', JSON.stringify({ at: Date.now(), c })); counts(c);
    } catch (e) { }
  }

  // ---------------------------------------------------------------- the panel
  let open = null;   // { kind, btn, el }
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sheet = () => innerWidth <= 720;
  function close(focus) {
    if (!open) return;
    const { el, btn, veil } = open; open = null;
    if (btn.isConnected) { btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus(); }
    el.classList.add('leaving'); veil.classList.add('leaving');
    const gone = () => { el.remove(); veil.remove(); };
    if (still()) return gone();
    el.addEventListener('animationend', gone, { once: true }); setTimeout(gone, 320);
  }
  function put(el, btn) {
    if (sheet()) { el.style.cssText = ''; return; }
    const r = btn.getBoundingClientRect(), w = el.offsetWidth, left = Math.max(12, Math.min(r.right - w + 6, innerWidth - w - 12));
    el.style.left = left + 'px'; el.style.top = Math.min(r.bottom + 10, innerHeight - 200) + 'px';
    el.style.setProperty('--from', Math.round(r.left + r.width / 2 - left) + 'px');   // it grows out of the button
  }
  const row = r => `<a class="ib-row${r.unread ? ' unread' : ''}"${r.note ? ` data-note="${esc(r.note)}"` : ''} href="${esc(r.href)}">
      <span class="ib-av" aria-hidden="true">${r.avatar ? `<img alt="" data-photo="${esc(r.avatar)}" data-ini="${esc(ini(r.name))}">` : r.own ? svg('M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM12 8v4l3 2') : esc(ini(r.name))}</span>
      <span class="ib-t"><span>${r.html}</span>${r.snip ? `<small>${esc(r.snip)}</small>` : ''}</span>
      <time>${esc(ago(r.at))}</time>${r.unread ? '<i class="ib-dot"><span class="sr-only">New</span></i>' : ''}</a>`;
  function noteRows(list) {
    return list.slice(0, 8).map(n => { const d = describe(n); return { note: n.id, href: d.href, name: d.name, avatar: d.avatar, own: d.own, unread: !n.read, at: n.created_at, html: d.own ? esc(d.note) : `<b>${esc(d.name)}</b> ${esc(d.verb)}`, snip: cut(d.snip, 90) }; });
  }
  function chatRows(list, myId) {
    return list.slice(0, 8).map(c => {
      const o = (c.members || []).filter(m => m.id !== myId), l = c.last, name = c.is_group ? c.title || 'Group' : (o[0] || {}).display_name || 'Former member';
      const what = !l ? '' : l.deleted ? 'Message deleted' : l.image && !l.body ? 'Sent a photo' : l.post && !l.body ? 'Shared a post' : l.body || '';
      return { href: '#community/messages/' + c.id, name, avatar: !c.is_group && o[0] && o[0].avatar_path, unread: (+c.unread > 0 && !c.muted) || c.status === 'request', at: (l && l.created_at) || c.last_message_at || new Date().toISOString(),
        html: `<b>${esc(name)}</b>${c.status === 'request' ? ' <em class="ib-tag">Request</em>' : ''}`, snip: cut((l && l.sender_id === myId ? 'You: ' : '') + what, 90) };
    });
  }
  async function show(kind, btn) {
    const [title, page, all] = KINDS[kind], src = source();
    if (!src) { location.href = `${root}portal/#${page}`; return; }
    const veil = document.createElement('div'); veil.className = 'ib-veil';
    const el = document.createElement('section');
    el.className = 'ib'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<header><h2>${title}</h2>${kind === 'notifications' ? '<button type="button" class="ib-act" data-ib="read" hidden>Mark all as read</button>' : `<a class="ib-act" href="${root}portal/#community/messages">New message</a>`}
        <button type="button" class="ib-x" data-ib="close" aria-label="Close">${svg('M6 6l12 12M18 6L6 18')}</button></header>
      <div class="ib-list" aria-live="polite"><p class="ib-wait"><i></i><i></i><i></i><span class="sr-only">Loading</span></p></div>
      <footer><a class="btn btn-glass small" href="${root}portal/#${page}">${all}</a></footer>`;
    document.body.append(veil, el);
    open = { kind, btn, el, veil };
    btn.setAttribute('aria-expanded', 'true'); btn.classList.remove('ring');
    const m = document.querySelector('.acct-menu'), ab = document.querySelector('.acct-btn'); if (m) { m.hidden = true; ab.setAttribute('aria-expanded', 'false'); }
    put(el, btn); el.focus({ preventScroll: true });
    veil.addEventListener('click', () => close());
    el.addEventListener('click', async e => {
      if (e.target.closest('[data-ib="close"]')) return close(true);
      const rd = e.target.closest('[data-ib="read"]');
      if (rd) {
        rd.disabled = true;
        try { await src.markRead(); el.querySelectorAll('.unread').forEach(x => x.classList.remove('unread')); el.querySelectorAll('.ib-dot').forEach(x => x.remove()); rd.hidden = true; sessionStorage.removeItem('roar-inbox'); counts({ ...last, notifs: 0 }); if (window.ROAR_PUSH) window.ROAR_PUSH.refresh(); }
        catch (err) { rd.disabled = false; }
        return;
      }
      const one = e.target.closest('.ib-row.unread[data-note]');
      if (one) {   // opening a notification marks that one as read
        one.classList.remove('unread'); one.querySelectorAll('.ib-dot').forEach(x => x.remove());
        sessionStorage.removeItem('roar-inbox'); counts({ ...last, notifs: Math.max(0, last.notifs - 1) });
        Promise.resolve(src.markRead(one.dataset.note)).catch(() => { }).then(() => window.ROAR_PUSH && window.ROAR_PUSH.refresh());   // if it failed, the true count comes back
      }
      if (e.target.closest('a')) close();
    });
    const box = el.querySelector('.ib-list');
    try {
      const list = await src[kind](), rows = kind === 'messages' ? chatRows(list, src.myId) : noteRows(list);
      if (!el.isConnected) return;
      box.innerHTML = rows.length ? rows.map(r => row({ ...r, href: document.body.dataset.page === 'portal' ? r.href : `${root}portal/${r.href}` })).join('')
        : `<p class="ib-none">${kind === 'messages' ? 'No messages yet. Write to a colleague, or start a group for your department.' : 'Nothing yet. Answers, comments, mentions and new followers show up here.'}</p>`;
      const rd = el.querySelector('[data-ib="read"]'); if (rd) rd.hidden = !list.some(n => !n.read);
      const pics = [...box.querySelectorAll('img[data-photo]')], got = pics.length ? await src.photos([...new Set(pics.map(i => i.dataset.photo))]).catch(() => ({})) : {};
      pics.forEach(i => { if (got[i.dataset.photo]) i.src = got[i.dataset.photo]; else i.replaceWith(i.dataset.ini); });
    } catch (err) { box.innerHTML = `<p class="ib-none">${esc(err.message || 'Could not load.')}</p>`; }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-panel]'); if (!b) return;
    e.preventDefault();
    const same = open && open.btn === b;
    close();
    if (!same) show(b.dataset.panel, b);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) close(true); });
  addEventListener('resize', () => { if (open) put(open.el, open.btn); });
  addEventListener('scroll', () => { if (open && !sheet()) put(open.el, open.btn); }, { passive: true });
  document.addEventListener('roar:nav', () => { counts(); websiteCounts(); });
  addEventListener('hashchange', () => close());

  window.ROAR_PANEL = { counts, close, describe };
  setTimeout(websiteCounts, 400);
})();
