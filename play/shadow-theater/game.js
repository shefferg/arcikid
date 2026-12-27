'use strict';
/* Shadow Theater prototype. Everything is drawn in a virtual 1280x720 space and scaled to the window.
   A toy stands between the lamp and the sheet. d = its distance from the lamp (0..1), shadow scale = D0/d. */
(() => {
const VW = 1280, VH = 720, TAU = Math.PI * 2;
const SHEET = { x: 170, y: 24, w: 940, h: 396 }, MIDY = SHEET.y + SHEET.h / 2;
const LAMP = { x: 640, y: 694 }, D0 = .6, DMIN = .42, DMAX = .95, LIFT = .4;
const SLIDER = { x: 1196, top: 190, bot: 540 }, ROT_R = { x: 86, y: 560, r: 64 }, ROT_L = { x: 86, y: 410, r: 64 };
const SOUND = { x: 60, y: 54, r: 34 }, NEXT = { x: 720, y: 560, r: 74 }, AGAIN = { x: 540, y: 560, r: 54 }, PLAY = { x: 640, y: 430, r: 96 };
const DOT = i => ({ x: 1196, y: 0, r: 0, ...{ x: 440 + i * 100, y: 452 } });
// how generous the game is. cover = part of the shape in shadow, spill = shadow outside it (relative to the shape)
const WIN = { cover: .72, spill: .32, part: .55 }, STAR2 = { cover: .84, spill: .18 }, STAR3 = { cover: .92, spill: .09 };
// every toy must also be roughly in its own place: distance, size ratio, and angle (a block looks the same every 90 degrees, so less)
const PLACE = { dist: 75, size: 1.45, turn: 42, turnBlock: 30 };
const HINT_AFTER = 12, SETTLE = .45, STEP = 15;

const TOYS = {
  ball: { color: '#ff6b5e', dark: '#c93f3a', reach: 80, sym: 0, path(c) { c.moveTo(80, 0); c.arc(0, 0, 80, 0, TAU); } },
  block: { color: '#4fb4ff', dark: '#2478c2', reach: 82, sym: 90, path(c) { c.rect(-70, -70, 140, 140); } },
  hat: { color: '#ffc93c', dark: '#d1901a', reach: 80, sym: 360, path(c) {
    c.moveTo(-7, -72); c.quadraticCurveTo(0, -82, 7, -72); c.lineTo(58, 56); c.lineTo(-58, 56); c.closePath();
    c.moveTo(76, 58); c.ellipse(0, 58, 76, 15, 0, 0, TAU); } }
};
const S = (kind, x, y, s, rot = 0) => ({ kind, x, y, d: D0 / s, rot });
// every shape is built from sol, so it can always be solved
const LEVELS = [
  { name: 'ירח', size: false, turn: false, color: '#ffd84d', sol: [S('ball', 800, 200, 1)], start: [S('ball', 340, 270, 1)] },
  { name: 'מתנה', size: true, turn: false, color: '#ff7eb6', win: { cover: .64, spill: .45, part: .55 }, sol: [S('block', 470, 222, 1.1)], start: [S('block', 850, 240, .7)] },
  { name: 'טיל', size: true, turn: true, color: '#7ee081', win: { cover: .55, spill: .5, part: .5 }, sol: [S('hat', 760, 215, 1.2, 45)], start: [S('hat', 390, 235, 1.2, -60)] },
  { name: 'דג', size: true, turn: true, color: '#ff9f43', sol: [S('ball', 580, 222, 1.35), S('hat', 742, 222, 1, -90)], start: [S('ball', 960, 270, .85), S('hat', 290, 250, 1.3, 0)] },
  { name: 'ליצן', size: true, turn: true, color: '#b58cff', sol: [S('block', 640, 332, .95), S('ball', 640, 214, .78), S('hat', 640, 112, .8, 0)],
    start: [S('block', 300, 180, 1.2, 45), S('ball', 990, 290, 1.1), S('hat', 870, 130, 1.1, 90)] }
];

const cv = document.getElementById('c'), g = cv.getContext('2d');
let W = 0, H = 0, K = 1, OX = 0, OY = 0, DPR = 1;
let mode = 'title', level = 0, toys = [], sel = 0, time = 0, levelT = 0, winT = 0, winFrom = null, stars = 0;
let score = { cover: 0, spill: 0, part: 0 }, best = -9, idle = 0, lastChange = 0, dirty = true, tutorial = true, hold = 0, holdT = 0;
let bestStars = LEVELS.map(() => 0), confetti = [], muted = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), rad = a => a * Math.PI / 180;
const back = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
const scaleOf = t => D0 / t.d;
const copy = a => a.map(t => ({ ...t }));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  K = Math.min(W / VW, H / VH); OX = (W - VW * K) / 2; OY = (H - VH * K) / 2;
  const q = clamp(K * DPR, .3, 2);
  layer.width = target.width = Math.ceil(SHEET.w * q); layer.height = target.height = Math.ceil(SHEET.h * q); layerQ = q;
  drawTarget();
}
const layer = canvas(1, 1), target = canvas(1, 1), lg = layer.getContext('2d'), tg = target.getContext('2d'); let layerQ = 1;

