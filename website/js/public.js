// Libraries are served from ROAR's own site (website/vendor), not a third-party CDN
const ROAR_VENDOR_js_public_js = new URL('../vendor/', (document.currentScript && document.currentScript.src) || location.href).href;
// Public website: content and forms backed by the database.
// Live (js/config.js filled in): reads published content from Supabase and saves forms there.
// Not live: forms post to Netlify Forms. If this browser has the Founders' console demo data,
// pages preview it with a banner; otherwise the live sections show their empty states.
(function () {
  'use strict';
  const cfg = window.ROAR_CONFIG || {};
  const LIVE = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const DEMO_KEY = 'roar-council-demo-v3';
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toISOString().slice(0, 10);

  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const RT = window.ROAR_RICH;   // links in text (js/rich.js)
  const fmtDay = (v, opts) => v ? new Date(v.length === 10 ? v + 'T00:00:00+05:30' : v).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', ...(opts || { dateStyle: 'medium' }) }) : '';

  // ------------------------------------------------------------------
  // Data
  // ------------------------------------------------------------------
  let sb = null;
  let demo = null;
  if (!LIVE && window.ROAR_DEMO_OK) { try { demo = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) { demo = null; } }

  function loadSupabase() {
    if (!LIVE) return Promise.resolve(null);
    if (sb) return Promise.resolve(sb);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = ROAR_VENDOR_js_public_js + 'supabase-2.45.4.min.js';
      s.onload = () => { sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false } }); res(sb); };
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  // Published rows of a table (or the public_ambassadors view)
  async function list(table) {
    if (LIVE) {
      const client = await loadSupabase();
      const q = table === 'public_ambassadors' ? client.from(table).select('*') : client.from(table).select('*').eq('published', true);
      const { data, error } = await q;
      if (error) { console.warn(table, error); return []; }
      return data || [];
    }
    if (!demo) return [];
    if (table === 'public_ambassadors') {
      return (demo.institutions || []).filter(i => i.status === 'appointed' && i.show_public && i.ambassador_name)
        .map(i => ({ institution: i.name, city: i.city, state: i.state, region: i.region, ambassador_name: i.ambassador_name }));
    }
    return (demo[table] || []).filter(r => r.published && !r.members_only);
  }

  window.ROAR_PUBLIC = { list };   // used by js/search.js

  async function submit(table, row) {
    const client = await loadSupabase();
    const { error } = await client.from(table).insert(row);
    if (error) throw error;
  }

  // ------------------------------------------------------------------
  // Renderers (each runs only if its container is on the page)
  // ------------------------------------------------------------------
  const KIND_ICON = {
    Conference: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/>',
    Workshop: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    Webinar: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    Course: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    'Contouring session': '<path d="M12 3c5 0 9 3.5 9 8.5S17 21 12 21 3 16.5 3 11.5 7 3 12 3z"/><path d="M12 8c2.5 0 4 1.5 4 3.5S14.5 16 12 16s-4-2-4-4.5S9.5 8 12 8z"/>',
    Deadline: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    Meeting: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  };
  const icon = k => `<div class="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${KIND_ICON[k] || KIND_ICON.Course}</svg></div>`;

  const dayPart = (v, o) => new Date(v + 'T00:00:00+05:30').toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', ...o });
  const whenText = e => e.ends_on && e.ends_on !== e.starts_on
    ? `${fmtDay(e.starts_on, { day: 'numeric', month: 'short' })} – ${fmtDay(e.ends_on, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : fmtDay(e.starts_on, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (RT.hours(e) ? ', ' + RT.hours(e) : '');
  const daysTo = v => Math.round((new Date(v + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 864e5);
  const countdown = e => {
    if (e.starts_at && e.starts_on === today) {   // a session with set hours
      if (Date.now() < Date.parse(e.starts_at)) return '<span class="ev-soon">Today</span>';
      if (Date.now() > Date.parse(e.ends_at)) return '<span class="ev-soon">Ended</span>';
    }
    if (e.starts_on <= today && (e.ends_on || e.starts_on) >= today) return '<span class="ev-soon now">Happening now</span>';
    const n = daysTo(e.starts_on);
    return n < 0 ? '' : n === 0 ? '<span class="ev-soon">Today</span>' : n === 1 ? '<span class="ev-soon">Tomorrow</span>' : n <= 30 ? `<span class="ev-soon">In ${n} days</span>` : '';
  };
  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I_CAL = SVG('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>');
  const I_PIN = SVG('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>');
  const I_ORG = SVG('<path d="M3 21h18M5 21V8l7-4 7 4v13M10 21v-5h4v5"/>');
  const icsData = e => esc(JSON.stringify({ id: e.id, title: e.title, starts_on: e.starts_on, ends_on: e.ends_on, city: e.city, description: e.description, url: e.url, starts_at: e.starts_at, ends_at: e.ends_at, platform: e.platform }));
  const place = e => [e.format, e.platform && e.platform !== 'Other' ? e.platform : '', e.city].filter(Boolean).map(esc).join(' · ');
  // Online sessions are joined from My ROAR, where approved members get the link
  const joinBtn = (e, cls) => e.platform && e.starts_at && new Date(e.ends_at) > new Date() ? `<a class="btn btn-primary${cls}" href="portal/#learning/events">Join from My ROAR</a>` : '';

  function eventCard(e) {
    return `<article class="ev-row${e.roar_event ? ' roar' : ''}" id="event-${esc(e.id)}">
      <div class="ev-date" aria-hidden="true"><span>${dayPart(e.starts_on, { month: 'short' })}</span><b>${dayPart(e.starts_on, { day: 'numeric' })}</b><small>${dayPart(e.starts_on, { weekday: 'short' })}</small></div>
      <div class="ev-body">
        <div class="meta-row"><span class="tag">${esc(e.kind)}</span>${e.roar_event ? '<span class="tag tag-roar">ROAR event</span>' : ''}${countdown(e)}</div>
        <h3>${esc(e.title)}</h3>
        <ul class="ev-facts"><li>${I_CAL}${whenText(e)}</li>${place(e) ? `<li>${I_PIN}${place(e)}</li>` : ''}${e.organiser ? `<li>${I_ORG}${esc(e.organiser)}</li>` : ''}</ul>
        ${e.description ? `<p class="ev-desc">${RT.html(e.description)}</p>` : ''}
        <div class="ev-actions">${joinBtn(e, ' small')}${safeUrl(e.url) ? `<a class="btn btn-${joinBtn(e, '') ? 'glass' : 'primary'} small" href="${safeUrl(e.url)}" target="_blank" rel="noopener">Details and registration ↗</a>` : ''}
          <a class="btn btn-glass small" href="#" data-ics="${icsData(e)}">Add to calendar</a></div>
      </div>
    </article>`;
  }
  // The same event, in a pop-up (opened from the home page)
  function eventPopup(e, from) {
    if (!window.ROAR_POPUP) { location.href = 'events.html#event-' + e.id; return; }
    window.ROAR_POPUP.open({
      eyebrow: esc(e.kind) + (e.roar_event ? ' · ROAR event' : ''),
      title: esc(e.title),
      body: `<div class="ev-pop">
          <div class="ev-date" aria-hidden="true"><span>${dayPart(e.starts_on, { month: 'short' })}</span><b>${dayPart(e.starts_on, { day: 'numeric' })}</b><small>${dayPart(e.starts_on, { weekday: 'short' })}</small></div>
          <ul class="ev-facts"><li>${I_CAL}${whenText(e)}</li>${place(e) ? `<li>${I_PIN}${place(e)}</li>` : ''}${e.organiser ? `<li>${I_ORG}${esc(e.organiser)}</li>` : ''}${countdown(e) ? `<li>${countdown(e)}</li>` : ''}</ul>
        </div>
        ${e.description ? `<p class="ev-desc">${RT.html(e.description)}</p>` : ''}
        <div class="ev-actions">${joinBtn(e, '')}${safeUrl(e.url) ? `<a class="btn btn-${joinBtn(e, '') ? 'glass' : 'primary'}" href="${safeUrl(e.url)}" target="_blank" rel="noopener">Details and registration ↗</a>` : ''}
          <a class="btn btn-glass" href="#" data-ics="${icsData(e)}">Add to calendar</a>
          <a class="btn btn-glass" href="events.html">Full calendar</a></div>
        ${e.roar_event ? '' : '<p class="note">Listed for information. Check dates and fees on the organiser\'s site.</p>'}`,
    }, from);
  }
  function newsPopup(a, from) {
    if (!window.ROAR_POPUP) { location.href = 'news.html#news-' + a.id; return; }
    window.ROAR_POPUP.open({
      eyebrow: 'News · ' + esc(fmtDay(a.created_at, { day: 'numeric', month: 'long', year: 'numeric' })),
      title: esc(a.title),
      body: `<div class="news-text">${RT.html(a.body)}</div>
        <div class="ev-actions"><a class="btn btn-glass" href="news.html">All news</a></div>`,
    }, from);
  }

  // "Add to calendar": a small .ics file that phones and Outlook/Google Calendar open directly
  function icsFile(e) {
    const d = v => String(v).replace(/-/g, ''), utc = v => new Date(v).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const end = new Date((e.ends_on || e.starts_on) + 'T00:00:00Z'); end.setUTCDate(end.getUTCDate() + 1);
    const t = v => String(v || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ROAR//Events//EN', 'BEGIN:VEVENT', `UID:${e.id || d(e.starts_on)}@roar`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, ...(e.starts_at ? [`DTSTART:${utc(e.starts_at)}`, `DTEND:${utc(e.ends_at)}`] : [`DTSTART;VALUE=DATE:${d(e.starts_on)}`, `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, '')}`]), `SUMMARY:${t(e.title)}`,
      e.description ? `DESCRIPTION:${t(RT.plain(e.description))}` : '', e.city ? `LOCATION:${t(e.city)}` : e.platform ? 'LOCATION:Online: join from https://roarin.org/portal/#learning/events' : '', /^https?:\/\//.test(e.url || '') ? `URL:${e.url}` : '',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
    a.download = String(e.title || 'roar-event').replace(/[^\w]+/g, '-').slice(0, 50) + '.ics';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  document.addEventListener('click', ev => {
    const a = ev.target.closest('[data-ics]'); if (!a || a.closest('[data-members-zone]')) return;
    ev.preventDefault();
    try { icsFile(JSON.parse(a.dataset.ics)); } catch (err) { console.warn(err); }
  });

  function oppCard(o) {
    const soon = o.deadline && (new Date(o.deadline) - new Date(today)) / 864e5 <= 14;
    return `<article class="card opp">
      <div class="meta-row"><span class="tag">${esc(o.kind)}</span>${o.deadline ? `<span class="tag ${soon ? 'tag-roar' : 'tag-quiet'}">Apply by ${fmtDay(o.deadline)}</span>` : '<span class="tag tag-quiet">Open</span>'}</div>
      <h3>${esc(o.title)}</h3>
      <p class="event-when">${[o.organisation, o.location].filter(Boolean).map(esc).join(' · ')}</p>
      ${o.description ? `<p>${RT.html(o.description)}</p>` : ''}
      ${safeUrl(o.url) ? `<a class="more" href="${safeUrl(o.url)}" target="_blank" rel="noopener">View &amp; apply ↗</a>` : ''}
    </article>`;
  }

  function resCard(r) {
    return `<article class="card res">
      <div class="meta-row"><span class="tag">${esc(r.kind)}</span><span class="tag tag-quiet">${esc(r.level)}</span></div>
      <h3>${esc(r.title)}</h3>
      ${r.description ? `<p>${RT.html(r.description)}</p>` : ''}
      <a class="more" href="${safeUrl(r.url)}" target="_blank" rel="noopener">Open resource ↗</a>
    </article>`;
  }

  const plain = s => RT.plain(s).replace(/\s+/g, ' ').trim();
  function newsCard(a, i) {
    const long = String(a.body || '').length > 360;
    return `<article class="news-item${i === 0 ? ' featured' : ''}" id="news-${esc(a.id)}">
      <div class="news-date"><time datetime="${esc(String(a.created_at).slice(0, 10))}">${fmtDay(a.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}</time>${i === 0 ? '<span class="tag tag-roar">Latest</span>' : ''}</div>
      <div class="news-main">
        <h2 class="news-title">${esc(a.title)}</h2>
        ${long && i !== 0 ? `<p class="news-lede">${esc(plain(a.body).slice(0, 260))}…</p>
          <div class="news-text" hidden>${RT.html(a.body)}</div>
          <button type="button" class="linklike news-more" aria-expanded="false">Read the full story</button>` : `<div class="news-text">${RT.html(a.body)}</div>`}
      </div>
    </article>`;
  }

  // A filterable list: chips for "kind", a search box, and an empty state
  function filterable({ box, rows, card, kinds, search, emptyText, extra, group }) {
    const root = $(box);
    if (!root) return;
    const wantKind = new URLSearchParams(location.search).get('kind');
    const state = { kind: kinds.includes(wantKind) ? wantKind : '', q: '', extra: extra ? extra.initial : '' };
    root.innerHTML = `
      <div class="filters" role="toolbar" aria-label="Filter">
        <div class="chips">${['All', ...kinds].map((k, i) => `<button class="chip${(i === 0 ? '' : k) === state.kind ? ' on' : ''}" data-kind="${i === 0 ? '' : esc(k)}">${esc(k)}</button>`).join('')}</div>
        ${extra ? `<div class="chips seg">${extra.options.map(([v, l]) => `<button class="chip${v === extra.initial ? ' on' : ''}" data-extra="${v}">${l}</button>`).join('')}</div>` : ''}
        <input type="search" class="search" placeholder="Search…" aria-label="Search">
      </div>
      <div class="${group ? 'agenda' : 'list-grid'}" aria-live="polite"></div>`;
    const grid = root.querySelector(group ? '.agenda' : '.list-grid');
    const draw = () => {
      const shown = rows.filter(r =>
        (!state.kind || r.kind === state.kind) &&
        (!extra || extra.test(r, state.extra)) &&
        (!state.q || search(r).toLowerCase().includes(state.q)));
      if (!shown.length) { grid.innerHTML = `<div class="card empty-state">${emptyText(rows.length)}</div>`; return; }
      if (!group) { grid.innerHTML = shown.map(card).join(''); return; }
      const list = extra && state.extra === 'past' ? shown.slice().reverse() : shown;   // past events: most recent first
      let last = null, html = '';
      list.forEach(r => { const g = group(r); if (g !== last) { if (last !== null) html += '</div>'; html += `<h2 class="agenda-month">${esc(g)}</h2><div class="agenda-list">`; last = g; } html += card(r); });
      grid.innerHTML = html + '</div>';
    };
    root.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
      state.kind = b.dataset.kind;
      root.querySelectorAll('[data-kind]').forEach(x => x.classList.toggle('on', x === b));
      draw();
    }));
    root.querySelectorAll('[data-extra]').forEach(b => b.addEventListener('click', () => {
      state.extra = b.dataset.extra;
      root.querySelectorAll('[data-extra]').forEach(x => x.classList.toggle('on', x === b));
      draw();
    }));
    root.querySelector('.search').addEventListener('input', e => { state.q = e.target.value.toLowerCase(); draw(); });
    draw();
  }

  const emptyMsg = (what, cta) => total => total
    ? `No ${what} match these filters.`
    : `<b>No ${what} listed yet.</b><br>${cta}`;

  async function renderEvents() {
    if (!$('#events-list') && !$('#home-events')) return;
    const rows = (await list('events')).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
    const upcoming = r => (r.ends_on || r.starts_on) >= today;
    const home = $('#home-events');
    if (home) {
      const next = rows.filter(upcoming).slice(0, 3);
      if (next.length) home.innerHTML = next.map(e => `<a class="ne-item" href="events.html#event-${esc(e.id)}" data-event="${esc(e.id)}"><span class="ne-date">${fmtDay(e.starts_on)}${e.ends_on && e.ends_on !== e.starts_on ? ' – ' + fmtDay(e.ends_on) : ''}</span><span class="ne-title">${esc(e.title)}</span><span class="ne-meta">${[e.kind, e.format, e.city].filter(Boolean).map(esc).join(' · ')}</span></a>`).join('');
    }
    if (home) home.addEventListener('click', ev => {
      const a = ev.target.closest('[data-event]'); if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      const e = rows.find(r => String(r.id) === a.dataset.event); if (!e) return;
      ev.preventDefault(); eventPopup(e, a);
    });
    filterable({
      box: '#events-list', rows, card: eventCard, group: r => dayPart(r.starts_on, { month: 'long', year: 'numeric' }),
      kinds: ['Conference', 'Workshop', 'Webinar', 'Course', 'Contouring session', 'Deadline'],
      search: r => [r.title, r.city, r.organiser, r.description].join(' '),
      extra: { initial: 'upcoming', options: [['upcoming', 'Upcoming'], ['past', 'Past']], test: (r, v) => v === 'past' ? !upcoming(r) : upcoming(r) },
      emptyText: emptyMsg('events', 'Know an event residents should attend? <a href="contact.html?topic=Suggest%20an%20event">Tell us</a>.'),
    });
    const target = /^#event-/.test(location.hash) && document.getElementById(location.hash.slice(1));
    if (target) { target.scrollIntoView({ block: 'center' }); target.classList.add('ev-flash'); }
  }

  async function renderOpportunities() {
    if (!$('#opps-list')) return;
    const rows = (await list('opportunities'))
      .filter(o => !o.deadline || o.deadline >= today)
      .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    filterable({
      box: '#opps-list', rows, card: oppCard,
      kinds: ['Job', 'Fellowship', 'Observership', 'Research', 'Scholarship'],
      search: r => [r.title, r.organisation, r.location, r.description].join(' '),
      emptyText: emptyMsg('open opportunities', 'Hiring, or offering an observership? <a href="contact.html?topic=Post%20an%20opportunity">Send it to us</a>.'),
    });
  }

  async function renderResources() {
    if (!$('#res-list')) return;
    const rows = (await list('resources')).sort((a, b) => a.title.localeCompare(b.title));
    filterable({
      box: '#res-list', rows, card: resCard,
      kinds: ['Guideline', 'Contouring atlas', 'Course', 'Exam prep', 'Tool', 'Reading', 'Video'],
      search: r => [r.title, r.description, r.level].join(' '),
      emptyText: emptyMsg('resources', 'Our Academic Society is curating the first set. <a href="contact.html?topic=Suggest%20a%20resource">Suggest one</a>.'),
    });
  }

  async function renderNews() {
    const home = $('#updates-list'), page = $('#news-list');
    if (!home && !page) return;
    const rows = (await list('announcements')).sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (home && rows.length) home.innerHTML = rows.slice(0, 4).map(a => `<a class="ne-item" href="news.html#news-${esc(a.id)}" data-news="${esc(a.id)}"><span class="ne-date">${fmtDay(a.created_at)}</span><span class="ne-title">${esc(a.title)}</span></a>`).join('');
    if (home) home.addEventListener('click', ev => {
      const el = ev.target.closest('[data-news]'); if (!el || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      const a = rows.find(r => String(r.id) === el.dataset.news); if (!a) return;
      ev.preventDefault(); newsPopup(a, el);
    });
    if (page) {
      page.className = 'news-list';
      page.innerHTML = rows.length ? rows.map(newsCard).join('') : '<div class="card empty-state"><b>No news yet.</b><br>Announcements from the founders will appear here.</div>';
      page.addEventListener('click', ev => {
        const b = ev.target.closest('.news-more'); if (!b) return;
        const item = b.closest('.news-item'), open = b.getAttribute('aria-expanded') !== 'true';
        item.querySelector('.news-text').hidden = !open; item.querySelector('.news-lede').hidden = open;
        b.setAttribute('aria-expanded', String(open)); b.textContent = open ? 'Show less' : 'Read the full story';
      });
    }
    if (page && location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
  }

  async function renderAmbassadors() {
    const box = $('#ambassadors-list');
    if (!box) return;
    const rows = await list('public_ambassadors');
    if (!rows.length) return;
    const byState = {};
    rows.forEach(r => (byState[r.state || 'Other'] = byState[r.state || 'Other'] || []).push(r));
    box.innerHTML = Object.keys(byState).sort().map(s => `<div class="amb-state card">
      <h3>${esc(s)}</h3>
      <ul>${byState[s].map(r => `<li><b>${esc(r.ambassador_name)}</b><span>${esc(r.institution)}${r.city ? ', ' + esc(r.city) : ''}</span></li>`).join('')}</ul>
    </div>`).join('');
    const count = $('#amb-count');
    if (count) count.textContent = `${rows.length} institution${rows.length === 1 ? '' : 's'} covered so far.`;
    $('#ambassadors').hidden = false;
  }

  // ------------------------------------------------------------------
  // Forms: Supabase when live, Netlify Forms otherwise (and as a fallback)
  // ------------------------------------------------------------------
  function wireForm(selector, table, toRow) {
    const form = $(selector);
    if (!form) return;
    if (!LIVE) {
      const netlify = /netlify\.app$/.test(location.hostname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
      if (!netlify) form.addEventListener('submit', e => {
        e.preventDefault();
        if (!form.reportValidity()) return;
        let note = form.querySelector('.form-offline');
        if (!note) { form.insertAdjacentHTML('beforeend', '<p class="full form-offline" role="status" style="margin:0;color:var(--accent);font-weight:500">Thank you. This form isn\'t connected yet on our temporary site, so your details weren\'t sent. Please try again soon.</p>'); }
      });
      return;
    }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form.company && form.company.value) { location.href = form.getAttribute('action'); return; } // bot trap
      const fd = new FormData(form);
      const val = k => { const v = String(fd.get(k) || '').trim(); return v || null; };
      const btn = form.querySelector('button[type="submit"]');
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = 'Sending…';
      try {
        await submit(table, toRow(val, fd));
        location.href = form.getAttribute('action');
      } catch (err) {
        console.warn('Database save failed, falling back to Netlify Forms', err);
        btn.disabled = false; btn.textContent = label;
        HTMLFormElement.prototype.submit.call(form);
      }
    });
  }

  wireForm('form[name="interest"]', 'registrations', (val, fd) => ({
    name: val('name'), email: val('email'), phone: val('phone'), stage: val('stage'),
    institution: val('institution'), state: val('state'), message: val('message'),
    ambassador: fd.get('ambassador') === 'yes', consent: fd.get('consent') === 'yes',
  }));
  wireForm('form[name="contact"]', 'messages', (val, fd) => ({
    name: val('name'), email: val('email'), topic: val('topic'), message: val('message'), consent: fd.get('consent') === 'yes',
  }));

  // Pre-select the contact topic from ?topic=
  const topicSel = $('form[name="contact"] select[name="topic"]');
  const wanted = new URLSearchParams(location.search).get('topic');
  if (topicSel && wanted) [...topicSel.options].forEach(o => { if (o.value === wanted) o.selected = true; });

  // Voting window calculator on the membership page (rules in js/rules.js)
  const calcStart = $('#calc-start');
  if (calcStart && window.ROAR_RULES) {
    const R = window.ROAR_RULES, out = $('#calc-out'), calcEnd = $('#calc-end');
    const calc = () => {
      if (!calcStart.value) { out.textContent = 'Enter your PG start date.'; return; }
      if (calcEnd.value && calcEnd.value <= calcStart.value) { out.textContent = 'The completion date must be after the start date.'; return; }
      const w = R.votingWindow({ pg_start: calcStart.value, pg_completion: calcEnd.value || null });
      const t = R.todayIST();
      const state = t < w.from ? "Your vote hasn't started yet." : t > w.until ? "You have passed the 6-year limit, so you'd join as a non-voting Senior or Honorary Member." : 'You can vote today.';
      out.innerHTML = `You can vote from <b>${fmtDay(w.from)}</b> to <b>${fmtDay(w.until)}</b>${w.estimated ? ' (estimated, assuming a 3-year course)' : ''}. ${esc(state)}`;
    };
    calcStart.addEventListener('input', calc); calcEnd.addEventListener('input', calc);
  }

  // ------------------------------------------------------------------
  if (!LIVE && demo) {
    document.body.insertAdjacentHTML('beforeend', '<div class="preview-banner">Preview: showing demo data from the Founders\' console in this browser. Visitors don\'t see this.</div>');
  }
  Promise.all([renderEvents(), renderOpportunities(), renderResources(), renderNews(), renderAmbassadors()])
    .catch(err => console.warn(err));
})();
