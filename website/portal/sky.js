// The picture behind the greeting on the members' home page (added 2027-01-01).
// The hills are depth-dose curves: photons and electrons in the distance, and a proton beam in front whose Bragg peak is the
// summit. The sky is an isodose colour wash round the sun, and its colours follow the time of day in India.
// The coral track on the ridge is the day's list: it reaches the peak, where a proton stops, when everything is done.
// Flat shapes only, no blur. Everything is decoration, so it is hidden from screen readers.
//   const sky = ROAR_SKY.mount(box, { part: 0.4 });  sky.set(1);  sky.scene('evening');
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), TAU = Math.PI * 2;
  const KEY = 'roar-sky', CHOICES = [['auto', 'Follows the day'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['night', 'Night']];
  // sky and its bands from far to near the sun; the sun's rays and disc; the hills from far to near
  const SCENES = {
    morning: { sky: ['#16366F', '#1D427F', '#295494', '#41699F', '#7C86A3', '#C99C90', '#F0BE95'], sun: ['#FFD9A8', '#FFF0D2'], hills: ['#2F5488', '#22447A', '#183465', '#102650'], rim: '#9DB7DB' },
    afternoon: { sky: ['#14467F', '#19538F', '#2163A2', '#2F77B5', '#4B8FC7', '#79ADD6', '#ABCDE6'], sun: ['#FFE9AE', '#FFF8DF'], hills: ['#2A6A9B', '#1E5685', '#15436D', '#0D3156'], rim: '#A9D0EA' },
    evening: { sky: ['#231B50', '#33225E', '#4E2A69', '#77366C', '#AC4A62', '#DE6D50', '#F49F5E'], sun: ['#FFC67F', '#FFE6B8'], hills: ['#45295F', '#332154', '#251A47', '#181238'], rim: '#D49AB0' },
    night: { sky: ['#0B1434', '#0F1A42', '#142250', '#1A2C61', '#213973', '#2C4A87', '#3B5E9C'], sun: ['#9DB9E6', '#E8F0FC'], hills: ['#1D3168', '#162654', '#101C43', '#0A1331'], rim: '#6F8FC6' },
  };
  const hourNow = () => { const d = new Date(Date.now() + 5.5 * 36e5); return d.getUTCHours() + d.getUTCMinutes() / 60; };
  const byHour = h => h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 16 ? 'afternoon' : h >= 16 && h < 19.5 ? 'evening' : 'night';
  const chosen = () => { try { const k = localStorage.getItem(KEY); return SCENES[k] ? k : 'auto'; } catch (e) { return 'auto'; } };

  // ---------------------------------------------------------------- dose with depth, x and the answer from 0 to 1
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const photons = (x, mu) => smooth(-.03, .09, x) * Math.exp(-mu * Math.max(0, x - .07));
  const electrons = (x, r) => (0.82 + 0.18 * smooth(0, r * .55, x)) * (1 - smooth(r * .72, r * 1.16, x)) + .02;
  const protons = (x, r) => x <= r ? .2 + .06 * x / r + .74 / (1 + ((r - x) / .075) ** 1.35) : .06 + .94 * Math.exp(-(((x - r) / .062) ** 2));

  const P = n => n.toFixed(1);
  function area(w, h, f, step = 3) { let d = `M-4 ${P(h + 4)}`; for (let x = -4; x <= w + 4; x += step) d += `L${P(x)} ${P(f(x / w))}`; return d + `L${P(w + 4)} ${P(h + 4)}Z`; }
  function band(cx, cy, r, lobe, turn, n = 7) { let d = ''; for (let i = 0; i < 180; i++) { const a = i / 180 * TAU, q = r * (1 + lobe * Math.cos(n * a + turn) + lobe * .35 * Math.cos(3 * a + turn * 2)); d += `${i ? 'L' : 'M'}${P(cx + q * Math.cos(a))} ${P(cy + q * Math.sin(a))}`; } return d + 'Z'; }
  const stars = [[.06, .12], [.15, .3], [.24, .07], [.33, .2], [.41, .36], [.47, .1], [.55, .25], [.6, .05], [.68, .4], [.9, .12], [.95, .33], [.11, .44], [.83, .05]];

  function mount(box, o = {}) {
    const el = document.createElement('div'); el.className = 'sky'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg class="sky-a"></svg><svg class="sky-sun" viewBox="-100 -100 200 200"></svg><svg class="sky-b"></svg>';
    box.prepend(el);
    const [A, SUN, B] = el.children; let pick = o.scene || chosen(), part = 0, raf = 0, W = 0, H = 0, first = true;

    const draw = () => {
      W = el.clientWidth; H = el.clientHeight; if (!W || !H) return;
      const hour = hourNow(), name = pick === 'auto' ? byHour(hour) : pick, S = SCENES[name], phone = W < 560;
      // the sun climbs until noon and goes down again; a chosen scene shows it at a fixed hour
      const t = pick === 'auto' ? hour : { morning: 8, afternoon: 13, evening: 17.6, night: 23 }[name];
      const up = name === 'night' ? .82 : Math.sin(Math.min(1, Math.max(0, (t - 5) / 14.5)) * Math.PI);
      const foot = o.base ? o.base() : 0, full = H - foot * .72, ground = full * .9, tall = full * (phone ? .42 : .52), peakX = phone ? .84 : .87;
      const sx = W * (phone ? .735 : .76), sy = ground - tall * (phone ? .86 : .8) - up * full * (phone ? .1 : .16), R = Math.hypot(W, H);
      const unit = phone ? 23 : Math.min(40, full * .082);
      el.dataset.scene = name; el.style.setProperty('--sky', S.sky[0]); el.style.setProperty('--front', S.hills[3]); box.style.setProperty('--front', S.hills[3]);
      // bands at falling dose levels: further apart the further out, like the lines of a plan
      const radii = [2, 3.1, 4.6, 6.8, 10, 14.6].map(k => Math.min(R, k * unit));
      A.setAttribute('viewBox', `0 0 ${W} ${H}`);
      A.innerHTML = radii.map((r, i) => `<path d="${band(sx, sy, r, [.03, .055, .07, .06, .045, .03][i], i * .35)}" fill="${S.sky[6 - i]}"/>`).reverse().join('')
        + (name === 'night' ? stars.map(([x, y], i) => `<circle cx="${P(x * W)}" cy="${P(y * H)}" r="${i % 3 ? 1.1 : 1.7}" fill="#DCE8FA" opacity="${i % 2 ? .55 : .85}"/>`).join('') : '');
      // the sun: the sharp dose lines of seven beams, filled
      const s = unit * 4.1; SUN.style.cssText = `width:${s}px;height:${s}px;left:${sx - s / 2}px;top:${sy - s / 2}px`;
      SUN.innerHTML = window.ROAR_FLOW ? window.ROAR_FLOW.rosettePaths(70, [1, 1.9, 3.2]).map((d, i) => `<path d="${d}" fill="${S.sun[0]}" opacity="${[.3, .5, .85][i]}"/>`).join('') + `<circle r="19" fill="${S.sun[1]}"/>` : `<circle r="24" fill="${S.sun[1]}"/>`;
      // the hills
      const y = (f, k, base) => x => base - f(x) * tall * k;
      const far = y(x => .55 * photons(x + .02, 1.1) + .2 + .1 * Math.sin(x * 5 + 1), .86, ground), mid = y(x => .78 * electrons(1 - x + .1, .62) * .7 + .18, .74, ground + H * .01);
      const ridge = y(x => protons(x, peakX), 1, ground + H * .05), near = y(x => .13 + .05 * Math.sin(x * 4.6 + 3.4) + .22 * photons(1.03 - x, 2.2), 1, ground + H * .1);
      B.setAttribute('viewBox', `0 0 ${W} ${H}`);
      let line = ''; for (let i = 0; i <= 160; i++) { const q = i / 160 * peakX; line += `${i ? 'L' : 'M'}${P(q * W)} ${P(ridge(q))}`; }
      const px = peakX * W, py = ridge(peakX);
      B.innerHTML = `<g class="h1"><path d="${area(W, H, far)}" fill="${S.hills[0]}"/></g><g class="h2"><path d="${area(W, H, mid)}" fill="${S.hills[1]}"/></g>
        <g class="h3"><path d="${area(W, H, ridge, 1.5)}" fill="${S.hills[2]}"/><path d="${line}" class="sky-rim" stroke="${S.rim}"/><path d="${line}" class="sky-go" pathLength="1"/>
          <g class="sky-hit">${[16, 10].map((r, i) => `<circle cx="${P(px)}" cy="${P(py)}" r="${r}" fill="#F2553A" opacity="${[.28, .5][i]}"/>`).join('')}</g><circle class="sky-dot" r="5.5"/></g>
        ${o.near && !o.near() ? '' : `<g class="h4"><path d="${area(W, H, near)}" fill="${S.hills[3]}"/></g>`}`;
      paint();
    };
    // the track: as much of the ridge as the part of the list that is done
    const paint = () => {
      const go = B.querySelector('.sky-go'), dot = B.querySelector('.sky-dot'); if (!go) return;
      go.style.strokeDasharray = `${part} 1`; go.style.opacity = part > .004 ? 1 : 0;
      const at = go.getPointAtLength(go.getTotalLength() * part); dot.setAttribute('cx', P(at.x)); dot.setAttribute('cy', P(at.y)); dot.style.opacity = part > .004 ? 1 : 0;
      B.querySelector('.sky-hit').classList.toggle('on', part > .995);
    };
    const set = (to, now) => {
      to = Math.min(1, Math.max(0, to || 0)); cancelAnimationFrame(raf);
      if (now || calm.matches || document.hidden) { part = to; return paint(); }
      const from = part, t0 = performance.now(), ms = 500 + 900 * Math.abs(to - from);
      const f = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; part = from + (to - from) * e; paint(); if (k < 1 && el.isConnected) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
    };
    const ro = new ResizeObserver(() => { if (!el.isConnected) return ro.disconnect(); draw(); if (first) { first = false; if (!calm.matches) el.classList.add('rise'); } });
    ro.observe(el); draw();
    const clock = setInterval(() => { if (!el.isConnected) return clearInterval(clock); if (pick === 'auto' && !document.hidden) draw(); }, 6e5);
    set(o.part || 0, o.now);
    return { set, draw, scene(k) { pick = SCENES[k] ? k : 'auto'; try { if (pick === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, pick); } catch (e) { } draw(); }, get picked() { return pick; } };
  }
  // The cover of a member's profile: dose lines filled from the edge to the target. The number of beams, their angle and the
  // colours are worked out from the username, so each member has a cover of their own. The founders' is navy, like their card.
  const COVERS = [
    ['#0F1A42', '#14225A', '#1A2D6B', '#233D82', '#31559F', '#5A84C6', '#A9C6EA', '#F2553A'],
    ['#0B353C', '#0F434A', '#155660', '#1C6973', '#277F89', '#5BA9AE', '#AFD8D7', '#F2FBFA'],
    ['#123F74', '#184E88', '#1F5E9B', '#2A70AE', '#3C84BF', '#79ADD6', '#B6D4EA', '#FFF8DF'],
    ['#37122E', '#47193B', '#5A2349', '#702E58', '#8A406B', '#BB7196', '#E3B9CD', '#FFF3F7'],
    ['#261B45', '#322459', '#40306E', '#523E86', '#68529E', '#9A85C6', '#CDC2E6', '#F8F5FF'],
    ['#3A2708', '#4A330B', '#5E4212', '#755419', '#8D6926', '#BD9B57', '#E5D1A3', '#FFF9EA'],
    ['#10301F', '#16402A', '#1E5137', '#296647', '#387C59', '#74AE8F', '#BADAC8', '#F4FCF7'],
  ];
  // A member can change the colour and the number of beams ('plan:<colour>:<shape>'); navy is kept for the founders.
  const BEAMS = [3, 4, 5, 6, 7, 9], COVER_NAMES = ['Navy', 'Teal', 'Blue', 'Plum', 'Violet', 'Gold', 'Green'];
  function coverPlan(name, founder, pick) {
    let n = 2166136261; for (const c of String(name)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
    const m = /^plan:([0-6]):([0-5])$/.exec(pick || ''), own = founder ? 0 : 1 + n % (COVERS.length - 1);
    return { colour: m && (founder || +m[1]) ? +m[1] : own, shape: m ? +m[2] : [2, 4, 5][(n >>> 9) % 3], turn: (n >>> 13) % 628 / 100 };
  }
  function cover(name, founder, pick) {
    const v = coverPlan(name, founder, pick), C = COVERS[v.colour], beams = BEAMS[v.shape], turn = v.turn, x = 606, y = 122;
    const R = [30, 52, 84, 134, 212, 326, 470], ray = i => { const a = turn / beams + i / beams * TAU; return `M${P(x + 20 * Math.cos(a))} ${P(y + 20 * Math.sin(a))}L${P(x + 900 * Math.cos(a))} ${P(y + 900 * Math.sin(a))}`; };
    return `<svg viewBox="0 0 800 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><rect width="800" height="200" fill="${C[0]}"/>${R.map((r, i) => `<path class="cv" style="--i:${i}" d="${band(x, y, r, [.07, .1, .1, .085, .065, .05, .045][i], -turn, beams)}" fill="${C[Math.max(1, 6 - i)]}"${i === 6 ? ' fill-opacity=".45"' : ''}/>`).reverse().join('')}<path class="cv-b" d="${Array.from({ length: beams }, (_, i) => ray(i)).join('')}"/><circle class="cv" style="--i:0" cx="${x}" cy="${y}" r="9" fill="${C[7]}"/></svg>`;
  }
  window.ROAR_SKY = { mount, chosen, CHOICES, SCENES, cover, coverPlan, BEAMS, COVER_NAMES, COVER_TINTS: COVERS.map(c => [c[2], c[4], c[6]]) };
})();