/* ---------- shapes ---------- */
function shape(c, t) { // adds the shadow of a toy, in virtual coordinates
  c.save(); c.translate(t.x, t.y); c.rotate(rad(t.rot)); const s = scaleOf(t); c.scale(s, s);
  c.beginPath(); TOYS[t.kind].path(c); c.restore();
}
function onSheet(c, q) { c.setTransform(q, 0, 0, q, -SHEET.x * q, -SHEET.y * q); }
function drawTarget() { // outline around the union of all the parts
  const sol = LEVELS[level].sol, c = tg;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, target.width, target.height); onSheet(c, layerQ);
  c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = '#e0561f';
  for (const t of sol) { shape(c, t); c.stroke(); }
  c.globalCompositeOperation = 'destination-out'; for (const t of sol) { shape(c, t); c.fill(); }
  c.globalCompositeOperation = 'source-over';
}

/* ---------- how much of the shape is covered ---------- */
const MQ = .25, MW = Math.round(SHEET.w * MQ), MH = Math.round(SHEET.h * MQ);
const mg = canvas(MW, MH).getContext('2d', { willReadFrequently: true });
function mask(list) {
  mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, MW, MH); onSheet(mg, MQ); mg.fillStyle = '#000';
  for (const t of list) { shape(mg, t); mg.fill(); }
  const p = mg.getImageData(0, 0, MW, MH).data, out = new Uint8Array(MW * MH);
  for (let i = 0; i < out.length; i++) out[i] = p[i * 4 + 3] > 127 ? 1 : 0;
  return out;
}
let goal = null, parts = [];
function measure() {
  const m = mask(toys); let n = 0, hit = 0, out = 0;
  for (let i = 0; i < m.length; i++) { if (goal[i]) { n++; hit += m[i]; } else out += m[i]; }
  let worst = 1;
  for (const p of parts) { let a = 0, b = 0; for (let i = 0; i < p.length; i++) if (p[i]) { a++; b += m[i]; } worst = Math.min(worst, b / a); }
  score = { cover: hit / n, spill: out / n, part: worst, placed: toys.every((t, i) => inPlace(t, LEVELS[level].sol[i])) };
}
function inPlace(t, s) {
  const k = scaleOf(t) / scaleOf(s), sym = TOYS[t.kind].sym;
  return Math.hypot(t.x - s.x, t.y - s.y) <= PLACE.dist && Math.max(k, 1 / k) <= PLACE.size && Math.abs(angleErr(t, s)) <= (sym === 90 ? PLACE.turnBlock : PLACE.turn);
}
const winRule = () => LEVELS[level].win || WIN;
const passes = r => score.placed && score.cover >= r.cover && score.spill <= r.spill && score.part >= winRule().part;
const starsNow = () => passes(STAR3) ? 3 : passes(STAR2) ? 2 : passes(winRule()) ? 1 : 0;

function load(i) {
  level = i; toys = copy(LEVELS[i].start); sel = 0; mode = 'play'; levelT = 0; best = -9; idle = 0; tutorial = i < 3; hold = 0; confetti = [];
  pointers.clear(); pinch = null; armed = -1;
  goal = mask(LEVELS[i].sol); parts = LEVELS[i].sol.map(t => mask([t])); drawTarget(); changed(); measure();
}
function changed() { dirty = true; lastChange = time; }

/* ---------- toy on the stage ---------- */
function toyPos(t) { return { x: LAMP.x + (t.x - LAMP.x) * t.d, y: lerp(602, 520, (t.d - DMIN) / (DMAX - DMIN)) + (t.y - MIDY) * LIFT }; }
function keepIn(t) { t.x = clamp(t.x, SHEET.x + 40, SHEET.x + SHEET.w - 40); t.y = clamp(t.y, SHEET.y + 30, SHEET.y + SHEET.h - 30); }
function setD(t, d) { if (!LEVELS[level].size) return; t.d = clamp(d, DMIN, DMAX); changed(); }
function turn(t, a) { if (!LEVELS[level].turn) return; t.rot = ((t.rot + a + 540) % 360 + 360) % 360 - 180; changed(); if (level === 2) tutorial = false; }
function angleErr(t, s) { const m = TOYS[t.kind].sym; if (!m) return 0; const e = (((s.rot - t.rot) % m) + m) % m; return e > m / 2 ? e - m : e; }

/* ---------- input ---------- */
const pointers = new Map(); let pinch = null, armed = -1, armedAt = 0; // armed = level dot that was tapped once
const armedDot = () => time - armedAt < 3 ? armed : -1;
const near = (p, b, extra = 0) => Math.hypot(p.x - b.x, p.y - b.y) <= b.r + extra;
const toV = e => ({ x: (e.clientX - OX) / K, y: (e.clientY - OY) / K });
const portrait = () => H > W * 1.05 && W < 760;
function pick(p) {
  let bestI = -1, bestD = 1, shadow = false;
  toys.forEach((t, i) => {
    const q = toyPos(t), a = Math.hypot(p.x - q.x, p.y - q.y) / 78;
    if (a < bestD) { bestD = a; bestI = i; shadow = false; }
    if (p.y < SHEET.y + SHEET.h) { const b = Math.hypot(p.x - t.x, p.y - t.y) / (TOYS[t.kind].reach * scaleOf(t) + 24); if (b < bestD) { bestD = b; bestI = i; shadow = true; } }
  });
  return bestI < 0 ? null : { i: bestI, shadow };
}
const sliderY = d => lerp(SLIDER.bot, SLIDER.top, (d - DMIN) / (DMAX - DMIN));
const sliderD = y => lerp(DMAX, DMIN, (y - SLIDER.top) / (SLIDER.bot - SLIDER.top));
function sliderDone() { if (level === 1) tutorial = false; }

cv.addEventListener('pointerdown', e => {
  e.preventDefault(); audio(); if (portrait()) return;
  const p = toV(e);
  if (near(p, SOUND, 10)) { muted = !muted; return; }
  if (mode === 'title') { if (near(p, PLAY, 60)) { pop(); load(0); } return; }
  if (mode === 'win') {
    if (winT < 1.2) return;
    if (near(p, NEXT, 14)) { pop(); load((level + 1) % LEVELS.length); } else if (near(p, AGAIN, 10)) { pop(); load(level); }
    return;
  }
  if (!pointers.size) { // a level dot needs two separate taps, so a stray touch never throws the work away
    const i = LEVELS.findIndex((_, i) => Math.hypot(p.x - DOT(i).x, p.y - DOT(i).y) < 27), h = pick(p);
    if (i >= 0 && !(h && !h.shadow)) {
      const age = time - armedAt; if (i === armedDot() && age < .35) return;
      if (i === armedDot()) { pop(); load(i); } else { armed = i; armedAt = time; pop(500); }
      return;
    }
    armed = -1;
  }
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  const L = LEVELS[level], o = { x: p.x, y: p.y, kind: 'free' };
  if (L.turn && (near(p, ROT_R, 10) || near(p, ROT_L, 10))) {
    o.kind = 'turn'; hold = near(p, ROT_R, 10) ? 1 : -1; holdT = 0; turn(toys[sel], hold * STEP); pop(500);
  } else if (L.size && Math.abs(p.x - SLIDER.x) < 75 && p.y > SLIDER.top - 60 && p.y < SLIDER.bot + 60) {
    o.kind = 'slide'; setD(toys[sel], sliderD(p.y)); sliderDone();
  } else {
    const h = pick(p);
    if (e.button === 2) o.kind = 'spin', h && (sel = h.i);
    else if (h && ![...pointers.values()].some(q => q.kind === 'drag')) { sel = h.i; o.kind = 'drag'; o.shadow = h.shadow; pop(380); }
  }
  pointers.set(e.pointerId, o); startPinch();
});
function startPinch() {
  const a = [...pointers.values()].filter(o => o.kind === 'drag' || o.kind === 'free');
  pinch = a.length === 2 ? { a: a[0], b: a[1], dist: Math.max(30, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)), ang: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x), d: toys[sel].d } : null;
}
cv.addEventListener('pointermove', e => {
  const o = pointers.get(e.pointerId); if (!o || mode !== 'play') return;
  const p = toV(e), dx = p.x - o.x, dy = p.y - o.y, t = toys[sel]; o.x = p.x; o.y = p.y;
  if (pinch && (pinch.a === o || pinch.b === o)) {
    const { a, b } = pinch, dist = Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)), ang = Math.atan2(b.y - a.y, b.x - a.x);
    setD(t, pinch.d * pinch.dist / dist); if (Math.abs(dist - pinch.dist) > 25) sliderDone();
    let da = (ang - pinch.ang) * 180 / Math.PI; da = ((da + 540) % 360 + 360) % 360 - 180; if (dist > 60) turn(t, da); pinch.ang = ang;
    t.x += dx / 2; t.y += dy / 2; keepIn(t); changed();
  } else if (o.kind === 'drag') { // the shadow follows the finger 1:1; dragging the toy itself moves the shadow as the light does
    t.x += o.shadow ? dx : dx / t.d; t.y += o.shadow ? dy : dy / LIFT; keepIn(t); changed();
    if (level === 0 && Math.hypot(t.x - LEVELS[0].start[0].x, t.y - LEVELS[0].start[0].y) > 50) tutorial = false;
  } else if (o.kind === 'slide') setD(t, sliderD(p.y));
  else if (o.kind === 'spin') turn(t, dx * .6);
});
function up(e) {
  const o = pointers.get(e.pointerId); if (!o) return;
  if (o.kind === 'turn') hold = 0;
  pointers.delete(e.pointerId); lastChange = time;
  for (const q of pointers.values()) if (pinch && q.kind === 'drag') q.shadow = true;
  startPinch();
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { // rolling towards you brings the toy towards you and the lamp
  e.preventDefault(); if (mode !== 'play') return;
  setD(toys[sel], toys[sel].d - clamp(e.deltaY * (e.deltaMode ? 30 : 1), -100, 100) * .0003); if (LEVELS[level].size) sliderDone();
}, { passive: false });
addEventListener('keydown', e => {
  if (mode !== 'play' || !toys.length) return; const t = toys[sel];
  if (e.key === 'ArrowRight') turn(t, 5); else if (e.key === 'ArrowLeft') turn(t, -5);
  else if (e.key === 'ArrowUp') { setD(t, t.d + .02); sliderDone(); } else if (e.key === 'ArrowDown') { setD(t, t.d - .02); sliderDone(); } else return;
  e.preventDefault();
});
addEventListener('blur', () => { pointers.clear(); pinch = null; hold = 0; });
addEventListener('resize', resize);

