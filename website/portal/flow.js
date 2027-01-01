// The moving parts of My ROAR, in plain JavaScript (styles: flow.css).
//   rubber      the marker under a row of tabs and in the phone bar; it stretches as it slides to the next place
//   lineMenu    the menu on the left: the marks beside the pages lengthen near the pointer
//   fold        a send button that folds into a paper plane, flies off and comes back as "Sent"
//   arrive      a new message or notification: the plane lands and opens into a card
//   bell        "Notify me" on a post
//   flipCard    the membership card, turned by a click, a drag or the keyboard
//   lean        a card that leans towards the pointer
//   dome        the wall of members in the directory
//   personCard  a member's card
//   rosette     the isodose line art, from the same dose formula as the home page (js/hero-shader.js)
// Everything holds still for people who prefer reduced motion.
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (d, s = 20) => `<svg class="fl-ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const X = 'M6 6l12 12M18 6L6 18', TICK = 'M5 12.5l4.500 4.500L19 7.500';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, wait = ms => new Promise(r => setTimeout(r, ms));
  const initials = n => String(n || '?').replace(/^dr\.?\s+/i, '').split(/[\s.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

  class Spring {   // a value that moves like a weight on a spring
    constructor(v, k = 170, c = 20) { this.v = this.to = v; this.s = 0; this.k = k; this.c = c; }
    step(dt) { if (calm.matches) { this.v = this.to; this.s = 0; return; } for (let i = 0; i < 4; i++) { const h = dt / 4; this.s += ((this.to - this.v) * this.k - this.s * this.c) * h; this.v += this.s * h; } }
    get rest() { return Math.abs(this.to - this.v) < 0.02 && Math.abs(this.s) < 0.05; }
  }
  function runner(tick) {   // calls tick(seconds) each frame until it returns true
    let raf = 0, last = 0;
    const f = now => { const dt = Math.min(0.034, (now - (last || now - 16)) / 1000); last = now; if (tick(dt)) { raf = 0; last = 0; } else raf = requestAnimationFrame(f); };
    return () => { if (!raf) raf = requestAnimationFrame(f); };
  }

  // ---------------------------------------------------------------- isodose line art
  const TAU = Math.PI * 2;
  const dose = (x, y) => {
    let d = 0;
    for (let i = 0; i < 7; i++) { const a = 1.4 + i * 0.4488, c = y * Math.cos(a) - x * Math.sin(a), w = 0.055 + 0.012 * Math.sin(10 + i * 1.7); d += Math.exp(-(c * c) / (w * w)); }
    const r2 = x * x + y * y;
    return d / 7 * Math.exp(-r2 * 0.9) + 0.06 * Math.exp(-r2 * 6);
  };
  const drawn = {};
  function rosettePaths(R, levels) {   // outlines from the outside in, as path data
    const key = R + ':' + levels; if (drawn[key]) return drawn[key];
    const N = 240, d = levels.map(() => '');
    for (let i = 0; i < N; i++) {
      const c = Math.cos(i / N * TAU), s = Math.sin(i / N * TAU);
      let l = 0;
      for (let r = 1.3; r > 0 && l < levels.length; r -= 0.004) while (l < levels.length && dose(r * c, r * s) * 9 >= levels[l]) { d[l] += (i ? 'L' : 'M') + (r * R * c).toFixed(1) + ' ' + (r * R * s).toFixed(1); l++; }
      for (; l < levels.length; l++) d[l] += (i ? 'L' : 'M') + '0 0';
    }
    return drawn[key] = d.map(x => x + 'Z');
  }
  const rosette = (R, levels = [1, 1.6, 2.4, 3.4, 4.6, 6, 7.4]) => rosettePaths(R, levels).map(d => `<path d="${d}"/>`).join('');

  // ---------------------------------------------------------------- tabs: the marker slides from where it was
  // Rows are redrawn when a page changes, so the last place is remembered by name and the marker starts from there.
  const ROWS = '.cx-tabs, .cx-tabbar, .sec-tabs, .sec-nav, .fl-seg, .fw-tabs, .dm-ltabs', was = {};
  function rubber(box) {
    if (box.dataset.rb) return; box.dataset.rb = '1';
    const key = box.dataset.key || box.className.split(' ')[0] + (box.getAttribute('aria-label') || '');
    const items = () => [...box.querySelectorAll('a, button')].filter(b => !b.hasAttribute('data-compose'));
    const cur = () => items().find(b => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-current') === 'page');
    const thumb = document.createElement('i'); thumb.className = 'rb-thumb'; thumb.setAttribute('aria-hidden', 'true'); thumb.hidden = true; box.prepend(thumb);
    const L = new Spring(0, 260, 26), R = new Spring(0, 260, 26); let drag = null, moved = false, ready = false;
    const paint = () => { const w = R.v - L.v, rest = R.to - L.to, over = clamp((w - rest) / (rest || 1), 0, 1); thumb.style.width = Math.max(8, w) + 'px'; thumb.style.transform = `translateX(${L.v}px) scaleY(${box.matches('.sec-tabs') ? 1 : 1 - over * 0.16})`; };
    const go = runner(dt => { L.step(dt); R.step(dt); paint(); return !box.isConnected || (L.rest && R.rest && !drag); });
    const aim = (el, jump) => {
      thumb.hidden = !el || !el.offsetWidth; if (thumb.hidden) return;
      const a = el.offsetLeft, b = a + el.offsetWidth;
      if (!ready) { const w = was[key]; if (w && !jump) { L.v = L.to = w[0]; R.v = R.to = w[1]; } else { L.v = a; R.v = b; } ready = true; }
      const right = a > L.to; [R.k, L.k] = right ? [420, 150] : [150, 420]; [R.c, L.c] = right ? [34, 21] : [21, 34];   // the front edge goes first, the back edge follows
      L.to = a; R.to = b; was[key] = [a, b]; paint(); go();
    };
    box.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    box.addEventListener('dragstart', e => e.preventDefault());
    box.addEventListener('pointerdown', e => { moved = false; const b = e.target.closest('a, button'); if (e.button || !b || b !== cur()) return; drag = { x: e.clientX, l: L.to, w: R.to - L.to }; });
    box.addEventListener('pointermove', e => {
      if (!drag) return; if (!(e.buttons & 1)) { drag = null; return; }
      const dx = e.clientX - drag.x;
      if (!moved) { if (Math.abs(dx) < 7) return; moved = true; box.setPointerCapture(e.pointerId); }
      const all = items(), min = all[0].offsetLeft, max = all[all.length - 1].offsetLeft + all[all.length - 1].offsetWidth - drag.w, raw = drag.l + dx;
      const x = raw < min ? min - (min - raw) * 0.2 : raw > max ? max + (raw - max) * 0.2 : raw, right = x > L.v;
      [R.k, L.k] = right ? [520, 240] : [240, 520]; L.to = x; R.to = x + drag.w; go();
    });
    const end = () => {
      if (!drag) return; const mid = (L.to + R.to) / 2; drag = null; if (!moved) return;
      const near = items().reduce((a, b) => Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? b : a), c = cur();
      setTimeout(() => { moved = false; if (near !== c) near.click(); else aim(c); }, 0);
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', () => { drag = null; moved = false; aim(cur()); });
    let first = true;
    const ro = new ResizeObserver(() => { if (!box.isConnected) return ro.disconnect(); if (first) { first = false; return; } ready = false; aim(cur(), true); });
    ro.observe(box);
    box._aim = () => aim(cur());
    aim(cur());
  }

  // ---------------------------------------------------------------- the menu on the left
  function lineMenu(nav) {
    if (nav.dataset.lm) return; nav.dataset.lm = '1';
    let y = null; const v = new WeakMap();
    const go = runner(() => {
      let still = true;
      nav.querySelectorAll('.rail-nav a').forEach(a => {
        const r = a.getBoundingClientRect(), d = y == null ? 999 : Math.abs(y - (r.top + r.height / 2)), k = clamp(1 - d / 100, 0, 1), to = k * k * (3 - 2 * k), old = v.get(a) || 0, now = calm.matches ? 0 : old + (to - old) * 0.22;
        if (!calm.matches && Math.abs(to - now) > 0.004) still = false;
        v.set(a, now); a.style.setProperty('--p', now.toFixed(3));
      });
      return still;
    });
    nav.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { y = e.clientY; go(); } });
    nav.addEventListener('pointerleave', () => { y = null; go(); });
    nav.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { const r = e.target.getBoundingClientRect(); y = r.top + r.height / 2; go(); } });
    nav.addEventListener('focusout', () => { y = null; go(); });
  }

  // ---------------------------------------------------------------- "Notify me"
  const bellHTML = on => `<button type="button" class="bell${on ? ' on' : ''}" data-act="watch" aria-pressed="${!!on}" aria-label="Notify me about new answers and comments"><span class="bell-i"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="bell-b"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0"/></g><path class="bell-w" d="M3 8.500c.4-1.800 1.300-3.200 2.600-4.300M21 8.500c-.4-1.800-1.300-3.200-2.600-4.300"/></svg></span><span class="bell-t" aria-hidden="true"><span>Notify me</span><span>You'll be notified</span></span></button>`;
  function bell(b, on) {   // show the new state; the caller saves it
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    if (!on || calm.matches) return;
    const f = []; for (let i = 0; i <= 40; i++) { const u = i / 40; f.push({ transform: `rotate(${(17 * Math.exp(-2.6 * u) * Math.sin(u * 5 * Math.PI)).toFixed(2)}deg)` }); }
    b.querySelector('.bell-b').animate(f, { duration: 820 });
    b.querySelector('.bell-w').animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.18)' }], { duration: 760 });
  }

  // ---------------------------------------------------------------- sending
  // foldHTML draws the button; fold(button).play(work, { done, flown }) runs the work inside the animation.
  // The plane waits in the air until the work is finished, so "Sent" is only ever shown when it was sent.
  const sheetOf = (W, H) => { const r = Math.min(15, H / 3), cy = H / 2; return { r, sheet: [[[r, r], [W - r, r], [W - r, cy], [r, cy]], [[r, cy], [W - r, cy], [W - r, H - r], [r, H - r]]] }; };
  const foldHTML = (label = 'Send', { w = 92, h = 44, id = '', type = 'submit', value = '', disabled = false } = {}) =>
    `<button type="${type}" class="fold"${id ? ` id="${id}"` : ''}${value ? ` value="${value}"` : ''}${disabled ? ' disabled' : ''} style="width:${w}px;height:${h}px" data-label="${esc(label)}"><svg aria-hidden="true" width="${w}" height="${h}">${sheetOf(w, h).sheet.map(s => `<polygon points="${s.join(' ')}" stroke-width="${2 * sheetOf(w, h).r}"/>`).join('')}</svg><span class="fold-t">${esc(label)}</span></button>`;
  function fold(b) {
    if (b._fold) return b._fold;
    const art = b.querySelector('svg'), [up, dn] = art.children, txt = b.querySelector('.fold-t');
    const W = parseFloat(b.style.width), H = parseFloat(b.style.height), { r, sheet } = sheetOf(W, H), cx = W / 2, cy = H / 2, z = H / 50;
    const plane = [[[cx - 27 * z, cy - 18 * z], [cx + 28 * z, cy], [cx + 28 * z, cy], [cx - 15 * z, cy]], [[cx - 15 * z, cy], [cx + 28 * z, cy], [cx + 28 * z, cy], [cx - 27 * z, cy + 18 * z]]];
    const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const paint = u => {
      const right = ease(clamp(u / 0.7, 0, 1)), left = ease(clamp((u - 0.25) / 0.75, 0, 1));
      [up, dn].forEach((p, i) => { p.setAttribute('points', sheet[i].map((a, j) => { const k = j === 1 || j === 2 ? right : left, q = plane[i][j]; return lerp(a[0], q[0], k).toFixed(1) + ',' + lerp(a[1], q[1], k).toFixed(1); }).join(' ')); p.setAttribute('stroke-width', lerp(2 * r, 3, ease(u))); });
      dn.style.setProperty('--crease', ease(u) * 0.28);
    };
    const run = (ms, f) => calm.matches || document.hidden ? (f(1), Promise.resolve()) : new Promise(done => { const t0 = performance.now(), go = n => { const u = clamp((n - t0) / ms, 0, 1); f(u); u < 1 && !document.hidden ? requestAnimationFrame(go) : (f(1), done()); }; requestAnimationFrame(go); });
    const show = (html, cls) => { txt.innerHTML = html; b.classList.remove('sent', 'fail'); if (cls) b.classList.add(cls); txt.style.opacity = 1; };
    const label = t => { if (t) b.dataset.label = t; if (!b.classList.contains('busy')) show(esc(b.dataset.label)); };
    let timer = 0;
    paint(0);
    async function play(work, { done = 'Sent', flown } = {}) {
      if (b.classList.contains('busy')) return work();   // a second message while the first plane is still in the air
      clearTimeout(timer); b.classList.remove('sent', 'fail'); b.classList.add('busy'); b.setAttribute('aria-busy', 'true');
      let out, failed = null, over = false;
      const job = Promise.resolve().then(work).then(v => { out = v; }, e => { failed = e || new Error('Not sent'); }).finally(() => { over = true; });
      txt.style.opacity = 0;
      await run(480, paint);
      if (!over) { const bob = calm.matches ? null : art.animate([{ transform: 'none' }, { transform: 'translateY(-3px) rotate(-3deg)' }, { transform: 'none' }], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' }); await job; if (bob) bob.cancel(); }
      if (!failed) {
        await run(570, u => { const e = u * u; art.style.transform = `translate(${(e * 210).toFixed(1)}px,${(-Math.sin(u * 1.9) * 26 - e * 90).toFixed(1)}px) rotate(${(-22 * Math.sin(u * 2.2)).toFixed(1)}deg) scale(${1 - e * 0.5})`; art.style.opacity = 1 - Math.max(0, (u - 0.6) / 0.4); });
        art.style.transform = ''; art.style.opacity = ''; paint(0); b.classList.remove('busy'); b.removeAttribute('aria-busy');
        if (!calm.matches && b.isConnected) art.animate([{ opacity: 0, transform: 'scale(.7,.85)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.3,.4,1)' });
        show(svg(TICK) + (W < 60 ? '' : esc(done)), 'sent');
        timer = setTimeout(() => show(esc(b.dataset.label)), 1700);
        if (flown) flown(out);
        return out;
      }
      await run(300, u => { art.style.transform = `translateX(${(Math.sin(u * 12) * 5 * (1 - u)).toFixed(1)}px)`; }); art.style.transform = '';
      await run(360, u => paint(1 - u)); paint(0);
      b.classList.remove('busy'); b.removeAttribute('aria-busy'); show(W < 100 ? 'Retry' : 'Try again', 'fail');
      throw failed;
    }
    return b._fold = { play, label };
  }

  // ---------------------------------------------------------------- arriving: the plane lands and opens into a card
  // o = { name, photo, text, href, label, onReply(text) } ; without onReply the card has a link instead of a reply box
  function arrive(o) {
    document.querySelectorAll('.land').forEach(t => t.remove());
    const d = document.createElement('section'); d.className = 'land'; d.setAttribute('role', 'status');
    d.innerHTML = `<a class="land-in" href="${esc(o.href)}">${face(o)}<span><b>${esc(o.name)}</b><span>${esc(o.text)}</span></span></a><button type="button" class="land-x" aria-label="Close">${svg(X)}</button>
      ${o.onReply ? `<form class="land-r"><input aria-label="Reply to ${esc(o.name)}" placeholder="Write a reply" autocomplete="off" maxlength="2000">${foldHTML('Send')}</form>` : ''}`;
    document.body.append(d);
    let gone = false, timer = 0;
    const close = () => { if (gone) return; gone = true; clearTimeout(timer); if (calm.matches) return d.remove(); d.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(40px) scale(.96)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).onfinish = () => d.remove(); };
    const later = ms => { clearTimeout(timer); timer = setTimeout(() => { const i = d.querySelector('input'); if (d.matches(':hover') || d.contains(document.activeElement) || (i && i.value.trim())) later(4000); else close(); }, ms); };
    later(o.onReply ? 14000 : 9000);
    d.querySelector('.land-x').addEventListener('click', close);
    d.querySelector('.land-in').addEventListener('click', () => { close(); if (o.onOpen) o.onOpen(); });
    const f = d.querySelector('form');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault(); const i = f.querySelector('input'), t = i.value.trim(); if (!t) return i.focus();
      i.value = '';
      try { await fold(f.querySelector('.fold')).play(() => o.onReply(t)); setTimeout(close, 900); } catch (err) { i.value = t; i.focus(); }
    });
    if (calm.matches) return { close, el: d };
    const w = d.offsetWidth, h = d.offsetHeight, cx = w / 2, cy = h / 2, poly = a => 'polygon(' + a.map(q => `${q[0]}px ${q[1]}px`).join(',') + ')';
    const dart = [[cx + 34, cy - 24], [cx - 36, cy], [cx + 34, cy + 24], [cx + 18, cy]], half = [[w, 0], [cx - 60, cy - 20], [cx - 60, cy + 20], [w, h]], full = [[w, 0], [0, 0], [0, h], [w, h]];
    d.classList.add('fly');
    d.animate([{ transform: 'translate(260px,-150px) rotate(-26deg) scale(.7)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translate(40px,10px) rotate(8deg) scale(1)', offset: 0.8 }, { transform: 'none' }], { duration: 720, easing: 'cubic-bezier(.3,.1,.3,1)' });
    d.animate([{ clipPath: poly(dart) }, { clipPath: poly(dart), offset: 0.55 }, { clipPath: poly(half), offset: 0.78 }, { clipPath: poly(full) }], { duration: 1250, easing: 'ease-in-out' });
    setTimeout(() => d.classList.remove('fly'), 780);
    return { close, el: d };
  }

  // ---------------------------------------------------------------- cards
  const face = (p, cls = '') => `<span class="fl-av ${cls}" aria-hidden="true">${p.photo ? `<img src="${esc(p.photo)}" alt="" draggable="false">` : esc(initials(p.name))}</span>`;
  function lean(el, max = 12, scale = 1.03, home = [50, 30]) {   // sets --rx --ry --sc for the tilt, --mx --my for the light
    const RX = new Spring(0), RY = new Spring(0), Z = new Spring(1), PX = new Spring(home[0], 120), PY = new Spring(home[1], 120), all = [RX, RY, Z, PX, PY];
    const go = runner(dt => { all.forEach(s => s.step(dt)); const st = el.style; st.setProperty('--rx', RX.v.toFixed(2) + 'deg'); st.setProperty('--ry', RY.v.toFixed(2) + 'deg'); st.setProperty('--sc', Z.v.toFixed(3)); st.setProperty('--mx', PX.v.toFixed(1) + '%'); st.setProperty('--my', PY.v.toFixed(1) + '%'); return !el.isConnected || all.every(s => s.rest); });
    el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calm.matches) return; const r = el.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1); RY.to = (x - 0.5) * 2 * max; RX.to = -(y - 0.5) * 2 * max; Z.to = scale; PX.to = x * 100; PY.to = y * 100; go(); });
    el.addEventListener('pointerleave', () => { RX.to = RY.to = 0; Z.to = 1; PX.to = home[0]; PY.to = home[1]; go(); });
    return { intro() { if (calm.matches) return; RY.v = -26; RX.v = 9; PX.v = 96; PY.v = 4; go(); } };
  }
  function flipCard(el, onTurn) {   // two sides: .flip > .flip-in > front, back
    const inner = el.querySelector('.flip-in'), [front, back] = inner.children, A = new Spring(0); let drag = null, moved = false;
    const paint = () => inner.style.setProperty('--a', A.v.toFixed(2) + 'deg');
    const go = runner(dt => { if (!drag) A.step(dt); paint(); return !el.isConnected || (A.rest && !drag); });
    const mark = () => { const b = Math.abs(Math.round(A.to / 180)) % 2 === 1; front.inert = b; back.inert = !b; front.setAttribute('aria-hidden', b); back.setAttribute('aria-hidden', !b); if (onTurn) onTurn(b); };
    const turn = (d = 1) => { A.to = Math.round(A.to / 180) * 180 + 180 * d; mark(); go(); };
    el.addEventListener('pointerdown', e => { if (e.button || e.target.closest('a, button')) return; drag = { x: e.clientX, a: A.v, t: e.clientX, v: 0 }; moved = false; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) moved = true; drag.v = e.clientX - drag.t; drag.t = e.clientX; if (moved) { A.v = drag.a + dx * 0.62; paint(); } });
    el.addEventListener('pointerup', () => { if (!drag) return; const v = drag.v; drag = null; if (!moved) return turn(); A.s = v * 40; A.to = Math.round((A.v + v * 6) / 180) * 180; mark(); go(); });
    el.addEventListener('pointercancel', () => { drag = null; go(); });
    el.addEventListener('keydown', e => { if (e.target !== el) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
    mark();
    return { turn };
  }

  // A member's card. The light on it is a dose colour wash behind the portrait.
  // p = { name, role, place, note, photo, profile (address), message() }
  function personCard(p, from) {
    const old = document.querySelector('dialog.pcd'); if (old) old.remove();
    const d = document.createElement('dialog'); d.className = 'pcd'; d.setAttribute('aria-label', p.name);
    d.innerHTML = `<div class="pc"><div class="pc-in"><div class="pc-foil" aria-hidden="true"></div><svg class="pc-l" viewBox="-165 -288 330 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${rosette(250, [1, 1.3, 1.7, 2.2, 2.8, 3.5, 4.3, 5.2, 6.2, 7.3])}</svg>
        ${face(p, 'pc-pic')}<div class="pc-gl" aria-hidden="true"></div>
        <div class="pc-h"><h2>${esc(p.name)}</h2>${p.role ? `<p>${esc(p.role)}</p>` : ''}</div>
        <div class="pc-b">${p.place || p.note ? `<div>${p.place ? `<b>${esc(p.place)}</b>` : ''}${p.note ? `<small>${esc(p.note)}</small>` : ''}</div>` : ''}
          ${p.message || p.profile ? `<div class="pc-go">${p.message ? '<button type="button" class="btn pc-msg">Message</button>' : ''}${p.profile ? `<a class="btn pc-see" href="${esc(p.profile)}">${p.me ? 'Your profile' : 'Profile'}</a>` : ''}</div>` : ''}</div></div></div>
      <button type="button" class="pcd-x" aria-label="Close">${svg(X, 22)}</button>`;
    document.body.append(d); d.showModal();
    const c = d.querySelector('.pc'), a = from && from.isConnected && from.getBoundingClientRect(), b = c.getBoundingClientRect(), L = lean(c, 12, 1.03, [50, 58]);
    const mv = a && a.width ? `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${Math.max(0.12, a.width / b.width)})` : 'scale(.8)';
    if (!calm.matches) { c.animate([{ transform: mv, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') || 'ease-out' }); L.intro(); }
    let closing = false;
    const close = () => {
      if (closing) return; closing = true;
      const end = () => { d.close(); d.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); };
      if (calm.matches) return end();
      d.classList.add('leaving'); c.animate([{ transform: 'none', opacity: 1 }, { transform: mv, opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).onfinish = end; setTimeout(() => d.isConnected && end(), 400);
    };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.pcd-x')) return close(); const pic = p.photo && e.target.closest('.pc-pic'); if (pic) return window.ROAR_POPUP?.photo({ src: p.photo, name: p.name, sub: p.role, from: pic }); if (e.target.closest('.pc-see')) { d.close(); d.remove(); } if (e.target.closest('.pc-msg')) { d.close(); d.remove(); p.message(); } });
    addEventListener('hashchange', () => { if (d.isConnected) { d.close(); d.remove(); } }, { once: true });
    (d.querySelector('.pc-msg, .pc-see') || d.querySelector('.pcd-x')).focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- the wall of members
  // Each person appears once. With enough people the wall goes round without an end; with few it stays in front of you.
  // people = [{ name, sub }], open(person, element)
  function dome(box, people, open) {
    const ball = document.createElement('div'); ball.className = 'dome-ball'; box.replaceChildren(ball);
    const R = new Spring(calm.matches ? 0 : 46, 40, 13); let step = 0, max = 0, drag = null, moved = false, vel = 0, near = null, span = 0, loop = false, far = 0;
    const lim = v => loop ? v : clamp(v, -max, max), to = a => { const x = -a; return lim(loop ? x + span * Math.round((R.v - x) / span) : x); };
    const put = t => { t.el.style.transform = `rotateY(${t.a + t.k * span}deg) rotateX(${t.tilt}deg) translateZ(${far}px)`; };
    const tiles = people.map(p => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'dome-t'; el.innerHTML = `${face(p)}<span class="dome-n">${esc(p.name)}</span>`; el.setAttribute('aria-label', [p.name, p.sub].filter(Boolean).join(', '));
      const t = { el, p }; ball.append(el);
      el.addEventListener('click', () => { if (!moved) open(p, el); });
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { R.to = to(t.a); vel = 0; go(); } });
      return t;
    });
    const paint = () => {
      ball.style.transform = `translateZ(${-far}px) rotateY(${R.v.toFixed(2)}deg)`;
      let best = null, bd = 1e9;
      tiles.forEach(t => {
        const k = loop ? -Math.round((t.a + R.v) / span) : 0; if (k !== t.k) { t.k = k; put(t); }
        const off = Math.abs(t.a + k * span + R.v), d = off + (t.row === t.mid ? 0 : 0.5);
        t.el.style.visibility = off > 80 ? 'hidden' : '';
        if (d < bd && !t.el.classList.contains('dim')) { bd = d; best = t; }
      });
      if (best !== near) { if (near) near.el.classList.remove('mid'); near = best; if (near) near.el.classList.add('mid'); }
    };
    const go = runner(dt => { if (!box.isConnected) return true; if (!drag) { if (Math.abs(vel) > 0.02) { R.v += vel; vel *= 0.94; R.to = lim(R.v); R.s = 0; if (R.v !== R.to) vel = 0; } else R.step(dt); } paint(); return !drag && Math.abs(vel) <= 0.02 && R.rest; });
    function build() {
      if (!box.isConnected) return ro.disconnect();
      const w = box.clientWidth, h = box.clientHeight, n = people.length; if (!w || !n) return;
      const small = w < 640, rows = small ? (n <= 6 ? 2 : n <= 15 ? 3 : 4) : n <= 6 ? 1 : n <= 18 ? 2 : 3, gap = small ? 14 : 20;
      const fit = (h - 32 - (rows - 1) * gap) / rows - 26, tile = small ? clamp(fit, 94, 132) : clamp(fit, 100, 184), cols = Math.ceil(n / rows), r = far = Math.max(small ? 330 : 650, w * 0.74);
      box.style.perspective = r * 1.9 + 'px'; step = (tile + gap) / r * 57.3; if (cols * step > 120) step = Math.max(step, 172 / cols);
      span = cols * step; loop = span >= 171; max = span / 2 - (small ? 25 : 38); if (max < 4) max = 0;
      const vs = (tile + gap + 26) / r * 57.3;
      ball.style.setProperty('--tile', tile + 'px');
      tiles.forEach((t, i) => { t.row = i % rows; t.mid = Math.floor((rows - 1) / 2); t.a = (Math.floor(i / rows) - (cols - 1) / 2) * step; t.tilt = ((rows - 1) / 2 - t.row) * vs; t.k = 0; put(t); });
      box.classList.toggle('fits', !loop && max === 0);
      R.to = lim(R.to); paint(); go();
    }
    box.onpointerdown = e => { if (e.button) return; drag = { x: e.clientX, r: R.v, t: e.clientX }; moved = false; vel = 0; };
    box.onpointermove = e => {
      if (!drag) return; if (!(e.buttons & 1)) { drag = null; return; }
      const dx = e.clientX - drag.x;
      if (!moved) { if (Math.abs(dx) < 7) return; moved = true; box.classList.add('grab'); box.setPointerCapture(e.pointerId); }
      const raw = drag.r + dx * 0.11, end = lim(raw); R.v = end + (raw - end) * 0.25; vel = (e.clientX - drag.t) * 0.11; drag.t = e.clientX; R.to = end; go();
    };
    box.onpointerup = box.onpointercancel = () => { if (!drag) return; drag = null; box.classList.remove('grab'); go(); setTimeout(() => { moved = false; }, 30); };
    box.onkeydown = e => { const d = e.key === 'ArrowRight' ? -1 : e.key === 'ArrowLeft' ? 1 : 0; if (d) { e.preventDefault(); vel = 0; R.to = lim(R.to + d * step); go(); } };
    const ro = new ResizeObserver(build); ro.observe(box); build(); R.to = 0; go();
    return {
      turn(d) { vel = 0; R.to = lim(R.to + d * step * 2); go(); },
      find(test) { let first = null; tiles.forEach(t => { const ok = !test || test(t.p); t.el.classList.toggle('dim', !ok); t.el.tabIndex = ok ? 0 : -1; if (ok && !first) first = t; }); if (test && first) { vel = 0; R.to = to(first.a); } go(); },
      photos() { tiles.forEach(t => { if (t.p.photo && !t.el.querySelector('img')) t.el.firstElementChild.outerHTML = face(t.p); }); },
    };
  }

  // ---------------------------------------------------------------- hook up rows of tabs and the menu as they are drawn
  const dress = () => {
    document.querySelectorAll(ROWS).forEach(r => { if (!r.dataset.rb) rubber(r); });
    const rail = document.getElementById('rail'); if (rail) lineMenu(rail);
  };
  const root = document.getElementById('portal-root');
  if (root) new MutationObserver(list => {
    if (list.some(m => m.type === 'childList')) dress();
    const rows = new Set(list.filter(m => m.type === 'attributes').map(m => m.target.closest('[data-rb]')).filter(Boolean)); rows.forEach(r => r._aim());
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected'] });
  document.addEventListener('roar:nav', dress);
  dress();
  // A tab that opens another page answers the touch at once: the marker goes there while the page is fetched
  document.addEventListener('click', e => {
    const a = e.target.closest('.sec-tabs a, .fw-tabs a'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || a.classList.contains('on')) return;
    a.parentElement.querySelectorAll('a').forEach(x => { x.classList.toggle('on', x === a); ['aria-current', 'aria-selected'].forEach(k => x.removeAttribute(k)); });
  });

  window.ROAR_FLOW = { calm, esc, svg, initials, wait, rosette, rosettePaths, rubber, foldHTML, fold, arrive, bellHTML, bell, face, lean, flipCard, personCard, dome };
})();
