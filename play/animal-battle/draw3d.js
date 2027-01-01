/* הקרב בתלת ממד: WebGL בלי ספריות. החיות נבנות כאן בקוד, עם שלד שזז. בלי WebGL חוזרים לציור של draw.js
   Model space: x = forward, y = side (minus = near the camera), z = up. World: x right, y up, z towards the camera. */
(function () {
  'use strict';
  var AB = window.AB, D3 = AB.draw3d = { ok: false }, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, DIST = 1500, YAW = 0.36;

  /* ---------- small maths ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function hex(h) { if (typeof h !== 'string') return h; if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; var n = parseInt(h.slice(1, 7), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  var seed = 1;
  function R(a, b) { seed = (seed * 16807) % 2147483647; var r = seed / 2147483647; return a === undefined ? r : a + (b - a) * r; }
  function lin(a, b, n) { var o = []; for (var i = 0; i < n; i++) o.push(a + (b - a) * i / (n - 1)); return o; }
  function spline(p, n) {              // Catmull-Rom over rows of any width
    var m = p.length, o = [], w = p[0].length; if (m === 1) return [p[0]];
    function at(i, x) { return i < 0 ? 2 * p[0][x] - p[1][x] : i >= m ? 2 * p[m - 1][x] - p[m - 2][x] : p[i][x]; }
    for (var k = 0; k < n; k++) {
      var u = k / (n - 1) * (m - 1 - 1e-6), i = Math.floor(u), f = u - i, row = [];
      for (var x = 0; x < w; x++) { var a = at(i - 1, x), b = p[i][x], c = at(i + 1, x), d = at(i + 2, x); row.push(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)); }
      o.push(row);
    }
    return o;
  }

  /* ---------- mesh builder ---------- */
  function Build() { this.p = []; this.n = []; this.c = []; this.b = []; this.i = []; this.tubes = []; this.auto = []; this.x = null; this.bone = 0; this.names = {}; this.bones = []; }
  var B = Build.prototype;
  B.addBone = function (name, parent, pivot) { this.names[name] = this.bones.length; this.bones.push({ name: name, parent: parent === null ? -1 : this.names[parent], pivot: this.tp(pivot) }); };
  B.xf = function (o, yaw, s, fn) { var c = cos(yaw * PI / 180), q = sin(yaw * PI / 180); this.x = { o: o, c: c, q: q, s: s }; fn.call(this); this.x = null; };
  B.td = function (d) { var x = this.x; return x ? [d[0] * x.c - d[1] * x.q, d[0] * x.q + d[1] * x.c, d[2]] : d; };
  B.tp = function (p) { var x = this.x; return x ? add(x.o, this.td(p), x.s) : p; };
  B.ts = function () { return this.x ? this.x.s : 1; };
  // bone: index, or 'auto' = follows the body at the anchor point
  B.v = function (p, n, c, o, emi) {
    var k = this.p.length / 3, bn = o.bone === undefined ? this.bone : o.bone;
    if (bn === 'auto') { this.auto.push(k, o.anchor); bn = 0; } else if (typeof bn === 'string') bn = this.names[bn];
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2], o.spec === undefined ? 0.3 : o.spec); this.c.push(c[0], c[1], c[2], emi || 0); this.b.push(bn, bn, 1, o.pat || 0); return k;
  };
  B.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  B.horn = function (pts, c, c2, o) {
    o = o || {}; var n = o.n || 7, sd = o.sides || 7, flat = o.flat || 1, e = o.emi || [0, 0], s = spline(pts, n), t = this.ts(), i, j, P = s.map(this.tp, this), q0 = -1; c = hex(c); c2 = hex(c2 || c);
    if (o.bone === 'auto') o = { bone: 'auto', anchor: P[0], spec: o.spec, pat: o.pat };
    var all = norm(sub(P[n - 1], P[0])), ref = abs(all[1]) > 0.9 ? [1, 0, 0.01] : [0, 1, 0.01];
    for (i = 0; i < n; i++) {
      var T = norm(sub(P[min(n - 1, i + 1)], P[max(0, i - 1)])), a = norm(cross(T, ref)), b = cross(T, a), r = max(s[i][3], 0.002) * t, k = i / (n - 1), C = mix(c, c2, k);
      for (j = 0; j < sd; j++) {
        var h = j / sd * 2 * PI, N = norm(add(add([0, 0, 0], a, cos(h)), b, sin(h) / flat)), q = this.v(add(add(P[i], a, r * cos(h)), b, r * flat * sin(h)), N, C, o, e[0] + (e[1] - e[0]) * k);
        if (q0 < 0) q0 = q;
      }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < sd; j++) this.quad(q0 + i * sd + j, q0 + i * sd + (j + 1) % sd, q0 + (i + 1) * sd + (j + 1) % sd, q0 + (i + 1) * sd + j);
    if (o.cap || pts[0][3] > 0.05) { j = this.v(P[0], norm(sub(P[0], P[1])), c, o, e[0]); var l = this.v(P[n - 1], norm(sub(P[n - 1], P[n - 2])), c2, o, e[1]); for (i = 0; i < sd; i++) { this.i.push(j, q0 + i, q0 + (i + 1) % sd, l, q0 + (n - 1) * sd + i, q0 + (n - 1) * sd + (i + 1) % sd); } }
  };
  B.ball = function (p, r, c, o) {
    o = o || {}; c = hex(c); var K = o.k || 12, J = K * 2 / 3 | 0, sq = o.sq || [1, 1, 1], i, j, q0 = this.p.length / 3, keep = [];
    for (i = 0; i <= J; i++) for (j = 0; j < K; j++) {
      var u = j / K * 2 * PI, v = i / J * PI, U = [sin(v) * cos(u), sin(v) * sin(u), cos(v)]; keep.push(!o.keep || o.keep(U));
      this.v(this.tp([p[0] + U[0] * sq[0] * r, p[1] + U[1] * sq[1] * r, p[2] + U[2] * sq[2] * r]), norm(this.td([U[0] / sq[0], U[1] / sq[1], U[2] / sq[2]])), c, o, o.emi);
    }
    for (i = 0; i < J; i++) for (j = 0; j < K; j++) { var a = i * K + j, b = a + K, d = i * K + (j + 1) % K, e = d + K; if (keep[a] && keep[b] && keep[d] && keep[e]) this.quad(q0 + a, q0 + b, q0 + e, q0 + d); }
  };
  B.eye = function (p, r, gaze, iris, lid, o) {
    var g = norm(gaze), side = norm(cross(g, [0, 0, 1])), up = norm([o.angry || 0.5, 0, 0.9]), cut = o.cut || 0.5, s = p[1] < 0 ? -1 : 1, H = { spec: 1, k: 16 };
    this.ball(p, r, '#f8faff', { spec: 1, k: 16, emi: 0.35 });
    this.ball(add(p, g, r * 0.42), r * 0.68, mix(hex(iris), [0, 0, 0], 0.55), H);
    this.ball(add(p, g, r * 0.5), r * 0.62, iris, { spec: 1, k: 16, emi: 0.55 });
    this.ball(add(p, g, r * 0.82), r * 0.36, '#07070c', { spec: 1, sq: o.slit ? [1, 0.55, 1.25] : [1, 1, 1] });
    this.ball(add(add(add(p, g, r * 1.02), side, -r * 0.3), [0, 0, 1], r * 0.32), r * 0.17, '#ffffff', { emi: 1, k: 6 });
    this.ball(p, r * 1.16, lid, { spec: 0.2, k: 16, pat: 0, keep: function (U) { return dot(U, up) > cut; } });
    this.horn([[p[0] + r * 0.95, p[1] - s * r * 0.55, p[2] + r * 0.68, r * 0.18], [p[0] + r * 0.75, p[1] + s * r * 0.35, p[2] + r * 1.2, r * 0.33], [p[0] - r * 0.35, p[1] + s * r * 0.95, p[2] + r * 1.55, r * 0.05]], o.brow, null, { n: 7, sides: 7 });
  };
  B.crystal = function (p, d, L, r, c, c2, o) {
    o = o || {}; var sd = o.sides || 5, e = o.emi || [0.05, 0.3], t = this.ts(), P = this.tp(p); d = norm(this.td(d)); L *= t; r *= t; c = hex(c); c2 = hex(c2);
    var a = norm(cross(d, [0.3, 1, 0.1])), b = cross(d, a), t0 = R(0, 6), rows = [[-0.15, 0.7, 0], [0.35, 1, 0.4], [0.72, 0.8, 0.75], [1, 0.02, 1]], q = { spec: 1, pat: 4, bone: o.bone, anchor: P };
    for (var i = 0; i < 3; i++) for (var j = 0; j < sd; j++) {
      var f = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(function (m) { var w = rows[m[0]], h = t0 + m[1] / sd * 2 * PI; return [add(add(add(P, d, L * w[0]), a, r * w[1] * cos(h)), b, r * w[1] * sin(h)), w[2]]; });
      var N = norm(cross(sub(f[1][0], f[0][0]), sub(f[3][0], f[0][0]))), h = R(0.82, 1.2), self = this; if (dot(N, sub(f[0][0], P)) < 0 && i) N = [-N[0], -N[1], -N[2]];
      var k = f.map(function (m) { var C = mix(c, c2, m[1]); return self.v(m[0], N, [min(1, C[0] * h), min(1, C[1] * h), min(1, C[2] * h)], q, e[0] + (e[1] - e[0]) * m[1]); });
      this.quad(k[0], k[1], k[2], k[3]);
    }
  };
  // one feather or lock of hair, folded along the middle
  B.blade = function (P, D, N, L, W, c0, c1, o) {
    o = o || {}; var m = o.rows || 5, cv = o.curve || [0, 0, 0], t = this.ts(), last = -1, e = o.emi || [0, 0], fold = o.fold === undefined ? 0.3 : o.fold; P = this.tp(P); D = norm(this.td(D)); N = norm(this.td(N)); cv = this.td(cv); L *= t; W *= t; c0 = hex(c0); c1 = hex(c1); var cm = o.mid ? hex(o.mid) : mix(c0, c1, 0.5);
    var q = { spec: o.spec === undefined ? 0.25 : o.spec, pat: 3, bone: o.bone, anchor: P };
    for (var j = 0; j <= m; j++) {
      var k = j / m, p = add(add(P, D, L * k), cv, L * k * k), T = norm(add(D, cv, 2 * k)), S = norm(cross(T, N)), M = cross(S, T), w = W * Math.pow(sin(PI * (0.16 + 0.84 * k)), 0.75), C = k < 0.5 ? mix(c0, cm, k * 2) : mix(cm, c1, k * 2 - 1), E = e[0] + (e[1] - e[0]) * k; if (j === m) w = 0;
      var a = this.v(add(p, S, -w), norm(add(M, S, -fold)), mix(C, [0, 0, 0], 0.12), q, E); this.v(add(p, M, w * fold), M, C, q, E); this.v(add(p, S, w), norm(add(M, S, fold)), C, q, E);
      if (last >= 0) { this.quad(last, last + 1, a + 1, a); this.quad(last + 1, last + 2, a + 2, a + 1); } last = a;
    }
  };
  B.box = function (p, s, c, o) {
    o = o || {}; var self = this, tp = o.top === undefined ? 1 : o.top; c = hex(c);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var e = [-d[1], d[0]], f = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(function (m) { var w = m[1] ? tp : 1; return self.tp([p[0] + (d[0] + e[0] * m[0]) * s[0] * w, p[1] + (d[1] + e[1] * m[0]) * s[1] * w, p[2] + m[1] * s[2]]); }), N = norm(self.td([d[0], d[1], (1 - tp) * s[0] / s[2]])), k = f.map(function (q) { return self.v(q, N, c, o, o.emi); }); self.quad(k[0], k[1], k[2], k[3]); });
    if (tp > 0.02) { var k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (m) { return self.v(self.tp([p[0] + m[0] * s[0] * tp, p[1] + m[1] * s[1] * tp, p[2] + s[2]]), [0, 0, 1], c, o, o.emi); }); this.quad(k[0], k[1], k[2], k[3]); }
  };
  B.rock = function (p, r, c, c2, sq) {       // faceted boulder
    var K = 9, J = 6, g = [], i, j, self = this; c = hex(c); c2 = hex(c2); sq = sq || [1, 1, 1];
    for (i = 0; i <= J; i++) { g.push([]); for (j = 0; j < K; j++) { var u = j / K * 2 * PI + i * 0.35, v = i / J * PI, q = i && i < J ? R(0.72, 1.18) * r : r * 0.9; g[i].push([p[0] + sin(v) * cos(u) * q * sq[0], p[1] + sin(v) * sin(u) * q * sq[1], p[2] + cos(v) * q * sq[2]]); } }
    for (i = 0; i < J; i++) for (j = 0; j < K; j++) [[g[i][j], g[i + 1][j], g[i + 1][(j + 1) % K]], [g[i][j], g[i + 1][(j + 1) % K], g[i][(j + 1) % K]]].forEach(function (f) { f = f.map(self.tp, self); var N = norm(cross(sub(f[1], f[0]), sub(f[2], f[0]))), C = mix(c2, c, clamp(N[2] * 0.6 + 0.4 + R(-0.15, 0.15), 0, 1)), k = f.map(function (q) { return self.v(q, N, C, { spec: 0.15 }); }); self.i.push(k[0], k[1], k[2]); });
  };

  /* ---------- body: tubes melted together into one skin ---------- */
  B.tube = function (pts, c, c2, o) {
    o = o || {}; if (typeof pts[0] === 'number') pts = [pts];
    var L = 0, i, self = this, t = this.ts(), bn = o.bones || [o.bone === undefined ? this.bone : o.bone];
    for (i = 1; i < pts.length; i++) L += Math.sqrt(dot(sub(pts[i], pts[i - 1]), sub(pts[i], pts[i - 1])));
    var n = pts.length === 1 ? 1 : max(pts.length, Math.ceil(L / 0.28) + 1); c = hex(c); c2 = hex(c2 || c);
    var s = spline(pts, n).map(function (q, j) { var u = n > 1 ? j / (n - 1) : 0, b = bn[min(bn.length - 1, Math.round(u * (pts.length - 1)))]; var w = self.tp(q); return { p: w, r: max(0.03, q[3]) * t, c: mix(c, c2, u), b: typeof b === 'string' ? self.names[b] : b }; });
    this.tubes.push({ s: s, k: o.k === undefined ? 0.16 : o.k, fur: (o.fur || 0) * 1, flow: o.flow && norm(this.td(o.flow)) });
  };
  function segD(a, b, x, y, z, out) {         // distance to a round cone, simple version
    var ax = a.p[0], ay = a.p[1], az = a.p[2], bx = b.p[0] - ax, by = b.p[1] - ay, bz = b.p[2] - az, l = bx * bx + by * by + bz * bz, t = l ? ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / l : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t; ax += bx * t - x; ay += by * t - y; az += bz * t - z; if (out) out.t = t;
    return Math.sqrt(ax * ax + ay * ay + az * az) - a.r - (b.r - a.r) * t;
  }
  B.weights = function (p) {                    // the two strongest bones around a point
    var best = {}, o = {}, k, b0 = 0, b1 = 0, w0 = -1, w1 = 0;
    this.tubes.forEach(function (t) { for (var i = 0; i < max(1, t.s.length - 1); i++) { var a = t.s[i], b = t.s[min(i + 1, t.s.length - 1)], d = segD(a, b, p[0], p[1], p[2], o), w = d > 0.9 ? 0 : Math.exp(-9 * d), bn = o.t < 0.5 ? a.b : b.b; if (w > (best[bn] || 0)) best[bn] = w; } });
    for (k in best) { if (best[k] > w0) { b1 = b0; w1 = max(0, w0); b0 = +k; w0 = best[k]; } else if (best[k] > w1) { b1 = +k; w1 = best[k]; } }
    return [b0, b1, w0 > 0 ? w0 / (w0 + w1) : 1];
  };
  B.skin = function (h, tint, pat, spec, tufts) {
    var lo = [9, 9, 9], hi = [-9, -9, -9], M = 0.3, self = this, x, y, z, i, j;
    this.tubes.forEach(function (t) { t.lo = [9, 9, 9]; t.hi = [-9, -9, -9]; t.s.forEach(function (q) { for (var a = 0; a < 3; a++) { t.lo[a] = min(t.lo[a], q.p[a] - q.r - M); t.hi[a] = max(t.hi[a], q.p[a] + q.r + M); } }); for (var a = 0; a < 3; a++) { lo[a] = min(lo[a], t.lo[a]); hi[a] = max(hi[a], t.hi[a]); } });
    var nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2, F = new Float32Array(nx * ny * nz).fill(1), sy = nx, sz = nx * ny;
    this.tubes.forEach(function (t) {
      var a = [0, 1, 2].map(function (q) { return max(0, Math.floor((t.lo[q] - lo[q]) / h)); }), b = [nx, ny, nz].map(function (n, q) { return min(n - 1, Math.ceil((t.hi[q] - lo[q]) / h)); }), m = max(1, t.s.length - 1);
      for (var z = a[2]; z <= b[2]; z++) for (var y = a[1]; y <= b[1]; y++) for (var x = a[0]; x <= b[0]; x++) {
        var d = 1, px = lo[0] + x * h, py = lo[1] + y * h, pz = lo[2] + z * h; for (var i = 0; i < m; i++) { var e = segD(t.s[i], t.s[min(i + 1, t.s.length - 1)], px, py, pz); if (e < d) d = e; }
        var q = x + y * sy + z * sz, f = F[q], g = t.k - abs(f - d); F[q] = (f < d ? f : d) - (g > 0 ? g * g / t.k * 0.25 : 0);
      }
    });
    var id = new Int32Array(nx * ny * nz).fill(-1), q0 = this.p.length / 3, V = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], off = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], quads = [];
    for (z = 0; z < nz - 1; z++) for (y = 0; y < ny - 1; y++) for (x = 0; x < nx - 1; x++) {
      var c = x + y * sy + z * sz, mask = 0; for (i = 0; i < 8; i++) if (F[c + off[i]] < 0) mask |= 1 << i; if (!mask || mask === 255) continue;
      var X = 0, Y = 0, Z = 0, n = 0;
      for (i = 0; i < 12; i++) { var a = E[i][0], b = E[i][1]; if ((mask >> a & 1) === (mask >> b & 1)) continue; var fa = F[c + off[a]], fb = F[c + off[b]], t = fa / (fa - fb); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      id[c] = V.length; V.push([lo[0] + (x + X / n) * h, lo[1] + (y + Y / n) * h, lo[2] + (z + Z / n) * h]);
      if (y && z && (mask & 1) !== (mask >> 1 & 1)) quads.push([c - sy - sz, c - sz, c, c - sy, mask & 1]);
      if (x && z && (mask & 1) !== (mask >> 2 & 1)) quads.push([c - 1 - sz, c - 1, c, c - sz, mask & 1]);
      if (x && y && (mask & 1) !== (mask >> 4 & 1)) quads.push([c - 1 - sy, c - sy, c, c - 1, mask & 1]);
    }
    function field(p) { var x = clamp((p[0] - lo[0]) / h, 0, nx - 1.01), y = clamp((p[1] - lo[1]) / h, 0, ny - 1.01), z = clamp((p[2] - lo[2]) / h, 0, nz - 1.01), i = x | 0, j = y | 0, k = z | 0, q = i + j * sy + k * sz; x -= i; y -= j; z -= k; return ((F[q] * (1 - x) + F[q + 1] * x) * (1 - y) + (F[q + sy] * (1 - x) + F[q + sy + 1] * x) * y) * (1 - z) + ((F[q + sz] * (1 - x) + F[q + sz + 1] * x) * (1 - y) + (F[q + sz + sy] * (1 - x) + F[q + sz + sy + 1] * x) * y) * z; }
    var o = {}, tf = [];
    V.forEach(function (p) {
      var g = h * 0.9, N = norm([field([p[0] + g, p[1], p[2]]) - field([p[0] - g, p[1], p[2]]), field([p[0], p[1] + g, p[2]]) - field([p[0], p[1] - g, p[2]]), field([p[0], p[1], p[2] + g]) - field([p[0], p[1], p[2] - g])]);
      var C = [0, 0, 0], W = 0, near = 9, nt = null, flow = null, best = {}, b0 = 0, b1 = 0, w0 = -1, w1 = 0, k;
      self.tubes.forEach(function (t) { if (p[0] < t.lo[0] || p[1] < t.lo[1] || p[2] < t.lo[2] || p[0] > t.hi[0] || p[1] > t.hi[1] || p[2] > t.hi[2]) return; for (var i = 0, m = max(1, t.s.length - 1); i < m; i++) { var a = t.s[i], b = t.s[min(i + 1, t.s.length - 1)], d = segD(a, b, p[0], p[1], p[2], o); if (d > 0.5) continue; var w = Math.exp(-22 * d), e = Math.exp(-9 * d), bn = o.t < 0.5 ? a.b : b.b, u = o.t; C = add(C, mix(a.c, b.c, u), w); W += w; if (e > (best[bn] || 0)) best[bn] = e; if (d < near) { near = d; nt = t; flow = t.flow || norm(sub(b.p, a.p)); } } });
      for (k in best) { if (best[k] > w0) { b1 = b0; w1 = max(0, w0); b0 = +k; w0 = best[k]; } else if (best[k] > w1) { b1 = +k; w1 = best[k]; } }
      C = tint(p, N, [C[0] / W, C[1] / W, C[2] / W]);
      var ao = 0.55 + 0.45 * clamp(field(add(p, N, 0.26)) / 0.24, 0, 1); C = [C[0] * ao, C[1] * ao, C[2] * ao];
      self.v(p, N, C, { bone: b0, spec: spec, pat: pat }, 0); var q = self.b.length - 4; self.b[q + 1] = b1; self.b[q + 2] = w0 > 0 ? w0 / (w0 + w1) : 1;
      if (nt && nt.fur) tf.push([p, N, C, flow, nt.fur, b0, b1, self.b[q + 2]]);
    });
    quads.forEach(function (q) { var a = id[q[0]], b = id[q[1]], c = id[q[2]], d = id[q[3]]; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) self.quad(q0 + a, q0 + b, q0 + c, q0 + d); });
    for (i = 0; tf.length && i < tufts; i++) {                       // small tufts: fur and short feathers
      var f = tf[R(0, tf.length) | 0], wd = self.tuftW || 0.045, ln = (0.1 + f[4] * 0.75) * R(0.7, 1.25), dr = norm(add(add(f[3], f[1], 0.42 - dot(f[3], f[1])), [R(-1, 1), R(-1, 1), R(-1, 1)], 0.18)), sd = norm(cross(dr, f[1])), sh = R(0.86, 1.14), cc = [min(1, f[2][0] * sh), min(1, f[2][1] * sh), min(1, f[2][2] * sh)], ba = add(f[0], f[1], -0.03); ln = min(ln, 0.42);
      var ks = [[add(ba, sd, -wd), 0.9], [add(ba, sd, wd), 0.9], [add(ba, dr, ln), 1.1]].map(function (m) { var k = self.v(m[0], norm(add(f[1], dr, 0.25)), [min(1, cc[0] * m[1]), min(1, cc[1] * m[1]), min(1, cc[2] * m[1])], { bone: f[5], spec: 0.05, pat: 3 }); self.b[k * 4 + 1] = f[6]; self.b[k * 4 + 2] = f[7]; return k; }); self.i.push(ks[0], ks[1], ks[2]);
    }
    for (i = 0; i < this.auto.length; i += 2) { var w = this.auto[i + 1].w || (this.auto[i + 1].w = this.weights(this.auto[i + 1])), q = this.auto[i] * 4; this.b[q] = w[0]; this.b[q + 1] = w[1]; this.b[q + 2] = w[2]; }
    this.auto = []; this.tubes = [];
  };
  B.pack = function () {
    var n = this.p.length / 3, buf = new ArrayBuffer(n * 24), f = new Float32Array(buf), s = new Int8Array(buf), u = new Uint8Array(buf), i, k;
    for (i = 0; i < n; i++) { for (k = 0; k < 3; k++) f[i * 6 + k] = this.p[i * 3 + k]; for (k = 0; k < 4; k++) { s[i * 24 + 12 + k] = clamp(this.n[i * 4 + k], -1, 1) * 127; u[i * 24 + 16 + k] = clamp(this.c[i * 4 + k], 0, 1) * 255; } u[i * 24 + 20] = this.b[i * 4]; u[i * 24 + 21] = this.b[i * 4 + 1]; u[i * 24 + 22] = this.b[i * 4 + 2] * 255; u[i * 24 + 23] = this.b[i * 4 + 3]; }
    return { v: buf, i: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), n: this.i.length, big: n > 65535, verts: n };
  };

  /* ---------- the five animals ---------- */
  function leg(m, pts, c, c2, o) {
    var b1 = o.b + '1', b2 = o.b + '2', toes = o.toes || 3, e = pts[3], tr = o.tr, cl = o.clen || 0.13; m.addBone(b1, 'body', pts[0]); m.addBone(b2, b1, pts[1]);
    m.tube(pts, c, c2, { fur: o.fur, bones: [b1, b1, b2, b2] });
    for (var i = 0; i < toes; i++) {
      var k = i - (toes - 1) / 2, ty = e[1] + k * e[3] * 0.85, tx = e[0] + e[3] * 0.95 - abs(k) * 0.05;
      m.tube([[e[0], e[1] + k * e[3] * 0.4, tr + 0.04, tr], [tx, ty, tr, tr]], c2, null, { bone: b2, k: 0.05 });
      m.horn([[tx + tr * 0.6, ty, tr * 1.1, tr * 0.5], [tx + tr * 1.1, ty, tr, tr * 0.38], [tx + tr * 1.1 + cl, ty, 0.02, 0.004]], o.claw, null, { bone: b2, n: 5, sides: 6, spec: 0.9 });
    }
  }
  function teeth(m, xs, z, y, up, size, bone) {
    xs.forEach(function (x, i) { var s = size * (i === xs.length - 2 || i === 1 ? 1.35 : 0.85 + 0.3 * (i % 2)); [-1, 1].forEach(function (g) { var yy = g * y(x), zz = z(x); m.horn([[x, yy, zz, s * 0.32], [x + 0.01, yy * 1.03, zz + up * s * 0.5, s * 0.24], [x - 0.03, yy, zz + up * s, 0.004]], '#fff6e0', '#ffffff', { n: 4, sides: 6, bone: bone, spec: 0.9, emi: [0.15, 0.25] }); }); });
  }
  function spikes(pts, n, L, top, fn) {
    var S = spline(pts, n); S.forEach(function (q, i) { var t = norm(sub(S[min(i + 1, n - 1)], S[max(i - 1, 0)])), u = [-t[2], 0, t[0]]; if (!(u[2] > 0 || abs(t[2]) > 0.8)) u = [-u[0], 0, -u[2]]; if (t[0] < 0 && abs(t[2]) < 0.8 && u[2] < 0) u = [-u[0], 0, -u[2]]; fn(add(q, u, q[3] * top), u, t, L * (0.55 + 0.45 * sin(PI * (i + 0.5) / n)), i); });
  }
  var MAKE = {
    fox: function (m) {
      var W = '#f1f7ff', Bl = '#8cc8f5', S = '#4a93dd', HO = [1.45, 0, 2.95];
      m.addBone('body', null, [-0.4, 0, 1.5]); m.addBone('neck', 'body', [0.75, 0, 1.95]); m.addBone('head', 'neck', [1.25, 0, 2.7]); m.addBone('t1', 'body', [-1.4, 0, 1.6]); m.addBone('t2', 't1', [-2.4, -0.15, 1.75]); m.addBone('t3', 't2', [-2.75, -0.1, 2.8]);
      m.tube([[-1.05, 0, 1.45, 0.5], [-0.3, 0, 1.45, 0.46], [0.45, 0, 1.6, 0.6], [0.75, 0, 1.75, 0.52]], W, null, { fur: 0.2, flow: [-1, 0, -0.35], bone: 'body' });
      m.tube([[0.7, 0, 1.75, 0.52], [1.0, 0, 2.2, 0.42], [1.15, 0, 2.5, 0.4]], W, null, { fur: 0.26, flow: [-0.6, 0, -1], bones: ['body', 'neck', 'neck'] }); m.tube([0.95, 0, 1.6, 0.36], W, null, { fur: 0.45, flow: [0.1, 0, -1], bone: 'body' });
      [[-1, -0.16, 0.18, 'n'], [1, 0.3, -0.22, 'f']].forEach(function (q) { var s = q[0], dx = q[1], bx = q[2];
        leg(m, [[0.6, s * 0.3, 1.5, 0.34], [0.62 + dx, s * 0.36, 0.95, 0.2], [0.6 + dx * 1.6, s * 0.36, 0.5, 0.15], [0.68 + dx * 1.8, s * 0.36, 0.17, 0.17]], W, Bl, { b: q[3] + 'F', fur: 0.08, tr: 0.09, claw: '#2a2f3a' });
        leg(m, [[-1.0, s * 0.3, 1.35, 0.44], [-0.8 - bx, s * 0.36, 0.95, 0.27], [-1.2 - bx * 1.2, s * 0.36, 0.58, 0.155], [-1.05 - bx * 1.2, s * 0.36, 0.17, 0.18]], W, Bl, { b: q[3] + 'B', fur: 0.08, tr: 0.09, claw: '#2a2f3a' }); });
      m.tube([[-1.4, 0, 1.6, 0.2], [-2.0, -0.1, 1.55, 0.42], [-2.6, -0.15, 2.0, 0.6], [-2.75, -0.1, 2.8, 0.58], [-2.3, 0, 3.4, 0.32], [-1.95, 0, 3.6, 0.08]], W, S, { fur: 0.5, bones: ['t1', 't1', 't2', 't2', 't3', 't3'] });
      m.bone = 'head'; m.xf(HO, -30, 1.3, function () {
        m.addBone('jaw', 'head', [0.15, 0, -0.18]); m.tube([0, 0, 0, 0.46], W, null, { fur: 0.13, flow: [-1, 0, 0] });
        [-1, 1].forEach(function (s) {
          m.tube([[-0.02, s * 0.27, -0.16, 0.27], [-0.2, s * 0.42, -0.28, 0.1]], W, null, { fur: 0.3 }); m.tube([[-0.1, s * 0.24, 0.3, 0.2], [-0.13, s * 0.33, 0.6, 0.13], [-0.15, s * 0.4, 0.92, 0.03]], W, S, { k: 0.08 });
          m.eye([0.36, s * 0.235, 0.1], 0.135, [0.75, s * 0.55, 0.05], '#1f9dff', '#b9d9f2', { angry: 0.7, cut: 0.6, brow: '#2f64a8' });
          m.blade([0.02, s * 0.285, 0.4], [-0.07, s * 0.17, 0.6], [1, s * 0.15, 0.1], 0.5, 0.1, '#2f64a8', '#9bd4ff', { rows: 3, fold: 0 });
          m.crystal([-0.02, s * 0.2, 0.44], [-0.35, s * 0.25, 1], 0.25, 0.05, '#1470e0', '#8fe4ff'); });
        m.tube([[0.25, 0, -0.08, 0.3], [0.55, 0, -0.13, 0.19], [0.78, 0, -0.15, 0.115]], W, null, { k: 0.1 }); m.tube([[0.3, 0, -0.26, 0.15], [0.62, 0, -0.29, 0.085]], '#dfeefc', null, { bone: 'jaw', k: 0.05 });
        m.ball([0.88, 0, -0.1], 0.09, '#16202f', { sq: [0.9, 1.1, 0.8], spec: 1 }); });
      [[0.35, 2.1, 0.55], [0, 1.98, 0.7], [-0.38, 1.9, 0.6], [-0.75, 1.9, 0.45]].forEach(function (q) { m.crystal([q[0], 0, q[1] - 0.1], [-0.55, -0.12, 1], q[2], 0.13, '#1470e0', '#8fe4ff', { bone: 'auto' }); [-1, 1].forEach(function (s) { m.crystal([q[0] - 0.1, s * 0.2, q[1] - 0.15], [-0.6, s * 0.7, 0.8], q[2] * 0.55, 0.08, '#1470e0', '#8fe4ff', { bone: 'auto' }); }); });
      m.skin(0.072, function (P, N, C) { return mix(C, hex('#a9d2f7'), clamp(-N[2] * 0.5 + 0.1, 0, 0.45)); }, 1, 0.08, 5200);
    },
    lion: function (m) {
      var W = '#f2ae45', D = '#d98a2b', M = '#fff0c0', HO = [1.4, 0, 3.05], T = [[-1.8, 0, 1.95, 0.14], [-2.4, -0.1, 1.9, 0.11], [-2.8, -0.1, 2.4, 0.1], [-2.6, -0.1, 3, 0.1], [-2.75, -0.1, 3.35, 0.1]], i;
      m.addBone('body', null, [-0.5, 0, 1.7]); m.addBone('neck', 'body', [0.75, 0, 2.15]); m.addBone('head', 'neck', [1.15, 0, 2.75]); m.addBone('t1', 'body', T[0]); m.addBone('t2', 't1', T[1]); m.addBone('t3', 't2', T[3]);
      m.tube([[-1.35, 0, 1.75, 0.56], [-0.5, 0, 1.75, 0.56], [0.4, 0, 1.9, 0.72], [0.75, 0, 2.05, 0.66]], W, null, { fur: 0.06, flow: [-1, 0, -0.3], bone: 'body' }); m.tube([[0.7, 0, 2.1, 0.6], [1.05, 0, 2.55, 0.55]], D, null, { bones: ['body', 'neck'] });
      [[-1, -0.2, 0.3, 'n'], [1, 0.35, -0.2, 'f']].forEach(function (q) { var s = q[0], dx = q[1], bx = q[2];
        leg(m, [[0.65, s * 0.42, 1.8, 0.46], [0.62 + dx, s * 0.48, 1.15, 0.29], [0.6 + dx * 1.5, s * 0.48, 0.6, 0.21], [0.7 + dx * 1.7, s * 0.48, 0.22, 0.25]], W, '#ffd98a', { b: q[3] + 'F', toes: 4, fur: 0.04, tr: 0.13, claw: '#2a2f3a' });
        leg(m, [[-1.3, s * 0.36, 1.6, 0.54], [-1.0 - bx, s * 0.46, 1.12, 0.34], [-1.45 - bx, s * 0.46, 0.68, 0.2], [-1.25 - bx, s * 0.46, 0.22, 0.24]], W, '#ffd98a', { b: q[3] + 'B', toes: 4, fur: 0.04, tr: 0.13, claw: '#2a2f3a' }); });
      m.tube(T, W, null, { bones: ['t1', 't1', 't2', 't2', 't3'], k: 0.1 });
      for (i = 0; i < 90; i++) { var d = norm([R(-0.8, 0.5), R(-0.6, 0.6), R(0, 1.1)]); m.blade(add([-2.72, -0.1, 3.25], d, 0.06), d, norm(cross(d, [R(-1, 1), R(-1, 1), R(-1, 1)])), R(0.45, 0.8), 0.07, '#e08a1c', '#fff3b0', { bone: 't3', rows: 3, curve: [-0.2, 0, 0.1], emi: [0, 0.35] }); }
      m.bone = 'head'; m.xf(HO, -30, 1.32, function () {
        m.addBone('jaw', 'head', [0.25, 0, -0.18]); m.tube([0, 0, 0, 0.5], W); m.tube([0.1, 0, 0.2, 0.4], W); m.tube([[0.2, 0, 0, 0.3], [0.5, 0, -0.06, 0.22], [0.62, 0, -0.08, 0.18]], '#ffce78', null, { k: 0.1 });
        [-1, 1].forEach(function (s) {
          m.tube([0.55, s * 0.12, -0.18, 0.18], M, null, { k: 0.04 }); m.tube([[0.36, s * 0.22, 0.27, 0.11], [0.3, s * 0.33, 0.3, 0.09]], D, null, { k: 0.08 }); m.tube([[0, s * 0.42, 0.44, 0.19], [0.02, s * 0.52, 0.58, 0.16]], W, null, { k: 0.06 });
          m.ball([0.17, s * 0.53, 0.59], 0.11, '#7a3d14', { sq: [0.45, 0.9, 1], spec: 0.1 }); m.eye([0.42, s * 0.215, 0.12], 0.13, [0.8, s * 0.42, 0.02], '#ffa200', '#e0982f', { angry: 0.75, cut: 0.55, brow: '#7a3a0c' });
          m.horn([[0.77, 0, -0.13, 0.013], [0.765, s * 0.02, -0.25, 0.017], [0.765, s * 0.14, -0.285, 0.017], [0.725, s * 0.24, -0.225, 0.015], [0.65, s * 0.3, -0.14, 0.008]], '#4a2110', null, { sides: 5, n: 8 }); m.crystal([0.34, s * 0.13, 0.43], [0.3, s * 0.5, 1], 0.27, 0.06, '#ff8a00', '#fff3b0', { emi: [0.3, 0.7] }); });
        m.tube([[0.25, 0, -0.34, 0.15], [0.5, 0, -0.36, 0.14]], M, null, { bone: 'jaw', k: 0.05, fur: 0.1, flow: [0.2, 0, -1] }); m.ball([0.79, 0, -0.03], 0.1, '#5b2a1c', { sq: [0.7, 1.25, 0.8], spec: 1 }); m.ball([0.4, 0, -0.26], 0.15, '#6a1418', { sq: [1.3, 1, 0.4], spec: 0.4 });
        m.crystal([0.42, 0, 0.42], [0.45, 0, 1], 0.42, 0.09, '#ff8a00', '#fffbe0', { emi: [0.4, 0.9] });
        [[0.12, 0.5, 0.42, 30, '#8a3506', '#e8861a'], [-0.05, 0.52, 0.62, 36, '#a84a08', '#ffb02e'], [-0.25, 0.5, 0.85, 42, '#cc6a0c', '#ffd860'], [-0.5, 0.45, 1.0, 44, '#ee9d1e', '#ffee9a'], [-0.8, 0.4, 0.95, 40, '#e58a14', '#fff4b8']].forEach(function (q, ring) {
          for (i = 0; i < q[3]; i++) { var th = i / q[3] * 2 * PI + R(-0.06, 0.06), o = [0, sin(th), cos(th)], bk = 0.35 + ring * 0.22; m.blade([q[0], o[1] * q[1], o[2] * q[1] - 0.02], [-bk + R(-0.1, 0.1), o[1] + R(-0.1, 0.1), o[2] + R(-0.1, 0.1)], [1, o[1] * (0.4 + ring * 0.25), o[2] * (0.4 + ring * 0.25)], q[2] * R(0.8, 1.2) * (1 + 0.25 * max(0, -o[2])), 0.15 * R(0.8, 1.3), q[4], q[5], { curve: [-0.3, 0, -0.12], emi: [0, 0.1 + ring * 0.06], rows: 5, fold: 0.35 }); } }); });
      for (i = 0; i < 90; i++) { var u = norm([R(0.1, 1), R(-0.9, 0.9), R(-0.7, 0.7)]); m.blade([0.72 + u[0] * 0.72, u[1] * 0.66, 2.2 + u[2] * 0.7], [u[0] * 0.35 + 0.05, u[1] * 0.35, u[2] * 0.35 - 1], u, R(0.45, 0.8), 0.13, '#c86a0c', '#ffd860', { bone: 'auto', rows: 4, curve: [-0.02, 0, -0.1], emi: [0, 0.15] }); }
      m.skin(0.078, function (P, N, C) { return mix(C, hex('#ffe9b8'), clamp(-N[2] * 0.8, 0, 0.7)); }, 1, 0.08, 1500);
    },
    phoenix: function (m) {
      var Rd = '#d8210c', O = '#ff6a00', Y = '#ffd21f', DK = '#8c0f12', i, k, HO = [0.95, 0, 4.0];
      m.addBone('body', null, [0, 0, 1.9]); m.addBone('neck', 'body', [0.4, 0, 2.5]); m.addBone('head', 'neck', [0.78, 0, 3.75]); m.addBone('t1', 'body', [-0.75, 0, 1.75]);
      m.tube([[-0.85, 0, 1.75, 0.24], [-0.4, 0, 1.85, 0.42], [0.1, 0, 2.1, 0.53], [0.4, 0, 2.45, 0.45]], Rd, O, { fur: 0.2, flow: [-1, 0, -0.5], bone: 'body' }); m.tube([[0.38, 0, 2.4, 0.43], [0.68, 0, 2.95, 0.27], [0.66, 0, 3.45, 0.2], [0.8, 0, 3.8, 0.2]], O, '#ff8a10', { fur: 0.17, flow: [-0.35, 0, -1], bones: ['body', 'neck', 'neck', 'head'] });
      [[-1, -0.22, 'n'], [1, 0.22, 'f']].forEach(function (q) {
        var s = q[0], dx = q[1], x = -0.08 + dx, b1 = q[2] + 'B1', b2 = q[2] + 'B2'; m.addBone(b1, 'body', [-0.1, s * 0.28, 1.65]); m.addBone(b2, b1, [dx, s * 0.32, 0.98]);
        m.tube([[-0.1, s * 0.28, 1.65, 0.34], [dx, s * 0.32, 1.1, 0.2], [x, s * 0.32, 0.85, 0.1]], O, Y, { fur: 0.17, bone: b1 }); m.horn([[x, s * 0.32, 0.95, 0.1], [x - 0.02, s * 0.32, 0.5, 0.08], [x, s * 0.32, 0.12, 0.1]], '#ffb21a', '#ffcf4a', { bone: b2, spec: 0.6 });
        [-35, 0, 35, 180].forEach(function (a) { var c = cos(a * PI / 180), g = sin(a * PI / 180), l = a === 180 ? 0.25 : 0.42; m.horn([[x, s * 0.32, 0.13, 0.09], [x + c * l * 0.6, s * 0.32 + g * l * 0.6, 0.12, 0.08], [x + c * l, s * 0.32 + g * l, 0.07, 0.06]], '#ffb21a', null, { bone: b2, n: 4, sides: 6 }); m.horn([[x + c * l * 0.93, s * 0.32 + g * l * 0.93, 0.09, 0.06], [x + c * (l + 0.22), s * 0.32 + g * (l + 0.22), 0.02, 0.004]], '#3a0d0a', null, { bone: b2, n: 3, sides: 5, spec: 0.9 }); });
        // wings
        var arm = [[0.1, s * 0.38, 2.45, 0.22], [-0.2, s * 0.85, 2.9, 0.18], [-0.3, s * 1.2, 3.5, 0.12], [-0.2, s * 1.4, 4.0, 0.06]], w1 = q[2] + 'W1', w2 = q[2] + 'W2'; m.addBone(w1, 'body', arm[0]); m.addBone(w2, w1, arm[1]);
        m.tube(arm, Rd, O, { fur: 0.2, flow: [-0.8, 0, -0.4], bones: [w1, w1, w2, w2] }); var A = spline(arm.slice().reverse(), 40), nr = norm([0.35, s < 0 ? -1 : -0.95, 0.12]);
        [[15, 1, 0, DK, O, Y], [14, 0.66, 0.07, Rd, '#ff7a08', '#ffe04a'], [13, 0.38, 0.13, '#b5160e', Rd, '#ff9a1c']].forEach(function (r) {
          for (i = 0; i < r[0]; i++) { var u = 0.93 * i / (r[0] - 1), an = (80 + 124 * Math.pow(u, 0.85)) * PI / 180, L = r[1] * (2.25 - 0.8 * Math.pow(u, 0.8)) * R(0.95, 1.05), P = add(A[u * 39 | 0], nr, r[2] + (i % 2) * 0.025); m.blade(P, [cos(an), s * (0.34 - 0.2 * u), sin(an)], nr, L, 0.25 * Math.pow(r[1], 0.4), r[3], r[5], { mid: r[4], bone: u < 0.55 ? w2 : w1, curve: [-0.1, 0, -0.05], rows: 7, fold: 0.22, emi: [0, 0.3] }); } }); });
      for (var lay = 0; lay < 2; lay++) for (i = 0; i < 11; i++) { k = -1 + i / 5; m.blade([-0.75, k * 0.15, 1.75 + 0.08 * lay], [-1 + 0.12 * abs(k), k * 0.55 - 0.05, -0.42 * abs(k) + 0.35 * lay], [-0.1, -0.75, 0.7], R(1.7, 2.3), 0.2, DK, Y, { mid: O, bone: 't1', rows: 7, curve: [-0.05, 0, 0.32], emi: [0, 0.3], fold: 0.25 }); }
      m.bone = 'head'; m.xf(HO, -28, 1.25, function () {
        m.addBone('jaw', 'head', [0.24, 0, -0.1]); m.tube([0, 0, 0, 0.33], '#ff7a0c', null, { fur: 0.09, flow: [-1, 0, -0.1] }); m.tube([0.15, 0, -0.03, 0.25], '#ffa028');
        m.horn([[0.3, 0, 0, 0.17], [0.44, 0, 0.02, 0.135], [0.6, 0, -0.05, 0.08], [0.66, 0, -0.2, 0.006]], '#ffc02a', '#5a1a08', { n: 8, sides: 9, flat: 0.8, spec: 0.9 }); m.horn([[0.28, 0, -0.12, 0.11], [0.4, 0, -0.15, 0.07], [0.52, 0, -0.17, 0.006]], '#e0901a', '#7a2a08', { bone: 'jaw', flat: 0.8, spec: 0.9 });
        [-1, 1].forEach(function (s) { m.eye([0.2, s * 0.215, 0.08], 0.115, [0.7, s * 0.65, 0.03], '#ffd400', '#e85a08', { angry: 0.8, cut: 0.55, brow: '#7a0c0a' }); });
        for (i = 0; i < 9; i++) { k = -1 + i / 4; m.blade([-0.02 - 0.1 * abs(k), k * 0.1, 0.28 - 0.03 * abs(k)], [-0.55 - 0.35 * R(), k * 0.55, 1 - 0.5 * abs(k)], [0.3, -1, 0.3], R(0.8, 1.3), 0.1, Rd, Y, { mid: O, rows: 5, curve: [-0.4, 0, -0.1], emi: [0.05, 0.4] }); } });
      m.tuftW = 0.075; m.skin(0.07, function (P, N, C) { return mix(C, hex('#ffc22e'), P[2] > 1.5 && abs(P[1]) < 0.55 ? clamp(N[0] * 0.6 - N[2] * 0.3, 0, 0.75) : 0); }, 1, 0.12, 2400);
    },
    dragon: function (m) {
      var O = '#f0520c', D = '#b92c0a', Y = '#ffd45a', HO = [1.55, 0, 4.0], body = [[-1.2, 0, 1.55, 0.52], [-0.4, 0, 1.6, 0.56], [0.4, 0, 1.85, 0.68], [0.75, 0, 2.15, 0.52], [1.1, 0, 2.8, 0.36], [1.05, 0, 3.4, 0.32], [1.3, 0, 3.85, 0.33]], tail = [[-1.25, 0, 1.5, 0.48], [-1.9, 0, 1.1, 0.36], [-2.6, -0.2, 1.0, 0.26], [-3.05, -0.3, 1.5, 0.19], [-2.95, -0.3, 2.15, 0.13], [-2.6, -0.3, 2.45, 0.07]], i, j;
      m.addBone('body', null, [-0.4, 0, 1.6]); m.addBone('neck', 'body', [0.7, 0, 2.1]); m.addBone('head', 'neck', [1.15, 0, 3.55]); m.addBone('t1', 'body', tail[0]); m.addBone('t2', 't1', [-2.2, -0.1, 1.05]); m.addBone('t3', 't2', tail[3]);
      m.tube(body, O, null, { bones: ['body', 'body', 'body', 'body', 'neck', 'neck', 'head'] }); m.tube(tail, O, D, { bones: ['t1', 't1', 't2', 't2', 't3', 't3'] });
      [[-1, 0.25, -0.1, 'n'], [1, -0.2, 0.42, 'f']].forEach(function (q) { var s = q[0], dx = q[1], fx = q[2];
        leg(m, [[0.5, s * 0.45, 1.65, 0.44], [0.4 + fx, s * 0.6, 1.05, 0.27], [0.62 + fx, s * 0.6, 0.55, 0.18], [0.68 + fx, s * 0.6, 0.2, 0.22]], O, D, { b: q[3] + 'F', tr: 0.13, clen: 0.2, claw: '#fff0c0' });
        leg(m, [[-1.1, s * 0.42, 1.4, 0.56], [-0.72 - dx, s * 0.58, 0.98, 0.33], [-1.2 - dx, s * 0.58, 0.56, 0.2], [-1.0 - dx, s * 0.58, 0.2, 0.23]], O, D, { b: q[3] + 'B', tr: 0.13, clen: 0.2, claw: '#fff0c0' }); });
      [[-1, [0.15, -0.4, 2.2], '#c22a08', '#ffc02e', 1.12, 'n'], [1, [0.2, 0.4, 2.2], '#b52408', '#ffa82a', 1.05, 'f']].forEach(function (w) {
        var s = w[0], r = w[1], z = w[4], el = add(r, [-0.45, s * 0.5, 0.75], z), wr = add(el, [0.3, s * 0.35, 0.95], z), w1 = w[5] + 'W1', w2 = w[5] + 'W2', fs = [], a = hex(w[2]), b = hex(w[3]); m.addBone(w1, 'body', r); m.addBone(w2, w1, el);
        m.horn([r.concat(0.17), el.concat(0.12)], D, null, { bone: w1, n: 4, sides: 9 }); m.horn([el.concat(0.125), wr.concat(0.1)], D, null, { bone: w2, n: 4, sides: 9 }); m.horn([wr.concat(0.08), add(wr, [0.28, 0, 0.2], z).concat(0.004)], '#fff0c0', null, { bone: w2, n: 4 });
        [[0.35, 0.75, 1.35], [-0.75, 0.75, 1.3], [-1.6, 0.55, 0.7], [-1.95, 0.3, -0.15]].forEach(function (t, i) { var e = add(wr, [t[0], s * t[1], t[2]], z), md = add(add(wr, sub(e, wr), 0.5), [-0.08 + 0.03 * i, 0, 0.22], z), q = [wr.concat(0.075), md.concat(0.05), e.concat(0.008)]; m.horn(q, D, '#ffe9a0', { bone: w2, n: 9, sides: 7 }); fs.push(spline(q, 11)); });
        var st = add(add([0, 0, 0], el, 0.3), r, 0.7), b0 = add(r, [-1.35, -s * 0.05, -0.35], z); fs.push(lin(0, 1, 11).map(function (k) { return add(st, sub(b0, st), k); }));
        for (i = 0; i < 4; i++) { var ns = 8, g = [], n = []; for (j = 0; j <= 10; j++) for (var k = 0; k <= ns; k++) { var u = k / ns, sc = sin(PI * u), t = j / 10 * (1 - 0.24 * sc), at = function (f) { var x = min(9.999, t * 10), q = x | 0; return add(f[q], sub(f[q + 1], f[q]), x - q); }, p0 = at(fs[i]), p = add(p0, sub(at(fs[i + 1]), p0), u); p[1] += s * 0.13 * sc * t; g.push(p); n.push([t, u]); }
          var q0 = m.p.length / 3, self = m; g.forEach(function (p, x) { var j = x / (ns + 1) | 0, k = x % (ns + 1), A = g[min(10, j + 1) * (ns + 1) + k], A2 = g[max(0, j - 1) * (ns + 1) + k], C = g[j * (ns + 1) + min(ns, k + 1)], C2 = g[j * (ns + 1) + max(0, k - 1)], N = norm(cross(sub(A, A2), sub(C, C2))), v = 0.8 + 0.2 * abs(sin(n[x][1] * PI * 3)), cc = mix(a, b, Math.pow(n[x][0], 1.3)); var id = self.v(p, N, [cc[0] * v, cc[1] * v, cc[2] * v], { bone: w2, pat: 3, spec: 0.3 }, 0.05 + 0.2 * n[x][0]); if (i === 3) { self.b[id * 4 + 1] = self.names[w1]; self.b[id * 4 + 2] = 1 - n[x][1] * 0.9; } });
          for (j = 0; j < 10; j++) for (k = 0; k < ns; k++) m.quad(q0 + j * (ns + 1) + k, q0 + j * (ns + 1) + k + 1, q0 + (j + 1) * (ns + 1) + k + 1, q0 + (j + 1) * (ns + 1) + k); } });
      var S = spline(body, 24);
      for (i = 2; i < 23; i++) { var t = norm(sub(S[min(i + 1, 23)], S[i - 1])), u = [t[2], 0, -t[0]], q0 = m.p.length / 3, an = S[i].slice(0, 3); [[-0.55, 1.05, '#d98a20'], [0, 1.1, Y], [0.75, 1.01, '#ffe9a0']].forEach(function (r) { lin(-0.85, 0.85, 7).forEach(function (a) { var d = add([u[0] * cos(a), 0, u[2] * cos(a)], [0, 1, 0], sin(a)); m.v(add(add(an, t, r[0] * 0.24), d, S[i][3] * r[1]), d, hex(r[2]), { bone: 'auto', anchor: an, spec: 0.6 }, 0.05); }); }); for (j = 0; j < 2; j++) for (var k = 0; k < 6; k++) m.quad(q0 + j * 7 + k, q0 + j * 7 + k + 1, q0 + j * 7 + k + 8, q0 + j * 7 + k + 7); }
      [[body, 13, 0.42], [tail, 11, 0.34]].forEach(function (r) { spikes(r[0], r[1], r[2], 0.85, function (p, u, t, l) { var g = t[0] < 0 ? -1 : 1; m.horn([p.concat(0.12), add(add(p, u, l * 0.6), t, -g * l * 0.15).concat(0.075), add(add(p, u, l), t, -g * l * 0.5).concat(0.004)], '#ff8a08', '#ffd21e', { bone: 'auto', flat: 0.45, n: 5, emi: [0, 0.3] }); }); });
      var c = [-2.45, -0.3, 2.6]; m.ball(c, 0.22, '#ffd21f', { bone: 't3', emi: 0.9 }); for (i = 0; i < 10; i++) { var d = [cos(i * PI / 5), 0, sin(i * PI / 5)]; m.horn([add(c, d, 0.17).concat(0.08), add(c, d, 0.52).concat(0.003)], '#ff9a10', '#ffe040', { bone: 't3', n: 3, emi: [0.3, 0.7] }); }
      m.bone = 'head'; m.xf(HO, -30, 1.35, function () {
        m.addBone('jaw', 'head', [0.05, 0, -0.15]); m.tube([[-0.05, 0, 0.05, 0.36], [0.2, 0, 0.05, 0.33]], O); m.tube([[0.2, 0, 0.06, 0.28], [0.6, 0, 0.03, 0.19], [0.95, 0, 0.05, 0.17]], O, '#ff8a20', { k: 0.07 }); m.tube([[-0.02, 0, -0.2, 0.22], [0.35, 0, -0.4, 0.15], [0.78, 0, -0.5, 0.11]], D, null, { bones: ['head', 'jaw', 'jaw'], k: 0.04 });
        m.ball([0.28, 0, -0.16], 0.2, '#5a0a10', { spec: 0.5 }); m.ball([0.45, 0, -0.27], 0.1, '#ff5a4a', { sq: [2.6, 1, 0.45], bone: 'jaw', spec: 0.9 });
        teeth(m, lin(0.42, 1.02, 6), function () { return -0.09; }, function (x) { return 0.17 - (x - 0.4) * 0.1; }, -1, 0.14, 'head'); teeth(m, lin(0.4, 0.8, 4), function (x) { return -0.33 - (x - 0.4) * 0.22; }, function (x) { return 0.13 - (x - 0.4) * 0.1; }, 1, 0.12, 'jaw');
        [-1, 1].forEach(function (s) {
          m.tube([[0.42, s * 0.2, 0.27, 0.06], [0.12, s * 0.28, 0.35, 0.075]], D, null, { k: 0.05 }); m.tube([0.98, s * 0.1, 0.16, 0.08], '#ff8a20', null, { k: 0.05 }); m.ball([1.08, s * 0.11, 0.18], 0.035, '#3a0806', { k: 8 }); m.eye([0.31, s * 0.25, 0.16], 0.125, [0.75, s * 0.55, 0.02], '#ffe21a', D, { slit: true, angry: 0.55, cut: 0.5, brow: D });
          m.horn([[-0.05, s * 0.2, 0.3, 0.12], [-0.35, s * 0.33, 0.55, 0.09], [-0.75, s * 0.4, 0.62, 0.055], [-1.05, s * 0.42, 0.86, 0.005]], '#e8b050', '#fffbe0', { n: 11, sides: 9, emi: [0, 0.15], spec: 0.8 });
          lin(-75, 60, 7).forEach(function (a) { var e = a * PI / 180, d = norm([-0.75, s * 0.8 * cos(e), sin(e) * 0.95]), p = [-0.12, s * 0.27 * cos(e), 0.02 + 0.28 * sin(e)]; m.horn([p.concat(0.08), add(p, d, 0.28).concat(0.06), add(p, d, 0.55).concat(0.004)], '#ff7a08', '#ffd21e', { flat: 0.6, n: 5, emi: [0, 0.3] }); }); }); });
      m.skin(0.072, function (P, N, C) { return mix(C, hex(D), clamp(N[2], 0, 1) * 0.35); }, 2, 0.55, 0);
    },
    trex: function (m) {
      var Rd = '#d01220', D = '#6a0a1c', L = '#ffd0d2', HO = [1.45, 0, 3.75], body = [[-0.75, 0, 1.95, 0.66], [-0.1, 0, 2.15, 0.76], [0.5, 0, 2.6, 0.66], [0.85, 0, 3.15, 0.5], [1.05, 0, 3.55, 0.46]], tail = [[-0.8, 0, 1.95, 0.62], [-1.6, 0, 1.6, 0.45], [-2.4, -0.15, 1.35, 0.3], [-3.0, -0.3, 1.65, 0.19], [-3.3, -0.3, 2.2, 0.06]];
      m.addBone('body', null, [-0.4, 0, 1.9]); m.addBone('neck', 'body', [0.6, 0, 2.75]); m.addBone('head', 'neck', [1.05, 0, 3.5]); m.addBone('t1', 'body', tail[0]); m.addBone('t2', 't1', tail[1]); m.addBone('t3', 't2', tail[2]);
      m.tube(body, Rd, null, { bones: ['body', 'body', 'body', 'neck', 'head'] }); m.tube(tail, Rd, D, { bones: ['t1', 't1', 't2', 't3', 't3'] });
      [[-1, -0.3, 'n'], [1, 0.32, 'f']].forEach(function (q) { var s = q[0], dx = q[1], a = q[2] + 'A';
        leg(m, [[-0.4, s * 0.42, 1.75, 0.66], [dx, s * 0.6, 1.15, 0.4], [-0.42 + dx, s * 0.62, 0.62, 0.22], [-0.2 + dx, s * 0.62, 0.24, 0.27]], Rd, D, { b: q[2] + 'B', tr: 0.17, clen: 0.24, claw: '#ffe6ea' });
        m.addBone(a, 'body', [0.72, s * 0.5, 2.5]); m.tube([[0.72, s * 0.5, 2.5, 0.2], [0.85, s * 0.68, 2.12, 0.13], [1.12, s * 0.68, 2.1, 0.1]], Rd, D, { bone: a, k: 0.08 }); [-1, 1].forEach(function (g) { m.horn([[1.16, s * 0.68 + g * 0.06, 2.1, 0.05], [1.3, s * 0.68 + g * 0.08, 2.06, 0.04], [1.38, s * 0.68 + g * 0.08, 1.94, 0.004]], '#ffe6ea', null, { bone: a, n: 5, spec: 0.9 }); }); });
      m.bone = 'head'; m.xf(HO, -30, 1.33, function () {
        m.addBone('jaw', 'head', [-0.02, 0, -0.2]); m.tube([[-0.15, 0, 0.08, 0.5], [0.1, 0, 0.1, 0.47]], Rd); m.tube([[0.15, 0, 0.12, 0.4], [0.65, 0, 0.08, 0.3], [1.05, 0, 0.07, 0.26]], Rd, '#e0263c', { k: 0.07 }); m.tube([[-0.06, 0, -0.3, 0.32], [0.35, 0, -0.57, 0.23], [0.85, 0, -0.7, 0.18]], D, '#8c1028', { bones: ['head', 'jaw', 'jaw'], k: 0.04 });
        m.ball([0.28, 0, -0.24], 0.3, '#3a0614', { spec: 0.5 }); m.ball([0.5, 0, -0.38], 0.13, '#ff6a7a', { sq: [2.7, 1.1, 0.45], bone: 'jaw', spec: 0.9 });
        teeth(m, lin(0.45, 1.18, 7), function () { return -0.15; }, function (x) { return 0.27 - (x - 0.4) * 0.14; }, -1, 0.17, 'head'); teeth(m, lin(0.42, 0.9, 5), function (x) { return -0.46 - (x - 0.4) * 0.22; }, function (x) { return 0.21 - (x - 0.4) * 0.12; }, 1, 0.14, 'jaw');
        [-1, 1].forEach(function (s) {
          m.tube([[0.52, s * 0.25, 0.37, 0.07], [0.14, s * 0.35, 0.46, 0.1]], D, null, { k: 0.05 }); m.tube([1.12, s * 0.13, 0.2, 0.08], '#e0263c', null, { k: 0.05 }); m.ball([1.235, s * 0.15, 0.2], 0.04, '#2a0410', { k: 8 }); m.eye([0.39, s * 0.325, 0.24], 0.135, [0.75, s * 0.55, 0.02], '#7fe6ff', D, { slit: true, angry: 0.55, cut: 0.5, brow: D });
          [[0, 0.34], [1, 0.26], [2, 0.2]].forEach(function (q) { m.crystal([0.12 - q[0] * 0.2, s * (0.36 + 0.04 * q[0]), 0.5 - q[0] * 0.1], [-0.5, s * 0.55, 0.9 - q[0] * 0.3], q[1] * 1.25, 0.1, '#d0485e', '#ffc2cc'); }); });
        [[0.75, 0.2], [0.55, 0.28], [-0.1, 0.5], [-0.35, 0.5]].forEach(function (q) { m.crystal([q[0], 0, q[0] > 0.3 ? 0.33 : 0.5], [-0.35, 0, 1], q[1], 0.1, '#d0485e', '#ffc2cc'); }); });
      [[body, 8, 0.95], [tail, 8, 0.55]].forEach(function (r) { spikes(r[0], r[1], r[2], 0.7, function (p, u, t, l) { var g = t[0] < 0 ? 0.45 : -0.45, d = add(u, t, g); m.crystal(p, d, l * 1.1, 0.18 * l / r[2] + 0.02, '#c93a52', '#ffc2cc', { bone: 'auto' }); [-1, 1].forEach(function (s) { m.crystal(add(p, [-0.06, s * 0.22, -0.08], 1), add(d, [0, s * 0.75, 0], 1), l * 0.62, 0.12 * l / r[2] + 0.02, '#b02038', '#ff8a98', { bone: 'auto' }); }); }); });
      m.skin(0.078, function (P, N, C) {
        var k = abs(P[1]) < 0.5 && P[2] < 3.4 ? clamp(-N[2] * 0.9 + N[0] * 0.35, 0, 0.8) * clamp((P[2] - 1) * 2, 0, 1) : 0; C = mix(C, hex(L), k);
        return mix(C, hex('#4a0620'), clamp(sin(P[0] * 7 + P[2] * 2.5 + sin(P[2] * 4)) * 3 - 1.6, 0, 1) * clamp(N[2] + 0.45, 0, 1) * 0.7); }, 2, 0.7, 0);
    }
  };

  /* ---------- the five arenas. one unit here = 100 in the world ---------- */
  function both(fn) { fn(-1); fn(1); }
  var GLOW = {}, PROPS = {
    volcano: function (m) {
      GLOW.volcano = [];
      function spire(x, y, h, r) { m.horn([[x, y, -0.2, r], [x + R(-0.2, 0.2), y, h * 0.5, r * 0.62], [x + R(-0.4, 0.4), y, h, r * 0.1]], '#3d1720', '#70303a', { sides: 6, n: 5, spec: 0.1, cap: true }); }
      both(function (s) { m.rock([s * 7.6, 4, 0.5], 1.6, '#6e3038', '#2b1016', [1.2, 1, 0.9]); m.rock([s * 9.6, 3.4, 1.1], 2.3, '#7a343a', '#2b1016', [1, 1, 1.1]); m.rock([s * 5.6, 8.5, 0.3], 1.1, '#6e3038', '#2b1016'); m.rock([s * 10.5, 10, 1.5], 3.2, '#642a34', '#260e14', [1.1, 1, 1.3]); m.rock([s * 5.4, 2.2, 0.1], 0.5, '#6e3038', '#2b1016');
        spire(s * 7, 9, 3.8, 0.9); spire(s * 8.6, 7, 5.6, 1.1); spire(s * 12, 6, 7, 1.5); spire(s * 13, 15, 8, 1.9); spire(s * 4.2, 16, 2.6, 0.9);
        [[6.6, 5.4, 1.0], [3.4, 12, 1.2], [9, 13, 1.7]].forEach(function (q) { m.ball([s * q[0], q[1], 0.02], q[2], '#ff7a18', { sq: [1, 0.8, 0.03], emi: 0.95, k: 18 }); m.ball([s * q[0], q[1], 0.045], q[2] * 0.7, '#ffd060', { sq: [1, 0.8, 0.03], emi: 1, k: 18 }); GLOW.volcano.push([s * q[0], q[1], 0.5, q[2] * 2.6, '#ff5a10', 0.6]); });
        for (var i = 0; i < 7; i++) m.rock([s * R(4, 9), R(2.5, 14), 0.05], R(0.15, 0.4), '#7a343a', '#2b1016'); });
    },
    snow: function (m) {
      function pine(x, y, s) { m.horn([[x, y, 0, 0.22 * s], [x, y, 1.2 * s, 0.2 * s]], '#5a3a2c', null, { n: 2, sides: 7 }); for (var i = 0; i < 5; i++) { var z = (0.8 + i * 0.85) * s, r = (1.55 - i * 0.27) * s; m.horn([[x, y, z, r * 0.94], [x, y, z + 0.1 * s, r], [x, y, z + 1.35 * s, r * 0.12]], '#2f6e78', '#4d93a0', { sides: 11, n: 3, spec: 0.05 }); m.horn([[x, y, z + 0.17 * s, r * 0.95], [x, y, z + 0.55 * s, r * 0.72], [x, y, z + 1.45 * s, 0.02]], '#e3f1ff', '#ffffff', { sides: 11, n: 4, spec: 0.1 }); } }
      both(function (s) { pine(s * 8, 4, 1.15); pine(s * 10.5, 7, 1.7); pine(s * 6.4, 9, 1.05); pine(s * 13, 12, 2.1); pine(s * 8.6, 14, 1.4); pine(s * 4.6, 17, 1); pine(s * 12, 20, 1.8); pine(s * 15, 5, 1.9);
        for (var i = 0; i < 4; i++) m.crystal([s * (5.7 + i * 0.35), 3.4 + (i % 2) * 0.4, 0], [s * (i - 1.5) * 0.25, 0, 1], R(0.7, 1.4), 0.24, '#3a8fe0', '#bff0ff', { emi: [0.1, 0.35] }); for (i = 0; i < 3; i++) m.crystal([s * (3.3 + i * 0.4), 11, 0], [s * (i - 1) * 0.3, 0, 1], R(0.8, 1.5), 0.25, '#3a8fe0', '#bff0ff', { emi: [0.1, 0.35] });
        m.ball([s * 7.2, 6, -0.3], 1.6, '#f2f8ff', { sq: [1.6, 1, 0.5], k: 18, spec: 0.1 }); m.ball([s * 11, 4.4, -0.3], 2, '#eaf4ff', { sq: [1.4, 1, 0.6], k: 18, spec: 0.1 }); m.ball([s * 4.6, 13, -0.3], 1.5, '#eaf4ff', { sq: [2, 1, 0.5], k: 18, spec: 0.1 }); });
    },
    light: function (m) {
      function col(x, y, h) { m.box([x, y, 0], [0.95, 0.95, 0.35], '#e9e8f2', { spec: 0.4 }); m.horn([[x, y, 0.35, 0.82], [x, y, 0.75, 0.78]], '#f0b53c', null, { n: 3, sides: 16, spec: 1, emi: [0.1, 0.1] }); m.horn([[x, y, 0.7, 0.66], [x, y, h * 0.5, 0.63], [x, y, h, 0.56]], '#d5d8ec', '#f8f6ff', { n: 4, sides: 18, spec: 0.3 }); for (var i = 0; i < 9; i++) { var a = i / 9 * 2 * PI; m.horn([[x + cos(a) * 0.64, y + sin(a) * 0.64, 0.75, 0.07], [x + cos(a) * 0.55, y + sin(a) * 0.55, h, 0.06]], '#ffffff', null, { n: 2, sides: 5 }); } m.horn([[x, y, h - 0.1, 0.62], [x, y, h + 0.3, 0.9]], '#f0b53c', '#ffd66a', { n: 3, sides: 16, spec: 1, emi: [0.1, 0.15] }); m.box([x, y, h + 0.3], [1, 1, 0.4], '#f4f2fb', { spec: 0.4 }); }
      function arch(x, y, x2, y2, z) { var p = [], i; for (i = 0; i <= 8; i++) { var a = PI * i / 8; p.push([x + (x2 - x) * (1 - cos(a)) / 2, y + (y2 - y) * (1 - cos(a)) / 2, z + sin(a) * 1.5, 0.34]); } m.horn(p, '#e7e6f4', null, { n: 15, sides: 8 }); p = p.map(function (q) { return [q[0], q[1], q[2] - 0.34, 0.1]; }); m.horn(p, '#f0b53c', null, { n: 15, sides: 6, spec: 1, emi: [0.15, 0.15] }); }
      both(function (s) { [[7.6, 4, 6], [7.6, 9, 6], [7.6, 14, 6], [7.6, 19, 6]].forEach(function (q, i, a) { col(s * q[0], q[1], q[2]); if (i) arch(s * a[i - 1][0], a[i - 1][1], s * q[0], q[1], 6.7); });
        m.horn([[s * 5.3, 7, 0, 0.45], [s * 5.3, 7, 0.3, 0.2], [s * 5.3, 7, 1.3, 0.16], [s * 5.3, 7, 1.7, 0.6]], '#e9a92e', '#ffe08a', { n: 10, sides: 12, spec: 1, cap: true }); for (var i = 0; i < 7; i++) m.blade([s * 5.3, 7, 1.6], [R(-0.3, 0.3), 0, 1], [0, -1, 0], R(0.6, 1.2), 0.22, '#ff9a20', '#fff6c0', { emi: [0.9, 1], rows: 4 }); });
      GLOW.light = [[-5.3, 7, 2.1, 1.8, '#ffc860', 0.5], [5.3, 7, 2.1, 1.8, '#ffc860', 0.5]]; for (var i = 0; i < 4; i++) m.box([0, 24 + i * 0.7, i * 0.3], [5.4 - i * 0.5, 3, 0.3], i % 2 ? '#e3e2f0' : '#f6f4ff', { spec: 0.4 });
    },
    sun: function (m) {
      function ob(x, y, s) { m.box([x, y, 0], [0.75 * s, 0.75 * s, 0.35 * s], '#b8703a'); m.box([x, y, 0.35 * s], [0.5 * s, 0.5 * s, 3.3 * s], '#d08a4a', { top: 0.72 }); m.box([x, y, 3.65 * s], [0.38 * s, 0.38 * s, 0.65 * s], '#ffcc3a', { top: 0.01, spec: 1, emi: 0.35 }); m.ball([x, y - 0.46 * s, 2.3 * s], 0.24 * s, '#ffc830', { sq: [1, 0.3, 1], emi: 0.5, spec: 1 }); }
      function mesa(x, y, h, r) { var p = []; for (var i = 0; i <= 7; i++) p.push([x + R(-0.1, 0.1), y, h * i / 7 - 0.1, r * (i % 2 ? 0.82 : 1) * (1 - i * 0.03)]); m.horn(p, '#b55f2a', '#eda35a', { n: 22, sides: 12, cap: true, spec: 0.05 }); }
      function cactus(x, y, s) { var g = '#4f9a4a', h = '#86c860'; m.horn([[x, y, 0, 0.26 * s], [x, y, 1.6 * s, 0.28 * s], [x, y, 2.1 * s, 0.05]], g, h, { n: 8, sides: 9 }); both(function (q) { m.horn([[x, y, 0.8 * s, 0.14 * s], [x + q * 0.6 * s, y, 0.9 * s, 0.17 * s], [x + q * 0.65 * s, y, 1.5 * s, 0.04]], g, h, { n: 8, sides: 8 }); }); }
      both(function (s) { ob(s * 6.6, 4.5, 1); ob(s * 5.2, 11, 0.95); ob(s * 4, 19, 1); mesa(s * 10.4, 5.5, 5.4, 1.9); mesa(s * 12.5, 12, 7.5, 2.6); mesa(s * 8.8, 16, 3.6, 1.8); cactus(s * 8.2, 2.6, 1); cactus(s * 7.4, 9, 1.1); m.ball([s * 8, 7, -0.5], 2.2, '#e9a658', { sq: [1.8, 1, 0.5], k: 18, spec: 0.05 }); for (var i = 0; i < 4; i++) m.rock([s * R(4.5, 9), R(2.4, 12), 0], R(0.15, 0.4), '#e0985a', '#8a4a22'); });
    },
    ice: function (m) {
      GLOW.ice = [];
      function cl(x, y, s, n) { for (var i = 0; i < n; i++) { var a = (i - (n - 1) / 2) / n; m.crystal([x + a * 1.8 * s, y + R(-0.4, 0.4) * s, -0.1], [a * 1.3 + R(-0.1, 0.1), R(-0.3, 0.1), 1], s * (2.6 - abs(a) * 2.4) * R(0.8, 1.15), 0.34 * s, '#7a0a26', '#f0586c', { emi: [0.1, 0.3], sides: 6 }); } GLOW.ice.push([x, y, s, s * 2.4, '#ff2f4a', 0.42]); }
      both(function (s) { cl(s * 7, 4, 1.2, 5); cl(s * 9.8, 5.5, 1.9, 6); cl(s * 5.4, 10, 1, 5); cl(s * 8.5, 13, 1.7, 5); cl(s * 3.6, 18, 1.1, 5); cl(s * 13, 14, 2.6, 5); m.rock([s * 8.4, 3, 0], 0.9, '#6a1c3c', '#260a1a'); m.rock([s * 11.5, 8, 0.6], 2.4, '#5a1634', '#220816');
        [[6.4, 6, 2.6], [8.7, 8, 3.6], [4.2, 13, 2.2], [11, 11, 4], [7, 17, 3], [3, 9, 1.6]].forEach(function (q) { var x = s * q[0]; m.crystal([x, q[1], 10.2], [R(-0.1, 0.1), 0, -1], q[2] + 1.4, 0.4 + q[2] * 0.1, '#5a0e2c', '#e84460', { sides: 6, emi: [0.02, 0.25] }); }); });
    }
  };
  var LOOK = {        // light from the side of the camera, colour of the far air, floor shine
    volcano: { key: [1.05, 0.82, 0.68], sky: [0.66, 0.42, 0.48], gnd: [0.62, 0.26, 0.14], rim: [1, 0.42, 0.14], fog: '#4a1020', mirror: 0 }, snow: { key: [0.92, 0.9, 0.86], sky: [0.6, 0.7, 0.88], gnd: [0.5, 0.58, 0.72], rim: [0.5, 0.8, 1], fog: '#9fb9ea', mirror: 0 },
    light: { key: [0.98, 0.92, 0.8], sky: [0.66, 0.66, 0.74], gnd: [0.56, 0.48, 0.4], rim: [1, 0.85, 0.5], fog: '#f0dfc0', mirror: 0.2 }, sun: { key: [1.06, 0.9, 0.7], sky: [0.56, 0.56, 0.62], gnd: [0.62, 0.42, 0.24], rim: [1, 0.72, 0.35], fog: '#e69a50', mirror: 0 }, ice: { key: [0.98, 0.84, 0.86], sky: [0.66, 0.44, 0.62], gnd: [0.55, 0.18, 0.28], rim: [1, 0.35, 0.5], fog: '#4a0a24', mirror: 0.24 }
  };

  /* ---------- floors, painted here so they also work from a file ---------- */
  function noiseMap(n, oct, sd) {
    seed = sd; var o = new Float32Array(n * n), amp = 0.5, sz = 4;
    for (var k = 0; k < oct; k++, amp *= 0.5, sz *= 2) { var g = []; for (var i = 0; i < sz * sz; i++) g.push(R()); for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var u = x / n * sz, v = y / n * sz, a = u | 0, b = v | 0, fx = u - a, fy = v - b, a1 = (a + 1) % sz, b1 = (b + 1) % sz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); o[y * n + x] += amp * ((g[b * sz + a] * (1 - fx) + g[b * sz + a1] * fx) * (1 - fy) + (g[b1 * sz + a] * (1 - fx) + g[b1 * sz + a1] * fx) * fy); } }
    return o;
  }
  function floorArt(id) {
    var n = 256, N = 1024, c = document.createElement('canvas'), s = document.createElement('canvas'), x = c.getContext('2d'), sx = s.getContext('2d'), im, i, j, k; c.width = c.height = N; s.width = s.height = n; im = sx.createImageData(n, n);
    var pal = { volcano: ['#241014', '#6a3034'], snow: ['#a9c6ec', '#ffffff'], light: ['#c9cbe0', '#fbf6ec'], sun: ['#c8742e', '#ffcf86'], ice: ['#3a0a26', '#a02848'] }[id].map(hex), f = noiseMap(n, 5, 77);
    for (i = 0; i < n * n; i++) { var C = mix(pal[0], pal[1], ss(0.25, 0.72, f[i]) * 0.85 + (i * 7919 % 101) / 101 * 0.1); for (k = 0; k < 3; k++) im.data[i * 4 + k] = C[k] * 255; im.data[i * 4 + 3] = 255; }
    sx.putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, N, N);
    function cracks(cell, passes, skip) {
      var g = Math.ceil(N / cell), P = [], L = []; for (j = 0; j <= g; j++) { P.push([]); for (i = 0; i <= g; i++) P[j].push([(i + R(-0.38, 0.38) + (j % 2) * 0.3) * cell, (j + R(-0.38, 0.38)) * cell]); }
      function line(a, b) { if (R() < skip) return; var q = [a], m = 5; for (var t = 1; t < m; t++) q.push([a[0] + (b[0] - a[0]) * t / m + R(-9, 9), a[1] + (b[1] - a[1]) * t / m + R(-9, 9)]); q.push(b); L.push(q); }
      for (j = 0; j <= g; j++) for (i = 0; i <= g; i++) { if (i < g) line(P[j][i], P[j][i + 1]); if (j < g) line(P[j][i], P[j + 1][i]); }
      x.lineJoin = x.lineCap = 'round'; passes.forEach(function (p) { x.strokeStyle = p[0]; L.forEach(function (q, n) { x.lineWidth = p[1] * (0.6 + n % 5 * 0.2); x.beginPath(); q.forEach(function (r) { x.lineTo(r[0], r[1]); }); x.stroke(); }); });
    }
    if (id === 'volcano') cracks(128, [['rgba(255,60,10,.10)', 44], ['rgba(255,70,10,.20)', 24], ['rgba(20,4,6,.8)', 14], ['#ff5a12', 7], ['#ffd678', 2.6]], 0.3);
    if (id === 'ice') cracks(146, [['rgba(255,90,120,.10)', 20], ['rgba(255,120,150,.55)', 3.4], ['rgba(255,225,232,.85)', 1.2]], 0.3);
    if (id === 'snow') { x.globalAlpha = 0.35; for (i = 0; i < 70; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#8fb4e6'; x.beginPath(); x.ellipse(R(0, N), R(0, N), R(20, 90), R(5, 16), R(-0.3, 0.3), 0, 7); x.fill(); } x.globalAlpha = 1; }
    if (id === 'sun') { for (i = 0; i < 64; i++) { x.strokeStyle = i % 2 ? 'rgba(140,66,20,.22)' : 'rgba(255,232,170,.3)'; x.lineWidth = 5; x.beginPath(); for (j = 0; j <= 32; j++) x.lineTo(j * 32, i * 16 + sin(j * 0.55 + i * 0.25) * 9 + sin(j * 0.21 + i) * 7); x.stroke(); } }
    if (id === 'light') {
      var T = 64; for (j = 0; j < 16; j++) for (i = 0; i < 16; i++) { x.fillStyle = (i + j) % 2 ? 'rgba(126,146,200,.5)' : 'rgba(255,255,255,.4)'; x.fillRect(i * T, j * T, T, T); x.strokeStyle = 'rgba(110,104,140,.45)'; x.lineWidth = 2; x.strokeRect(i * T, j * T, T, T); }
      x.strokeStyle = '#dc9a2a'; x.fillStyle = '#e8ac3c'; [[400, 16], [366, 6], [120, 10]].forEach(function (q) { x.lineWidth = q[1]; x.beginPath(); x.arc(512, 512, q[0], 0, 7); x.stroke(); }); for (i = 0; i < 16; i++) { var a = i * PI / 8, l = i % 2 ? 250 : 340; x.beginPath(); x.moveTo(512 + cos(a - 0.07) * 150, 512 + sin(a - 0.07) * 150); x.lineTo(512 + cos(a) * l, 512 + sin(a) * l); x.lineTo(512 + cos(a + 0.07) * 150, 512 + sin(a + 0.07) * 150); x.fill(); }
    }
    return c;
  }

  /* ---------- WebGL ---------- */
  var gl, cvs, bg, box, prog = {}, models = {}, arenas = {}, unit = {}, res = 1, slow = 0, frames = 0, prev = 0, costs = [], hold = 3, rose = false, cam = { z: 1, c: 0, ex: 0 }, clock = 0, size = null, VP = new Float32Array(16), L = norm([-0.42, 0.85, 0.5]);
  var VS = 'attribute vec3 aP;attribute vec4 aN,aC,aB;uniform vec4 uB[72];uniform mat4 uM,uV;uniform vec4 uS;varying vec3 vN,vW,vQ;varying vec4 vC;varying vec2 vK;' +
    'vec3 bn(float f,vec4 p){int i=int(f+.5)*3;return vec3(dot(uB[i],p),dot(uB[i+1],p),dot(uB[i+2],p));}' +
    'void main(){float w=aB.z/255.;vec4 p=vec4(aP,1.),n=vec4(aN.xyz,0.);vec3 q=mix(bn(aB.y,p),bn(aB.x,p),w);vec3 m=mix(bn(aB.y,n),bn(aB.x,n),w);vec4 W=uM*vec4(q,1.);if(uS.w>0.){W.xyz-=uS.xyz*(max(W.y,0.)/uS.y);W.y=1.;}vN=mat3(uM[0].xyz,uM[1].xyz,uM[2].xyz)*m;vW=W.xyz;vQ=aP;vC=aC;vK=vec2(aN.w,aB.w);gl_Position=uV*W;}';
  var HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var FS = HEAD + 'varying vec3 vN,vW,vQ;varying vec4 vC;varying vec2 vK;uniform vec3 uL,uE,uKey,uSky,uGnd,uRim,uFog;uniform vec4 uTint;uniform vec2 uA;uniform mat3 uR;' +
    'vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}' +
    'float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y),f.z);}' +
    'void main(){vec3 N=normalize(vN),V=normalize(uE-vW),c=vC.rgb;float s=vK.x,k=floor(vK.y+.5),thin=0.;' +
    'if(k==1.)c*=.93+.14*ns(vQ*vec3(7.,17.,13.));' +
    'else if(k==2.){vec3 p=vQ*7.5,b=floor(p-.5),d=vec3(0);float m=9.;for(int i=0;i<8;i++){float f=float(i);vec3 o=b+vec3(mod(f,2.),mod(floor(f/2.),2.),floor(f/4.)),q=p-(o+.2+.6*h3(o+50.));float e=dot(q,q);if(e<m){m=e;d=q;}}c*=1.1-.5*m;N=normalize(N+normalize(uR*d+1e-4)*min(.42,m*.75));}' +
    'else if(k>=3.){if(dot(N,V)<0.)N=-N;if(k==3.)thin=.25;}' +
    'float nl=dot(N,uL),d=max(0.,(nl+.3)/1.3),f=pow(1.-max(dot(N,V),0.),3.);vec3 a=mix(uGnd,uSky,N.y*.5+.5);' +
    'vec3 o=c*(a*.72+uKey*d*.78+thin*uKey*max(0.,-nl))+uRim*f*(.35+.3*N.y)*(.35+c*.65);vec3 H=normalize(uL+V);float g=max(dot(N,H),0.);o+=uKey*s*(pow(g,48.)*.6+pow(g,10.)*.09);if(k==4.)o+=c*f*.5;' +
    'o=mix(o,c*1.15,vC.a);o=mix(o,uTint.rgb*(.55+.6*d+f),uTint.a);float z=length(uE-vW);o=mix(o,uFog,uA.y*smoothstep(1700.,4600.,z));gl_FragColor=vec4(o*uA.x,uA.x);}';
  var FF = HEAD + 'varying vec3 vW;uniform vec4 uC;void main(){gl_FragColor=vec4(uC.rgb*uC.a,uC.a);}';
  var FG = HEAD + 'varying vec3 vN,vW;uniform vec3 uE,uL;uniform vec4 uC;void main(){vec3 N=normalize(vN),V=normalize(uE-vW);if(dot(N,V)<0.)N=-N;float f=pow(1.-max(dot(N,V),0.),2.2),g=pow(max(dot(N,normalize(uL+V)),0.),60.);float a=uC.a*(.16+.84*f);gl_FragColor=vec4(uC.rgb*a+vec3(g*uC.a),a);}';
  var VF = 'attribute vec3 aP;uniform mat4 uV;varying vec3 vW;void main(){vW=aP;gl_Position=uV*vec4(aP,1.);}';
  var FFL = HEAD + 'varying vec3 vW;uniform sampler2D uT;uniform vec3 uE,uKey,uFog;uniform vec4 uP[2];uniform float uGl;void main(){vec3 c=texture2D(uT,vW.xz/2048.+.5).rgb;float s=1.;for(int i=0;i<2;i++){vec2 d=(vW.xz-uP[i].xy)/vec2(uP[i].z,uP[i].z*.5);s*=1.-uP[i].w*exp(-dot(d,d)*2.2);}' +
    'float hot=uGl*smoothstep(.35,.9,c.r-c.b);c*=mix(s,1.,hot*.7)*(1.+hot*.25);c+=uKey*.10*exp(-dot(vW.xz,vW.xz)/9e5);float z=-vW.z;c=mix(c,uFog,.5*smoothstep(600.,3000.,z));float a=1.-smoothstep(1700.,4300.,z);gl_FragColor=vec4(c*a,a);}';
  var VG = 'attribute vec2 aQ;uniform mat4 uV;uniform vec4 uO;varying vec2 v;void main(){v=aQ;gl_Position=uV*vec4(uO.xyz+vec3(aQ*uO.w,0.),1.);}', FGW = HEAD + 'varying vec2 v;uniform vec4 uC;void main(){float d=max(0.,1.-length(v));gl_FragColor=vec4(uC.rgb*uC.a*d*d,0.);}';

  function program(vs, fs) {
    var p = gl.createProgram(), o = { p: p, a: {}, u: {} };
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    ['aP', 'aN', 'aC', 'aB'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (var i = 0; i < n; i++) { var q = gl.getActiveUniform(p, i).name; o.u[q.replace('[0]', '')] = gl.getUniformLocation(p, q); } return o;
  }
  function upload(m) { var d = m.pack(); d.vb = gl.createBuffer(); d.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, d.vb); gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, d.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, gl.STATIC_DRAW); d.v = d.i = null; return d; }
  function draw(d) {
    gl.bindBuffer(gl.ARRAY_BUFFER, d.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, d.ib); for (var i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 24, 20); gl.drawElements(gl.TRIANGLES, d.n, d.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
  }
  function simple(vb, size) { gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); for (var i = 1; i < 4; i++) gl.disableVertexAttribArray(i); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function buf(a) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b; }

  function model(id) {
    if (models[id]) return models[id]; seed = 4242; var m = new Build(); MAKE[id](m); var d = upload(m), x0 = 99, x1 = -99, top = 0, c = cos(YAW), s = sin(YAW);
    for (var i = 0; i < m.p.length; i += 3) { var x = m.p[i] * c + m.p[i + 1] * s; if (x < x0) x0 = x; if (x > x1) x1 = x; if (m.p[i + 2] > top) top = m.p[i + 2]; }
    d.s = 350 / (max(x1 - x0, top) * 0.94); d.cx = (x0 + x1) / 2 / c; d.bones = m.bones; d.names = m.names; d.mat = new Float32Array(m.bones.length * 12); d.h = top * d.s; return models[id] = d;
  }
  function arena(id) {
    if (arenas[id]) return arenas[id]; seed = 99; var m = new Build(); PROPS[id](m); var d = upload(m), t = d.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, floorArt(id)); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    var e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, min(8, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return arenas[id] = d;
  }
  function setup() {
    gl.getExtension('OES_element_index_uint'); models = {}; arenas = {}; prog = { main: program(VS, FS), flat: program(VS, FF), glass: program(VS, FG), floor: program(VF, FFL), glow: program(VG.replace('aQ;', 'aP;').replace(/aQ/g, 'aP'), FGW) };
    unit.floor = buf([-6000, 0, 1100, 6000, 0, 1100, -6000, 0, -4400, 6000, 0, -4400]); unit.quad = buf([-1, -1, 1, -1, -1, 1, 1, 1]);
    var m = new Build(); m.ball([0, 0, 0], 1, '#fff', { k: 30 }); unit.ball = upload(m); seed = 7; m = new Build();
    [[0, 0, 1, 0.62], [-0.3, -0.2, 0.82, 0.42], [0.32, -0.18, 0.86, 0.44], [0.1, 0.25, 0.9, 0.42], [-0.45, 0.05, 0.6, 0.34], [0.48, 0.05, 0.58, 0.34]].forEach(function (q) { m.crystal([q[0], q[1] * 0.6, 0], [q[0] * 0.25, q[1] * 0.2, 1], q[2], q[3] * 0.62, '#bfe9ff', '#ffffff', { sides: 6 }); }); unit.ice = upload(m);
    D3.ok = true;
  }
  D3.init = function (canvas) {
    try {
      cvs = document.createElement('canvas'); gl = cvs.getContext('webgl', { alpha: true, antialias: true, stencil: true, depth: true, premultipliedAlpha: true }); if (!gl || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 96) { gl = null; return; }
      box = document.createElement('div'); box.id = 'three'; box.append(cvs); canvas.parentNode.insertBefore(box, canvas);
      cvs.addEventListener('webglcontextlost', function (e) { e.preventDefault(); D3.ok = false; }); cvs.addEventListener('webglcontextrestored', function () { try { setup(); } catch (x) { D3.ok = false; } });
      setup();
    } catch (e) { D3.ok = false; if (box) box.remove(); D3.error = String(e); }
  };
  // builds the meshes a little at a time while the menu is open
  D3.warm = function () { var q = AB.IDS.slice(), first = AB.save.animal; q.sort(function (a, b) { return (b === first) - (a === first); }); (function next() { if (!D3.ok || !q.length) return; setTimeout(function () { try { if (D3.ok) model(q.shift()); } catch (e) { D3.ok = false; D3.error = String(e); } next(); }, 120); })(); };
  D3.ready = function (b) { var on = D3.ok; if (on) try { model(b.p.id); model(b.e.id); arena(b.map); } catch (e) { on = D3.ok = false; D3.error = String(e); } if (box) box.style.display = on ? '' : 'none'; return on; };

  /* ---------- movement ---------- */
  function look(f) { return f.view3 || (f.view3 = { dir: f.face, walk: 0, t: f.face > 0 ? 0 : 1.7, n: 0, was: 0, sh: 0, go: 0, air: 0, win: 0 }); }
  function near(v, to, k) { return v + (to - v) * min(1, k); }
  D3.reset = function () { cam.z = 1; cam.c = 0; };
  D3.tick = function (dt, b) {
    clock += dt; var d = abs(b.p.x - b.e.x), air = max(b.p.y, b.e.y), want = calm ? 1 : 1 + (size && size.w < size.h ? 0.26 : 0.13) * clamp(1 - (d - 260) / 380, 0, 1) * clamp(1 - air / 90, 0, 1);
    // both animals stay whole on the screen, also next to a wall: the view slides, and steps back a little when they are far apart
    cam.l = min(b.p.x - REACH * b.p.a.size, b.e.x - REACH * b.e.a.size); cam.r = max(b.p.x + REACH * b.p.a.size, b.e.x + REACH * b.e.a.size); if (size) want = min(want, max(0.84, size.half * 2 / (cam.r - cam.l)));
    cam.z = near(cam.z, want, 3.5 * dt); var md = (b.p.x + b.e.x) / 2; cam.m = near(cam.m === undefined ? md : cam.m, md, 4 * dt); cam.ex = calm ? 0 : cam.m * 0.5 + sin(clock * 0.35) * 110;
    [b.p, b.e].forEach(function (f) {
      var v = look(f), fz = f.frozen > 0; if (!fz) v.t += dt * (f.blind > 0 ? 0.6 : 1); v.dir = clamp(v.dir + (f.face > v.dir ? 1 : -1) * min(9 * dt, abs(f.face - v.dir)), -1, 1);
      if (f.moving && f.y <= 0 && !fz) v.walk += dt * (6.5 + f.a.speed / 75); v.go = near(v.go, f.moving && f.y <= 0 && !f.down ? 1 : 0, 12 * dt); v.air = near(v.air, f.y > 0 ? 1 : 0, 14 * dt); v.sh = near(v.sh, f.shielding ? 1 : 0, 16 * dt);
      if (f.atkT > 0 && !v.was) v.n++; v.was = f.atkT > 0; if (b.over && !f.down && !fz) v.win = near(v.win, 1, 4 * dt);
    });
  };
  function rot(o, y, z, x) {     // pitch (nose down), yaw, roll
    var a = cos(y), b = sin(y), c = cos(z), d = sin(z), e = cos(x), f = sin(x); // Rz * Ry * Rx
    o[0] = c * a; o[1] = c * b * f - d * e; o[2] = c * b * e + d * f; o[3] = d * a; o[4] = d * b * f + c * e; o[5] = d * b * e - c * f; o[6] = -b; o[7] = a * f; o[8] = a * e; return o;
  }
  var tmp = new Float32Array(9);
  function pose(M, f, v) {
    var P = {}, id = f.id, t = v.t, q, two = id === 'phoenix' || id === 'trex', wings = id === 'phoenix' || id === 'dragon', B = { x: 0, z: 0, s: 1 };
    function add(n, p, y, r) { var o = P[n] || (P[n] = [0, 0, 0]); o[0] += p; o[1] += y || 0; o[2] += r || 0; }
    function flap(a, back, b2) { add('nW1', 0, back || 0, -a); add('fW1', 0, -(back || 0), a); add('nW2', 0, 0, -(b2 === undefined ? a * 0.6 : b2)); add('fW2', 0, 0, b2 === undefined ? a * 0.6 : b2); }
    function legs(a, b) { ['nF', 'fF', 'nB', 'fB'].forEach(function (l) { add(l + '1', a); add(l + '2', b); }); }
    function body(p) { add('body', p); add('nB1', -p); add('fB1', -p); if (id === 'trex') add('t1', -p * 0.6); }
    if (f.down) {
      q = f.fall || 0; q = q * q; add('body', 0, 0, -1.42 * q); B.z = (id === 'trex' ? 0.72 : 0.6) * q; B.y = -1.1 * q; add('neck', 0.15 * q, 0, 0); add('head', 0.2 * q); add('nF1', -0.5 * q); add('fF1', -0.2 * q); add('nB1', 0.3 * q); add('t1', 0.1 * q); if (wings) { flap(-0.5 * q, 0.5 * q, -0.7 * q); } return fin();
    }
    // breathing, tail and ears are always a little alive
    B.s = 1 + 0.012 * sin(t * 3); add('neck', 0.035 * sin(t * 3 + 0.6)); add('head', 0.03 * sin(t * 2.1), 0.07 * sin(t * 0.9)); add('t1', 0.05 * sin(t * 2), 0.16 * sin(t * 2.3)); add('t2', 0.05 * sin(t * 2 + 1), 0.16 * sin(t * 2.3 - 0.8)); add('t3', 0.07 * sin(t * 2.4), 0.18 * sin(t * 2.3 - 1.6)); if (wings) flap(0.1 * sin(t * 2.6) - (id === 'phoenix' ? 0.12 : 0), 0); add('nA', 0.15 * sin(t * 3)); add('fA', -0.15 * sin(t * 3)); add('jaw', 0.05 + 0.04 * sin(t * 3));
    if (v.go > 0.01) {
      var g = v.go, w = v.walk, a = two ? 0.62 : 0.52;
      [['nF', 0], ['fF', PI], ['nB', two ? 0 : PI * 0.9], ['fB', two ? PI : PI * 1.9]].forEach(function (l) { add(l[0] + '1', -a * g * sin(w + l[1])); add(l[0] + '2', g * (0.12 + 0.75 * max(0, cos(w + l[1])))); });
      B.z += g * 0.09 * abs(sin(w)); body(0.05 * g + 0.035 * g * sin(w * 2)); add('neck', 0.07 * g * sin(w * 2 + 1)); add('body', 0, 0, two ? 0.06 * g * sin(w) : 0.02 * g * sin(w)); add('t1', 0, 0.15 * g * sin(w)); if (id === 'phoenix') flap(-0.15 * g, 0.25 * g);
    }
    if (v.air > 0.01) { var u = v.air, up = clamp(f.vy / 1080, -1, 1); add('body', -0.28 * up * u); add('nF1', (-0.75 * up - 0.15) * u); add('fF1', (-0.95 * up - 0.15) * u); add('nF2', 0.8 * u * max(0, up)); add('fF2', 0.8 * u * max(0, up)); add('nB1', (0.55 * up) * u); add('fB1', (0.75 * up) * u); add('nB2', 0.5 * u); add('fB2', 0.5 * u); add('t1', 0.3 * up * u); if (wings) flap((0.25 - 0.55 * sin(t * 17)) * u); }
    if (v.sh > 0.01) { q = v.sh; B.z -= 0.2 * q; legs(-0.42 * q, 0.72 * q); add('neck', 0.28 * q); add('head', 0.1 * q); if (wings) flap(-0.15 * q, -0.75 * q, 0.1 * q); add('nA', -0.6 * q); add('fA', -0.6 * q); }
    if (f.atkT > 0) {
      var ph = f.atkT / AB.ATK_END, w0 = ph < 0.3 ? ph / 0.3 : max(0, 1 - (ph - 0.3) / 0.14), hit = ph < 0.3 ? 0 : sin((ph - 0.3) / 0.7 * PI), odd = v.n % 2;
      B.x += (-0.3 * w0 + 1.15 * hit);
      if (id === 'trex') { body(-0.14 * w0 + 0.22 * hit); add('neck', -0.35 * w0 + 0.42 * hit); add('head', -0.25 * w0 + 0.1 * hit, 0.25 * hit); add('jaw', 0.55 * w0 + (ph < 0.5 ? 0.3 : 0.05) * hit); add('nB1', -0.35 * hit); add('fB1', 0.3 * hit); add('nA', -0.9 * hit); add('fA', -0.9 * hit); }
      else if (id === 'phoenix') { B.z += 0.45 * (w0 * 0.6 + hit); body(-0.35 * w0 - 0.1 * hit); flap(0.35 * w0 - 0.3 * hit, 0.45 * w0 - 1.05 * hit, 0.2 * w0 - 0.35 * hit); add((odd ? 'n' : 'f') + 'B1', -1.15 * hit); add((odd ? 'f' : 'n') + 'B1', -0.5 * hit); add('neck', -0.2 * w0 + 0.35 * hit); add('jaw', 0.4 * hit); }
      else { var s1 = odd ? 'n' : 'f', s2 = odd ? 'f' : 'n'; B.z += 0.25 * w0 + 0.12 * hit; body(-0.42 * w0 - 0.05 * hit); add(s1 + 'F1', -1.55 * w0 - 0.95 * hit); add(s1 + 'F2', 0.75 * w0 - 0.15 * hit); add(s2 + 'F1', -0.35 * w0 + 0.25 * hit); add('neck', -0.1 * w0 + 0.3 * hit); add('jaw', 0.35 * (w0 + hit)); add('body', 0, (odd ? 1 : -1) * 0.14 * (w0 - hit)); add('t1', 0.25 * w0, 0.3 * hit); if (wings) flap(0.35 * w0 - 0.25 * hit, 0.3 * hit); }
    }
    if (f.spT > 0) {
      var sp = f.spT / AB.SP_END, c = sp < 0.5 ? ss(0, 0.4, sp) : 1 - ss(0.49, 0.53, sp), r = sp < 0.5 ? 0 : ss(0.49, 0.54, sp) * (1 - ss(0.85, 1, sp));
      B.x += sin(t * 60) * 0.03 * c; B.z -= 0.16 * c; legs(-0.35 * c, 0.6 * c); add('neck', -0.5 * c + 0.38 * r); add('head', -0.2 * c + 0.05 * r); add('jaw', 0.2 * c + 0.6 * r);
      if (id === 'phoenix') { B.z += 0.75 * r; flap(-0.55 * c + (0.4 + 0.3 * sin(t * 24)) * r, 0.2 * c); add('neck', -0.45 * r); body(-0.15 * r); }
      else if (id === 'dragon') { flap(0.35 * c + 0.1 * r, -0.2 * r); body(-0.12 * c + 0.06 * r); add('neck', -0.2 * r); add('head', -0.12 * r); B.x += 0.4 * r; }
      else if (id === 'fox') { body(-0.25 * r); add('t1', 0.1 * r, 0.7 * sin(t * 22) * r); add('t2', 0, 0.5 * sin(t * 22 - 0.8) * r); B.z += 0.25 * r; }
      else if (id === 'lion') { body(-0.3 * c - 0.12 * r); add('head', 0, 0.12 * sin(t * 40) * r); P.grow = 1 + 0.16 * r; B.x += 0.35 * r; }
      else { B.x += 1.0 * r; body(0.18 * r); add('jaw', f.spT > 0.12 && sp < 0.5 ? 0.6 : -0.75 * r); add('neck', f.spT > 0.12 && sp < 0.5 ? 0.45 : 0); add('nB1', -0.5 * r); }
    }
    if (f.hurtT > 0) { q = f.hurtT / 0.25; B.x -= 0.3 * q; body(-0.2 * q); add('neck', -0.35 * q, 0.25 * q); add('head', -0.2 * q); add('jaw', 0.3 * q); if (wings) flap(0.3 * q); }
    if (v.win > 0.01) { q = v.win; var hop = abs(sin(t * 5)); B.z += 0.32 * hop * q; body(-0.16 * q); add('neck', -0.28 * q); add('jaw', 0.4 * q * hop); legs(-0.15 * q * hop, 0.25 * q * hop); if (wings) flap((0.15 + 0.4 * sin(t * 10)) * q); add('t1', 0, 0.35 * sin(t * 10) * q); }
    if (f.blind > 0 && f.frozen <= 0) { add('head', 0.15, 0.4 * sin(t * 6)); add('neck', 0.12, 0, 0.14 * sin(t * 6)); }
    return fin();
    function fin() {
      var m = M.mat; M.bones.forEach(function (bo, i) {
        var a = P[bo.name] || [0, 0, 0], r = rot(tmp, a[0], a[1], a[2]), p = bo.pivot, s = i === 0 ? B.s : bo.name === 'head' && P.grow ? P.grow : 1, o = i * 12, k, j, l = [];
        for (k = 0; k < 3; k++) { for (j = 0; j < 3; j++) l[k * 4 + j] = r[k * 3 + j] * (i === 0 ? (j === 2 ? s : 1) : s); l[k * 4 + 3] = p[k] - l[k * 4] * p[0] - l[k * 4 + 1] * p[1] - l[k * 4 + 2] * p[2]; }
        if (i === 0) { l[3] += B.x; l[7] += B.y || 0; l[11] += B.z; if (f.down) { l[11] -= p[2] * (f.fall || 0) * (f.fall || 0); } for (k = 0; k < 12; k++) m[o + k] = l[k]; return; }
        var h = bo.parent * 12; for (k = 0; k < 3; k++) for (j = 0; j < 4; j++) m[o + k * 4 + j] = m[h + k * 4] * l[j] + m[h + k * 4 + 1] * l[4 + j] + m[h + k * 4 + 2] * l[8 + j] + (j === 3 ? m[h + k * 4 + 3] : 0);
      });
    }
  }
  var ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  function place(x, y, z, s, yaw, mir, cx) { var c = cos(yaw), q = sin(yaw); var m = new Float32Array([c * s * mir, 0, q * s, 0, q * s * mir, 0, -c * s, 0, 0, s, 0, 0, x, y, z, 1]); if (cx) { m[12] -= m[0] * cx; m[14] -= m[2] * cx * 0.5; } return m; }

  /* ---------- picture ---------- */
  var REACH = 205;               // half the length of an animal of size 1, with a little air
  // how long the picture itself takes, graphics chip included. The time between frames says nothing: a phone that saves battery draws 30 times a second with no effort
  var px = new Uint8Array(4);
  function finish() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now(); }
  function measured(ms) {
    costs.push(ms); if (costs.length > hold) costs.shift(); var last = costs.slice(-3); if (last.length < 3) return;
    if (slow > 23 && res > 0.45 && min.apply(null, last) > 12) { if (rose) hold = min(40, hold * 2); rose = false; res *= 0.8; costs = []; }
    else if (res < 1 && costs.length >= hold && costs.filter(function (c) { return c > 6; }).length <= hold / 3) { res = res > 0.79 ? 1 : res / 0.8; rose = true; costs = []; }
  }
  D3.cam = function (v) { var w = v.w / 2 / v.scale, h = w / cam.z, s = max(0, w - h), c = clamp(cam.m || 0, -s, s); if (cam.r !== undefined) c = cam.r - cam.l > 2 * h ? (cam.l + cam.r) / 2 : clamp(c, cam.r - h, cam.l + h); return { z: cam.z, c: c }; };
  D3.render = function (b, v, C, sx, sy, pic) {
    var now = performance.now(), gap = now - prev; prev = now;
    if (gap < 250) slow = slow * 0.95 + gap * 0.05; var check = ++frames % 20 === 0 && (slow > 23 || res < 1);
    var W = max(1, Math.round(v.w * v.dpr * res)), H = max(1, Math.round(v.h * v.dpr * res)); if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; } size = { w: v.w, h: v.h, half: v.w / 2 / v.scale }; if (check) now = finish();
    var k = v.scale * C.z, lk = LOOK[b.map], A = arena(b.map), eh = clamp(v.ground / v.scale * 0.42, 290, 560), E = [C.c * 0.2 + cam.ex, eh, DIST], n = 250, far = 9000, fa = (far + n) / (far - n), fb = -2 * far * n / (far - n), X = 2 * k / v.w, Y = 2 * k / v.h, ox = -C.c * X + 2 * sx / v.w, oy = 1 - 2 * (v.ground + sy) / v.h;
    // a shifted lens: the plane where the animals stand is exactly the plane of the flat layer above
    VP.set([X, 0, 0, 0, 0, Y, 0, 0, -(E[0] * X + ox) / DIST, -(E[1] * Y + oy) / DIST, -fa / DIST, -1 / DIST, ox, oy, fa + fb / DIST, 1]);
    backdrop(b, v, k, eh, E[0], sx, sy, pic);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
    var F = [b.p, b.e].map(function (f) { var q = look(f), M = model(f.id), u = abs(q.dir), yaw = PI / 2 + (YAW - PI / 2) * u * (2 - u); pose(M, f, q); return { f: f, v: q, M: M, s: M.s * f.a.size, mat: M.mat.slice(), m: place(f.x, f.y, f === b.p ? 45 : -45, M.s * f.a.size, yaw, q.dir < 0 ? -1 : 1, M.cx) }; });
    // floor, with a soft patch under each animal
    var p = prog.floor; gl.useProgram(p.p); gl.disable(gl.DEPTH_TEST); gl.uniformMatrix4fv(p.u.uV, false, VP); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(p.u.uT, 0); gl.uniform3fv(p.u.uKey, lk.key); gl.uniform3fv(p.u.uFog, hex(lk.fog)); gl.uniform1f(p.u.uGl, b.map === 'volcano' ? 1 : 0);
    gl.uniform4fv(p.u.uP, [].concat.apply([], F.map(function (q) { var h = max(0.4, 1 - q.f.y / 420); return [q.f.x, 0, 150 * q.f.a.size * (1.3 - h * 0.3), 0.55 * h]; }))); simple(unit.floor, 3);
    // real shadows on the floor
    var base = place(0, 0, 0, 100, 0, 1, 0); p = prog.flat; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, VP); gl.uniform4f(p.u.uS, L[0], L[1], L[2], 1); gl.uniform4f(p.u.uC, 0.04, 0.02, 0.08, 0.34); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.uniform4fv(p.u.uB, ID); gl.uniformMatrix4fv(p.u.uM, false, base); draw(A); F.forEach(function (q) { gl.uniform4fv(p.u.uB, q.mat); gl.uniformMatrix4fv(p.u.uM, false, q.m); draw(q.M); }); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST);
    // everything solid
    p = prog.main; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, VP); gl.uniform4f(p.u.uS, 0, 1, 0, 0); gl.uniform3fv(p.u.uE, E); gl.uniform3fv(p.u.uL, L); gl.uniform3fv(p.u.uKey, lk.key); gl.uniform3fv(p.u.uSky, lk.sky); gl.uniform3fv(p.u.uGnd, lk.gnd); gl.uniform3fv(p.u.uFog, hex(lk.fog));
    function rotOf(m) { var s = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]) || 1; return new Float32Array([m[0] / s, m[1] / s, m[2] / s, m[4] / s, m[5] / s, m[6] / s, m[8] / s, m[9] / s, m[10] / s]); }
    function animal(q, flip) { var f = q.f, m = q.m; if (flip) { m = m.slice(); m[1] *= -1; m[5] *= -1; m[9] *= -1; m[13] *= -1; } var T = f.frozen > 0 ? [0.36, 0.72, 1, 0.55] : f.hurtT > 0.13 ? [1, 1, 1, 0.5] : f.blind > 0 ? [1, 0.95, 0.7, 0.25] : [0, 0, 0, 0], tier = AB.TIERS[AB.tier(f.level)].color, rm = tier && !f.down ? mix(lk.rim, hex(tier), 0.7) : lk.rim; gl.uniform3fv(p.u.uRim, rm); gl.uniform4fv(p.u.uTint, T); gl.uniform4fv(p.u.uB, q.mat); gl.uniformMatrix4fv(p.u.uM, false, m); gl.uniformMatrix3fv(p.u.uR, false, rotOf(m)); draw(q.M); }
    if (lk.mirror && res > 0.6) { gl.uniform2f(p.u.uA, lk.mirror, 0); F.forEach(function (q) { animal(q, true); }); gl.clear(gl.DEPTH_BUFFER_BIT); }
    // the floor hides what is under it (a wing of an animal that fell)
    gl.useProgram(prog.floor.p); gl.colorMask(false, false, false, false); simple(unit.floor, 3); gl.colorMask(true, true, true, true); gl.useProgram(p.p);
    gl.uniform2f(p.u.uA, 1, 0.75); gl.uniform4f(p.u.uTint, 0, 0, 0, 0); gl.uniform3fv(p.u.uRim, lk.rim); gl.uniform4fv(p.u.uB, ID); gl.uniformMatrix4fv(p.u.uM, false, base); gl.uniformMatrix3fv(p.u.uR, false, rotOf(base)); draw(A);
    gl.depthMask(false); glows((GLOW[b.map] || []).map(function (g) { return [g[0] * 100, g[2] * 100, -g[1] * 100 + 20, g[3] * 100, hex(g[4]), g[5] * (0.85 + 0.15 * sin(clock * 2.4 + g[0]))]; }).concat(F.filter(function (q) { return AB.TIERS[AB.tier(q.f.level)].color && !q.f.down; }).map(function (q) { return [q.f.x, q.f.y + 150 * q.f.a.size, -90, 290 * q.f.a.size, hex(AB.TIERS[AB.tier(q.f.level)].color), 0.55 + 0.12 * sin(clock * 3)]; }))); gl.depthMask(true);
    gl.useProgram(p.p); gl.uniform2f(p.u.uA, 1, 0); F.forEach(function (q) { animal(q); });
    // ice blocks and shields
    p = prog.glass; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, VP); gl.uniform4f(p.u.uS, 0, 1, 0, 0); gl.uniform3fv(p.u.uE, E); gl.uniform3fv(p.u.uL, L); gl.uniform4fv(p.u.uB, ID); gl.depthMask(false);
    F.forEach(function (q) { var f = q.f, s = 350 * f.a.size; if (f.frozen > 0) { gl.uniform4f(p.u.uC, 0.72, 0.92, 1, 0.75); gl.uniformMatrix4fv(p.u.uM, false, place(f.x, f.y - 6, 20, s * 0.98, 0.2, 1, 0)); draw(unit.ice); } if (q.v.sh > 0.05) { gl.uniform4f(p.u.uC, 0.5, 0.82, 1, (0.5 + f.stamina / 220) * q.v.sh); gl.uniformMatrix4fv(p.u.uM, false, place(f.x, f.y + s * 0.45, 0, s * 0.62 * (0.8 + 0.2 * q.v.sh), 0, 1, 0)); draw(unit.ball); } }); gl.depthMask(true); if (check) measured(finish() - now);
  };
  function glows(list) { var p = prog.glow; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, VP); list.forEach(function (g) { gl.uniform4f(p.u.uO, g[0], g[1], g[2], g[3]); gl.uniform4f(p.u.uC, g[4][0], g[4][1], g[4][2], g[5]); simple(unit.quad, 2); }); }
  // the map picture stands far behind the arena, its horizon on the horizon of the floor
  function backdrop(b, v, k, eh, ex, sx, sy, pic) {
    if (bg !== pic) { if (bg) bg.remove(); bg = pic || null; if (bg) { bg.alt = ''; bg.draggable = false; box.insertBefore(bg, cvs); } }
    var m = AB.MAPS[b.map]; if (box.dataset.map !== b.map) { box.dataset.map = b.map; box.style.background = 'linear-gradient(' + m.sky[0] + ',' + m.sky[1] + ' 70%)'; }
    if (!bg) return; var hy = v.ground - 0.84 * eh * k + sy, r = bg.naturalWidth / bg.naturalHeight, h = max((hy + 30) / 0.66, v.w * 1.16 / r) * (1 + max(0, cam.z - 1) * 0.3), w = h * r, slide = clamp(ex * 0.16 * k, -(w - v.w) / 2, (w - v.w) / 2);
    bg.style.width = bg.naturalWidth + 'px'; bg.style.height = bg.naturalHeight + 'px'; bg.style.transform = 'translate(' + ((v.w - w) / 2 + slide + sx * 0.4).toFixed(1) + 'px,' + (hy - 0.66 * h).toFixed(1) + 'px) scale(' + (w / bg.naturalWidth).toFixed(4) + ')';
  }
  D3.info = function () { var o = { ok: D3.ok, error: D3.error, res: res, slow: slow, costs: costs }; for (var i in models) o[i] = models[i].verts + ' verts ' + models[i].n / 3 + ' tris'; for (i in arenas) o['map_' + i] = arenas[i].verts + ' verts'; return o; };
})();
