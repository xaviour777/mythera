// MYTHRA v2 homepage runtime. No dependencies: WebGL 1, Canvas 2D, Web Audio.
import { VERT, STAGE, DIRECTOR } from './shaders.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const params = new URLSearchParams(location.search);
const POSTER = params.get('poster'); // ?poster=eye|universe renders one still (used to make the fallback images)

// ---------- quality tiers ----------
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const conn = navigator.connection || {};
const mobile = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
let tier = 'full';
if (mobile) tier = 'standard';
if (conn.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) tier = 'lite';
if (params.get('q')) tier = params.get('q');
document.documentElement.dataset.tier = tier;

// ---------- analytics (privacy-first: nothing leaves the page unless consent + a tag manager are set up) ----------
const events = (window.__mythraEvents = []);
function track(name, data = {}) {
  const e = { event: name, ...data, t: Date.now() };
  events.push(e);
  if (window.MYTHRA_CONSENT && Array.isArray(window.dataLayer)) window.dataLayer.push(e);
}
document.addEventListener('click', (e) => { const a = e.target.closest('[data-track]'); if (a) track(a.dataset.track); });

// ---------- WebGL helper ----------
function makeGL(canvas, frag) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!POSTER });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; } return s; };
  const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, frag);
  if (!v || !f) return null;
  const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return null; }
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(pr, i); U[u.name] = gl.getUniformLocation(pr, u.name); }
  const set = (name, ...v) => { const l = U[name]; if (!l) return; if (v.length === 1) gl.uniform1f(l, v[0]); else if (v.length === 2) gl.uniform2f(l, ...v); else gl.uniform3f(l, ...v); };
  return { gl, set, draw: () => gl.drawArrays(gl.TRIANGLES, 0, 3), lose: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
}

// Keeps a canvas's drawing buffer matched to its box at a render scale, and lowers that scale if frames get slow.
function sizer(canvas, base) {
  let scale = base, slow = 0;
  const fit = () => { const r = canvas.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2) * scale;
    const w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } return [w, h]; };
  return { fit, frame(dt) { if (dt > 26) slow++; else slow = Math.max(0, slow - 1);
      if (slow > 25 && scale > 0.34) { scale *= 0.85; slow = 0; } } };
}

