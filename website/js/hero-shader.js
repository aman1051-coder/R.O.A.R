// Home page hero: a dose distribution drawn with WebGL. Seven treatment beams converge on an
// isocentre and turn slowly, like a gantry; the colour wash and contour lines are isodose levels.
// Holds still for visitors who prefer reduced motion, pauses when off-screen or in a background tab,
// and leaves the CSS gradient behind it in place if WebGL isn't available.
(() => {
  'use strict';
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = `
precision mediump float;
uniform vec2 res;      // canvas size in pixels
uniform vec2 iso;      // isocentre as a fraction of the canvas
uniform float t;       // seconds
uniform float light;   // 1.0 in the light theme
float beam(vec2 p, float a, float w) {
  vec2 d = vec2(cos(a), sin(a));
  float across = dot(p, vec2(-d.y, d.x));
  return exp(-(across * across) / (w * w));
}
void main() {
  vec2 uv = (gl_FragCoord.xy - iso * res) / res.y;
  float dose = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float a = t * 0.035 + fi * 0.4488;                       // 7 beams, evenly spread over half a turn
    dose += beam(uv, a, 0.055 + 0.012 * sin(t * 0.25 + fi * 1.7));
  }
  dose = dose / 7.0;
  dose *= exp(-dot(uv, uv) * 0.9);                            // falls off with depth
  dose += 0.06 * exp(-dot(uv, uv) * 6.0);                     // a soft core at the isocentre
  vec3 navy  = mix(vec3(0.039, 0.071, 0.188), vec3(0.957, 0.965, 0.976), light);   // ROAR navy #0A1230, or the light page #f4f6f9
  vec3 blue  = mix(vec3(0.165, 0.392, 0.651), vec3(0.66, 0.77, 0.90), light);
  vec3 amber = vec3(0.949, 0.333, 0.227);   // ROAR coral #F2553A
  vec3 col = mix(navy, blue, smoothstep(0.03, 0.42, dose));
  col = mix(col, amber, smoothstep(0.5, 0.92, dose));
  float lv = dose * 9.0;                                      // isodose lines every ~11%
  float f = fract(lv);
  float line = 1.0 - smoothstep(0.0, 0.09, min(f, 1.0 - f));
  col += line * mix(0.18, -0.16, light) * smoothstep(0.04, 0.2, dose);
  float grid = step(0.985, fract((gl_FragCoord.x) / 48.0)) + step(0.985, fract((gl_FragCoord.y) / 48.0));
  col += grid * mix(0.025, -0.03, light);                                        // a faint planning grid
  gl_FragColor = vec4(col, 1.0);
}`;
  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'res'), uIso = gl.getUniformLocation(prog, 'iso'), uT = gl.getUniformLocation(prog, 't'), uLight = gl.getUniformLocation(prog, 'light');

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true, raf = 0, last = 0;
  const start = performance.now() - 40000;   // start mid-rotation so the first frame already looks settled
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const wide = canvas.clientWidth > 900;
    gl.uniform2f(uRes, w, h);
    gl.uniform2f(uIso, wide ? 0.76 : 0.72, wide ? 0.6 : 0.78);   // beside the text on wide screens, behind it on phones
  }
  function draw(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (now - last >= 33) {   // about 30 frames a second is plenty for a slow rotation
      last = now;
      size();
      gl.uniform1f(uLight, document.documentElement.getAttribute('data-theme') === 'light' ? 1 : 0);
      gl.uniform1f(uT, still.matches ? 40 : (now - start) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      canvas.classList.add('on');
    }
    if (!still.matches) raf = requestAnimationFrame(draw);
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) go(); }).observe(canvas);
  document.addEventListener('visibilitychange', go);
  addEventListener('resize', () => { last = 0; go(); }, { passive: true });
  still.addEventListener && still.addEventListener('change', () => { last = 0; go(); });
  new MutationObserver(() => { last = 0; go(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });   // redraw when the theme changes
  draw(performance.now());   // first frame straight away, then animate
})();
