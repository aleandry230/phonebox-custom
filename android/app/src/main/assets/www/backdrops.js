// custom: animated backdrops. A page's backdrop in mode "animated" (Settings › Pages › Backdrop): one of a few calm
// abstract scenes, tinted by the page's three colours, slowed by its speed and darkened by its dim so the widgets stay
// readable. One shared WebGL context draws them (the dust scene adds its particles with Canvas2D) at a fraction of the
// screen's resolution into a small 2D canvas per page, which CSS stretches over the page. Only the page on show moves,
// at 72 fps (every other 144 Hz refresh); the others keep their last frame, and so does every page under reduced motion, at night or dimmed.
// Standalone (no import from main.js): the PC settings page loads it from /panel/ for its live thumbnails.

/** The scenes, in the order the settings picker shows them; the first is the default. Config.cs BackdropConfig.Styles. */
export const STYLES = ['silk', 'liquid', 'waves', 'aurora', 'mesh', 'dust'];
const DEFAULT_COLORS = ['#5a46e6', '#14a0b4', '#be3ca0'];
/** The page canvas's size as a share of the screen's CSS pixels: soft scenes hide a coarse grid, thin lines need more. */
const SCALE = { silk: 0.4, liquid: 0.35, waves: 0.6, aurora: 0.45, mesh: 0.3, dust: 1 };
const DUST_BG = 0.3; // the dust scene's glow under its particles, drawn at this share of the dust canvas
const FRAME_MS = 1000 / 72; // 72 fps = every other refresh at 144 Hz: even pacing (60 would alternate 2 and 3 refreshes and judder), about half the cost of 144

// ------------------------------------------------------------------------------------------------ shaders
const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uR; uniform float uT; uniform vec3 uA, uB, uC; uniform float uDim;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return s;
}
const vec3 BG = vec3(0.022, 0.026, 0.038);
// darken, then a little noise below one step of 8-bit colour so the dark gradients do not band on the LCD
void emit(vec3 c) {
  c *= 1.0 - uDim;
  c += (h21(gl_FragCoord.xy + fract(uT * 7.13) * 31.0) - 0.5) / 255.0;
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}
`;

const FRAG = {
  // satin folds: a height field of crossing slow sines, lit like cloth (soft diffuse and a broad sheen)
  silk: `
float S(vec2 p, float t) {
  vec2 q = p;
  q += 0.3 * vec2(sin(q.y * 1.7 + t * 2.3), sin(q.x * 1.3 - t * 1.7));
  q += 0.1 * vec2(sin(q.y * 3.9 - t * 1.9), sin(q.x * 3.3 + t * 2.1));
  float F = (q.x * 0.8 - q.y * 1.1) * 5.5 + sin(q.x * 1.6 + t) * 2.0;
  return sin(F) * 0.5 + sin(F * 0.43 + q.y * 2.0 - t) * 0.4;
}
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uR) / uR.y;
  float t = uT * 0.06, e = 1.5 / uR.y;
  float h = S(p, t);
  vec2 g = vec2(S(p + vec2(e, 0.0), t) - h, S(p + vec2(0.0, e), t) - h) / e;
  vec3 n = normalize(vec3(-g * 0.14, 1.0));
  vec3 L = normalize(vec3(-0.6, 0.5, 0.45));
  float dif = 0.5 + 0.5 * dot(n, L); // wrapped: the folds turned away still read, only deeper
  float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 30.0);
  vec3 base = mix(uA, uB, smoothstep(-0.9, 0.9, p.x * 0.8 + h * 0.2));
  base = mix(base, uC, smoothstep(-0.1, 0.7, p.y - p.x * 0.3 + h * 0.15) * 0.7);
  vec3 col = BG + base * (0.02 + 0.75 * pow(dif, 3.0)) + mix(base, vec3(1.0), 0.5) * spec * 0.22;
  col *= smoothstep(1.5, 0.35, length(p * vec2(0.7, 1.0)));
  emit(col);
}`,

  // soft blobs that drift, meet and merge, with a faint glow around them
  liquid: `
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uR) / uR.y;
  float asp = uR.x / uR.y, t = uT * 0.1;
  float f = 0.0; vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 o = vec2(sin(t * (0.61 + 0.11 * fi) + fi * 2.1) * 0.34 * asp, cos(t * (0.47 + 0.09 * fi) + fi * 1.3) * 0.28);
    float r = 0.17 + 0.05 * sin(fi * 3.7);
    vec2 d = p - o;
    float w = r * r / (dot(d, d) + 0.002);
    f += w;
    float k = mod(fi, 3.0);
    c += (k < 0.5 ? uA : k < 1.5 ? uB : uC) * w;
  }
  c /= f;
  // a clean soft edge with a thin lit rim, a faint glow around it, the inside a touch brighter toward the core
  float body = smoothstep(0.9, 1.12, f);
  float rim = body * (1.0 - smoothstep(1.0, 1.7, f));
  float glow = smoothstep(0.15, 1.0, f) * 0.12;
  float core = smoothstep(1.2, 5.0, f);
  vec3 col = BG + c * (glow + body * (0.3 + 0.08 * core) + rim * 0.14);
  emit(col);
}`,

  // thin luminous lines drifting like a quiet sound field; each line's thickness is measured across its slope
  waves: `