/* ---------- sound ---------- */
let ac = null, noise = null;
function audio() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * .1, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 7); }
  } catch (_) { ac = null; }
}
function tone(f, at, len, vol) {
  if (!ac || muted) return; const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
  o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .015); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len + .02);
}
const pop = (f = 440) => tone(f, 0, .1, .1);
function cheer(n) {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .4, .16));
  for (let i = 0; i < n; i++) tone(1175 + i * 200, .75 + i * .28, .35, .12);
  if (!ac || muted) return;
  for (let i = 0; i < 70; i++) { // applause
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), at = .4 + Math.random() * 2;
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1400; v.gain.value = .16 * (1 - (at - .4) / 2.4);
    s.connect(f).connect(v).connect(ac.destination); s.start(ac.currentTime + at);
  }
}

/* ---------- update ---------- */
function update(dt) {
  time += dt; levelT += dt;
  if (mode === 'play') {
    if (hold) { holdT += dt; if (holdT > .35) turn(toys[sel], hold * 90 * dt); }
    if (dirty) { dirty = false; measure(); }
    const v = score.cover - score.spill; idle += dt; if (v > best + .03) { best = v; idle = 0; }
    if (!pointers.size && time - lastChange > SETTLE && passes(winRule())) win();
  } else if (mode === 'win') {
    winT += dt; const k = ease(winT / .5);
    toys.forEach((t, i) => { const a = winFrom[i], b = LEVELS[level].sol[i]; t.x = lerp(a.x, b.x, k); t.y = lerp(a.y, b.y, k); t.d = lerp(a.d, b.d, k); t.rot = a.rot + angleErr(a, b) * k; });
  }
  for (const c of confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.a += c.va * dt; }
  confetti = confetti.filter(c => c.y < VH + 40);
}
function win() {
  stars = starsNow(); bestStars[level] = Math.max(bestStars[level], stars); mode = 'win'; winT = 0; winFrom = copy(toys); cheer(stars);
  const col = ['#ff6b5e', '#4fb4ff', '#ffc93c', '#7ee081', '#b58cff'];
  for (let i = 0; i < 90; i++) confetti.push({ x: 640 + (Math.random() - .5) * 900, y: -20 - Math.random() * 260, vx: (Math.random() - .5) * 90, vy: 60 + Math.random() * 120, a: Math.random() * 6, va: (Math.random() - .5) * 9, c: col[i % 5] });
}
const hinting = () => mode === 'play' && idle > HINT_AFTER;
function hintToy() { // the toy that is furthest from its place
  const sol = LEVELS[level].sol; let bi = 0, bv = -1;
  toys.forEach((t, i) => { const s = sol[i], v = Math.hypot(t.x - s.x, t.y - s.y) / 60 + Math.abs(scaleOf(t) / scaleOf(s) - 1) * 4 + Math.abs(angleErr(t, s)) / 25; if (v > bv) { bv = v; bi = i; } });
  return bi;
}

