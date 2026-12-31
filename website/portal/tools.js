// Teaching tools (#learning/tools): Contour, Review, Case Locker, Evaluator and Scorer, opened inside a sealed window.
//   * Founders' Council: their own scans (from this computer, never uploaded), the case library, case files, all five tools.
//   * Faculty with access: the case library, case files, all five tools.
//   * Members: the cases given to them, while they are open.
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
      my: async () => await get(sb.rpc('my_tools')).catch(e => { if (e.code === 'PGRST202') return null; throw e; }) || { role: 'member', mine: [], library: [] },   // PGRST202: schema PART 40 not run yet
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
        return { role, mine, library: role === 'member' ? [] : all };
      },
      async open() { throw new Error('The demo has no real cases. Sign in to the live site to open one.'); },
      async tool() { throw new Error('The demo does not include the tools. Sign in to the live site to open them.'); },
    };
  }

  // ====================================================================== the page
  const isOpen = c => Date.parse(c.opens_at) <= Date.now() && Date.parse(c.closes_at) > Date.now();
  const status = c => isOpen(c) ? `Due ${when(c.closes_at)}` : `Opens ${when(c.opens_at)}`;
  const mineList = () => `<section class="tt-sec"><h2>My cases</h2><div class="tt-list">${my.mine.map(c => `<div class="tt-row"><div><b>${esc(c.title)}</b>${c.activity ? `<small>${esc(c.activity)}</small>` : ''}</div><span class="tag">${T[c.tool][0]}</span><span>${status(c)}</span>${!isOpen(c) ? '<span class="muted">Not open yet</span>'
    : wide() ? `<button class="btn btn-primary small" data-case="${esc(c.id)}">Open case</button>` : '<span class="muted">Open on a computer</span>'}</div>`).join('')}</div></section>`;
  const fileCard = () => `<div class="tt-opt"><h3>A case file you were sent</h3><p>Open a .roarcase file with its password. It opens from this computer.</p><button class="btn btn-glass" data-pick="case">Choose a case file</button></div>`;
  const toolCard = k => `<article class="tt-card"><img src="../assets/tools/${T[k][3]}.webp" alt="" width="1000" height="530" loading="lazy"><div><h3>${T[k][0]}</h3><p>${T[k][2]}</p><button class="btn btn-primary" data-tool="${k}">Open ${T[k][0]}</button></div></article>`;
  function draw() {
    const staff = my.role !== 'member', any = my.mine.some(isOpen);
    let body;
    if (!wide()) body = `<div class="tt-big"><svg viewBox="0 0 48 36" width="56" height="42" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="5" y="3" width="38" height="24" rx="3"/><path d="M1 33h46"/></svg><h2>Open this on a computer or large tablet</h2><p>Contouring needs a bigger screen. Sign in to roarin.org there${my.mine.length ? ' and your cases will be waiting' : ''}. On a tablet, hold it sideways. On a computer, make the window wider.</p></div>${my.mine.length ? mineList() : staff ? '' : '<p>You have no cases at the moment. They appear here when ROAR gives you one or an activity opens.</p>'}`;
    else if (!staff && !my.mine.length) body = `<div class="tt-none"><h2>Nothing is open for you right now</h2><p>Cases appear here when ROAR gives you one, or when an activity opens.</p><a class="btn btn-glass" href="#learning/events">See events</a></div>`;
    else if (!staff) body = mineList() + (any ? `<section class="tt-sec"><h2>Or use a file</h2><div class="tt-two">${fileCard()}</div></section>` : '');
    else body = (my.role === 'council' ? `<section class="tt-own"><div><h2>Open your own scan</h2><p>Choose a DICOM folder on this computer: the CT, with MRI, PET, structures, dose or plan if you have them. It opens in the tool and is never uploaded.</p><div class="tt-btns"><button class="btn btn-primary" data-pick="contour">Contour</button><button class="btn btn-glass" data-pick="review">Plan</button></div><p class="tt-small">Contour saves your structures to this computer as a DICOM structure set, not for clinical use. The file keeps the name and ID in your scan.</p></div><img src="../assets/tools/contour.webp" alt="" width="1000" height="530"></section>` : '')
      + (my.mine.length ? mineList() : '')
      + `<section class="tt-sec"><h2>Open a case</h2><div class="tt-two"><div class="tt-opt"><h3>From the ROAR case library</h3>${my.library.length ? `<p>Cases stored for teaching. No password to type.</p><div class="tt-lib">${my.library.map(c => `<button class="btn btn-glass" data-case="${esc(c.id)}">${esc(c.title)} <small>${T[c.tool][0]}</small></button>`).join('')}</div>` : `<p>No cases are stored yet.${my.role === 'council' ? ' Add them in the Founders\' Council, under Teaching tools.' : ''}</p>`}${my.role === 'council' ? '<a href="../council/#/tools">Cases and access</a>' : ''}</div>${fileCard()}</div></section>
        <section class="tt-sec"><h2>All tools</h2><div class="tt-two">${['contour', 'review'].map(toolCard).join('')}</div><div class="tt-three">${['locker', 'evaluator', 'scorer'].map(toolCard).join('')}</div></section>`;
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
        if (my.role === 'member' && !my.mine.some(x => isOpen(x) && x.tool === c.tool)) throw new Error(`This file is for ${T[c.tool][0]}, which is not open for you at the moment.`);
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
    const f = el.querySelector('iframe'), w = { el, dirty: false }, waits = {};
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
      const ready = wait('ready', 20000); send({ roar: 'tool', html, store: readStore() }); await ready;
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
      await cross(true, at, o, () => { document.documentElement.classList.add('tw-on'); }, start, () => bad);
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
  // ROAR's own drawing: 15 logarithmic arms wound round the isocentre, on a plain 2D canvas (no library, no outside code)
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const SITE = [[236, 241, 255], [104, 132, 232], [242, 85, 58]], TOOL = [[246, 226, 198], [210, 180, 140], [214, 58, 58]];
  const LEVEL = [1.5, 1, .7, .5]; let lv = 0;   // sharpness steps down by itself on a slow computer, and is remembered for the next opening
  function spiral(cv, cx, cy, into) {
    const W = innerWidth, H = innerHeight, x = cv.getContext('2d'); let d, last = 0, sum = 0, cnt = 0, rushAt = 0;
    const fit = () => { d = Math.min(devicePixelRatio || 1, LEVEL[lv], 2400 / Math.max(W, H)); cv.width = W * d; cv.height = H * d; }; fit();
    const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.05, r0 = 70, L = Math.log(R / r0), N = 110, h = n => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
    const t0 = performance.now();
    (function frame(now) {
      if (!cv.isConnected) return; const t = Math.max(0, (now - t0) / 1000);
      if (last) { sum += now - last; if (++cnt === 6) { if (sum / 6 > 28 && lv < LEVEL.length - 1) { lv += sum / 6 > 60 ? Math.min(2, LEVEL.length - 1 - lv) : 1; fit(); } sum = cnt = 0; } } last = now;
      const m = into ? sm(.95, 1.85, t) : 1 - sm(.4, .95, t), front = into ? 1.15 - 1.35 * sm(.1, 1.25, t) : -1, rush = rushAt ? (now - rushAt) / 1000 : 0;
      x.setTransform(d, 0, 0, d, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.translate(cx, cy); x.globalCompositeOperation = 'lighter'; x.lineCap = 'butt';
      for (let l = 0; l < 3; l++) for (let k = 0; k < 5; k++) {
        const id = l * 13 + k, a = h(id), b = h(id + 41), rgb = mix(SITE[(k + l) % 3], TOOL[(k + l) % 3], m).map(Math.round), turn = (into ? 1 : -1) * (t * (.55 - l * .12) + rush * rush * 2.2), base = k * 6.2832 / 5 + a * .5 + l * .8 + turn;
        let px = 0, py = 0; for (let i = 0; i <= N; i++) {
          const u = i / N, q = r0 * Math.exp(u * L), th = base + 2.5 * (1 + l * .12) * u * L * .8 + .16 * Math.sin(u * L * 1.9 + t * .8), X = q * Math.cos(th), Y = q * Math.sin(th);
          if (i) {
            const band = Math.pow(.5 + .5 * Math.sin(u * L * 1.7 - t * (into ? 3.4 : -3.4) + a * 6.28), 5), rev = sm(front + a * .25 - .2, front + a * .25, u), hd = into && t < 1.5 ? Math.exp(-Math.pow((u - front - a * .25) / .05, 2)) : 0;
            const al = Math.min(1, ((.12 + .2 * b + .75 * band) * rev + hd * .7) * sm(.04, .3, u) * (l ? .6 : 1) * (1 - .88 * sm(1.4, .75, Math.hypot(X / 250, (Y - 130) / 85))));
            if (al > .015) { const w = Math.max(.6, q * .0062 * (.5 + b) * (l ? .6 : 1)); x.beginPath(); x.moveTo(px, py); x.lineTo(X, Y); x.strokeStyle = `rgba(${rgb},${(al * .1).toFixed(3)})`; x.lineWidth = w * 7; x.stroke(); x.strokeStyle = `rgba(${rgb},${al.toFixed(3)})`; x.lineWidth = w; x.stroke(); }
          }
          px = X; py = Y;
        }
      }
      requestAnimationFrame(frame);
    })(t0);
    return () => { rushAt = performance.now(); };
  }
  const EZ = 'cubic-bezier(.6,0,.2,1)', nap = ms => new Promise(r => setTimeout(r, ms));
  const an = (el, k, ms, delay = 0, easing = EZ) => el.animate(k, { duration: ms, delay, easing, fill: 'both' }).finished;
  async function cross(into, at, o, swap, ready = Promise.resolve(), bad = () => null) {
    const g = document.createElement('div'), R = Math.hypot(innerWidth, innerHeight), logo0 = document.querySelector('.logo-svg');
    g.className = 'tw-go'; g.setAttribute('role', 'status');
    g.innerHTML = `<div class="nv"></div><div class="mr"></div><canvas></canvas><div class="in">${logo0 ? logo0.outerHTML : ''}<h2>${into ? 'Opening ' + T[o.tool][0] : 'Back to ROAR'}</h2>${into ? `<p><span class="ld">${esc(o.load || 'You are leaving the website for the teaching workspace.')}</span><br>${EDU}</p>` : ''}</div>`;
    document.body.append(g);
    const q = s => g.querySelector(s), mr = q('.mr'), logo = q('svg'), c = ((logo && logo.querySelector('circle')) || q('h2')).getBoundingClientRect(), cx = c.x + c.width / 2, cy = c.y + c.height / 2;
    g.style.setProperty('--cx', cx + 'px'); g.style.setProperty('--cy', cy + 'px');
    const slow = into && setTimeout(() => { const l = q('.ld'); if (l && !/%/.test(l.textContent)) l.textContent = 'Still working. A large scan can take a minute.'; }, 7000);
    try {
      if (calm.matches) { mr.style.opacity = into ? 1 : 0; swap(); await Promise.all([ready, nap(into ? 1200 : 400)]); return; }
      const rush = spiral(q('canvas'), cx, cy, into);
      if (into) {
        mr.style.opacity = 0;
        if (logo) [...logo.querySelectorAll('path[fill="#F2553A"]')].forEach((p, i) => { const b = p.getBBox(), x = b.x + b.width / 2 - 313, y = b.y + b.height / 2 - 100; an(p, [{ transform: `translate(${x * 1.6}px,${y * 1.6}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 700, 250 + i * 35); });
        g.querySelectorAll('h2,p').forEach(t => an(t, [{ opacity: 0 }, { opacity: 1 }], 350, 300));
        await an(g, [{ clipPath: `circle(0px at ${at.x}px ${at.y}px)` }, { clipPath: `circle(${R}px at ${at.x}px ${at.y}px)` }], 550);
        swap(); await an(mr, [{ opacity: 0 }, { opacity: 1 }], 900, 350, 'ease-in-out');
        await Promise.all([ready, nap(450)]);
        if (bad()) { document.documentElement.classList.remove('tw-on'); await an(g, [{ opacity: 1 }, { opacity: 0 }], 350); return; }
        rush(); an(q('.in'), [{ opacity: 1 }, { opacity: 0 }], 300); await an(g, [{ '--r': '0px' }, { '--r': R + 'px' }], 800, 80);
      } else {
        mr.style.opacity = 1; await an(g, [{ '--r': R + 'px' }, { '--r': '0px' }], 500); swap();
        await an(mr, [{ opacity: 1 }, { opacity: 0 }], 450, 0, 'ease-in-out'); await an(g, [{ opacity: 1 }, { opacity: 0 }], 350);
      }
    } finally { clearTimeout(slow); g.remove(); }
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