// ---------- sound (muted until the visitor turns it on) ----------
const Sound = (() => {
  let ctx, master, breathG, windG, droneG, oscs = [], on = false;
  const chords = { 0: [55, 82.41, 138.59], 1: [55, 77.78, 130.81], 2: [55, 58.27, 77.78] };
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    // creature breathing: low filtered noise swelling slowly
    breathG = ctx.createGain(); breathG.gain.value = 0;
    const bf = ctx.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 320;
    const bAmp = ctx.createGain(); bAmp.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.21; const lg = ctx.createGain(); lg.gain.value = 0.5;
    lfo.connect(lg); lg.connect(bAmp.gain); lfo.start();
    noise().connect(bf); bf.connect(bAmp); bAmp.connect(breathG); breathG.connect(master);
    // wind
    windG = ctx.createGain(); windG.gain.value = 0;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.8;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.07; const wlg = ctx.createGain(); wlg.gain.value = 260; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
    noise().connect(wf); wf.connect(windG); windG.connect(master);
    // musical drone
    droneG = ctx.createGain(); droneG.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(droneG); droneG.connect(master);
    oscs = chords[0].map((f, i) => { const o = ctx.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = i ? 0.18 : 0.4; o.connect(g); g.connect(lp); o.start(); return o; });
  }
  const ramp = (g, v, t = 1.2) => { if (!ctx) return; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, t / 3); };
  return {
    get on() { return on; },
    toggle() { if (!ctx) init(); on = !on; if (on) ctx.resume(); ramp(master, on ? 0.55 : 0, 0.6); return on; },
    mix({ breath = 0, wind = 0, drone = 0 }) { if (!ctx || !on) return; ramp(breathG, breath); ramp(windG, wind * 0.5); ramp(droneG, drone * 0.22); },
    mood(m) { if (!ctx) return; (chords[m] || chords[0]).forEach((f, i) => oscs[i]?.frequency.setTargetAtTime(f, ctx.currentTime, 0.4)); },
    ping(f = 660) { if (!ctx || !on) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6); o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 0.7); },
  };
})();
function syncSoundButtons() {
  $$('.sound').forEach((b) => { b.setAttribute('aria-pressed', String(Sound.on)); if (b.id === 'sound') b.setAttribute('aria-label', Sound.on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'); else b.textContent = Sound.on ? 'SOUND ON' : 'SOUND OFF'; });
  $$('[data-ctl="sound"] button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === '1') === Sound.on)));
}
$$('.sound').forEach((b) => b.addEventListener('click', () => { Sound.toggle(); syncSoundButtons(); track('sound_toggle', { on: Sound.on }); }));

// ---------- nav, drawer, modes ----------
const nav = $('#nav');
const menuBtn = $('#menuBtn'), drawer = $('#drawer');
const closeDrawer = () => { drawer.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); };
menuBtn.addEventListener('click', () => { drawer.classList.add('open'); menuBtn.setAttribute('aria-expanded', 'true'); $('#menuClose').focus(); });
$('#menuClose').addEventListener('click', closeDrawer);
drawer.addEventListener('click', (e) => { if (e.target.closest('a')) closeDrawer(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer(); });

let mode = 'watch';
function setMode(m) {
  mode = m; document.body.classList.toggle('director', m === 'director');
  $$('.modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  if (m === 'director') track('director_mode_on');
}
$$('.modes button').forEach((b) => b.addEventListener('click', () => { setMode(b.dataset.mode); if (b.dataset.mode === 'director' && scrollY > innerHeight * 3) document.getElementById('director').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }));
$('#enterDirector').addEventListener('click', () => { setMode('director'); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); });

// reveal-on-scroll + chapter rail + scene completion events
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.rv').forEach((el) => io.observe(el));
const railLinks = $$('.rail a');
const chapters = ['top', 'originals', 'making', 'director', 'network', 'studios', 'distribution', 'final'].map((id) => document.getElementById(id === 'top' ? 'awaken' : id));
const seen = new Set();

// section progress: 0 when its top reaches the top of the screen, 1 when its bottom reaches the bottom
function progress(el) { const r = el.getBoundingClientRect(); const run = r.height - innerHeight; return run > 0 ? clamp(-r.top / run) : clamp(1 - r.bottom / (innerHeight + r.height)); }
function visible(el, margin = 0) { const r = el.getBoundingClientRect(); return r.bottom > -margin && r.top < innerHeight + margin; }

// =====================================================================
// SCENES 01–02: the eye and the universe
// =====================================================================
const stageCanvas = $('#stage');
const awaken = $('#awaken'), originals = $('#originals');
const heroCopy = $('#heroCopy'), diveLine = $('#diveLine'), wordmark = $('.awaken .wordmark');
const hud = $('#hud');
const S = { open: 0, z: 0, zT: 0, cam: 0, mx: 0, my: 0, tmx: 0, tmy: 0, la: 140, grade: 0, awake: 100, t0: performance.now(), nextBlink: 6 };
let stage = null;
const webgl = !!document.createElement('canvas').getContext('webgl');
if (!webgl) document.documentElement.classList.add('no-webgl');
if (webgl && tier !== 'lite') stage = makeGL(stageCanvas, STAGE);
const stageSize = sizer(stageCanvas, POSTER ? 1 : tier === 'full' ? 0.62 : 0.5);

addEventListener('pointermove', (e) => { S.tmx = (e.clientX / innerWidth) * 2 - 1; S.tmy = -((e.clientY / innerHeight) * 2 - 1); }, { passive: true });
if (window.DeviceOrientationEvent && mobile) addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; S.tmx = clamp(e.gamma / 30, -1, 1); S.tmy = clamp((e.beta - 45) / 30, -1, 1); }, { passive: true });

const hudIn = (id, key, fmt) => { const el = $(id), out = el.nextElementSibling; el.addEventListener('input', () => { S[key] = +el.value; out.textContent = fmt(+el.value); Sound.ping(300 + +el.value); markDirected(); }); };
hudIn('#hudLight', 'la', (v) => v + '°'); hudIn('#hudGrade', 'grade', (v) => v); hudIn('#hudAwake', 'awake', (v) => v);

function drawStage(now, dt) {
  const t = (now - S.t0) / 1000;
  // lids open over ~3s on arrival; the page is usable the whole time
  S.open = reduced ? 1 : clamp(smooth(0.25, 3.2, t));
  if (!reduced && t > S.nextBlink) { const b = t - S.nextBlink; if (b < 0.32) S.open *= Math.abs(Math.cos(b / 0.32 * Math.PI)); else S.nextBlink = t + 5 + Math.random() * 6; }
  const k = reduced ? 1 : 1 - Math.pow(0.001, dt / 1000);
  S.mx = lerp(S.mx, S.tmx, k * 0.6); S.my = lerp(S.my, S.tmy, k * 0.6);
  S.z = reduced ? (S.zT > 0.5 ? 1 : 0) : lerp(S.z, S.zT, Math.min(1, k * 3));
  if (!stage) return;
  const [w, h] = stageSize.fit();
  const { gl, set, draw } = stage;
  gl.viewport(0, 0, w, h);
  set('R', w, h); set('T', reduced ? 12 : t); set('OPEN', S.open); set('Z', S.z); set('M', S.mx, S.my);
  set('GRADE', S.grade / 100); set('AWAKE', S.awake / 100); set('CAM', S.cam); set('LA', S.la * Math.PI / 180);
  draw();
}

function updateStageScroll() {
  const p = progress(awaken);
  S.zT = smooth(0.08, 0.92, p);
  // copy: hero lines leave as the camera starts to move; one line rides the dive
  heroCopy.style.opacity = String(1 - smooth(0.02, 0.18, p));
  heroCopy.style.transform = `translateY(${-smooth(0.02, 0.2, p) * 40}px)`;
  wordmark.style.opacity = document.body.classList.contains('ready') ? String(0.92 * (1 - smooth(0.05, 0.2, p))) : '';
  diveLine.style.opacity = String(smooth(0.3, 0.45, p) * (1 - smooth(0.62, 0.78, p)));
  const r = originals.getBoundingClientRect();
  S.cam = clamp(-r.top / (r.height || 1), -1, 1.2) * 1.4;
  const past = r.bottom < innerHeight * 0.25;
  stageCanvas.classList.toggle('off', past);
  if (!stage && p > 0.5) stageCanvas.style.backgroundImage = 'url(/v2/poster-universe.jpg)';
  else if (!stage) stageCanvas.style.backgroundImage = '';
  hud.classList.toggle('active', !past && p < 0.98);
  nav.classList.toggle('solid', p > 0.95);
  return !past;
}

// =====================================================================
// SCENE 03: the making of imagination (a frame separating into its stages)
// =====================================================================
const STAGES = [
  ['Final frame', 'The finished shot, as the audience sees it.'],
  ['Colour grading', 'Before the grade the image is flat. The colourist decides how cold the snow feels.'],
  ['Lighting', 'Light is placed to lead the eye: her face first, then the eyes behind her.'],
  ['Visual effects', 'Snow, breath and atmosphere are added as their own pass.'],
  ['Character animation', 'Every movement of the creature is a performance someone directed.'],
  ['Environment design', 'The world is built before anyone stands in it: depth, weather, scale.'],
  ['Storyboard', 'The shot is drawn first, so the camera knows where to stand.'],
  ['The human idea', 'It starts with a sentence someone could not stop thinking about.'],
];
const making = $('#making'), stack = $('#stack'), stagesEl = $('#stages'), stageDesc = $('#stageDesc');
let layers = [], activeStage = -1, makingBuilt = false;
STAGES.forEach(([name], i) => {
  const li = document.createElement('li');
  li.innerHTML = `<button type="button"><b>${String(i + 1).padStart(2, '0')}</b>${name}</button>`;
  li.firstChild.addEventListener('click', () => { const r = making.getBoundingClientRect(); const run = r.height - innerHeight;
    scrollTo({ top: scrollY + r.top + run * (0.22 + (i + 0.5) / STAGES.length * 0.76), behavior: reduced ? 'auto' : 'smooth' }); });
  stagesEl.appendChild(li);
});
function buildMaking() {
  if (makingBuilt) return; makingBuilt = true;
  const img = new Image(); img.src = '/images/film.webp';
  img.onload = () => {
    const W = 640, H = 360;
    const mk = (fn) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); fn(x, c); return c; };
    const plain = (filter) => (x) => { x.filter = filter; x.drawImage(img, 0, 0, W, H); x.filter = 'none'; };
    // Sobel edges, computed once at half size
    const sw = 320, shh = 180; const sc = document.createElement('canvas'); sc.width = sw; sc.height = shh; const sx = sc.getContext('2d', { willReadFrequently: true });
    sx.drawImage(img, 0, 0, sw, shh); const src = sx.getImageData(0, 0, sw, shh).data; const lum = new Float32Array(sw * shh);
    for (let i = 0; i < sw * shh; i++) lum[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
    const edge = new Float32Array(sw * shh);
    for (let y = 1; y < shh - 1; y++) for (let x = 1; x < sw - 1; x++) { const i = y * sw + x;
      const gx = lum[i - sw + 1] + 2 * lum[i + 1] + lum[i + sw + 1] - lum[i - sw - 1] - 2 * lum[i - 1] - lum[i + sw - 1];
      const gy = lum[i + sw - 1] + 2 * lum[i + sw] + lum[i + sw + 1] - lum[i - sw - 1] - 2 * lum[i - sw] - lum[i - sw + 1];
      edge[i] = Math.min(1, Math.hypot(gx, gy) * 1.6); }
    const edgeCanvas = (paint) => { const out = sx.createImageData(sw, shh); for (let i = 0; i < sw * shh; i++) { const [r, g, b, a] = paint(edge[i], lum[i]); out.data.set([r, g, b, a], i * 4); }
      const c = document.createElement('canvas'); c.width = sw; c.height = shh; c.getContext('2d').putImageData(out, 0, 0); return c; };
    const mono = (x) => { x.font = '13px "JetBrains Mono", monospace'; };
    const canv = [
      mk(plain('none')),
      mk(plain('contrast(.62) saturate(.4) brightness(1.18)')),
      mk((x) => { plain('grayscale(1) contrast(1.9) brightness(.85)')(x); x.globalCompositeOperation = 'multiply'; const g = x.createRadialGradient(W * .3, H * .4, 10, W * .3, H * .4, W * .7); g.addColorStop(0, '#fff'); g.addColorStop(1, '#222'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; mono(x); x.fillStyle = '#D6B578'; x.fillText('KEY →', W * .08, H * .2); x.fillText('← RIM', W * .82, H * .16); }),
      mk((x) => { x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'screen'; plain('grayscale(1) contrast(3.2) brightness(.55)')(x);
        x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 380; i++) { const r = Math.random(); x.fillStyle = `rgba(220,235,255,${.25 + r * .6})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * H, r * 2.2, 0, 7); x.fill(); } }),
      mk((x) => { x.fillStyle = '#05080c'; x.fillRect(0, 0, W, H); x.imageSmoothingEnabled = true; x.drawImage(edgeCanvas((e) => [80, 230, 255, e * 255]), 0, 0, W, H);
        x.strokeStyle = 'rgba(214,181,120,.9)'; x.fillStyle = '#D6B578'; const j = [[.36, .3], [.34, .55], [.25, .75], [.45, .78], [.62, .28], [.7, .18], [.8, .3], [.66, .5]];
        x.beginPath(); [[0, 1], [1, 2], [1, 3], [4, 5], [5, 6], [4, 7]].forEach(([a, b]) => { x.moveTo(j[a][0] * W, j[a][1] * H); x.lineTo(j[b][0] * W, j[b][1] * H); }); x.stroke();
        j.forEach(([a, b]) => { x.beginPath(); x.arc(a * W, b * H, 4, 0, 7); x.fill(); }); }),
      mk((x) => { plain('blur(10px) saturate(.5) brightness(.8)')(x); x.strokeStyle = 'rgba(245,241,232,.25)'; x.lineWidth = 1;
        for (let i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(W / 2, H * .45); x.lineTo(W / 2 + i * 120, H); x.stroke(); }
        for (let i = 1; i < 7; i++) { const y = H * .45 + Math.pow(i / 7, 2) * H * .55; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } }),
      mk((x) => { x.fillStyle = '#efe8d8'; x.fillRect(0, 0, W, H); const ec = edgeCanvas((e, l) => [40, 34, 28, Math.min(255, e * 330 + (l < .18 ? 40 : 0))]);
        x.drawImage(ec, 18, 18, W - 36, H - 60); x.strokeStyle = '#1b1813'; x.lineWidth = 2; x.strokeRect(18, 18, W - 36, H - 60);
        mono(x); x.fillStyle = '#1b1813'; x.fillText('SC 01 · SH 04   MS MOTHER · CREATURE BEHIND, EYES ONLY', 22, H - 18); }),
    ];
    const order = STAGES.map((_, i) => i);
    layers = order.map((i) => { const d = document.createElement('div'); d.className = 'layer' + (i === 7 ? ' idea' : '');
      if (i === 7) d.innerHTML = `<p>“A mother. A creature the world feared. And a bond stronger than fear.”</p><small>THE LOGLINE · WHERE EVERY FRAME BEGINS</small>`;
      else d.appendChild(canv[i]);
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = String(i + 1).padStart(2, '0') + ' · ' + STAGES[i][0].toUpperCase(); d.appendChild(tag);
      d.style.zIndex = String(20 - i); stack.appendChild(d); return d; });
    updateMaking();
  };
}
function updateMaking() {
  if (!layers.length) return;
  const p = progress(making);
  const sep = reduced ? 1 : smooth(0.02, 0.22, p);
  const a = clamp(Math.floor((p - 0.22) / 0.76 * STAGES.length), 0, STAGES.length - 1);
  const narrow = innerWidth < 820;
  layers.forEach((d, i) => {
    const isA = i === a && p > 0.2;
    const z = -i * (narrow ? 70 : 120) * sep + (isA ? 60 : 0);
    const x = i * (narrow ? 4 : 14) * sep; const y = -i * (narrow ? 10 : 8) * sep;
    d.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateY(${-24 * sep}deg) rotateX(${8 * sep}deg)`;
    d.style.opacity = p < 0.2 ? '1' : String(isA ? 1 : i < a ? 0.06 : 0.5);
    d.style.boxShadow = isA ? '0 0 0 1px #D6B578, 0 40px 90px rgba(0,0,0,.7)' : '';
  });
  if (a !== activeStage || p <= 0.2) {
    const shown = p > 0.2 ? a : -1;
    if (shown !== activeStage) { activeStage = shown; $$('button', stagesEl).forEach((b, i) => b.classList.toggle('on', i === shown));
      stageDesc.textContent = shown >= 0 ? STAGES[shown][1] : 'Scroll to take the frame apart, from the finished image back to the first idea.';
      if (shown >= 0) Sound.ping(440 + shown * 40); if (shown === 7) track('scene_complete', { scene: 'making' }); }
  }
}

// =====================================================================
// SCENE 04: Director's Experience
// =====================================================================
const dirCanvas = $('#dirCanvas');
const director = webgl ? makeGL(dirCanvas, DIRECTOR) : null;
const dirSize = sizer(dirCanvas, tier === 'lite' ? 0.5 : tier === 'standard' ? 0.6 : 0.85);
const WORLDS = ['FANTASY', 'SCI-FI', 'ANIMATION', 'REALITY'];
const TIMES = [ // sky top, horizon, light colour
  [[.30, .38, .62], [1.0, .70, .52], [1.0, .86, .72]],
  [[.12, .08, .22], [.98, .48, .26], [1.0, .70, .45]],
  [[.01, .015, .05], [.07, .09, .18], [.55, .62, 1.0]],
];
const MOODS = [ // tint, contrast, saturation, vignette, fog add, shake
  [[1.06, 1.0, .9], 1.0, 1.12, .35, 0, 0],
  [[.85, .97, 1.08], 1.08, .75, .6, .35, 0],
  [[1.12, .86, .82], 1.28, .9, .85, .1, .5],
];
const D = { world: 0, worldA: 0, mix: 1, camera: 0, time: 1, mood: 0, weather: 0, outcome: 0,
  zoom: 1, cx: .05, cy: -.04, sky: [...TIMES[1][0]], hor: [...TIMES[1][1]], lc: [...TIMES[1][2]], tint: [...MOODS[0][0]],
  con: 1, sat: 1.1, vig: .35, fog: 0, rain: 0, shake: 0, fx: -.06, fs: 1, fa: 1, t0: performance.now(), choices: new Set(), take: 1 };
function markDirected(ctl) {
  if (ctl) D.choices.add(ctl); else D.choices.add('hud');
  const n = D.choices.size; const prog = $('#dirProgress');
  if (n >= 3) { $('#doneCard').classList.add('show'); prog.textContent = 'Scene complete. Keep directing, or take it further.'; if (!D.done) { D.done = 1; track('scene_complete', { scene: 'director' }); } }
  else prog.textContent = `Make ${3 - n} more choice${3 - n === 1 ? '' : 's'} to finish your scene.`;
}
$$('#instrument .seg').forEach((seg) => seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const ctl = seg.dataset.ctl, v = +b.dataset.v;
  if (ctl === 'sound') { if ((v === 1) !== Sound.on) { Sound.toggle(); } syncSoundButtons(); markDirected('sound'); return; }
  $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  if (ctl === 'world') { if (v !== D.world) { D.worldA = D.world; D.world = v; D.mix = 0; } $('#worldName').textContent = WORLDS[v]; }
  else D[ctl] = v;
  if (ctl === 'mood') Sound.mood(v);
  D.take++; $('#slateTxt').textContent = `SC 04 · TK ${D.take}`;
  Sound.ping(520 + v * 90); markDirected(ctl); track('director_choice', { ctl, v });
}));
function drawDirector(now, dt) {
  if (!director) return;
  const t = (now - D.t0) / 1000, k = reduced ? 1 : 1 - Math.pow(0.02, dt / 1000);
  D.mix = reduced ? 1 : Math.min(1, D.mix + dt / 1300);
  const fxCam = D.outcome === 1 ? .12 : D.outcome === 2 ? -.08 : -.06;
  const cams = [[1, .05, -.04], [1.75, .02, -.11], [3.1, D.fx + .015, -.07]];
  const [zt, cxt, cyt] = cams[D.camera];
  D.zoom = lerp(D.zoom, zt, k); D.cx = lerp(D.cx, D.camera === 2 ? fxCam + .015 : cxt, k); D.cy = lerp(D.cy, cyt, k);
  const T3 = TIMES[D.time], M = MOODS[D.mood];
  for (let i = 0; i < 3; i++) { D.sky[i] = lerp(D.sky[i], T3[0][i], k); D.hor[i] = lerp(D.hor[i], T3[1][i], k); D.lc[i] = lerp(D.lc[i], T3[2][i], k); D.tint[i] = lerp(D.tint[i], M[0][i], k); }
  D.con = lerp(D.con, M[1], k); D.sat = lerp(D.sat, M[2], k); D.vig = lerp(D.vig, M[3], k);
  D.fog = lerp(D.fog, M[4] + (D.weather === 1 ? .7 : 0), k); D.rain = lerp(D.rain, D.weather === 2 ? 1 : 0, k); D.shake = lerp(D.shake, reduced ? 0 : M[5], k);
  // outcome: wait / step in (walks into the light) / turn back (walks toward camera)
  const ko = reduced ? 1 : 1 - Math.pow(0.25, dt / 1000);
  const tgt = D.outcome === 1 ? [.165, .92, 0] : D.outcome === 2 ? [-.1, 1.55, 1] : [-.06, 1, 1];
  D.fx = lerp(D.fx, tgt[0], ko); D.fs = lerp(D.fs, tgt[1], ko);
  D.fa = D.outcome === 1 ? lerp(D.fa, Math.abs(D.fx - .165) < .02 ? 0 : 1, ko) : lerp(D.fa, 1, ko);
  const [w, h] = dirSize.fit(); const { gl, set, draw } = director;
  gl.viewport(0, 0, w, h);
  set('R', w, h); set('T', reduced ? 4 : t); set('WA', D.worldA); set('WB', D.world); set('MIX', D.mix);
  set('ZOOM', D.zoom); set('CEN', D.cx, D.cy); set('FX', D.fx); set('FS', D.fs); set('FA', D.fa);
  set('SKYT', ...D.sky); set('SKYH', ...D.hor); set('LCOL', ...D.lc); set('TINT', ...D.tint);
  set('CON', D.con); set('SAT', D.sat); set('VIG', D.vig); set('FOG', D.fog); set('RAIN', D.rain); set('SHAKE', D.shake);
  draw();
}

// =====================================================================
// SCENE 05: creator network (illustrated cities joined by light)
// =====================================================================
const CITIES = [
  ['Lahore', 'Writers · Animators', 'lahore'], ['London', 'Directors · Composers', 'london'], ['Dubai', 'Producers · Brands', 'dubai'],
  ['Tokyo', 'Artists · Game makers', 'tokyo'], ['São Paulo', 'Editors · Musicians', 'sao'],
];
const cityRow = $('#cityRow');
let citiesDrawn = false;
CITIES.forEach(([n, roles]) => { const d = document.createElement('div'); d.className = 'city rv';
  d.innerHTML = `<canvas width="360" height="480" role="img" aria-label="Illustration: a creator working at night in ${n}"></canvas><h4>${n}</h4><p>${roles}</p>`; cityRow.appendChild(d); io.observe(d); });
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function drawCities() {
  if (citiesDrawn) return; citiesDrawn = true;
  $$('canvas', cityRow).forEach((c, idx) => {
    const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(idx * 977 + 13), key = CITIES[idx][2];
    const skies = { lahore: ['#1b1020', '#d98a4e'], london: ['#0c1220', '#4a5d78'], dubai: ['#0a0f22', '#c77a52'], tokyo: ['#0b0820', '#5a3f8f'], sao: ['#0d1418', '#5f7f6a'] };
    const g = x.createLinearGradient(0, 0, 0, H * .7); g.addColorStop(0, skies[key][0]); g.addColorStop(1, skies[key][1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const hz = H * .62; x.fillStyle = '#07080b';
    const box = (bx, bw, bh) => x.fillRect(bx, hz - bh, bw, bh + 2);
    if (key === 'lahore') { for (let i = 0; i < 9; i++) box(i * 42 - 10, 40, 30 + r() * 40); x.beginPath(); x.arc(W * .5, hz - 70, 46, Math.PI, 0); x.fill(); box(W * .5 - 46, 92, 70); [W * .2, W * .8].forEach((m) => { box(m - 6, 12, 150); x.beginPath(); x.arc(m, hz - 150, 9, 0, 7); x.fill(); }); }
    if (key === 'london') { for (let i = 0; i < 10; i++) { const bx = i * 38 - 6, bh = 40 + r() * 50; box(bx, 36, bh); x.beginPath(); x.moveTo(bx, hz - bh); x.lineTo(bx + 18, hz - bh - 18); x.lineTo(bx + 36, hz - bh); x.fill(); } box(W * .72, 26, 190); x.beginPath(); x.moveTo(W * .72, hz - 190); x.lineTo(W * .72 + 13, hz - 230); x.lineTo(W * .72 + 26, hz - 190); x.fill(); x.fillStyle = '#e8c98a'; x.beginPath(); x.arc(W * .72 + 13, hz - 170, 7, 0, 7); x.fill(); x.fillStyle = '#07080b'; }
    if (key === 'dubai') { for (let i = 0; i < 12; i++) box(i * 30, 18 + r() * 10, 40 + r() * 120); x.beginPath(); x.moveTo(W * .44, hz); x.lineTo(W * .5, hz - 300); x.lineTo(W * .56, hz); x.fill(); }
    if (key === 'tokyo') { for (let i = 0; i < 16; i++) box(i * 23 - 4, 22, 60 + r() * 150); for (let i = 0; i < 18; i++) { x.fillStyle = ['#ff5d8f', '#6fd3ff', '#ffd36b', '#9b7bff'][i % 4]; x.globalAlpha = .7; x.fillRect(r() * W, hz - 30 - r() * 150, 4, 10 + r() * 16); } x.globalAlpha = 1; x.fillStyle = '#07080b'; }
    if (key === 'sao') { x.fillStyle = '#10161a'; x.beginPath(); x.moveTo(0, hz - 60); x.quadraticCurveTo(W * .3, hz - 140, W * .6, hz - 70); x.quadraticCurveTo(W * .85, hz - 20, W, hz - 80); x.lineTo(W, hz); x.lineTo(0, hz); x.fill(); x.fillStyle = '#07080b'; for (let i = 0; i < 14; i++) box(i * 27, 24, 40 + r() * 70); }
    // windows
    for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(255,${190 + r() * 50},${120 + r() * 60},${r() * .6})`; x.fillRect(r() * W, hz - r() * 200, 2, 3); }
    // interior: the creator at a desk, seen from behind, lit by a screen
    x.fillStyle = '#0b0b0e'; x.fillRect(0, hz, W, H - hz); x.fillRect(0, 0, 18, H); x.fillRect(W - 18, 0, 18, H); x.fillRect(0, 0, W, 16); x.fillRect(W / 2 - 4, 0, 8, hz);
    const sg = x.createRadialGradient(W * .62, H * .78, 4, W * .62, H * .78, W * .6); sg.addColorStop(0, 'rgba(214,181,120,.45)'); sg.addColorStop(1, 'rgba(214,181,120,0)'); x.fillStyle = sg; x.fillRect(0, hz, W, H - hz);
    x.fillStyle = '#e9dcc0'; x.fillRect(W * .5, H * .7, W * .26, H * .12); x.fillStyle = '#141416'; x.fillRect(W * .62, H * .82, 6, 18); x.fillRect(W * .2, H * .86, W * .7, 8);
    x.fillStyle = '#030304'; x.beginPath(); x.arc(W * .36, H * .74, 22, 0, 7); x.fill(); x.beginPath(); x.moveTo(W * .24, H); x.quadraticCurveTo(W * .25, H * .8, W * .36, H * .78); x.quadraticCurveTo(W * .48, H * .8, W * .48, H); x.fill();
    x.strokeStyle = 'rgba(214,181,120,.55)'; x.lineWidth = 2; x.beginPath(); x.arc(W * .36, H * .74, 22, -1.2, .4); x.stroke();
  });
}
function drawPaths() {
  const svg = $('#netPaths'); const cs = $$('canvas', cityRow); if (!cs.length || innerWidth < 820) return;
  const box = svg.getBoundingClientRect(); let d = '';
  cs.forEach((c, i) => { const r = c.getBoundingClientRect(); const x = r.left - box.left + r.width / 2, y = r.top - box.top + r.height * .35;
    d += i ? ` Q ${x - r.width * .6} ${y - (i % 2 ? -80 : 80)} ${x} ${y}` : `M ${x} ${y}`; });
  svg.innerHTML = `<path d="${d}" fill="none" stroke="#D6B578" stroke-width="1.2" stroke-opacity=".7" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" id="netPath"/>`;
}
function updateNetwork() { const p = $('#netPath'); if (!p) return; const r = $('#network').getBoundingClientRect(); p.style.strokeDashoffset = String(1 - smooth(innerHeight * .9, -r.height * .4, r.top) * 1); }

// =====================================================================
// SCENE 06: Studios concepts (original illustrations, labelled as concepts)
// =====================================================================
const CONCEPTS = ['Luxury automotive storytelling', 'Underwater fragrance film', 'Futuristic fashion', 'Architectural visualization', 'Imaginative product launch', 'Cinematic brand story'];
const reel = $('#reel'), ticks = $('#conceptTicks');
let conceptCanvases = [], conceptIdx = -1, conceptsSize = '';
CONCEPTS.forEach((n, i) => { const d = document.createElement('div'); d.className = 'concept'; d.innerHTML = '<canvas aria-hidden="true"></canvas>'; reel.appendChild(d); conceptCanvases.push(d);
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); ticks.appendChild(b);
  b.addEventListener('click', () => { const s = $('#studios'), r = s.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * ((i + .5) / CONCEPTS.length), behavior: reduced ? 'auto' : 'smooth' }); }); });
function paintConcepts() {
  const W = Math.round(innerWidth * Math.min(devicePixelRatio, 1.5)), H = Math.round(innerHeight * Math.min(devicePixelRatio, 1.5)); const key = W + 'x' + H; if (key === conceptsSize) return; conceptsSize = key;
  const portrait = H > W;
  conceptCanvases.forEach((d, i) => { const c = $('canvas', d); c.width = W; c.height = H; const x = c.getContext('2d'); const r = seeded(i * 31 + 7);
    const cx = portrait ? W * .5 : W * .62, u = Math.min(W, H);
    const grad = (y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
    const glow = (gx, gy, rad, col) => { const g = x.createRadialGradient(gx, gy, 0, gx, gy, rad); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
    if (i === 0) { // car on a wet night road
      x.fillStyle = grad(0, H, [[0, '#05060a'], [.55, '#0d1018'], [.56, '#07080b'], [1, '#020203']]); x.fillRect(0, 0, W, H);
      for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(214,181,120,${r() * .25})`; x.fillRect(r() * W, H * .56 + r() * H * .44, r() * 120, 1); }
      const by = H * .56, cw = u * .62, ch = cw * .2, x0 = cx - cw / 2;
      x.fillStyle = '#0a0b0e'; x.beginPath(); x.moveTo(x0, by); x.bezierCurveTo(x0 + cw * .05, by - ch * .7, x0 + cw * .3, by - ch * .75, x0 + cw * .42, by - ch * 1.1); x.bezierCurveTo(x0 + cw * .55, by - ch * 1.25, x0 + cw * .75, by - ch * 1.05, x0 + cw * .86, by - ch * .6); x.bezierCurveTo(x0 + cw * .97, by - ch * .45, x0 + cw, by - ch * .2, x0 + cw, by); x.fill();
      x.strokeStyle = 'rgba(214,181,120,.85)'; x.lineWidth = 2; x.beginPath(); x.moveTo(x0 + cw * .42, by - ch * 1.1); x.bezierCurveTo(x0 + cw * .55, by - ch * 1.25, x0 + cw * .75, by - ch * 1.05, x0 + cw * .86, by - ch * .6); x.stroke();
      glow(x0 + cw * .98, by - ch * .3, u * .35, 'rgba(255,240,215,.55)');
      x.save(); x.scale(1, -.35); x.translate(0, -by * 2 / .35 - by * 0); x.restore();
      x.fillStyle = 'rgba(255,235,200,.12)'; x.fillRect(x0, by + 4, cw, ch * .5);
    }
    if (i === 1) { // underwater fragrance
      x.fillStyle = grad(0, H, [[0, '#0b3a44'], [.5, '#06222b'], [1, '#020a0d']]); x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'screen'; for (let k = 0; k < 9; k++) { const sx = r() * W; x.fillStyle = `rgba(160,230,230,${.05 + r() * .06})`; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + 40 + r() * 80, 0); x.lineTo(sx - 100 + r() * 300, H); x.lineTo(sx - 140 + r() * 260, H); x.fill(); } x.globalCompositeOperation = 'source-over';
      const bw = u * .16, bh = u * .3, bx = cx - bw / 2, byy = H * .55 - bh / 2;
      x.fillStyle = 'rgba(214,181,120,.85)'; x.fillRect(bx, byy + bh * .25, bw, bh * .75); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(bx, byy, bw, bh); x.fillStyle = '#121212'; x.fillRect(bx + bw * .3, byy - bh * .18, bw * .4, bh * .18);
      x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(bx + bw * .12, byy + bh * .05, 3, bh * .9);
      for (let k = 0; k < 70; k++) { const rr = r() * 6 + 1; x.strokeStyle = `rgba(220,250,255,${.2 + r() * .5})`; x.beginPath(); x.arc(cx + (r() - .5) * u * .5, H * (.1 + r() * .7), rr, 0, 7); x.stroke(); }
    }
    if (i === 2) { // fashion: a figure in a long sculptural gown under an arch of light
      x.fillStyle = grad(0, H, [[0, '#17121f'], [1, '#050407']]); x.fillRect(0, 0, W, H);
      glow(cx, H * .32, u * .45, 'rgba(119,91,255,.28)'); glow(cx + u * .05, H * .62, u * .42, 'rgba(190,170,255,.32)');
      x.strokeStyle = 'rgba(119,91,255,.75)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - u * .34, H); x.lineTo(cx - u * .34, H * .5); x.arc(cx, H * .5, u * .34, Math.PI, 0); x.lineTo(cx + u * .34, H); x.stroke();
      const s = u * .0016, ox = cx, oy = H * .9 - 520 * s; const P = (a, b) => [ox + a * s, oy + b * s];
      x.fillStyle = '#0c0a10'; x.beginPath(); x.arc(...P(0, 22), 20 * s, 0, 7); x.fill();
      x.beginPath(); x.moveTo(...P(-8, 40)); x.lineTo(...P(8, 40)); x.bezierCurveTo(...P(10, 52), ...P(40, 56), ...P(46, 66));
      x.bezierCurveTo(...P(40, 110), ...P(22, 150), ...P(20, 190)); x.bezierCurveTo(...P(60, 300), ...P(120, 440), ...P(250, 520));
      x.lineTo(...P(-110, 520)); x.bezierCurveTo(...P(-70, 420), ...P(-40, 300), ...P(-20, 190)); x.bezierCurveTo(...P(-22, 150), ...P(-40, 110), ...P(-46, 66));
      x.bezierCurveTo(...P(-40, 56), ...P(-10, 52), ...P(-8, 40)); x.fill();
      x.strokeStyle = 'rgba(245,241,232,.55)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(...P(46, 66)); x.bezierCurveTo(...P(40, 110), ...P(22, 150), ...P(20, 190)); x.bezierCurveTo(...P(60, 300), ...P(120, 440), ...P(250, 520)); x.stroke();
      x.strokeStyle = 'rgba(119,91,255,.35)'; for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(...P(0, 200)); x.bezierCurveTo(...P(k * 14, 320), ...P(k * 30, 430), ...P(-100 + k * 60, 520)); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.ellipse(cx + 60 * s, H * .9, 220 * s, 16 * s, 0, 0, 7); x.fill();
    }
    if (i === 3) { // architecture at dawn
      x.fillStyle = grad(0, H, [[0, '#2a2f3a'], [.6, '#c9a27a'], [.61, '#3a3833'], [1, '#14130f']]); x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(245,241,232,.08)'; for (let k = 0; k < 4; k++) x.fillRect(0, H * (.45 + k * .04), W, H * .02);
      const gx = cx - u * .45, gy = H * .6; x.fillStyle = '#1b1c1f'; x.fillRect(gx, gy - u * .18, u * .9, u * .09); x.fillRect(gx + u * .1, gy - u * .09, u * .08, u * .09); x.fillRect(gx + u * .6, gy - u * .09, u * .1, u * .09);
      x.fillStyle = '#2a2b2f'; x.fillRect(gx + u * .25, gy - u * .32, u * .7, u * .12);
      x.fillStyle = 'rgba(255,214,150,.8)'; for (let k = 0; k < 12; k++) x.fillRect(gx + u * .28 + k * u * .055, gy - u * .28, u * .03, u * .05);
      x.strokeStyle = 'rgba(245,241,232,.18)'; x.lineWidth = 1; for (let k = 0; k < 10; k++) { x.beginPath(); x.moveTo(0, gy + k * 18); x.lineTo(W, gy + k * 18); x.stroke(); }
    }
    if (i === 4) { // product launch: floating object over a plinth
      x.fillStyle = grad(0, H, [[0, '#0b0b0d'], [1, '#141418']]); x.fillRect(0, 0, W, H);
      glow(cx, H * .2, u * .55, 'rgba(245,241,232,.18)');
      x.fillStyle = 'rgba(245,241,232,.06)'; x.beginPath(); x.moveTo(cx - u * .05, 0); x.lineTo(cx + u * .05, 0); x.lineTo(cx + u * .25, H * .75); x.lineTo(cx - u * .25, H * .75); x.fill();
      x.fillStyle = '#1c1c20'; x.fillRect(cx - u * .2, H * .75, u * .4, H * .25); x.fillStyle = '#26262b'; x.fillRect(cx - u * .2, H * .75, u * .4, 6);
      const og = x.createRadialGradient(cx - u * .04, H * .45 - u * .04, 4, cx, H * .45, u * .12); og.addColorStop(0, '#f5f1e8'); og.addColorStop(.5, '#D6B578'); og.addColorStop(1, '#3a2c14'); x.fillStyle = og; x.beginPath(); x.arc(cx, H * .45, u * .12, 0, 7); x.fill();
      x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.ellipse(cx, H * .75, u * .12, u * .02, 0, 0, 7); x.fill();
      for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(245,241,232,${r() * .5})`; x.fillRect(cx + (r() - .5) * u * .5, r() * H * .75, 1.5, 1.5); }
    }
    if (i === 5) { // brand story: golden hour, lone figure on a hill
      x.fillStyle = grad(0, H, [[0, '#2b2238'], [.55, '#e69a5a'], [.7, '#f2c27e']]); x.fillRect(0, 0, W, H);
      glow(cx, H * .62, u * .5, 'rgba(255,220,160,.6)');
      x.fillStyle = '#1a120e'; x.beginPath(); x.moveTo(0, H * .78); x.quadraticCurveTo(W * .5, H * .6, W, H * .8); x.lineTo(W, H); x.lineTo(0, H); x.fill();
      const fx = cx, fy = H * .66; x.beginPath(); x.arc(fx, fy - u * .085, u * .012, 0, 7); x.fill(); x.fillRect(fx - u * .01, fy - u * .072, u * .02, u * .06);
      x.strokeStyle = '#1a120e'; x.lineWidth = 2; x.beginPath(); x.moveTo(fx + u * .01, fy - u * .06); x.lineTo(fx + u * .12, fy - u * .2); x.stroke(); x.beginPath(); x.moveTo(fx + u * .12, fy - u * .2); x.lineTo(fx + u * .14, fy - u * .24); x.lineTo(fx + u * .16, fy - u * .2); x.lineTo(fx + u * .14, fy - u * .17); x.closePath(); x.fillStyle = '#1a120e'; x.fill();
    }
    // shared lens: vignette
    const v = x.createRadialGradient(W / 2, H / 2, u * .3, W / 2, H / 2, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.65)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  });
}
function updateStudios() {
  const s = $('#studios'); const p = progress(s);
  const i = clamp(Math.floor(p * CONCEPTS.length), 0, CONCEPTS.length - 1);
  if (i !== conceptIdx) { conceptIdx = i; conceptCanvases.forEach((d, k) => d.classList.toggle('on', k === i));
    $('#conceptName').textContent = CONCEPTS[i]; $('#conceptCount').textContent = `0${i + 1} / 0${CONCEPTS.length}`;
    $$('button', ticks).forEach((b, k) => b.setAttribute('aria-current', String(k === i))); Sound.ping(380 + i * 30); }
  if (!reduced) { const local = p * CONCEPTS.length - i; const c = conceptCanvases[i].firstChild; c.style.transform = `scale(${1.08 - local * .08})`; }
}

// =====================================================================
// SCENE 07: distribution
// =====================================================================
const SUBS = [['English', 'A mother. A creature the world feared.', 'ltr'], ['اردو', 'ایک ماں۔ ایک ایسی مخلوق جس سے دنیا ڈرتی تھی۔', 'rtl'], ['العربية', 'أمٌّ. ومخلوقٌ خافه العالم.', 'rtl'], ['Español', 'Una madre. Una criatura a la que el mundo temía.', 'ltr'], ['हिन्दी', 'एक माँ। एक ऐसा जीव जिससे दुनिया डरती थी।', 'ltr'], ['Français', 'Une mère. Une créature que le monde craignait.', 'ltr']];
const SCREENS = ['CINEMA', 'TELEVISION', 'MOBILE', 'STREAMING', 'LANGUAGE EDITIONS'];
let distStage = -1, subTimer = null, subI = 0;
function setSub(i) { const s = SUBS[i]; const el = $('#screenSub'); el.textContent = s[1]; el.dir = s[2]; el.lang = ['en', 'ur', 'ar', 'es', 'hi', 'fr'][i]; $('#screenChip').textContent = SCREENS[4] + ' · ' + s[0]; }
function updateDistribution() {
  const p = progress($('#distribution')); const s = clamp(Math.floor(p * 5), 0, 4);
  if (s === distStage) return; distStage = s; $('#screens').dataset.s = String(s);
  $$('#distSteps li').forEach((li, i) => li.classList.toggle('on', i === s));
  clearInterval(subTimer);
  if (s === 4) { subI = 1; setSub(subI); if (!reduced) subTimer = setInterval(() => { subI = (subI + 1) % SUBS.length; setSub(subI); }, 1600); }
  else { $('#screenChip').textContent = SCREENS[s]; const el = $('#screenSub'); el.textContent = SUBS[0][1]; el.dir = 'ltr'; el.lang = 'en'; }
}

// =====================================================================
// SCENE 08: the final reveal (everything seen gathers into the wordmark)
// =====================================================================
const finalCanvas = $('#finalCanvas'), finalSec = $('#final');
let parts = null, finalSize = '';
function buildParticles() {
  const d = Math.min(devicePixelRatio, 1.5), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
  const key = W + 'x' + H; if (key === finalSize) return; finalSize = key; finalCanvas.width = W; finalCanvas.height = H;
  const off = document.createElement('canvas'); off.width = W; off.height = H; const o = off.getContext('2d', { willReadFrequently: true });
  const fs = Math.min(W * .16, H * .26); o.fillStyle = '#fff'; o.font = `600 ${fs}px "Cormorant Garamond", Georgia, serif`; o.textAlign = 'center'; o.textBaseline = 'middle';
  if ('letterSpacing' in o) o.letterSpacing = `${fs * .18}px`;
  o.fillText('MYTHRA', W / 2 + fs * .09, H * .36);
  const data = o.getImageData(0, 0, W, H).data; const pts = []; const step = Math.max(3, Math.round(fs / (tier === 'lite' ? 30 : 64)));
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (data[(y * W + x) * 4 + 3] > 128) pts.push([x, y]);
  const cols = ['#D6B578', '#F5F1E8', '#775BFF', '#e9935a', '#8fb7c9', '#BFC3CC'];
  const r = seeded(42);
  parts = pts.map(([tx, ty]) => ({ tx, ty, sx: r() * W, sy: r() * H * 1.2 - H * .1, c: cols[Math.floor(r() * cols.length)], ph: r() * 6.28, s: (r() * 1.4 + 1.1) * d }));
}
function drawFinal(now) {
  if (!parts) return; const p = progress(finalSec); const x = finalCanvas.getContext('2d'); const W = finalCanvas.width, H = finalCanvas.height;
  x.clearRect(0, 0, W, H); const e = reduced ? 1 : smooth(0.05, 0.7, p); const t = now / 1000;
  for (const q of parts) { const wob = (1 - e) * 18; const px = lerp(q.sx, q.tx, e) + Math.sin(t * .7 + q.ph) * wob; const py = lerp(q.sy, q.ty, e) + Math.cos(t * .6 + q.ph) * wob;
    x.globalAlpha = .35 + .65 * e; x.fillStyle = e > .97 ? '#F5F1E8' : q.c; x.fillRect(px, py, q.s, q.s); }
  x.globalAlpha = 1;
  $('#finalCopy').classList.toggle('show', p > 0.55);
  if (p > .55 && !finalSec.dataset.done) { finalSec.dataset.done = 1; track('scene_complete', { scene: 'final' }); }
}

// =====================================================================
// main loop: only the scenes on screen do any work
// =====================================================================
let last = performance.now();
function frame(now) {
  const dt = Math.min(64, now - last); last = now;
  const stageLive = updateStageScroll();
  if (stageLive) { drawStage(now, dt); stageSize.frame(dt); }
  if (visible(making, innerHeight)) { buildMaking(); updateMaking(); }
  if (director && visible($('#viewport'), 200)) { drawDirector(now, dt); dirSize.frame(dt); }
  if (visible($('#network'), innerHeight)) { drawCities(); if (!$('#netPath')) drawPaths(); updateNetwork(); }
  const st = $('#studios'); if (visible(st, innerHeight)) { paintConcepts(); updateStudios(); }
  if (visible($('#distribution'))) updateDistribution(); else if (subTimer) { clearInterval(subTimer); subTimer = null; distStage = -1; }
  if (visible(finalSec, innerHeight * .5)) { buildParticles(); drawFinal(now); }
  // sound follows the story
  const ap = progress(awaken);
  Sound.mix({ breath: stageLive ? (1 - smooth(.3, .7, ap)) : 0, wind: stageLive ? smooth(.4, .9, ap) : visible($('#director')) ? .4 : 0, drone: visible(finalSec) ? 1 : visible($('#director')) ? .7 : .25 });
  // rail + scene events
  let cur = 0; chapters.forEach((c, i) => { if (c && c.getBoundingClientRect().top < innerHeight * .5) cur = i; });
  railLinks.forEach((a, i) => a.classList.toggle('on', i === cur));
  if (!seen.has(cur)) { seen.add(cur); track('scene_view', { scene: chapters[cur].id }); }
  if (!POSTER) requestAnimationFrame(frame);
}

if (POSTER) {
  // Fixed frame for the fallback stills.
  S.t0 = performance.now() - 20000; S.nextBlink = 1e9; S.tmx = S.mx = .15; S.tmy = S.my = .1;
  const z = POSTER === 'universe' ? 1 : 0; S.z = S.zT = z;
} else {
  requestAnimationFrame(frame);
}
if (POSTER && stage) { const now = performance.now(); S.open = 1; drawStage(now, 16); window.__posterReady = true; }

addEventListener('resize', () => { conceptsSize = ''; finalSize = ''; const svg = $('#netPaths'); if (svg) svg.innerHTML = ''; }, { passive: true });
requestAnimationFrame(() => document.body.classList.add('ready'));
syncSoundButtons();

// =====================================================================
// Inquiry sheet: one form, fields change by intent, delivered to /api/inquiries (GoHighLevel)
// =====================================================================
const INTENTS = {
  create: { kind: 'creator', category: 'Create with MYTHRA', msg: 'Your story, craft or idea', co: 'Creative focus', role: false, brief: true },
  commission: { kind: 'partner', category: 'Commission a film', msg: 'What should the film do for your brand?', co: 'Company', role: true, brief: true },
  license: { kind: 'partner', category: 'Licensing', msg: 'What would you like to license, and where?', co: 'Company', role: true, brief: true },
  distribute: { kind: 'partner', category: 'Distribution', msg: 'Which territories, languages or platforms?', co: 'Company', role: true, brief: true },
  partner: { kind: 'partner', category: 'Brand partnership', msg: 'What would you like to build with MYTHRA?', co: 'Company', role: true, brief: true },
  deck: { kind: 'deck', category: 'Partner deck', msg: 'Anything we should know? (optional)', co: 'Company', role: true, brief: false },
};
const inq = $('#inquiry'), inqForm = $('#inqForm'), inqFields = $('#inqFields'), inqErr = $('#inqError');
let inqOpened = 0, inqId = '';
const canDialog = typeof HTMLDialogElement === 'function' && inq && typeof inq.showModal === 'function';
function pickIntent(v) {
  const it = INTENTS[v]; if (!it) return; inqFields.hidden = false;
  $('#msgLabel').textContent = it.msg; $('#coLabel').textContent = it.co;
  inqForm.querySelector('[data-for="role"]').style.display = it.role ? '' : 'none';
  inqForm.querySelector('.hint').style.display = it.brief ? '' : 'none';
  $('#inqSend').textContent = v === 'deck' ? 'Request the deck' : 'Send to the studio';
}
inqForm?.addEventListener('change', (e) => { if (e.target.name === 'intent') { pickIntent(e.target.value); inqErr.textContent = ''; } });
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-intent]'); if (!a || !canDialog) return; e.preventDefault();
  $('#inqBody').hidden = false; $('#inqDone').hidden = true; inqErr.textContent = '';
  const r = inqForm.querySelector(`input[name="intent"][value="${a.dataset.intent}"]`); if (r) { r.checked = true; pickIntent(r.value); }
  inqOpened = Date.now(); inqId = crypto.randomUUID ? crypto.randomUUID() : '00000000-0000-4000-8000-' + String(Date.now()).padStart(12, '0').slice(-12);
  inq.showModal(); track('inquiry_open', { intent: a.dataset.intent });
});
async function postLead(body) {
  const url = new URL(location.href);
  const utm = Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].map((k) => [k, (url.searchParams.get(k) || '').slice(0, 200)]));
  const r = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ portfolio: '', budget: '', timeline: '', company: '', role: '', country: '', message: '', phone: '', website: '', ...body, utm, pagePath: location.pathname, referrer: document.referrer ? new URL(document.referrer).origin : '' }) });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw new Error(j.error || 'Your request could not be sent. Please try again or email partner@mythrafilm.com.');
  return j;
}
inqForm?.addEventListener('submit', async (e) => {
  e.preventDefault(); inqErr.textContent = '';
  const f = new FormData(inqForm); const v = f.get('intent'); const it = INTENTS[v];
  const g = (k) => String(f.get(k) || '').trim();
  const fail = (m) => { inqErr.textContent = m; };
  if (!it) return fail('Choose what brings you here.');
  if (it.brief && g('message').length < 20) return fail('Please describe it in at least 20 characters.');
  if (g('name').length < 2) return fail('Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g('email'))) return fail('Please enter a valid email.');
  if (g('company').length < 2) return fail(`Please fill in: ${it.co}.`);
  if (it.role && g('role').length < 2) return fail('Please add your role.');
  if (g('country').length < 2) return fail('Please add your country.');
  if (!/^\+[1-9][\d\s()-]{6,20}$/.test(g('phone'))) return fail('Please add a phone / WhatsApp number with country code, e.g. +92…');
  if (!f.get('consent')) return fail('Please confirm we may contact you about this request.');
  const btn = $('#inqSend'); btn.disabled = true; const label = btn.textContent; btn.textContent = 'Sending…';
  try {
    const j = await postLead({ requestId: inqId, kind: it.kind, category: it.category, name: g('name'), email: g('email'), company: g('company'), role: it.role ? g('role') : '', country: g('country'), message: g('message'), phone: g('phone'), consent: true, marketingConsent: !!f.get('marketingConsent'), website: g('website'), elapsedMs: Date.now() - inqOpened });
    $('#inqRef').textContent = 'MYT-' + (j.reference || inqId.slice(0, 8).toUpperCase());
    $('#inqBody').hidden = true; $('#inqDone').hidden = false; track('inquiry_submit', { intent: v });
  } catch (err) { fail(err.message); }
  finally { btn.disabled = false; btn.textContent = label; }
});

// =====================================================================
// Direct and Share: a poster of the visitor's own shot
// =====================================================================
const posterDlg = $('#poster'), pc = $('#posterCanvas');
let shot = null, posterOpened = 0;
function captureShot() {
  if (!director) return null;
  const r = dirCanvas.getBoundingClientRect(), fit = dirSize.fit, w = 1800, h = Math.round(1800 * r.height / Math.max(1, r.width));
  dirSize.fit = () => { dirCanvas.width = w; dirCanvas.height = h; return [w, h]; };
  try { drawDirector(performance.now(), 16); } finally { dirSize.fit = fit; }
  const c = document.createElement('canvas'); c.width = dirCanvas.width; c.height = dirCanvas.height; c.getContext('2d').drawImage(dirCanvas, 0, 0); return c;
}
function choiceLine() {
  const g = (ctl) => $(`[data-ctl="${ctl}"] button[aria-pressed="true"]`)?.textContent || '';
  return ['world', 'camera', 'time', 'mood', 'weather', 'outcome'].map(g).filter(Boolean).join(' · ');
}
function renderPoster(canvas, scale = 1) {
  const W = 1080 * scale, H = 1350 * scale, x = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  x.fillStyle = '#050505'; x.fillRect(0, 0, W, H);
  if (shot) { const sh = shot.height, sw = Math.min(shot.width, sh * 1.2); const sx = (shot.width - sw) / 2; x.drawImage(shot, sx, 0, sw, sh, 0, 0, W, W / 1.2); }
  const g = x.createLinearGradient(0, W / 1.2 - 220 * scale, 0, W / 1.2); g.addColorStop(0, 'rgba(5,5,5,0)'); g.addColorStop(1, '#050505'); x.fillStyle = g; x.fillRect(0, 0, W, W / 1.2);
  const name = ($('#posterName').value || '').trim().slice(0, 40);
  const L = 72 * scale; let y = W / 1.2 + 40 * scale;
  x.fillStyle = '#775BFF'; x.font = `${22 * scale}px "JetBrains Mono", monospace`; x.fillText(`A MYTHRA SCENE · SC 04 · TK ${D.take}`, L, y);
  x.fillStyle = '#F5F1E8'; x.font = `500 ${78 * scale}px "Cormorant Garamond", Georgia, serif`; y += 92 * scale;
  x.fillText('Directed by', L, y); y += 84 * scale; x.font = `italic 500 ${78 * scale}px "Cormorant Garamond", Georgia, serif`; x.fillStyle = '#D6B578';
  let nm = name || 'you'; while (x.measureText(nm).width > W - 2 * L && nm.length > 3) nm = nm.slice(0, -2) + '…'; x.fillText(nm, L, y);
  x.fillStyle = 'rgba(245,241,232,.7)'; x.font = `${20 * scale}px "JetBrains Mono", monospace`; y += 58 * scale; x.fillText(choiceLine(), L, y);
  x.fillStyle = '#F5F1E8'; x.font = `600 ${30 * scale}px "Cormorant Garamond", Georgia, serif`; if ('letterSpacing' in x) x.letterSpacing = `${12 * scale}px`;
  x.fillText('MYTHRA', L, H - 64 * scale); if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.fillStyle = 'rgba(245,241,232,.6)'; x.font = `${18 * scale}px "JetBrains Mono", monospace`; x.textAlign = 'right'; x.fillText('mythrafilm.com', W - L, H - 66 * scale); x.textAlign = 'left';
  x.strokeStyle = 'rgba(245,241,232,.18)'; x.lineWidth = 2 * scale; x.strokeRect(24 * scale, 24 * scale, W - 48 * scale, H - 48 * scale);
}
const posterBlob = (scale) => new Promise((res) => { const c = document.createElement('canvas'); renderPoster(c, scale); c.toBlob(res, 'image/png'); });
const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
$('#shareScene')?.addEventListener('click', async () => {
  shot = captureShot(); renderPoster(pc, 1); posterOpened = Date.now();
  if (canDialog) posterDlg.showModal(); track('poster_open');
  try { const b = await posterBlob(1); const file = new File([b], 'mythra-scene.png', { type: 'image/png' }); $('#posterShare').hidden = !(navigator.canShare && navigator.canShare({ files: [file] })); } catch {}
});
$('#posterName')?.addEventListener('input', () => renderPoster(pc, 1));
$('#posterSave')?.addEventListener('click', async () => { download(await posterBlob(1), 'mythra-scene.png'); track('poster_download'); });
$('#posterShare')?.addEventListener('click', async () => {
  const b = await posterBlob(1); const file = new File([b], 'mythra-scene.png', { type: 'image/png' });
  try { await navigator.share({ files: [file], title: 'My MYTHRA scene', text: 'I just directed my first scene on mythrafilm.com' }); track('poster_share'); } catch {}
});
$('#hdForm')?.addEventListener('submit', async (e) => {
  e.preventDefault(); const err = $('#hdError'); err.textContent = '';
  const f = new FormData(e.target); const email = String(f.get('email') || '').trim(); const name = ($('#posterName').value || '').trim();
  if (name.length < 2) { err.textContent = 'Add your name to the poster first.'; $('#posterName').focus(); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Please enter a valid email.'; return; }
  const btn = e.target.querySelector('button'); btn.disabled = true;
  try {
    await postLead({ requestId: crypto.randomUUID(), kind: 'audience', category: 'Director Mode: scene poster', name, email, consent: true, marketingConsent: true, website: String(f.get('website') || ''), elapsedMs: Date.now() - posterOpened });
    download(await posterBlob(2), 'mythra-scene-hd.png'); err.style.color = 'var(--gold)'; err.textContent = 'HD poster downloaded. You will get MYTHRA Academy news by email.'; track('poster_hd_unlock');
  } catch (x) { err.style.color = ''; err.textContent = x.message; }
  finally { btn.disabled = false; }
});

// iPhone: motion sensors need a tap to allow
awaken.addEventListener('touchstart', () => { const D0 = window.DeviceOrientationEvent; if (D0 && typeof D0.requestPermission === 'function' && !awaken.dataset.asked) { awaken.dataset.asked = 1; D0.requestPermission().catch(() => {}); } }, { passive: true });

// keep keyboard focus inside the open mobile menu
drawer.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = $$('a,button', drawer); const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } });
