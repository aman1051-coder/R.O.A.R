// The line spiral between the website and the teaching tools (tools.js). ROAR's own drawing: 15 logarithmic arms wound round the
// isocentre, on a plain 2D canvas. It runs as a worker, so it keeps moving while the page fetches and starts a tool.
'use strict';
function painter() {
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const SITE = [[236, 241, 255], [104, 132, 232], [242, 85, 58]], TOOL = [[246, 226, 198], [210, 180, 140], [214, 58, 58]], LEVEL = [1.25, 1, .75, .55];
  return ({ cv, W, H, cx, cy, into, lv, dpr }, tell) => {
    const x = cv.getContext('2d'); let d, last = 0, sum = 0, cnt = 0, rushAt = 0, t0 = 0;
    const fit = () => { d = Math.min(dpr, LEVEL[lv], 2400 / Math.max(W, H)); cv.width = W * d; cv.height = H * d; }; fit();
    const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.05, r0 = 70, L = Math.log(R / r0), N = 84, h = n => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
    (function frame(now) {
      if (!t0) t0 = now; const t = Math.max(0, (now - t0) / 1000);
      if (last) { sum += now - last; if (++cnt === 6) { if (sum / 6 > 24 && lv < LEVEL.length - 1) { lv += sum / 6 > 50 ? Math.min(2, LEVEL.length - 1 - lv) : 1; fit(); tell(lv); } sum = cnt = 0; } } last = now;
      const m = into ? sm(.95, 1.85, t) : 1 - sm(.4, .95, t), front = into ? 1.15 - 1.35 * sm(.1, 1.25, t) : -1, rush = rushAt ? (now - rushAt) / 1000 : 0;
      x.setTransform(d, 0, 0, d, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.translate(cx, cy); x.globalCompositeOperation = 'lighter'; x.lineCap = 'butt';
      for (let l = 0; l < 3; l++) for (let k = 0; k < 5; k++) {
        const id = l * 13 + k, a = h(id), b = h(id + 41), rgb = mix(SITE[(k + l) % 3], TOOL[(k + l) % 3], m).map(Math.round), turn = (into ? 1 : -1) * (t * (.55 - l * .12) + rush * rush * 2.2), base = k * 6.2832 / 5 + a * .5 + l * .8 + turn;
        let px = 0, py = 0; for (let i = 0; i <= N; i++) {
          const u = i / N, q = r0 * Math.exp(u * L), th = base + 2.5 * (1 + l * .12) * u * L * .8 + .16 * Math.sin(u * L * 1.9 + t * .8), X = q * Math.cos(th), Y = q * Math.sin(th);
          if (i) {
            const band = Math.pow(.5 + .5 * Math.sin(u * L * 1.7 - t * (into ? 3.4 : -3.4) + a * 6.28), 5), rev = sm(front + a * .25 - .2, front + a * .25, u), hd = into && t < 1.5 ? Math.exp(-Math.pow((u - front - a * .25) / .05, 2)) : 0;
            const al = Math.min(1, ((.12 + .2 * b + .75 * band) * rev + hd * .7) * sm(.04, .3, u) * (l ? .6 : 1) * (1 - .88 * sm(1.4, .75, Math.hypot(X / 250, (Y - 130) / 85))));
            if (al > .015) { const w = Math.max(.6, q * .0062 * (.5 + b) * (l ? .6 : 1)); x.beginPath(); x.moveTo(px, py); x.lineTo(X, Y); if (al > .12) { x.strokeStyle = `rgba(${rgb},${(al * .1).toFixed(3)})`; x.lineWidth = w * 7; x.stroke(); } x.strokeStyle = `rgba(${rgb},${al.toFixed(3)})`; x.lineWidth = w; x.stroke(); }
          }
          px = X; py = Y;
        }
      }
      requestAnimationFrame(frame);
    })(performance.now());
    return () => { rushAt = performance.now(); };
  };
}
const paint = painter(); let say;
onmessage = e => { if (e.data.cv) say = paint(e.data, n => postMessage(n)); else say(); };
