// The dose plans of the study timer and the study atlas (added 2026-12-31).
// Every subject has a simple drawing: an outline, a few organs and a target. Study time is delivered to it as dose, by one
// member from all sides or by two partners from opposite sides, and the plan improves with the hours spent on the subject.
// Drawing only: nothing here talks to the database. The shapes are stylised and are not for planning treatment.
//   ROAR_PLAN.draw(canvas, { subject, minutes, pair, mine, theirs })   mine and theirs run from 0 to 1
//   ROAR_PLAN.name(subject, minutes), next(subject, minutes), angle(...), iso(subject), span(subject, angle)
(() => {
  'use strict';
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const FROM = [0, 180, 480, 1200], NAMES = ['Two fields', 'Four fields', 'IMRT', 'Arc therapy'];   // minutes of study at which the plan improves
  const YOU = [98, 164, 232], THEM = [232, 160, 62], HOT = [242, 85, 58], BODY = [30, 47, 110];

  // ---------------------------------------------------------------- shapes (x to the right, y down, about -1 to 1)
  const blob = (cx, cy, rx, ry, p = 2, wob = 0) => Array.from({ length: 60 }, (_, i) => {
    const t = i / 60 * TAU, c = Math.cos(t), s = Math.sin(t), k = 1 + wob * Math.sin(3 * t + 1) + wob * .6 * Math.sin(5 * t);
    return [cx + rx * k * Math.sign(c) * Math.abs(c) ** (2 / p), cy + ry * k * Math.sign(s) * Math.abs(s) ** (2 / p)];
  });
  const soft = (pts, n = 7) => pts.flatMap((_, i) => {   // a smooth closed line through the points
    const N = pts.length, [a, b, c, d] = [-1, 0, 1, 2].map(k => pts[(i + k + N) % N]);
    return Array.from({ length: n }, (_, j) => { const t = j / n; return [0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)); });
  });
  const chest = () => blob(0, 0, .97, .68, 2.5), pelvis = () => blob(0, 0, .97, .67, 2.6), belly = () => blob(0, 0, .94, .72, 2.4);
  const lungs = () => [blob(-.47, 0, .33, .46, 2.2), blob(.47, 0, .33, .46, 2.2)], hips = () => [blob(-.64, .06, .15, .16), blob(.64, .06, .15, .16)];
  const spine = (y = .42, r = .13) => blob(0, y, r * 1.15, r);
  const SITES = {
    'Head and neck': { body: blob(0, .02, .78, .76, 2.2), parts: [soft([[-.42, -.1], [-.3, -.46], [0, -.6], [.3, -.46], [.42, -.1], [.33, -.12], [.22, -.38], [0, -.48], [-.22, -.38], [-.33, -.12]]), blob(-.56, .12, .1, .19), blob(.56, .12, .1, .19), spine(.42, .17), blob(0, .4, .06, .06)],
      target: soft([[-.44, .22], [-.38, -.08], [-.14, -.26], [.14, -.2], [.2, .02], [.02, .1], [-.18, .18], [-.34, .36]]) },
    Breast: { turn: 24, body: soft([[-.95, .1], [-.88, -.25], [-.62, -.52], [-.34, -.54], [-.1, -.38], [.1, -.38], [.36, -.62], [.68, -.56], [.92, -.24], [.96, .1], [.8, .48], [.4, .64], [0, .66], [-.4, .64], [-.8, .48]]),
      parts: [blob(-.44, .12, .3, .34, 2.2), blob(.46, .14, .3, .33, 2.2), blob(.1, .02, .22, .2), spine(.48, .11)], target: soft([[.24, -.4], [.4, -.55], [.66, -.49], [.85, -.2], [.85, -.02], [.7, -.18], [.5, -.28]]) },
    Gynae: { body: pelvis(), parts: [...hips(), blob(0, -.3, .27, .14), blob(0, .4, .11, .1)], target: soft([[0, -.14], [.18, -.08], [.36, .02], [.33, .15], [.14, .2], [0, .24], [-.14, .2], [-.33, .15], [-.36, .02], [-.18, -.08]]) },
    CNS: { body: blob(0, 0, .74, .92, 2.1), parts: [blob(0, 0, .66, .84, 2.1), soft([[-.05, -.2], [-.16, -.34], [-.2, -.16], [-.1, .08], [-.18, .26], [-.05, .12]]), soft([[.05, .2], [.1, .06], [.17, .26]]), blob(0, .5, .09, .07)], lines: [[[0, -.82], [0, -.4]], [[0, .62], [0, .82]]],
      target: soft([[.1, -.44], [.32, -.48], [.46, -.28], [.42, -.03], [.24, .05], [.1, -.06], [.14, -.24]]) },
    Thoracic: { body: chest(), parts: [...lungs(), blob(.06, -.12, .2, .24), spine()], target: soft([[-.56, -.12], [-.36, -.24], [-.16, -.15], [-.12, .04], [-.27, .15], [-.48, .1]]) },
    GI: { body: belly(), parts: [soft([[-.82, -.1], [-.66, -.42], [-.3, -.5], [.02, -.4], [-.08, -.24], [-.36, -.06], [-.5, .2], [-.76, .22]]), blob(-.42, .34, .12, .16), blob(.42, .34, .12, .16), blob(.42, -.28, .27, .17), spine(.38, .13)],
      target: soft([[-.26, .02], [-.18, -.15], [.06, -.17], [.34, -.08], [.4, .02], [.2, .06], [-.02, .07], [-.14, .17]]) },
    GU: { body: pelvis(), parts: [...hips(), blob(0, -.32, .28, .15), blob(0, .4, .12, .11)], target: soft([[0, -.13], [.16, -.1], [.21, .04], [.31, .17], [.13, .17], [0, .2], [-.13, .17], [-.31, .17], [-.21, .04], [-.16, -.1]]) },
    'Lymphoma and haematology': { body: chest(), parts: [...lungs(), spine()], target: soft([[-.26, -.42], [0, -.48], [.28, -.42], [.36, -.16], [.2, .08], [.04, .18], [-.16, .06], [-.34, -.14]]) },
    Paediatrics: { body: blob(0, 0, .72, .82, 2), parts: [blob(0, 0, .64, .74, 2), blob(0, .06, .12, .1), blob(-.42, .14, .07, .05), blob(.42, .14, .07, .05), soft([[-.05, -.3], [-.18, -.42], [-.14, -.18]]), soft([[.05, -.3], [.18, -.42], [.14, -.18]])],
      target: soft([[-.36, .38], [-.2, .26], [0, .21], [.2, .26], [.36, .38], [.22, .56], [0, .62], [-.22, .56]]) },
    Palliative: { body: belly(), parts: [blob(-.46, .22, .13, .17), blob(.46, .22, .13, .17), blob(-.05, -.04, .07, .07), blob(.1, -.02, .08, .06), soft([[-.6, -.3], [-.3, -.44], [0, -.36], [.3, -.44], [.6, -.3], [.3, -.24], [0, -.2], [-.3, -.24]])],
      target: soft([[-.2, .12], [0, .08], [.2, .12], [.24, .3], [.36, .36], [.12, .42], [0, .58], [-.12, .42], [-.36, .36], [-.24, .3]]) },
    Brachytherapy: { body: blob(0, 0, .88, .88, 2.4), parts: [soft([[0, -.66], [.3, -.52], [.36, -.2], [.2, .1], [.3, .34], [.2, .6], [-.2, .6], [-.3, .34], [-.2, .1], [-.36, -.2], [-.3, -.52]]), blob(-.2, .34, .09, .12), blob(.2, .34, .09, .12)], lines: [[[0, -.42], [0, .84]]],
      target: soft([[0, -.52], [.16, -.4], [.24, -.1], [.36, .16], [.34, .38], [0, .46], [-.34, .38], [-.36, .16], [-.24, -.1], [-.16, -.4]]), names: ['Point A plan', 'CT plan', 'MRI plan', 'MRI plan with needles'],
      seeds: [[[[0, -.3], [0, -.05], [0, .2]], [[-.16, .34], [.16, .34]]], [[[0, -.4], [0, -.28], [0, -.16], [0, -.04], [0, .08], [0, .2]], [[-.2, .28], [.2, .28], [-.2, .4], [.2, .4]]],
        [[[0, -.42], [-.06, -.3], [.06, -.3], [0, -.18], [0, -.04], [0, .1], [0, .22]], [[-.24, .2], [.24, .2], [-.22, .34], [.22, .34], [0, .36]]],
        [[[0, -.44], [-.08, -.32], [.08, -.32], [-.06, -.18], [.06, -.18], [-.1, 0], [.1, 0], [0, .16]], [[-.27, .14], [.27, .14], [-.27, .28], [.27, .28], [-.13, .38], [.13, .38], [0, .3]]]] },
    'SBRT and SRS': { body: chest(), parts: [...lungs(), blob(.06, -.12, .2, .24), spine()], target: blob(.5, -.08, .11, .11, 2, .05), names: ['Four fields', 'IMRT', 'One arc', 'Two arcs'], steps: [1, 2, 3, 3] },
    Physics: { body: blob(0, 0, .8, .8, 11), parts: [blob(0, 0, .06, .1, 5), blob(0, 0, .5, .5, 11)], lines: [[[0, .1], [0, .8]], [[-.8, -.62], [.8, -.62]]], target: blob(0, 0, .27, .27, 9) },
    Radiobiology: { body: blob(0, 0, .84, .8, 2, .03), parts: [blob(-.5, .3, .13, .07), blob(.5, -.4, .13, .07), blob(-.42, -.42, .08, .12), blob(.46, .42, .1, .06), soft([[-.1, -.08], [0, -.16], [.1, -.04], [.2, -.1], [.14, .08], [.02, .02], [-.06, .12], [-.14, .04]])], target: blob(.04, 0, .33, .29, 2, .04) },
    'Statistics and trials': { body: blob(0, 0, .82, .84, 13), lines: [[[.12, -.7], [.12, .7]], [[-.5, -.56], [.3, -.56]], [[-.34, -.34], [.02, -.34]], [[-.62, -.12], [.4, -.12]], [[-.26, .1], [.06, .1]]], parts: [[-.1, -.56, .05], [-.16, -.34, .08], [-.1, -.12, .04], [-.1, .1, .09]].map(([x, y, r]) => blob(x, y, r, r, 12)),
      target: [[-.42, .42], [-.12, .28], [.18, .42], [-.12, .56]] },   // a forest plot; the target is its diamond
  };

  // ---------------------------------------------------------------- techniques
  const level = m => FROM.reduce((k, f, i) => m >= f ? i : k, 0), name = (s, m) => (SITES[s].names || NAMES)[level(m)];
  const look = (s, m) => (SITES[s].steps || [0, 1, 2, 3])[level(m)];   // SBRT starts with more fields than the others
  const next = (s, m) => { const l = level(m); return l < 3 ? { name: (SITES[s].names || NAMES)[l + 1], left: FROM[l + 1] - m, part: (m - FROM[l]) / (FROM[l + 1] - FROM[l]) } : null; };
  // Field angles in degrees round the patient (0 = the right of the picture, 270 = above). Arcs are drawn as control points.
  function fields(lv, pair) {
    const arc = (a, n, span) => Array.from({ length: n }, (_, i) => a + (i + .5) * span / n);
    const [a, b] = [[[180], [0]], [[180, 270], [0, 90]], [[180, 225, 270, 315], [20, 65, 110, 155]], [arc(180, 14, 180), arc(0, 14, 180)]][lv];
    return pair ? [a, b] : [lv === 0 ? [180, 0] : [...a, ...b], []];
  }
  const centre = {};
  const iso = s => centre[s] || (centre[s] = (t => { const xs = t.map(p => p[0]), ys = t.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; })(SITES[s].target));
  // Where a member's beam comes from after a share f of their time
  function angle(subject, minutes, pair, who, f) {
    const lv = look(subject, minutes), turn = SITES[subject].turn || 0; f = Math.min(.9999, Math.max(0, f));
    if (lv === 3) return turn + (pair ? (who ? 0 : 180) + f * 180 : 180 + f * 360);
    const a = fields(lv, pair)[who]; return turn + a[Math.floor(f * a.length)];
  }
  const span = (s, deg) => { const [ix, iy] = iso(s), n = [-Math.sin(deg * RAD), Math.cos(deg * RAD)], u = SITES[s].target.map(p => (p[0] - ix) * n[0] + (p[1] - iy) * n[1]); return [Math.min(...u), Math.max(...u)]; };

  // ---------------------------------------------------------------- dose
  const inside = (pts, x, y) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const made = new Map();
  function plan(subject, lv, pair, N) {   // each field's dose on a grid, scaled so that the whole plan gives the target 1
    const key = [subject, lv, pair, N].join('|'); if (made.has(key)) return made.get(key);
    const s = SITES[subject], [ix, iy] = iso(subject), turn = s.turn || 0, at = i => (i + .5) / N * 2 - 1, wide = Math.max(...s.target.map(p => Math.hypot(p[0] - ix, p[1] - iy))), fade = 1 / (wide * wide * 2.6 + .1);
    const near = new Float32Array(N * N), hit = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = at(x), Y = at(y); near[y * N + x] = .5 + .5 * Math.exp(-((X - ix) ** 2 + (Y - iy) ** 2) * fade); if (inside(s.target, X, Y)) hit.push(y * N + x); }
    const beam = deg => {
      const c = Math.cos(deg * RAD), q = Math.sin(deg * RAD), [lo, hi] = span(subject, deg), d = new Float32Array(N * N), m = .035, pen = .075;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const X = at(x) - ix, Y = at(y) - iy, u = -X * q + Y * c, open = step(lo - m - pen, lo - m + pen * .4, u) * (1 - step(hi + m - pen * .4, hi + m + pen, u));
        if (open) d[y * N + x] = open * Math.exp(.42 * (X * c + Y * q)) * near[y * N + x];
      }
      return d;
    };
    const source = ([px, py]) => { const d = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = 1 / ((at(x) - px) ** 2 + (at(y) - py) ** 2 + .035); return d; };
    const sets = s.seeds ? (pair ? s.seeds[lv] : [s.seeds[lv].flat(), []]).map(g => g.map(source)) : fields(lv, pair).map(g => g.map(a => beam(a + turn)));
    let sum = 0; for (const i of hit) for (const g of sets) for (const f of g) sum += f[i];
    const k = hit.length / (sum || 1); sets.forEach(g => g.forEach(f => { for (let i = 0; i < f.length; i++) f[i] *= k; }));
    const p = { sets, N }; made.set(key, p); if (made.size > 40) made.delete(made.keys().next().value); return p;
  }

  function draw(cv, o) {
    const s = SITES[o.subject]; if (!s) return;
    const css = o.size || cv.clientWidth || 300, dpr = o.size ? 1 : Math.min(2, window.devicePixelRatio || 1), W = Math.round(css * dpr); if (cv.width !== W) { cv.width = W; cv.height = W; }
    const g = cv.getContext('2d'), N = css > 200 ? 112 : 64, k = W / 2, path = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](k + x * k, k + y * k)); return p; }, shut = pts => { const p = path(pts); p.closePath(); return p; };
    const any = (o.mine || 0) + (o.theirs || 0) > 0, body = shut(s.body), line = Math.max(1, W / 420);
    g.clearRect(0, 0, W, W); g.fillStyle = `rgb(${BODY})`; g.fill(body);
    let total;
    if (any) {
      const { sets } = plan(o.subject, look(o.subject, o.minutes || 0), !!o.pair, N), a = new Float32Array(N * N), b = new Float32Array(N * N);
      [[a, sets[0], o.mine || 0], [b, sets[1], o.theirs || 0]].forEach(([out, fs, f]) => fs.forEach((d, i) => { const w = Math.min(1, Math.max(0, f * fs.length - i)); if (w) for (let j = 0; j < d.length; j++) out[j] += d[j] * w; }));
      total = new Float32Array(N * N);
      const small = document.createElement('canvas'); small.width = small.height = N; const sg = small.getContext('2d'), im = sg.createImageData(N, N);
      for (let j = 0; j < total.length; j++) {
        const t = total[j] = a[j] + b[j]; if (t < .02) continue;
        const mix = o.pair ? step(.28, .72, a[j] / t) : 1, hot = step(.8, 1.02, t), al = Math.min(1, t * 1.15) * .92;
        for (let c = 0; c < 3; c++) im.data[j * 4 + c] = (THEM[c] + (YOU[c] - THEM[c]) * mix) * (1 - hot) + HOT[c] * hot;
        im.data[j * 4 + 3] = 255 * (al * (1 - hot) + hot);
      }
      sg.putImageData(im, 0, 0);
      g.save(); g.clip(body); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, W, W);
      // isodose lines at 30, 50, 80 and 95 per cent
      g.lineCap = 'round'; g.lineWidth = line * 1.1;
      [[.3, .3], [.5, .45], [.8, .7], [.95, .95]].forEach(([lv, op]) => { g.strokeStyle = `rgba(255,255,255,${op})`; g.beginPath(); contour(total, N, lv, (x1, y1, x2, y2) => { g.moveTo(x1 * W, y1 * W); g.lineTo(x2 * W, y2 * W); }); g.stroke(); });
      g.restore();
    }
    g.lineJoin = 'round'; g.lineWidth = line; g.strokeStyle = 'rgba(214,226,250,.34)';
    s.parts.forEach(p => g.stroke(shut(p))); (s.lines || []).forEach(p => g.stroke(path(p)));
    g.lineWidth = line * 1.5; g.strokeStyle = 'rgba(214,226,250,.62)'; g.stroke(body);
    g.lineWidth = line * 1.6; g.strokeStyle = '#fff'; g.setLineDash([line * 5, line * 4]); g.stroke(shut(s.target)); g.setLineDash([]);
  }
  function contour(v, N, lv, seg) {   // marching squares
    const at = i => (i + .5) / N, cut = (p, q) => (lv - p) / (q - p);
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const i = y * N + x, a = v[i], b = v[i + 1], c = v[i + N + 1], d = v[i + N], pts = [];
      if ((a > lv) !== (b > lv)) pts.push([at(x + cut(a, b)), at(y)]);
      if ((b > lv) !== (c > lv)) pts.push([at(x + 1), at(y + cut(b, c))]);
      if ((d > lv) !== (c > lv)) pts.push([at(x + cut(d, c)), at(y + 1)]);
      if ((a > lv) !== (d > lv)) pts.push([at(x), at(y + cut(a, d))]);
      for (let j = 0; j + 1 < pts.length; j += 2) seg(...pts[j], ...pts[j + 1]);
    }
  }
  window.ROAR_PLAN = { draw, level, name, next, angle, iso, span, subjects: Object.keys(SITES), arc: (s, m) => look(s, m) === 3, seeds: s => !!SITES[s].seeds };
})();