float Y(float bell, float x, float k, float fi, float t) {
  return 0.5 + bell * ((k - 0.5) * 0.42 + 0.12 * sin(x * (1.0 + 0.05 * fi) + t * 0.9 + fi * 0.6)
    + 0.05 * sin(x * 2.3 - t * 0.6 + fi * 1.1) + 0.02 * sin(x * 3.9 + t * 1.2 - fi * 0.4));
}
void main() {
  vec2 uv = gl_FragCoord.xy / uR;
  float asp = uR.x / uR.y, x = uv.x * asp, t = uT * 0.2, px = 1.0 / uR.y, e = 0.002;
  // the lines gather at the sides and open in the middle
  float bell = 0.2 + 0.8 * pow(sin(3.14159 * uv.x), 1.5), bell2 = 0.2 + 0.8 * pow(sin(3.14159 * (uv.x + e)), 1.5);
  vec3 tint = mix(mix(uA, uB, smoothstep(0.0, 0.6, uv.x)), uC, smoothstep(0.55, 1.0, uv.x));
  vec3 col = BG + tint * 0.07 * exp(-pow((uv.y - 0.5) * 2.4, 2.0));
  for (int i = 0; i < 14; i++) {
    float fi = float(i), k = fi / 13.0;
    float d = abs(uv.y - Y(bell, x, k, fi, t));
    if (d > 0.06) continue; // too far for the line or its halo to show: skip its slope
    float dy = (Y(bell2, x + e * asp, k, fi, t) - Y(bell, x, k, fi, t)) / (e * asp);
    d /= sqrt(1.0 + dy * dy);
    float core = 1.0 - smoothstep(0.0, 1.3 * px, d);
    float halo = exp(-d / 0.012);
    float lum = 0.45 + 0.55 * sin(fi * 1.7 + t * 0.4) * sin(fi * 1.7 + t * 0.4);
    vec3 lc = mix(tint, vec3(1.0), 0.25 + 0.2 * k);
    col += lc * (core * 0.6 + halo * 0.05) * lum;
  }
  col *= smoothstep(0.0, 0.15, uv.x) * smoothstep(1.0, 0.85, uv.x) * 0.75 + 0.25;
  emit(col);
}`,

  // curtains of light: a wavy lower edge, vertical rays rising from it and fading upward
  aurora: `