/* ---------- drawing ---------- */
function circle(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } }
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function star(x, y, r, fill) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.fillStyle = fill; g.fill(); }
function stage() {
  const ex = OX / K + 5, ey = OY / K + 5;
  let q = g.createLinearGradient(0, 420, 0, VH); q.addColorStop(0, '#2a1a40'); q.addColorStop(1, '#4a2c4f'); g.fillStyle = '#1d1230'; g.fillRect(-ex, -ey, VW + 2 * ex, VH + 2 * ey);
  g.fillStyle = q; g.fillRect(-ex, 420, VW + 2 * ex, VH - 420 + ey);
  // curtains
  for (const side of [0, 1]) for (let i = 0; i < 12; i++) { const x = side ? 1124 + i * 40 : 116 - i * 40; g.fillStyle = i % 2 ? '#8e2440' : '#a62d4b'; g.fillRect(x, -ey, 41, 432 + ey); }
  g.fillStyle = '#5c3a26'; g.fillRect(SHEET.x - 14, SHEET.y - 12, SHEET.w + 28, SHEET.h + 24);
  q = g.createRadialGradient(640, 235, 60, 640, 235, 560); q.addColorStop(0, '#fff8dc'); q.addColorStop(.6, '#ffe9ad'); q.addColorStop(1, '#e9bd74'); g.fillStyle = q; g.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
}
function lamp() {
  const glow = g.createRadialGradient(LAMP.x, LAMP.y - 14, 5, LAMP.x, LAMP.y - 14, 90); glow.addColorStop(0, 'rgba(255,240,170,.95)'); glow.addColorStop(1, 'rgba(255,220,120,0)');
  circle(LAMP.x, LAMP.y - 14, 90, glow); g.fillStyle = '#d6dbe6'; g.beginPath(); g.moveTo(612, 680); g.lineTo(668, 680); g.lineTo(656, 716); g.lineTo(624, 716); g.fill();
  g.fillStyle = '#fff6c2'; g.beginPath(); g.ellipse(640, 680, 28, 9, 0, 0, TAU); g.fill();
}
function beam(t, strong) {
  const s = scaleOf(t), R = TOYS[t.kind].reach * s * .95; g.save(); g.beginPath(); g.rect(0, SHEET.y + SHEET.h + 12, VW, VH); g.clip(); g.beginPath(); const p = toyPos(t), r = TOYS[t.kind].reach * D0 * .9; g.moveTo(LAMP.x, 680); g.lineTo(p.x - r, p.y); g.lineTo(t.x - R, t.y); g.lineTo(t.x + R, t.y); g.lineTo(p.x + r, p.y); g.closePath();
  const q = g.createLinearGradient(0, 680, 0, 150), a = strong ? .3 : .1; q.addColorStop(0, `rgba(255,236,150,${a * 1.6})`); q.addColorStop(1, `rgba(255,236,150,${a * .25})`); g.fillStyle = q; g.fill(); g.restore();
}
function toyArt(kind, s, rot) {
  const T = TOYS[kind]; g.save(); g.rotate(rad(rot)); g.scale(s, s); g.beginPath(); T.path(g); g.fillStyle = T.color; g.fill();
  g.save(); g.clip();
  if (kind === 'ball') { g.fillStyle = T.dark; g.fillRect(-90, -14, 180, 28); circle(-30, -38, 14, 'rgba(255,255,255,.6)'); }
  if (kind === 'block') { g.fillStyle = T.dark; g.fillRect(-70, 48, 140, 22); g.fillRect(48, -70, 22, 140); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(-46, -46, 70, 70); }
  if (kind === 'hat') { circle(-6, -20, 10, '#fff'); circle(16, 16, 10, '#fff'); circle(-22, 26, 10, '#fff'); g.fillStyle = T.dark; g.fillRect(-90, 44, 180, 40); }
  g.restore(); g.restore();
}
function drawToy(t, i) {
  const p = toyPos(t), s = D0 * (pointers.size && i === sel ? 1.08 : 1), base = Math.min(708, p.y - (t.y - MIDY) * LIFT + 88);
  g.strokeStyle = '#c59b6d'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, Math.max(base, p.y + 50)); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(p.x, Math.max(base, p.y + 50), 30, 7, 0, 0, TAU); g.fill();
  const h = hinting() && i === hintToy();
  if (mode === 'play' && (h || (toys.length > 1 && i === sel))) { g.strokeStyle = h ? `rgba(126,224,129,${.5 + .5 * Math.sin(time * 7)})` : 'rgba(255,255,255,.75)'; g.lineWidth = h ? 9 : 5; circle(p.x, p.y, 62); g.stroke(); }
  g.save(); g.translate(p.x, p.y); toyArt(t.kind, s, t.rot); g.restore();
}
function button(b, fill, draw, s = 1) { g.save(); g.translate(b.x, b.y); g.scale(s, s); circle(0, 6, b.r, 'rgba(0,0,0,.35)'); circle(0, 0, b.r, fill); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; draw(); g.restore(); }
function turnIcon(dir, r) { g.save(); g.scale(dir, 1); g.lineWidth = r * .24; g.beginPath(); g.arc(0, 0, r, -2.6, 1.6); g.stroke(); g.beginPath(); g.moveTo(-r * .5, r); g.lineTo(r * .15, r * .5); g.lineTo(r * .15, r * 1.5); g.closePath(); g.fill(); g.restore(); }
function hand(x, y, press) { // pointing finger, tip at x,y
  g.save(); g.translate(x, y); g.scale(press ? .92 : 1, press ? .92 : 1); g.rotate(-.35); g.fillStyle = '#fff'; g.strokeStyle = '#3a2350'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-11, 8); g.quadraticCurveTo(0, -10, 11, 8); g.lineTo(11, 44); g.lineTo(44, 52); g.quadraticCurveTo(54, 58, 50, 74); g.lineTo(40, 108); g.lineTo(-10, 108); g.lineTo(-36, 74); g.quadraticCurveTo(-36, 58, -22, 62); g.lineTo(-11, 70); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function controls() {
  const L = LEVELS[level], t = toys[sel], s = L.sol[sel], h = hinting() && hintToy() === sel, pulse = .5 + .5 * Math.sin(time * 7);
  if (L.turn) {
    const e = h ? angleErr(t, s) : 0, hot = d => (Math.abs(e) > 12 && Math.sign(e) === d) || (tutorial && level === 2 && d === 1);
    button(ROT_R, hot(1) ? '#35b861' : '#7a4fd0', () => turnIcon(1, 30), hot(1) ? 1 + .07 * pulse : 1); button(ROT_L, hot(-1) ? '#35b861' : '#7a4fd0', () => turnIcon(-1, 30), hot(-1) ? 1 + .07 * pulse : 1);
  }
  if (L.size) {
    const x = SLIDER.x, y = sliderY(t.d); rr(x - 48, SLIDER.top - 74, 96, SLIDER.bot - SLIDER.top + 196, 44); g.fillStyle = 'rgba(29,18,48,.82)'; g.fill();
    g.lineCap = 'round'; g.lineWidth = 16; const q = g.createLinearGradient(0, SLIDER.top, 0, SLIDER.bot); q.addColorStop(0, '#6b5a86'); q.addColorStop(1, '#ffe27a'); g.strokeStyle = q; g.beginPath(); g.moveTo(x, SLIDER.top); g.lineTo(x, SLIDER.bot); g.stroke();
    circle(x, SLIDER.top - 48, 9, '#cbbfe0'); // small shadow far away, lamp close by
    const ly = SLIDER.bot + 76; const gl = g.createRadialGradient(x, ly, 4, x, ly, 44); gl.addColorStop(0, '#fff3b0'); gl.addColorStop(1, 'rgba(255,226,122,0)'); circle(x, ly, 44, gl); g.fillStyle = '#d6dbe6'; g.beginPath(); g.moveTo(x - 22, ly - 4); g.lineTo(x + 22, ly - 4); g.lineTo(x + 13, ly + 26); g.lineTo(x - 13, ly + 26); g.fill();
    if (h && Math.abs(scaleOf(t) / scaleOf(s) - 1) > .1) { g.strokeStyle = `rgba(126,224,129,${.3 + .7 * pulse})`; g.lineWidth = 8; circle(x, sliderY(s.d), 40); g.stroke(); }
    circle(x, y, 36, '#fff'); g.save(); g.translate(x, y); toyArt(t.kind, .28, t.rot); g.restore();
  }
}
function tutorialHand() {
  if (!tutorial || pointers.size) return; const c = levelT % 2.4 / 2.4, k = ease((c - .2) / .55), press = c > .15 && c < .85;
  const a = toys[0], b = LEVELS[level].sol[0];
  if (level === 0) hand(lerp(a.x, b.x, k), lerp(a.y, b.y, k), press);
  if (level === 1) hand(SLIDER.x, lerp(sliderY(a.d), sliderY(b.d), k), press);
  if (level === 2) hand(ROT_R.x + 8, ROT_R.y + 6, c % .5 > .25);
}
function eyes(x, y, gap, r) { for (const s of [-1, 1]) { circle(x + s * gap, y, r, '#fff'); circle(x + s * gap, y + r * .15, r * .55, '#2b1a3d'); } }
function smile(x, y, r) { g.strokeStyle = '#2b1a3d'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, .25, Math.PI - .25); g.stroke(); }
function awake(t) { // the shadow comes to life
  const L = LEVELS[level], a = clamp(t * 2, 0, 1), cx = L.sol.reduce((s, q) => s + q.x, 0) / L.sol.length, w = Math.sin(t * 5);
  g.save(); g.globalAlpha = a;
  const m = { x: 0, y: 0, r: 0, sx: 1, sy: 1 };
  if (level === 0) { m.y = w * 10; m.r = w * .1; } if (level === 1) { m.sy = 1 + w * .07; m.sx = 1 - w * .05; }
  if (level === 2) { const f = 28 * (1 + Math.sin(t * 2.4 - 1.57)); m.x = f; m.y = -f; } if (level === 3) { m.x = -Math.sin(t * 1.8) * 90; m.y = w * 10; m.r = Math.sin(t * 7) * .05; }
  if (level === 4) { m.y = -Math.abs(Math.sin(t * 4)) * 18; m.r = Math.sin(t * 4) * .09; }
  const py = level === 4 ? 396 : L.sol[0].y; g.translate(cx + m.x, py + m.y); g.rotate(m.r); g.scale(m.sx, m.sy); g.translate(-cx, -py);
  const part = (i, col) => { shape(g, L.sol[i]); g.fillStyle = col; g.fill(); };
  if (level === 0) { part(0, L.color); circle(845, 165, 12, '#f0bd2e'); circle(752, 238, 9, '#f0bd2e'); eyes(800, 185, 26, 13); smile(800, 208, 26); }
  if (level === 1) { part(0, L.color); const h = 70 * 1.38, k = scaleOf(L.sol[0]) / 1.38; g.translate(470, 222); g.scale(k, k); g.translate(-470, -222); g.fillStyle = '#fff'; g.fillRect(470 - 14, 222 - h, 28, 2 * h); g.fillRect(470 - h, 170, 2 * h, 26); g.fillStyle = '#ffd84d'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(470 + s * 30, 168, 34, 19, s * -.45, 0, TAU); g.fill(); } circle(470, 183, 13, '#ffb02e'); eyes(470, 238, 34, 14); smile(470, 262, 26); }
  if (level === 2) { const s = L.sol[0]; g.save(); g.translate(s.x, s.y); g.rotate(rad(s.rot)); g.scale(1.2, 1.2); for (const [c, n] of [['#ff6b2e', 66], ['#ffd84d', 40]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-30, 62); g.lineTo(0, 62 + n + w * 12); g.lineTo(30, 62); g.fill(); } g.restore(); part(0, L.color); g.save(); g.translate(s.x, s.y); g.rotate(rad(s.rot)); circle(0, 6, 25, '#fff'); circle(0, 6, 18, '#5cc3ff'); g.restore(); }
  if (level === 3) { part(1, '#ff7a2e'); part(0, L.color); circle(520, 195, 17, '#fff'); circle(516, 197, 9, '#2b1a3d'); g.strokeStyle = '#fff'; g.lineWidth = 7; for (const x of [590, 628]) { g.beginPath(); g.arc(x - 34, 222, 46, -.8, .8); g.stroke(); } smile(500, 236, 22); for (let i = 0; i < 3; i++) { const q = (t * .6 + i / 3) % 1; g.strokeStyle = `rgba(60,150,220,${1 - q})`; g.lineWidth = 4; circle(450 - i * 12, 200 - q * 120, 7 + i * 3); g.stroke(); } }
  if (level === 4) { part(0, '#4fb4ff'); part(1, '#ffd9b8'); part(2, L.color); circle(640, 306, 9, '#fff'); circle(640, 342, 9, '#fff'); eyes(640, 204, 22, 11); circle(640, 222, 10, '#ff5548'); smile(640, 226, 26); circle(640, 50, 12, '#ff6b5e'); }
  g.restore();
}
function sheet() {
  g.save(); g.beginPath(); g.rect(SHEET.x, SHEET.y, SHEET.w, SHEET.h); g.clip();
  const L = LEVELS[level], good = mode === 'play' && passes(winRule());
  if (mode === 'play') { g.fillStyle = good ? 'rgba(90,220,120,.45)' : 'rgba(255,255,255,.75)'; for (const t of L.sol) { shape(g, t); g.fill(); } }
  // all the shadows together, so overlaps do not get darker
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, layer.width, layer.height); onSheet(lg, layerQ); lg.fillStyle = '#2b1a3d'; for (const t of toys) { shape(lg, t); lg.fill(); }
  g.globalAlpha = mode === 'win' ? .8 * (1 - clamp((winT - .5) * 2.5, 0, 1)) : .8; g.drawImage(layer, SHEET.x, SHEET.y, SHEET.w, SHEET.h); g.globalAlpha = 1;
  if (mode === 'play') {
    if (good) { g.shadowColor = '#2fd45f'; g.shadowBlur = 30; } g.drawImage(target, SHEET.x, SHEET.y, SHEET.w, SHEET.h); g.shadowBlur = 0;
    if (hinting()) { const i = hintToy(), s = L.sol[i], p = .5 + .5 * Math.sin(time * 7); shape(g, s); g.globalAlpha = .25 + .55 * p; g.fillStyle = TOYS[s.kind].color; g.fill(); g.lineWidth = 7; g.strokeStyle = '#35b861'; g.stroke(); g.globalAlpha = 1; }
  } else if (winT > .5) awake(winT - .5);
  g.restore();
}
function dots() {
  LEVELS.forEach((_, i) => { const p = DOT(i), on = i === armedDot(); if (on) { circle(p.x, p.y, 27 + 3 * Math.sin(time * 8), '#35b861'); } circle(p.x, p.y, i === level ? 21 : 15, i === level ? '#ffd84d' : '#6b5a86'); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.stroke(); if (on) { g.fillStyle = '#35b861'; circle(p.x, p.y, i === level ? 21 : 15); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(p.x - 6, p.y - 10); g.lineTo(p.x + 11, p.y); g.lineTo(p.x - 6, p.y + 10); g.fill(); } else for (let s = 0; s < bestStars[i]; s++) star(p.x + (s - (bestStars[i] - 1) / 2) * 13, p.y, 8, i === level ? '#c04a1c' : '#ffe27a'); });
}
function text(s, x, y, size, fill = '#fff') { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px "Segoe UI","Arial Hebrew",Arial,sans-serif`; g.lineJoin = 'round'; g.lineWidth = size * .16; g.strokeStyle = '#3a2350'; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); }
function winUI() {
  for (let i = 0; i < 3; i++) { const k = back((winT - .75 - i * .28) / .35), x = 640 + (i - 1) * 112, y = i === 1 ? 118 : 134; const by = 470 - 134 + y; star(x, by, 46, '#3a2350'); star(x, by, 38, '#6b5a86'); if (i < stars && winT > .75 + i * .28) star(x, by, 40 * k, '#ffd84d'); }
  if (winT > 1.2) {
    const k = back((winT - 1.2) / .4), p = 1 + .05 * Math.sin(time * 5);
    button({ ...NEXT, y: 610 }, '#35b861', () => { g.beginPath(); g.moveTo(-20, -32); g.lineTo(34, 0); g.lineTo(-20, 32); g.closePath(); g.fill(); }, k * p);
    button({ ...AGAIN, y: 610 }, '#7a4fd0', () => turnIcon(-1, 24), k);
    text(LEVELS[level].name + '!', 900, 600, 76, '#ffe27a');
  }
}
function title() {
  g.fillStyle = 'rgba(43,26,61,.85)'; g.save(); g.translate(370, 325); g.scale(.8, .8); g.beginPath(); TOYS.ball.path(g); g.fill(); g.translate(0, -118); g.scale(.85, .85); g.beginPath(); TOYS.hat.path(g); g.fill(); g.restore();
  g.save(); g.translate(900, 290); g.rotate(.2 + Math.sin(time) * .15); g.beginPath(); TOYS.block.path(g); g.fill(); g.restore();
  text('תיאטרון הצללים', 640, 92, 84, '#ffe27a');
  button(PLAY, '#35b861', () => { g.beginPath(); g.moveTo(-26, -44); g.lineTo(46, 0); g.lineTo(-26, 44); g.closePath(); g.fill(); }, 1 + .04 * Math.sin(time * 4));
}
function soundButton() { button(SOUND, '#4a3568', () => { g.beginPath(); g.moveTo(-18, -7); g.lineTo(-9, -7); g.lineTo(3, -17); g.lineTo(3, 17); g.lineTo(-9, 7); g.lineTo(-18, 7); g.fill(); g.lineWidth = 4; g.beginPath(); if (muted) { g.moveTo(10, -7); g.lineTo(22, 7); g.moveTo(22, -7); g.lineTo(10, 7); } else { g.arc(3, 0, 11, -.8, .8); g.moveTo(16, -13); g.arc(3, 0, 19, -.8, .8); } g.stroke(); }); }
function draw() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#1d1230'; g.fillRect(0, 0, W, H);
  if (portrait()) { // picture of a phone being turned
    g.translate(W / 2, H / 2); g.save(); g.rotate(-Math.PI / 2 * ease((time % 2.4 - .5) / .9)); rr(-50, -90, 100, 180, 16); g.fillStyle = '#7a4fd0'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); circle(0, 72, 6, '#fff'); g.restore(); return;
  }
  g.setTransform(DPR * K, 0, 0, DPR * K, DPR * OX, DPR * OY);
  stage();
  if (mode === 'title') { lamp(); title(); }
  else {
    sheet();
    if (mode === 'play') { toys.forEach((t, i) => beam(t, i === sel)); lamp(); dots(); [...toys.keys()].sort((a, b) => (a === sel) - (b === sel) || toys[b].d - toys[a].d).forEach(i => drawToy(toys[i], i)); controls(); tutorialHand(); }
    else { lamp(); winUI(); }
  }
  soundButton();
  for (const c of confetti) { g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.fillStyle = c.c; g.fillRect(-8, -5, 16, 10); g.restore(); }
}
NEXT.y = AGAIN.y = 610;
let prev = 0;
function frame(now) { const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now; update(dt); draw(); requestAnimationFrame(frame); }
resize(); requestAnimationFrame(frame);

/* ---------- for testing ---------- */
const toC = (x, y) => ({ x: OX + x * K, y: OY + y * K });
window.__test = {
  levels: LEVELS.length, load,
  solution: i => copy(LEVELS[i].sol),
  solve() { toys = copy(LEVELS[level].sol); changed(); measure(); return { ...score }; },
  set(i, o) { Object.assign(toys[i], o); changed(); measure(); return { ...score }; },
  coverage() { measure(); return { ...score, stars: starsNow() }; },
  state: () => ({ mode, level, sel, stars, idle, hinting: hinting(), winT, muted, tutorial, toys: copy(toys), portrait: portrait() }),
  shadowAt: i => toC(toys[i].x, toys[i].y), toyAt: i => { const p = toyPos(toys[i]); return toC(p.x, p.y); },
  toScreen: toC, sliderAt: d => toC(SLIDER.x, sliderY(d)),
  dot: i => toC(DOT(i).x, DOT(i).y),
  spots: () => ({ play: toC(PLAY.x, PLAY.y), next: toC(NEXT.x, NEXT.y), again: toC(AGAIN.x, AGAIN.y), right: toC(ROT_R.x, ROT_R.y), left: toC(ROT_L.x, ROT_L.y), sound: toC(SOUND.x, SOUND.y) }),
  skip(sec) { for (let i = 0; i < sec * 20; i++) update(.05); }
};
})();
