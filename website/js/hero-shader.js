// Home page hero, drawn with WebGL. Particles travel in as seven treatment beams, scatter where the beams cross and
// settle along the isodose lines; the contour lines and the colour wash then take over and turn slowly, like a gantry.
// Visitors who prefer reduced motion see the finished picture, held still. It pauses when off-screen or in a background
// tab, and leaves the CSS gradient behind it in place if WebGL isn't available.
(() => {
  'use strict';
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return;
  const TAU = Math.PI * 2, STEP = 0.4488, T0 = 40, SETTLE = 5.2, TRAIL = 7;   // seven beams, evenly spread over half a turn
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function program(vert, frag) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    return { p, u, a: n => gl.getAttribLocation(p, n) };
  }

  let wash, rays;
  try {
    // The dose: colour wash, isodose lines and a faint planning grid
    wash = program('attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }', `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res, iso;     // canvas size in pixels; isocentre as a fraction of it
uniform float S;           // how many pixels one unit of the picture takes
uniform float t, light, T; // gantry time; 1.0 in the light theme; seconds since the opening began
uniform float front[7];    // how far each beam has come in
void main() {
  vec2 uv = (gl_FragCoord.xy - iso * res) / S;
  float dose = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i), a = t * 0.035 + fi * 0.4488, w = 0.055 + 0.012 * sin(t * 0.25 + fi * 1.7);
    vec2 d = vec2(cos(a), sin(a));
    float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0, across = dot(uv, vec2(-d.y, d.x)), along = dot(uv, d) * side;
    dose += exp(-(across * across) / (w * w)) * (1.0 - smoothstep(front[i] - 0.35, front[i], along));   // each beam grows inwards from its own side
  }
  dose = dose / 7.0 * exp(-dot(uv, uv) * 0.9);                // falls off with depth
  float done = smoothstep(2.6, 4.4, T);
  dose += 0.06 * exp(-dot(uv, uv) * 6.0) * done;              // a soft core at the isocentre
  vec3 page = mix(vec3(0.039, 0.071, 0.188), vec3(0.957, 0.965, 0.976), light);   // ROAR navy #0A1230, or the light page #f4f6f9
  vec3 blue = mix(vec3(0.165, 0.392, 0.651), vec3(0.66, 0.77, 0.90), light);
  vec3 coral = vec3(0.949, 0.333, 0.227);                     // ROAR coral #F2553A
  vec3 col = mix(page, blue, smoothstep(0.03, 0.42, dose) * mix(0.55, 1.0, done));
  col = mix(col, coral, smoothstep(0.5, 0.92, dose));
  float lv = dose * 9.0, f = fract(lv), line = 1.0 - smoothstep(0.0, 0.09, min(f, 1.0 - f));   // isodose lines every ~11%
  col += line * mix(0.18, -0.16, light) * smoothstep(0.04, 0.2, dose) * smoothstep(3.4, 5.6, T);
  float grid = step(0.985, fract(gl_FragCoord.x / 48.0)) + step(0.985, fract(gl_FragCoord.y / 48.0));
  col += grid * mix(0.025, -0.03, light);
  gl_FragColor = vec4(col, 1.0);
}`);
    // The particles, each with a short trail
    rays = program(`
attribute vec4 A;   // beam, sideways place, seed, how far back in the trail
attribute vec4 B;   // where it settles (x, y), when it sets off, 1 = keeps flowing afterwards
uniform vec2 res, iso;
uniform float t, T, px, S;
varying float al, hot;
void main() {
  float a = t * 0.035 + A.x * 0.4488, side = mod(A.x, 2.0) < 0.5 ? 1.0 : -1.0;
  vec2 d = vec2(cos(a), sin(a)) * side, n = vec2(-d.y, d.x), P;
  float lag = A.w * 0.016, back = 1.0 - A.w / 7.0, core;
  if (B.w < 0.5) {
    float u = (T - B.z - lag) / 2.1, k = clamp(u, 0.0, 1.0), go = 1.0 - pow(1.0 - k, 2.2);
    vec2 ray = d * mix(-1.5, 0.22, go) + n * A.y * mix(1.0, 0.55, go);
    float s = smoothstep(0.5, 1.0, k); s = s * s * (3.0 - 2.0 * s);
    P = mix(ray, B.xy, s);
    al = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(4.6, 6.4, T + A.z * 0.6)) * mix(0.9 * back, step(A.w, 0.5), smoothstep(0.9, 1.0, k));
    hot = 1.0 - smoothstep(0.05, 0.42, length(P));
    core = mix(1.0, 1.25, s);
  } else {                                                    // a thin steady flow, once the plan is delivered
    float u = fract(A.z + (T - lag) * 0.13), along = mix(-1.5, 0.95, u);
    P = d * along + n * A.y * (0.9 + 0.5 * max(along, 0.0));  // spreads a little after the crossing
    al = 0.55 * back * smoothstep(4.0, 6.5, T) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.45, 1.0, u));
    hot = 1.0 - smoothstep(0.02, 0.3, length(P));
    core = 0.85;
  }
  gl_Position = vec4(P * S / res * 2.0 + iso * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = px * core * mix(1.5, 3.1, fract(A.z * 17.3)) * mix(1.0, 0.45, A.w / 7.0);
}`, `
precision mediump float;
varying float al, hot;
uniform float light;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
  vec3 far = mix(vec3(0.62, 0.80, 1.0), vec3(0.10, 0.30, 0.60), light), near = mix(vec3(1.0, 0.62, 0.50), vec3(0.80, 0.22, 0.12), light);
  gl_FragColor = vec4(mix(far, near, hot), al * (1.0 - r * r) * mix(0.95, 0.75, light));
}`);
  } catch (e) { return; }

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // How far out each isodose level reaches in each direction, when the particles land
  const LEVELS = [1, 2, 3, 4, 5, 6, 7], TURN = 180, at = T0 + SETTLE;
  const dose = (x, y) => {
    let d = 0;
    for (let i = 0; i < 7; i++) { const a = at * 0.035 + i * STEP, c = y * Math.cos(a) - x * Math.sin(a), w = 0.055 + 0.012 * Math.sin(at * 0.25 + i * 1.7); d += Math.exp(-(c * c) / (w * w)); }
    const r2 = x * x + y * y;
    return d / 7 * Math.exp(-r2 * 0.9) + 0.06 * Math.exp(-r2 * 6);
  };
  const rings = Array.from({ length: TURN }, (_, i) => {   // one sweep inwards for each direction finds every level
    const c = Math.cos(i / TURN * TAU), s = Math.sin(i / TURN * TAU), out = [];
    for (let r = 1.3; r > 0 && out.length < LEVELS.length; r -= 0.006) while (out.length < LEVELS.length && dose(r * c, r * s) * 9 >= LEVELS[out.length]) out.push(r);
    while (out.length < LEVELS.length) out.push(0);
    return out;
  });
  // Some of the particles keep flowing afterwards (more of them on phones). They come first, so that later only they are drawn
  const small = matchMedia('(max-width: 760px)'), count = small.matches ? 1500 : 2400, flowing = Math.round(count * (small.matches ? 0.34 : 0.2)), data = new Float32Array(count * TRAIL * 8);
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.55;
  for (let i = 0, o = 0; i < count; i++) {
    const beam = i % 7, side = beam % 2 ? -1 : 1, off = gauss() * 0.085, seed = Math.random();
    const th = at * 0.035 + beam * STEP + (side < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 3.4;   // scattered forwards
    const w = Math.random(), li = w < 0.42 ? 0 : w < 0.66 ? 1 : w < 0.8 ? 2 : w < 0.9 ? 3 : 4 + Math.floor(Math.random() * 3);
    const idx = Math.floor((((th / TAU) % 1) + 1) % 1 * TURN), r = Math.min(rings[idx][li], 1.05), a = idx / TURN * TAU, go = beam * 0.26 + Math.random() * 1.15;
    for (let k = 0; k < TRAIL; k++, o += 8) data.set([beam, off, seed, k, r * Math.cos(a), r * Math.sin(a), go, i < flowing ? 1 : 0], o);
  }
  const dots = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dots);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

  let visible = true, raf = 0, last = 0, start = performance.now() - 450, mid = 0;
  const hero = canvas.parentElement, label = hero.querySelector('.eyebrow'), front = new Float32Array(7), lean = { x: 0, y: 0, tx: 0, ty: 0 };
  function draw(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const T = still.matches ? 99 : (now - start) / 1000, t = T0 + (still.matches ? SETTLE : T);
    if (T < 7 || now - last >= 33) {   // every frame during the opening; about 30 a second is plenty for the slow turn after it
      last = now;
      const phone = small.matches, dpr = Math.min(window.devicePixelRatio || 1, phone ? 2 : 1.5), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; mid = 0; }
      if (phone && !mid) mid = (128 + label.getBoundingClientRect().top - canvas.getBoundingClientRect().top) / 2;   // halfway between the menu bar (it ends 128px down) and the first words
      gl.viewport(0, 0, w, h);
      lean.x += (lean.tx - lean.x) * 0.06; lean.y += (lean.ty - lean.y) * 0.06;
      const wide = canvas.clientWidth > 900, L = document.documentElement.getAttribute('data-theme') === 'light' ? 1 : 0;
      const ix = (phone ? 0.5 : wide ? 0.76 : 0.84) + lean.x, iy = (phone ? 1 - mid * dpr / h : wide ? 0.6 : 0.66) + lean.y;   // beside the text; on phones in its own space above it
      const S = phone ? w * 1.3 : h;
      for (let i = 0; i < 7; i++) { const u = Math.max(0, Math.min(1, (T - 0.25 - i * 0.26) / 2.4)); front[i] = -1.7 + 4.2 * (1 - Math.pow(1 - u, 1.7)); }
      gl.disable(gl.BLEND);
      gl.useProgram(wash.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      const p = wash.a('p');
      gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(wash.u.res, w, h); gl.uniform2f(wash.u.iso, ix, iy); gl.uniform1f(wash.u.S, S); gl.uniform1f(wash.u.t, t); gl.uniform1f(wash.u.T, T); gl.uniform1f(wash.u.light, L); gl.uniform1fv(wash.u.front, front);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(p);
      if (!still.matches) {
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, L ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE, gl.ZERO, gl.ONE);
        gl.useProgram(rays.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, dots);
        const a = rays.a('A'), b = rays.a('B');
        gl.enableVertexAttribArray(a); gl.enableVertexAttribArray(b);
        gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(b, 4, gl.FLOAT, false, 32, 16);
        gl.uniform2f(rays.u.res, w, h); gl.uniform2f(rays.u.iso, ix, iy); gl.uniform1f(rays.u.S, S); gl.uniform1f(rays.u.t, t); gl.uniform1f(rays.u.T, T); gl.uniform1f(rays.u.px, dpr * (phone ? 1.3 : wide ? 1.15 : 1)); gl.uniform1f(rays.u.light, L);
        gl.drawArrays(gl.POINTS, 0, (T < 7 ? count : flowing) * TRAIL);
        gl.disableVertexAttribArray(a); gl.disableVertexAttribArray(b);
      }
      canvas.classList.add('on');
    }
    if (!still.matches) raf = requestAnimationFrame(draw);
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(draw); }, again = () => { last = 0; go(); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) go(); }).observe(canvas);
  document.addEventListener('visibilitychange', go);
  addEventListener('resize', again, { passive: true });
  still.addEventListener && still.addEventListener('change', again);
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });   // redraw when the theme changes
  hero.addEventListener('click', e => {   // on a phone, a tap on the picture plays the opening again
    if (small.matches && !still.matches && e.clientY < label.getBoundingClientRect().top - 8) { start = performance.now(); again(); }
  });
  hero.addEventListener('pointermove', e => {   // the crossing point leans a little towards the pointer
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    lean.tx = ((e.clientX - r.left) / r.width - 0.5) * 0.035; lean.ty = -((e.clientY - r.top) / r.height - 0.5) * 0.05;
  }, { passive: true });
  draw(performance.now());   // first frame straight away, then animate
})();