void main() {
  vec2 uv = gl_FragCoord.xy / uR;
  float x = uv.x * uR.x / uR.y, t = uT * 0.14;
  vec3 col = mix(BG * 0.7, BG * 1.2 + uA * 0.035, uv.y);
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    // the curtain's lower hem meanders across the sky; light rises from it in rays and fades upward
    float hem = 0.36 + fi * 0.17 + 0.1 * sin(x * 0.9 + t * 0.5 + fi * 2.0) + 0.05 * sin(x * 2.2 - t * 0.35 + fi * 4.0)
      + 0.025 * sin(x * 4.1 + t * 0.6);
    float h = uv.y - hem;
    float rise = h > 0.0 ? exp(-h * (2.4 + fi * 1.3)) : exp(h * 28.0);
    float ph = x * (8.0 + fi * 3.0) + sin(x * 1.3 - t * 0.45 + fi) * 3.0 + t * 0.25;
    float rays = 0.55 + 0.3 * sin(ph) + 0.15 * sin(ph * 2.7 - t * 0.3);
    float along = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(x * 0.75 - t * 0.3 + fi * 2.5), 1.5); // brighter and fainter stretches
    vec3 c = mix(uB, uA, smoothstep(0.0, 0.28, h));
    c = mix(c, uC, smoothstep(0.12, 0.45, h) * 0.6);
    col += c * rise * rays * along * (1.1 - fi * 0.35);
  }
  emit(col);
}`,

  // a mesh gradient: soft pools of the three colours and two shadows wandering on a gently warped plane
  mesh: `
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uR) / uR.y;
  float asp = uR.x / uR.y, t = uT * 0.09;
  vec2 q = p + 0.1 * vec2(sin(p.y * 2.2 + t * 1.1), sin(p.x * 1.8 - t * 0.9));
  vec3 acc = vec3(0.0); float ws = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 o = vec2(sin(t * (0.53 + 0.07 * fi) + fi * 1.9) * 0.42 * asp, cos(t * (0.41 + 0.06 * fi) + fi * 2.6) * 0.38);
    vec2 d = q - o;
    float w = exp(-dot(d, d) * 4.2);
    vec3 c = i == 0 ? uA : i == 1 ? uB : i == 2 ? uC : i == 3 ? mix(uA, uC, 0.5) * 0.85 : i == 4 ? mix(uB, uA, 0.5) * 0.7 : BG * 2.5;
    acc += c * w; ws += w;
  }
  vec3 col = mix(BG, acc / (ws + 1e-4), 0.9 * smoothstep(0.0, 0.6, ws));
  col *= smoothstep(1.9, 0.5, length(p * vec2(0.62, 0.9)));
  emit(col);
}`,
};
FRAG.dust = FRAG.mesh; // the dust scene's glow underneath; its particles are Canvas2D (drawDust)

// ------------------------------------------------------------------------------------------------ the shared context
let glc = null, gl = null, lost = false;
const progs = {};

function context() {
  if (gl || glc) return lost ? null : gl;
  glc = document.createElement('canvas');
  try {
    gl = glc.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  } catch (_) { gl = null; }
  if (!gl) return null;
  glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; for (const k in progs) delete progs[k]; });
  glc.addEventListener('webglcontextrestored', () => { lost = false; setup(); kick(); });
  setup();
  return gl;
}

function setup() {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle over the screen
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}

function program(style) {
  if (style in progs) return progs[style];
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('backdrop', style, gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + FRAG[style]));
  gl.bindAttribLocation(p, 0, 'aP');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return (progs[style] = null); // the CSS gradient under the canvas stays
  const u = (n) => gl.getUniformLocation(p, n);
  return (progs[style] = { p, uR: u('uR'), uT: u('uT'), uA: u('uA'), uB: u('uB'), uC: u('uC'), uDim: u('uDim') });
}

/** Whether this browser can draw the scenes; without WebGL a page falls back to the CSS gradient. */
export const supported = () => !!context();

// ------------------------------------------------------------------------------------------------ a view
const rgb = (hex, i) => {
  const s = typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_COLORS[i];
  return [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16) / 255);
};

/**
 * A scene bound to a canvas (sized by the caller): the page's backdrop config read once, plus the dust scene's
 * particles. Null when WebGL is missing.
 */
export function view(canvas, bd = {}) {
  if (!context()) return null;
  const style = STYLES.includes(bd.style) ? bd.style : STYLES[0];
  const cols = new Float32Array(9);
  for (let i = 0; i < 3; i++) cols.set(rgb(bd.colors?.[i], i), i * 3);
  const v = {
    canvas, style, ctx: canvas.getContext('2d'), cols,
    rate: 40 / Math.max(10, Math.min(300, Number(bd.speed) || 40)), // Speed is the seconds of one drift; 40 = 1x
    dim: Math.max(0, Math.min(90, Number(bd.dim ?? 35) || 0)) / 100,
    t: 37, // a moment into the motion: a still frame looks composed, not at its starting pose
  };
  if (style === 'dust') dustInit(v);
  return v;
}

function glDraw(v, w, h, dim) {
  const pr = !lost && program(v.style);
  if (!pr) return false;
  if (glc.width !== w) glc.width = w;
  if (glc.height !== h) glc.height = h;
  gl.viewport(0, 0, w, h);
  gl.useProgram(pr.p);
  gl.uniform2f(pr.uR, w, h);
  gl.uniform1f(pr.uT, v.t);
  gl.uniform3f(pr.uA, v.cols[0], v.cols[1], v.cols[2]);
  gl.uniform3f(pr.uB, v.cols[3], v.cols[4], v.cols[5]);
  gl.uniform3f(pr.uC, v.cols[6], v.cols[7], v.cols[8]);
  gl.uniform1f(pr.uDim, dim);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return true;
}

/** Moves the scene on by dt seconds (scaled by its speed) and draws it into its canvas. */
export function draw(v, dt = 0) {
  v.t += dt * v.rate;
  const { canvas: cv, ctx } = v;
  if (v.style === 'dust') {
    const w = Math.max(32, Math.round(cv.width * DUST_BG)), h = Math.max(20, Math.round(cv.height * DUST_BG));
    // the glow is kept low so the particles carry the scene
    if (glDraw(v, w, h, 1 - (1 - v.dim) * 0.5)) ctx.drawImage(glc, 0, 0, w, h, 0, 0, cv.width, cv.height);
    drawDust(v);
  } else if (glDraw(v, cv.width, cv.height, v.dim)) ctx.drawImage(glc, 0, 0);
}

// ------------------------------------------------------------------------------------------------ dust
// Sparse motes drifting on slow currents, faint lines between near neighbours. Every position is a function of the
// time alone (no state carried between frames), so a still frame and a resumed scene agree; nothing is allocated
// per frame.
function dustInit(v) {
  const { width: W, height: H } = v.canvas;
  const n = Math.max(24, Math.min(90, Math.round((W * H) / 19000 * (900 / H) ** 2)));
  const rnd = mulberry(7);
  v.n = n;
  v.seed = Float32Array.from({ length: n * 7 }, rnd); // x0 y0 vx vy phase size colour
  v.px = new Float32Array(n); v.py = new Float32Array(n); v.pa = new Float32Array(n);
  v.unit = H / 900;
  v.sprites = [0, 1, 2].map((i) => {
    const s = document.createElement('canvas'); s.width = s.height = 48;
    const c = s.getContext('2d'), g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    const [r, gg, b] = [0, 1, 2].map((k) => Math.round(255 * (v.cols[i * 3 + k] * 0.55 + 0.45)));
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.12, `rgba(${r},${gg},${b},.95)`);
    g.addColorStop(0.35, `rgba(${r},${gg},${b},.22)`);
    g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    c.fillStyle = g; c.fillRect(0, 0, 48, 48);
    return s;
  });
  const lc = [0, 1, 2].map((k) => Math.round(255 * ((v.cols[k] + v.cols[3 + k]) * 0.25 + 0.5)));
  v.line = `rgb(${lc[0]},${lc[1]},${lc[2]})`;
}

function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const fract = (x) => x - Math.floor(x);
function drawDust(v) {
  const { ctx, n, seed: s, px, py, pa, unit } = v;
  const W = v.canvas.width, H = v.canvas.height, t = v.t * 0.012, asp = W / H;
  for (let i = 0; i < n; i++) {
    const o = i * 7, ph = s[o + 4] * 6.283;
    const x = fract(s[o] + (s[o + 2] - 0.5) * t + 0.015 * Math.sin(v.t * 0.05 + ph));
    const y = fract(s[o + 1] + (s[o + 3] - 0.5) * t * asp * 0.6 + 0.015 * Math.cos(v.t * 0.043 + ph));
    // motes fade in and out at the edges they wrap across, and breathe slowly
    const edge = Math.min(1, x / 0.05, (1 - x) / 0.05, y / 0.05, (1 - y) / 0.05);
    px[i] = x * W; py[i] = y * H;
    pa[i] = edge * (0.55 + 0.45 * Math.sin(v.t * (0.15 + s[o + 4] * 0.2) + ph));
  }
  const R = 150 * unit, R2 = R * R;
  ctx.strokeStyle = v.line;
  ctx.lineWidth = Math.max(0.6, unit);
  // links in four strengths: four paths in all, not one per line
  for (let b = 1; b <= 4; b++) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = px[i] - px[j], dy = py[i] - py[j], d2 = dx * dx + dy * dy;
      if (d2 >= R2) continue;
      const k = (1 - Math.sqrt(d2) / R) * Math.min(pa[i], pa[j]);
      if (Math.min(4, Math.ceil(k * 4.2)) !== b) continue;
      ctx.moveTo(px[i], py[i]); ctx.lineTo(px[j], py[j]);
    }
    ctx.globalAlpha = b * 0.045;
    ctx.stroke();
  }
  for (let i = 0; i < n; i++) {
    const o = i * 7, r = (5 + s[o + 5] * 9) * unit;
    ctx.globalAlpha = pa[i];
    ctx.drawImage(v.sprites[Math.floor(s[o + 6] * 3)], px[i] - r, py[i] - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------------------------------------ the tablet's pages
const views = new Map(); // page id -> view
let gate = () => null, raf = 0, idle = 0, last = 0;
const reduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

/** How the panel says which page may move: its id, or null (night screen, dimmed, a page without a scene). */
export function setBackdropGate(fn) { gate = fn; kick(); }

/**
 * The layer for a page's animated backdrop: a canvas showing a still frame at once, over the CSS gradient that stays
 * if WebGL fails later. Null without WebGL (the caller falls back to the gradient mode).
 */
export function mountBackdrop(id, bd) {
  if (!context()) return null;
  const style = STYLES.includes(bd?.style) ? bd.style : STYLES[0];
  const cv = document.createElement('canvas');
  cv.className = 'page-anim-cv';
  cv.width = Math.max(64, Math.round(innerWidth * SCALE[style]));
  cv.height = Math.max(40, Math.round(innerHeight * SCALE[style]));
  const v = view(cv, { ...bd, style });
  draw(v);
  views.set(id, v);
  kick();
  const el = document.createElement('div');
  el.className = 'page-bg page-anim';
  el.dataset.style = style;
  el.append(cv);
  return el;
}

/** Forgets the scenes of a layout being replaced. */
export function clearBackdrops() { views.clear(); }

function current() {
  if (document.hidden || reduce.matches || lost) return null;
  const id = gate();
  return id == null ? null : views.get(id) || null;
}

function kick() { if (!raf && !idle) idle = setTimeout(poll, 0); }

// Nothing to move: look again a little later (a page change, the night ending) rather than ask for every frame.
function poll() {
  idle = 0;
  if (!views.size) return;
  if (current()) { last = performance.now(); raf = requestAnimationFrame(frame); } else idle = setTimeout(poll, 400);
}

function frame(now) {
  raf = 0;
  const v = current();
  if (!v) { poll(); return; }
  const dt = now - last;
  if (dt >= FRAME_MS - 1) {
    draw(v, Math.min(dt, 100) / 1000);
    // keep the remainder so 144 Hz frames alternate 2 and 3 apart and average 60 fps (resetting to `now` would give 48)
    last = dt > 100 ? now : now - (dt % FRAME_MS);
  }
  raf = requestAnimationFrame(frame);
}
