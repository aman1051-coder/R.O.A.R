// Teaching tools (#learning/tools): Contour, Review, Case Locker, Evaluator and Scorer, opened inside a sealed window.
//   * Founders' Council: their own scans (from this computer, never uploaded), the case library, case files, all five tools.
//   * Faculty with access: the case library, case files, all five tools.
//   * Members: the cases given to them, and a case file sent to them where they were given that (PART 42), while they are open.
// The tools are in a private store (schema.sql PART 40) and the locked cases in ROAR's Google Drive (Edge Function teaching-case).
// They are never in the public website files.
// The tool runs in portal/tool-frame.html, sandboxed: no network, no sign-in, no storage. It talks to this page by messages only.
(() => {
  'use strict';
  const T = {
    contour: ['Contour', 'Contour.html', 'Outline targets and organs on CT, MRI and PET.', 'contour'],
    review: ['Review', 'Review.html', 'Judge a treatment plan: dose, DVH and beams.', 'review'],
    locker: ['Case Locker', 'Case_Locker.html', 'Remove patient details from a case and lock it as an exercise.', 'locker'],
    evaluator: ['Evaluator', 'Evaluate.html', 'Compare contours with the reference.', 'evaluator'],
    scorer: ['Scorer', 'Review_Scorer.html', 'Score plan review answers.', 'scorer'],
  };
  const EDU = 'For education only, not for clinical use.', WIDE = 1180, OPEN = '#learning/tools/open';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = () => innerWidth >= WIDE;
  let ctx, D, uid, my = null, win = null, busy = false;
  const esc = v => ctx.esc(v), $ = s => ctx.root.querySelector(s);
  const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).replace(/\s?([ap])\.?m\.?$/i, (m, a) => ' ' + a.toUpperCase() + 'M').replace(' at ', ', ');

  // ====================================================================== data
  const files = {};   // a tool already fetched stays ready until the page is closed
  function live(sb) {
    const get = async q => { const { data, error } = await q; if (error) throw error; return data; };
    return {
      my: async () => await get(sb.rpc('my_tools')).catch(e => { if (e.code === 'PGRST202') return null; throw e; }) || { role: 'member', mine: [], files: [], library: [] },   // PGRST202: schema PART 40 not run yet
      async open(id, onPart) { const c = await get(sb.rpc('tool_case_open', { p_id: id })); return { ...c, file: await window.ROAR_CASE_FETCH(sb, { id }, c.size, c.md5, onPart) }; },
      async tool(k) {
        if (files[k]) return files[k];
        const { data, error } = await sb.storage.from('teaching-tools').download(T[k][1]);
        if (error) throw new Error(`${T[k][0]} could not be fetched. Check your connection and try again. If it keeps happening, tell the Founders' Council.`);
        return files[k] = await data.text();
      },
    };
  }
  function demo() {
    const s = ctx.Demo.s, now = Date.now(), iso = h => new Date(now + h * 36e5).toISOString();
    return {
      async my() {
        const all = s.tool_cases || [{ id: 'd1', title: 'Breast, chest wall and nodes', tool: 'contour' }, { id: 'd2', title: 'Left breast, two plans', tool: 'review' }];
        const shares = s.tool_shares || [{ case_ids: ['d1'], title: 'Breast contouring workshop', audience: 'members', opens_at: iso(-2), closes_at: iso(26) }, { case_ids: ['d2'], title: null, audience: 'members', opens_at: iso(50), closes_at: iso(200) }];
        const role = ctx.isFounder ? 'council' : (s.tool_faculty || []).some(f => f.user_id === uid) ? 'faculty' : 'member';
        const mine = shares.filter(x => Date.parse(x.closes_at) > now && (x.audience === 'members' || (x.user_ids || []).includes(uid)))
          .flatMap(x => x.case_ids.map(i => all.find(c => c.id === i)).filter(Boolean).map(c => ({ ...c, activity: x.title, opens_at: x.opens_at, closes_at: x.closes_at })));
        const files = shares.filter(x => (x.files || []).length && Date.parse(x.closes_at) > now && (x.audience === 'members' || (x.user_ids || []).includes(uid))).map(x => ({ tools: x.files, activity: x.title, opens_at: x.opens_at, closes_at: x.closes_at }));
        return { role, mine, files, library: role === 'member' ? [] : all };
      },
      async open() { throw new Error('The demo has no real cases. Sign in to the live site to open one.'); },
      async tool() { throw new Error('The demo does not include the tools. Sign in to the live site to open them.'); },
    };
  }

  // ====================================================================== the page
  const isOpen = c => Date.parse(c.opens_at) <= Date.now() && Date.parse(c.closes_at) > Date.now();
  const status = c => isOpen(c) ? `Due ${when(c.closes_at)}` : `Opens ${when(c.opens_at)}`;
  const sent = () => my.role === 'member' && my.files || [];   // where a member may open a case file they were sent (staff always can)
  const fileRow = c => `<div class="tt-row"><div><b>A case file you were sent</b><small>${c.activity ? esc(c.activity) + '. ' : ''}You need the .roarcase file and its password.</small></div><span class="tag">${c.tools.map(t => T[t][0]).join(', ')}</span><span>${status(c)}</span>${!isOpen(c) ? '<span class="muted">Not open yet</span>'
    : wide() ? '<button class="btn btn-primary small" data-pick="case">Choose the file</button>' : '<span class="muted">Open on a computer</span>'}</div>`;
  const mineList = () => `<section class="tt-sec"><h2>My cases</h2><div class="tt-list">${my.mine.map(c => `<div class="tt-row"><div><b>${esc(c.title)}</b>${c.activity ? `<small>${esc(c.activity)}</small>` : ''}</div><span class="tag">${T[c.tool][0]}</span><span>${status(c)}</span>${!isOpen(c) ? '<span class="muted">Not open yet</span>'
    : wide() ? `<button class="btn btn-primary small" data-case="${esc(c.id)}">Open case</button>` : '<span class="muted">Open on a computer</span>'}</div>`).join('')}${sent().map(fileRow).join('')}</div></section>`;
  const fileCard = () => `<div class="tt-opt"><h3>A case file you were sent</h3><p>Open a .roarcase file with its password. It opens from this computer.</p><button class="btn btn-glass" data-pick="case">Choose a case file</button></div>`;
  const ICON = {
    contour: '<ellipse cx="12" cy="12" rx="9.5" ry="7"/><path d="M8.2 9.2c2-1.6 4-.2 5.6.3 1.8.6 2.4 2 1.4 3.7-1 1.7-3.4 2.2-5.2 1.4-2-.9-3.2-3.9-1.8-5.4z" stroke-dasharray="2 2"/>',
    review: '<path d="M3 3v18h18"/><path d="M6 6h5c3 0 2.5 11 9 11"/><path d="M6 10c4 0 3 7 8 7"/>',
    locker: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2"/>',
    evaluator: '<circle cx="9" cy="12" r="6.5"/><circle cx="15" cy="12" r="6.5"/>',
    scorer: '<path d="M4 6.5l1.5 1.5L8 5M4 13l1.5 1.5L8 11.5M4 19.5L5.5 21 8 18M12 6.5h8M12 13h8M12 19.5h5"/>',
  };
  const toolRow = k => `<li><span class="tt-ic"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg></span><div><h3>${T[k][0]}</h3><p>${T[k][2]}</p></div><button class="btn btn-glass small" data-tool="${k}">Open<span class="sr-only"> ${T[k][0]}</span></button></li>`;
  function draw() {
    const staff = my.role !== 'member', any = my.mine.some(isOpen) && !sent().some(isOpen), has = my.mine.length || sent().length;
    let body;
    if (!wide()) body = `<div class="tt-big"><svg viewBox="0 0 48 36" width="56" height="42" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="5" y="3" width="38" height="24" rx="3"/><path d="M1 33h46"/></svg><h2>Open this on a computer or large tablet</h2><p>Contouring needs a bigger screen. Sign in to roarin.org there${has ? ' and your cases will be waiting' : ''}. On a tablet, hold it sideways. On a computer, make the window wider.</p></div>${has ? mineList() : staff ? '' : '<p>You have no cases at the moment. They appear here when ROAR gives you one or an activity opens.</p>'}`;
    else if (!staff && !has) body = `<div class="tt-none"><h2>Nothing is open for you right now</h2><p>Cases appear here when ROAR gives you one, or when an activity opens.</p><a class="btn btn-glass" href="#learning/events">See events</a></div>`;
    else if (!staff) body = mineList() + (any ? `<section class="tt-sec"><h2>Or use a file</h2><div class="tt-two">${fileCard()}</div></section>` : '');
    else body = (my.role === 'council' ? `<section class="tt-own"><div><h2>Open your own scan</h2><p>Choose a DICOM folder on this computer: the CT, with MRI, PET, structures, dose or plan if you have them. It opens in the tool and is never uploaded.</p><div class="tt-btns"><button class="btn btn-primary" data-pick="contour">Contour</button><button class="btn btn-glass" data-pick="review">Plan</button></div><p class="tt-small">Contour saves your structures to this computer as a DICOM structure set, not for clinical use. The file keeps the name and ID in your scan.</p></div><img src="../assets/tools/contour.webp" alt="" width="1000" height="530"></section>` : '')
      + (my.mine.length ? mineList() : '')
      + `<section class="tt-sec"><h2>Open a case</h2><div class="tt-two"><div class="tt-opt"><h3>From the ROAR case library</h3>${my.library.length ? `<p>Cases stored for teaching. No password to type.</p><div class="tt-lib">${my.library.map(c => `<button class="btn btn-glass" data-case="${esc(c.id)}">${esc(c.title)} <small>${T[c.tool][0]}</small></button>`).join('')}</div>` : `<p>No cases are stored yet.${my.role === 'council' ? ' Add them in the Founders\' Council, under Teaching tools.' : ''}</p>`}${my.role === 'council' ? '<a href="../council/#/tools">Cases and access</a>' : ''}</div>${fileCard()}</div></section>
        <section class="tt-sec"><h2>All tools</h2><ul class="tt-tools">${Object.keys(T).map(toolRow).join('')}</ul></section>`;
    ctx.root.innerHTML = window.ROAR_EXTRAS.frame('learning', 'tools', `<div class="tt"><header><h1>Teaching tools</h1><p class="lead">Contouring and plan review for teaching. ${EDU}</p></header>${body}</div>`, ctx);
  }
  let wasWide = null;
  addEventListener('resize', () => { if (!ctx || wasWide === wide() || !ctx.root.querySelector('.tt')) return; wasWide = wide(); draw(); });
  const from = (b, e) => { const r = b.getBoundingClientRect(); return { x: e.clientX || r.x + r.width / 2, y: e.clientY || r.y + r.height / 2 }; };
  document.addEventListener('click', e => {
    const b = e.target.closest('.tt [data-case], .tt [data-tool], .tt [data-pick]'); if (!b || busy || win) return;
    const at = from(b, e), d = b.dataset;
    if (d.tool) return openTool({ tool: d.tool }, at);
    if (d.case) { const c = [...my.mine, ...my.library].find(x => x.id === d.case); return openTool({ tool: c.tool, load: 'Fetching your case.', prep: async () => { const o = await D.open(c.id, n => { const l = document.querySelector('.tw-go .ld'); if (l) l.textContent = `Fetching your case: ${Math.round(n * 100)}%`; }); return { roar: 'case', stored: true, file: o.file, password: o.password }; } }, at); }
    if (d.pick === 'case') return pick(false, l => askPassword(l[0], at));
    const own = d.pick;
    pick(true, l => openTool({ tool: own, load: 'Your scan stays on this computer. Nothing is uploaded.', strip: 'Your own scan, open on this computer only. ' + EDU, prep: async () => ({ roar: 'own', files: l }) }, at));
  });
  function pick(folder, done) {
    const i = document.createElement('input'); i.type = 'file'; i.className = 'tt-file';
    if (folder) { i.multiple = true; i.webkitdirectory = true; } else i.accept = '.roarcase,.rtcase';
    i.addEventListener('change', () => { const l = [...i.files].filter(f => !/(^|\/)\./.test(f.webkitRelativePath || f.name)); i.remove(); if (l.length) done(l); });
    i.addEventListener('cancel', () => i.remove());
    document.querySelectorAll('.tt-file').forEach(x => x.remove()); document.body.append(i); i.click();
  }
  function askPassword(file, at) {
    const d = document.createElement('dialog'); d.className = 'tt-dialog'; d.setAttribute('aria-labelledby', 'tt-pw-h');
    d.innerHTML = `<form class="pform"><h2 id="tt-pw-h">Password for this case</h2><p>${esc(file.name)}</p><label for="tt-pw">Password</label><input id="tt-pw" autocomplete="off" autocapitalize="none" spellcheck="false" required><p class="msg err" role="alert" hidden></p><div class="tt-btns"><button class="btn btn-primary">Open case</button><button class="btn btn-glass" type="button">Cancel</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove());
    const f = d.querySelector('form'), msg = f.querySelector('.msg'), go = f.querySelector('.btn-primary'); f.querySelector('[type=button]').onclick = () => d.close();
    f.addEventListener('submit', async e => {
      e.preventDefault(); go.disabled = true; msg.hidden = true; const password = f.querySelector('input').value.trim();
      try {
        const c = await window.ROAR_CASE_FILE(file, password);
        if (c.expires && Date.now() > Date.parse(c.expires + 'T23:59:59')) throw new Error('This exercise has closed.');
        if (my.role === 'member' && !my.mine.some(x => isOpen(x) && x.tool === c.tool) && !sent().some(x => isOpen(x) && x.tools.includes(c.tool))) throw new Error(`This file is for ${T[c.tool][0]}, which is not open for you at the moment.`);
        d.close(); openTool({ tool: c.tool, load: 'Unlocking your case file.', prep: async () => ({ roar: 'case', file, password }) }, at);
      } catch (err) { msg.textContent = err.message; msg.hidden = false; go.disabled = false; }
    });
  }

  // ====================================================================== the tool's window
  const saved = () => 'roar-tools:' + uid;   // the tool's own notes (one submission per exercise, panel sizes), kept for it here
  const readStore = () => { try { return JSON.parse(localStorage.getItem(saved()) || '{}') || {}; } catch (e) { return {}; } };
  const auto = (mode, fn) => new Promise(done => {   // autosaved contours, in this browser
    try {
      const q = indexedDB.open('roar-tools', 1); q.onupgradeneeded = () => q.result.createObjectStore('auto'); q.onerror = () => done(null);
      q.onsuccess = () => { try { const r = fn(q.result.transaction('auto', mode).objectStore('auto')); r.onsuccess = () => done(r.result || null); r.onerror = () => done(null); } catch (e) { done(null); } };
    } catch (e) { done(null); }
  });
  function makeWindow(o) {
    const el = document.createElement('div'); el.className = 'tw'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T[o.tool][0]);
    el.innerHTML = `<div class="tw-bar"><button type="button">← Back to ROAR</button><span>${esc(o.strip || `${T[o.tool][0]}. ${EDU}`)}</span></div><div class="tw-in"><iframe title="${T[o.tool][0]}" sandbox="allow-scripts allow-downloads allow-modals allow-forms"></iframe>
      <div class="tw-small"><h2>A little more room is needed</h2><p>Turn your tablet sideways, or make this window wider. Your work is still here.</p></div></div>`;
    const f = el.querySelector('iframe'), w = { el, dirty: false }, waits = {}, go = new Promise(r => { w.go = r; });   // go: the page is covered, so starting the tool can't be seen as a stutter
    const wait = (k, ms) => new Promise((yes, no) => { waits[k] = yes; waits.no = no; if (ms) setTimeout(() => no(new Error('The tool did not start. Refresh the page and try again.')), ms); });
    const send = m => f.contentWindow.postMessage(m, '*');   // the sandbox has no address of its own to name
    w.hear = e => {
      const m = e.data; if (e.source !== f.contentWindow || !m || typeof m !== 'object') return;
      if (m.roar === 'dirty') w.dirty = !!m.v;
      else if (m.roar === 'store') { try { localStorage.setItem(saved(), JSON.stringify(m.v)); } catch (err) { } }
      else if (m.roar === 'auto') auto('readwrite', s => s.put(m.v, uid + '|' + m.k));
      else if (m.roar === 'auto?') auto('readonly', s => s.get(uid + '|' + m.k)).then(v => send({ roar: 'auto', id: m.id, v }));
      else if (m.roar === 'failed' && waits.no) waits.no(new Error(String(m.msg)));
      else if (waits[m.roar]) waits[m.roar]();
    };
    addEventListener('message', w.hear);
    w.start = async () => {
      const frame = wait('frame', 20000); f.src = 'tool-frame.html'; document.body.append(el);
      const [html, first] = await Promise.all([D.tool(o.tool), o.prep ? o.prep() : null, frame]);
      await go; const ready = wait('ready', 20000); send({ roar: 'tool', html, store: readStore() }); await ready;
      if (first) { const opened = wait('opened'); send({ ...first, code: (await ctx.me().catch(() => null) || {}).member_no || '' }); await opened; }
    };
    w.focus = () => f.focus();
    w.close = () => { removeEventListener('message', w.hear); el.remove(); document.documentElement.classList.remove('tw-on'); };
    el.querySelector('.tw-bar button').onclick = e => leave(from(e.currentTarget, e));
    return w;
  }
  const sure = () => !win || !win.dirty || confirm('Leave the tool? Work you have not saved to this computer will be lost.');
  addEventListener('beforeunload', e => { if (win && win.dirty) { e.preventDefault(); e.returnValue = ''; } });
  // The open tool has its own address, so the browser's Back button closes it
  addEventListener('hashchange', e => {
    if (!win || busy || location.hash === OPEN) return;
    if (!sure()) { e.stopImmediatePropagation(); history.pushState(history.state, '', OPEN); return; }
    win.close(); win = null;
  }, true);
  async function openTool(o, at) {
    if (busy || win) return;
    if (!wide()) return draw();
    busy = true; const w = makeWindow(o); let bad = null;
    const start = w.start().catch(e => { bad = e; });
    try {
      await cross(true, at, o, () => { document.documentElement.classList.add('tw-on'); w.go(); }, start, () => bad);
      if (bad) { w.close(); ctx.toast(bad.message, true); return; }
      win = w; location.hash = OPEN; w.focus();
    } catch (e) { w.close(); ctx.fail(e); } finally { setTimeout(() => { busy = false; }, 50); }
  }
  async function leave(at) {
    if (busy || !win || !sure()) return;
    busy = true; const w = win;
    try { await cross(false, at, {}, () => { win = null; w.close(); ctx.trail.go('#learning/tools'); }); } finally { busy = false; }
  }

  // ====================================================================== the hand-over: navy to the tools' maroon, with a line spiral
  // The spiral is drawn by spiral.js in a worker, so it keeps moving while the page fetches and starts the tool
  let lv = 0;   // sharpness steps down by itself on a slow computer, and is remembered for the next opening
  const SPIRAL = document.currentScript.src.replace('tools.js', 'spiral.js');
  function spiral(cv, cx, cy, into) {
    if (!cv.transferControlToOffscreen || !window.Worker) return () => { };   // an old browser: the colours still cross, without the spiral
    const w = new Worker(SPIRAL), off = cv.transferControlToOffscreen(); w.onmessage = e => { lv = e.data; };
    w.postMessage({ cv: off, W: innerWidth, H: innerHeight, cx, cy, into, lv, dpr: devicePixelRatio || 1 }, [off]);
    return what => { if (what === 'stop') w.terminate(); else w.postMessage(what); };
  }
  const EZ = 'cubic-bezier(.6,0,.2,1)', nap = ms => new Promise(r => setTimeout(r, ms));
  const an = (el, k, ms, delay = 0, easing = EZ) => el.animate(k, { duration: ms, delay, easing, fill: 'both' }).finished;
  async function cross(into, at, o, swap, ready = Promise.resolve(), bad = () => null) {
    const g = document.createElement('div'), R = Math.hypot(innerWidth, innerHeight), logo0 = document.querySelector('.logo-svg'); let say = null;
    g.className = 'tw-go'; g.setAttribute('role', 'status');
    g.innerHTML = `<div class="nv"></div><div class="mr"></div><canvas></canvas><div class="in">${logo0 ? logo0.outerHTML : ''}<h2>${into ? 'Opening ' + T[o.tool][0] : 'Back to ROAR'}</h2>${into ? `<p><span class="ld">${esc(o.load || 'You are leaving the website for the teaching workspace.')}</span><br>${EDU}</p>` : ''}</div>`;
    document.body.append(g);
    const q = s => g.querySelector(s), mr = q('.mr'), logo = q('svg'), c = ((logo && logo.querySelector('circle')) || q('h2')).getBoundingClientRect(), cx = c.x + c.width / 2, cy = c.y + c.height / 2;
    g.style.setProperty('--cx', cx + 'px'); g.style.setProperty('--cy', cy + 'px');
    const slow = into && setTimeout(() => { const l = q('.ld'); if (l && !/%/.test(l.textContent)) l.textContent = 'Still working. A large scan can take a minute.'; }, 7000);
    // a round hole in this layer shows the tool behind it (cut out, not masked: a mask repaints the whole screen every frame; the tool itself must not be clipped, or Chrome stops drawing it)
    const hole = (a, b, ms, delay = 0) => an(g, [a, b].map(r => ({ clipPath: `path(evenodd, "M 0 0 H ${innerWidth} V ${innerHeight} H 0 Z M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z")` })), ms, delay);
    try {
      if (calm.matches) { mr.style.opacity = into ? 1 : 0; swap(); await Promise.all([ready, nap(into ? 1200 : 400)]); return; }
      say = spiral(q('canvas'), cx, cy, into);
      if (into) {
        mr.style.opacity = 0;
        if (logo) [...logo.querySelectorAll('path[fill="#F2553A"]')].forEach((p, i) => { const b = p.getBBox(), x = b.x + b.width / 2 - 313, y = b.y + b.height / 2 - 100; an(p, [{ transform: `translate(${x * 1.6}px,${y * 1.6}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 700, 250 + i * 35); });
        g.querySelectorAll('h2,p').forEach(t => an(t, [{ opacity: 0 }, { opacity: 1 }], 350, 300));
        await an(g, [{ clipPath: `circle(0px at ${at.x}px ${at.y}px)` }, { clipPath: `circle(${R}px at ${at.x}px ${at.y}px)` }], 550);
        swap(); await an(mr, [{ opacity: 0 }, { opacity: 1 }], 900, 350, 'ease-in-out');
        await Promise.all([ready, nap(450)]);
        if (bad()) { document.documentElement.classList.remove('tw-on'); await an(g, [{ opacity: 1 }, { opacity: 0 }], 350); return; }
        say('rush'); an(q('.in'), [{ opacity: 1 }, { opacity: 0 }], 300); await hole(0, R, 800, 80);
      } else {
        mr.style.opacity = 1; await hole(R, 0, 500); swap();
        await an(mr, [{ opacity: 1 }, { opacity: 0 }], 450, 0, 'ease-in-out'); await an(g, [{ opacity: 1 }, { opacity: 0 }], 350);
      }
    } finally { clearTimeout(slow); if (say) say('stop'); g.remove(); }
  }

  async function view(c, tab, parts) {
    ctx = c; uid = c.LIVE ? c.sess.id : 'demo:' + c.sess.email;
    if (parts[1] === 'open' && !win) history.replaceState(history.state, '', '#learning/tools');   // the page was reloaded with a tool open
    D = c.LIVE ? live(c.sb) : demo();
    if (win) return;   // the page is behind the open tool
    my = await D.my(); wasWide = wide(); draw();
  }
  window.ROAR_TOOLS = { handles: (tab, s) => tab === 'learning' && s === 'tools', view };
})();
