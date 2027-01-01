/* ציור הקרב: חלקיקים ומספרים, וגם מפה וחיות בשני ממדים כשאין draw3d.js או WebGL. תמונה חסרה מוחלפת בציור פשוט */
(function () {
  'use strict';
  var AB = window.AB, SIZE = 350, img = {}, tint = {}, parts = [], nums = [], rings = [], shake = 0, amb = [], clock = 0, view = null;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T3 = AB.draw3d, D = AB.draw = { status: {}, parts: parts };

  function load(key, src) {
    var i = new Image(); D.status[key] = 'loading';
    i.onload = function () { img[key] = i; D.status[key] = 'ok'; if (AB.ANIMALS[key]) { tint[key] = { w: tinted(i, '#ffffff'), b: tinted(i, '#6cc8ff'), y: tinted(i, '#fff3b0') }; } };
    i.onerror = function () { D.status[key] = 'missing'; };
    i.src = src;
  }
  function tinted(i, color) {
    var c = document.createElement('canvas'); c.width = c.height = 384; var x = c.getContext('2d');
    x.drawImage(i, 0, 0, 384, 384); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, 384, 384); return c;
  }
  D.load = function () {
    AB.IDS.forEach(function (id) { load(id, 'assets/' + id + '.png'); });
    AB.MAP_IDS.forEach(function (id) { load('map_' + id, 'assets/map_' + id + '.jpg'); });
    if (T3) { T3.init(document.querySelector('#cv')); T3.warm(); }
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spark(x, y, n, colors, o) {
    for (var i = 0; i < n && parts.length < 260; i++) {
      var a = o.dir === undefined ? rnd(0, 6.283) : o.dir + rnd(-o.spread, o.spread), v = rnd(o.v * 0.3, o.v), l = rnd(o.life * 0.5, o.life);
      parts.push({ x: x + rnd(-1, 1) * (o.w || 10), y: y + rnd(-1, 1) * (o.h || 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g || 0, t: l, l: l, s: rnd(o.s * 0.5, o.s), c: colors[i % colors.length], add: !!o.add });
    }
  }
  function ring(x, y, r, c, l, w) { rings.push({ x: x, y: y, r: r, c: c, t: l, l: l, w: w || 14 }); }

  D.reset = function () { parts.length = nums.length = rings.length = amb.length = 0; shake = 0; if (T3) T3.reset(); };

  D.event = function (e, b) {
    var a = e.f.a, y = e.y + 150 * a.size, x = e.x;
    switch (e.t) {
      case 'hit':
        spark(x, y, e.big ? 26 : 12, e.blocked ? ['#bfe6ff', '#ffffff'] : [AB.ANIMALS[e.by].color, AB.ANIMALS[e.by].color2], { v: e.big ? 760 : 480, life: 0.45, s: e.big ? 17 : 12, g: -700, add: true });
        ring(x, y, e.big ? 190 : 100, e.blocked ? '#bfe6ff' : '#ffffff', 0.25);
        nums.push({ x: x + rnd(-40, 40), y: y + 120, t: 0.9, v: e.dmg, c: e.blocked ? '#bfe6ff' : e.f === b.p ? '#ff8f8f' : '#ffe45c', s: e.big ? 62 : 44 });
        shake = Math.max(shake, e.big ? 12 : e.blocked ? 2 : 5); break;
      case 'burn':
        spark(x, y, 8, ['#ff7a1a', '#ffd166'], { v: 240, life: 0.5, s: 16, g: 500, w: 60, h: 80, add: true });
        nums.push({ x: x, y: y + 90, t: 0.7, v: e.dmg, c: '#ff9a3d', s: 34 }); break;
      case 'heal':
        spark(x, y, 34, ['#7dffa6', '#ffd166', '#ff8a2b'], { v: 420, life: 0.9, s: 18, g: 600, w: 90, h: 120, add: true });
        nums.push({ x: x, y: y + 150, t: 1.1, v: '+' + AB.fmt(e.dmg), c: '#7dffa6', s: 54 }); break;
      case 'swing': rings.push({ slash: e.face, f: e.f, c: a.color, t: 0.24, l: 0.24 }); break;
      case 'jump': case 'land': spark(x, e.y + 8, 7, [AB.MAPS[b.map].dust], { v: 190, life: 0.35, s: 12, g: 100, w: 60, h: 4 }); break;
      case 'charge': ring(x, y, 230, a.color, 0.4, 20); spark(x, y, 16, [a.color, a.color2], { v: 260, life: 0.5, s: 13, w: 120, h: 120, add: true }); break;
      case 'freeze': spark(x, y, 26, ['#ffffff', '#9adcff'], { v: 420, life: 0.8, s: 14, g: -500 }); break;
      case 'thaw': spark(x, y, 16, ['#ffffff', '#9adcff'], { v: 380, life: 0.5, s: 14, g: -900 }); break;
      case 'break': spark(x, y, 20, ['#8fd3ff', '#ffffff'], { v: 520, life: 0.5, s: 14, g: -900 }); break;
      case 'end': shake = 14; ring(x, y, 420, '#ffffff', 0.6, 26); break;
      case 'special':
        shake = Math.max(shake, 9);
        var fw = e.face > 0 ? 0 : Math.PI;
        if (e.id === 'phoenix') { spark(x, y, 60, ['#ff5a1a', '#ff9a2b', '#ffe08a'], { v: 700, life: 0.8, s: 26, g: 500, add: true }); ring(x, y, 340, '#ff9a2b', 0.5, 30); }
        else if (e.id === 'fox') { fw = e.tx > x ? 0 : Math.PI; spark(x, y, 100, ['#ffffff', '#bfe9ff', '#7fd4ff'], { v: 1700, life: 0.75, s: 15, dir: fw, spread: 0.32, h: 100 }); ring(x, y, 260, '#bfe9ff', 0.5, 20); }
        else if (e.id === 'lion') { [220, 420, 640].forEach(function (r, i) { ring(x, y, r, i % 2 ? '#fff6c9' : '#ffd84d', 0.45 + i * 0.12, 26); }); spark(x, y, 46, ['#fff6c9', '#ffd84d'], { v: 1000, life: 0.7, s: 15, add: true }); }
        else if (e.id === 'dragon') { spark(x + e.face * (T3 && T3.ok ? 190 : 130), y + 20, 100, ['#ff3c00', '#ff8a1a', '#ffdf7a'], { v: 1500, life: 0.5, s: 36, dir: fw, spread: 0.2, add: true }); }
        else { spark(x + e.face * 170, y, 46, ['#ff2f55', '#ffc2d4', '#ffffff'], { v: 800, life: 0.6, s: 20, g: -900 }); rings.push({ bite: e.face, f: e.f, c: '#ffe3ea', t: 0.32, l: 0.32 }); }
        break;
    }
  };

  D.tick = function (dt, b) {
    clock += dt; shake = Math.max(0, shake - 40 * dt); if (T3 && T3.ok) T3.tick(dt, b);
    var i, p;
    for (i = parts.length - 1; i >= 0; i--) { p = parts[i]; p.t -= dt; if (p.t <= 0) { parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - 1.5 * dt; if (p.y < 0) p.y = 0; }
    for (i = nums.length - 1; i >= 0; i--) { p = nums[i]; p.t -= dt; p.y += 110 * dt; if (p.t <= 0) nums.splice(i, 1); }
    for (i = rings.length - 1; i >= 0; i--) { rings[i].t -= dt; if (rings[i].t <= 0) rings.splice(i, 1); }
    if (!amb.length) for (i = 0; i < 34; i++) amb.push({ x: Math.random(), y: Math.random(), v: rnd(0.04, 0.12), s: rnd(2, 6), p: rnd(0, 6) });
    var k = AB.MAPS[b.map].kind;
    amb.forEach(function (q) {
      if (k === 'side') { q.x += q.v * 2.4 * dt; q.y += Math.sin(clock + q.p) * 0.01 * dt; } else { q.y += (k === 'down' ? 1 : -1) * q.v * dt; q.x += Math.sin(clock + q.p) * 0.02 * dt; }
      q.x = (q.x + 1) % 1; q.y = (q.y + 1) % 1;
    });
    [b.p, b.e].forEach(function (f) { if (f.down) f.fall = Math.min(1, (f.fall || 0) + 3 * dt); if (f.burn > 0 && Math.random() < 0.4) spark(f.x, f.y + 120, 1, ['#ff8a1a', '#ffdf7a'], { v: 160, life: 0.5, s: 20, g: 500, w: 80, h: 90, add: true }); });
  };

  D.layout = function (canvas, w, h, floor) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
    var scale = Math.min(h / 800, w / 1080);
    view = { c: canvas, x: canvas.getContext('2d'), w: w, h: h, dpr: dpr, scale: scale, ground: h - floor, half: Math.max(330, Math.min(760, w / 2 / scale - 150)) };
    return view;
  };

  function shape(x, a, s) {     // stand-in drawing, faces right, feet at 0
    x.fillStyle = a.color; x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = s * 0.015;
    function el(cx, cy, rx, ry, r, c) { x.beginPath(); x.ellipse(cx * s, cy * s, rx * s, ry * s, r || 0, 0, 7); x.fillStyle = c || a.color; x.fill(); x.stroke(); }
    el(-0.33, -0.42, 0.2, 0.07, 0.5); el(-0.15, -0.11, 0.06, 0.12); el(0.14, -0.11, 0.06, 0.12); el(0, -0.34, 0.27, 0.2);
    if (a === AB.ANIMALS.phoenix || a === AB.ANIMALS.dragon) el(-0.12, -0.6, 0.12, 0.28, -0.5, a.color2);
    if (a === AB.ANIMALS.lion) el(0.22, -0.6, 0.23, 0.23, 0, '#c98a1d');
    el(0.24, -0.6, 0.16, 0.14); el(0.37, -0.57, 0.09, 0.06, 0, a.color2);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(0.27 * s, -0.64 * s, 0.035 * s, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(0.28 * s, -0.64 * s, 0.018 * s, 0, 7); x.fill();
  }

  function fighter(x, f, player, solid) {      // solid: the animal itself is already drawn in 3D, only the signs are left
    var k = view.scale, s = SIZE * f.a.size, t = clock + (player ? 0 : 1.3), ph;
    x.save();
    if (solid) x.translate(f.x, -f.y); else {
    // shadow
    x.fillStyle = 'rgba(0,0,0,.35)'; var sh = Math.max(0.45, 1 - f.y / 500);
    x.beginPath(); x.ellipse(f.x, 4, s * 0.36 * sh, s * 0.06 * sh, 0, 0, 7); x.fill();
    x.translate(f.x, -f.y);
    // tier glow
    var tier = AB.TIERS[AB.tier(f.level)];
    if (tier.color && !f.down) {
      var g = x.createRadialGradient(0, -s * 0.42, s * 0.12, 0, -s * 0.42, s * 0.64), pulse = 0.42 + 0.1 * Math.sin(t * 3);
      g.addColorStop(0, tier.color); g.addColorStop(1, tier.color + '00'); x.globalAlpha = pulse; x.fillStyle = g;
      x.beginPath(); x.arc(0, -s * 0.42, s * 0.64, 0, 7); x.fill(); x.globalAlpha = 1;
    }
    x.save(); x.scale(f.face, 1);
    var rot = 0, dx = 0, dy = 0, sx = 1, sy = 1;
    if (f.down) { rot = -1.35 * (f.fall || 0); dy = -s * 0.1 * (f.fall || 0); }
    else if (f.frozen <= 0) {
      sy += Math.sin(t * 3) * 0.014; sx -= Math.sin(t * 3) * 0.008;
      if (f.moving && f.y <= 0) { rot += Math.sin(t * 13) * 0.045 + 0.05; dy -= Math.abs(Math.sin(t * 13)) * 13; }
      if (f.y > 0) { rot += -f.vy / 1080 * 0.16; sy += 0.03; }
      if (f.atkT > 0) {
        ph = f.atkT / AB.ATK_END;
        if (ph < 0.3) { rot -= 0.13 * ph / 0.3; dx -= 24 * ph / 0.3; } else { var q = Math.sin((ph - 0.3) / 0.7 * Math.PI); dx += 78 * q; rot += 0.17 * q; sx += 0.05 * q; }
      }
      if (f.spT > 0) { ph = f.spT / AB.SP_END; if (ph < 0.5) { sy -= 0.09 * ph * 2; sx += 0.06 * ph * 2; dx += Math.sin(t * 60) * 4; } else { var w = Math.sin((ph - 0.5) * 2 * Math.PI); sy += 0.12 * w; sx += 0.08 * w; rot += 0.09 * w; } }
      if (f.hurtT > 0) { dx -= 60 * f.hurtT; rot -= 0.4 * f.hurtT; }
    }
    x.translate(dx, dy); x.rotate(rot); x.scale(sx, sy);
    var im = img[f.id];
    if (im) {
      x.drawImage(im, -s / 2, -s, s, s);
      if (f.hurtT > 0.13) { x.globalAlpha = 0.45; x.drawImage(tint[f.id].w, -s / 2, -s, s, s); }
      if (f.frozen > 0) { x.globalAlpha = 0.55; x.drawImage(tint[f.id].b, -s / 2, -s, s, s); }
      if (f.blind > 0) { x.globalAlpha = 0.3; x.drawImage(tint[f.id].y, -s / 2, -s, s, s); }
      x.globalAlpha = 1;
    } else shape(x, f.a, s);
    x.restore();
    if (f.frozen > 0) { x.fillStyle = 'rgba(150,220,255,.32)'; x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 4; x.beginPath(); x.moveTo(-s * 0.42, 6); x.lineTo(-s * 0.46, -s * 0.6); x.lineTo(-s * 0.2, -s * 0.98); x.lineTo(s * 0.24, -s * 0.95); x.lineTo(s * 0.46, -s * 0.55); x.lineTo(s * 0.43, 6); x.closePath(); x.fill(); x.stroke(); }
    if (f.shielding) { var gl = x.createRadialGradient(0, -s * 0.45, s * 0.3, 0, -s * 0.45, s * 0.62); gl.addColorStop(0, 'rgba(120,200,255,.05)'); gl.addColorStop(1, 'rgba(140,215,255,.6)'); x.globalAlpha = 0.45 + f.stamina / 200; x.fillStyle = gl; x.strokeStyle = '#d8f2ff'; x.lineWidth = 5; x.beginPath(); x.arc(0, -s * 0.45, s * 0.6, 0, 7); x.fill(); x.stroke(); x.globalAlpha = 1; }
    }
    if ((f.blind > 0 || f.down) && f.frozen <= 0) for (var i = 0; i < 4; i++) { var an = t * 4 + i * 1.57; star(x, Math.cos(an) * 75, (f.down ? -s * 0.5 : -s * 1.02) + Math.sin(an) * 18, 14, '#ffe45c'); }
    if (player && !f.down) { var by = -s * 1.1 - 14 + Math.sin(t * 5) * 6, u = Math.max(16, 9 / k); x.fillStyle = '#5dff9b'; x.strokeStyle = '#0b3d22'; x.lineWidth = 4; x.beginPath(); x.moveTo(-u, by - u); x.lineTo(u, by - u); x.lineTo(0, by + u * 0.5); x.closePath(); x.stroke(); x.fill(); }
    x.restore();
  }
  function star(x, cx, cy, r, c) { x.fillStyle = c; x.beginPath(); for (var i = 0; i < 10; i++) { var a = i * 0.6283 - 1.57, q = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); }

  D.render = function (b) {
    if (!view) return;
    var x = view.x, w = view.w, h = view.h, k = view.scale, m = AB.MAPS[b.map], bg = img['map_' + b.map], i, p, solid = !!T3 && T3.ready(b), sk = calm ? 0 : shake, sx = rnd(-sk, sk) * k, sy = rnd(-sk, sk) * 0.6 * k, cam = solid ? T3.cam(view) : { z: 1, c: 0 };
    x.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.imageSmoothingQuality = 'high';
    if (solid) { x.clearRect(0, 0, w, h); T3.render(b, view, cam, sx, sy, bg); }
    else if (bg) { var q = Math.max(w / bg.width, h / bg.height); x.drawImage(bg, (w - bg.width * q) / 2, h - bg.height * q, bg.width * q, bg.height * q); }
    else {
      var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, m.sky[0]); g.addColorStop(1, m.sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.moveTo(0, h); for (i = 0; i <= 8; i++) x.lineTo(w * i / 8, h * (0.5 + 0.13 * Math.sin(i * 2.3 + m.root))); x.lineTo(w, h); x.fill();
      x.fillStyle = m.floor; x.fillRect(0, view.ground - 40 * k, w, h);
    }
    x.fillStyle = m.dust; amb.forEach(function (a) { x.globalAlpha = 0.55; x.beginPath(); x.arc(a.x * w, a.y * h, a.s * Math.max(0.5, k), 0, 7); x.fill(); }); x.globalAlpha = 1;

    k *= cam.z; x.translate(w / 2 + sx - cam.c * k, view.ground + sy); x.scale(k, k);
    var first = b.p.atkT > 0 || b.p.spT > 0 ? b.e : b.p, second = first === b.p ? b.e : b.p;
    fighter(x, first, first === b.p, solid); fighter(x, second, second === b.p, solid);

    rings.forEach(function (r) {
      var u = 1 - r.t / r.l; x.globalAlpha = 1 - u; x.strokeStyle = r.c;
      if (r.slash) { x.lineWidth = 24 * (1 - u) + 4; x.lineCap = 'round'; x.beginPath(); var a0 = r.slash > 0 ? -1.2 : Math.PI + 1.2, a1 = a0 + r.slash * 2.3 * Math.min(1, u * 1.6); x.arc(r.f.x + r.slash * 60, -r.f.y - 160 * r.f.a.size, 150, a0, a1, r.slash < 0); x.stroke(); }
      else if (r.bite) { x.fillStyle = r.c; var cx = r.f.x + r.bite * 190, cy = -r.f.y - 170, o = 95 * Math.max(0, 1 - u * 2.6); for (var j = -3; j <= 3; j++) { [-1, 1].forEach(function (sd) { x.beginPath(); x.moveTo(cx + j * 32 - 16, cy + sd * (o + 58)); x.lineTo(cx + j * 32 + 16, cy + sd * (o + 58)); x.lineTo(cx + j * 32, cy + sd * o); x.fill(); }); } }
      else { x.lineWidth = r.w * (1 - u) + 2; x.beginPath(); x.arc(r.x, -r.y, r.r * (0.25 + 0.75 * Math.sqrt(u)), 0, 7); x.stroke(); }
    });
    for (i = 0; i < parts.length; i++) { p = parts[i]; x.globalCompositeOperation = p.add ? 'lighter' : 'source-over'; x.globalAlpha = Math.min(1, p.t / p.l * 1.4) * (p.add ? 0.38 : 1); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, -p.y, p.s * (0.4 + 0.6 * p.t / p.l), 0, 7); x.fill(); }
    x.globalCompositeOperation = 'source-over'; x.textAlign = 'center'; x.lineJoin = 'round';
    nums.forEach(function (n) { x.globalAlpha = Math.min(1, n.t * 3); x.font = '900 ' + Math.max(n.s, 15 / k) + 'px "Segoe UI",Arial,sans-serif'; x.lineWidth = 9; x.strokeStyle = 'rgba(20,8,30,.85)'; var tx = typeof n.v === 'number' ? AB.fmt(n.v) : n.v; x.strokeText(tx, n.x, -n.y); x.fillStyle = n.c; x.fillText(tx, n.x, -n.y); });
    x.globalAlpha = 1;
    if (b.p.blind > 0) { x.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); x.fillStyle = 'rgba(255,248,214,' + Math.min(0.42, b.p.blind * 0.5) + ')'; x.fillRect(0, 0, w, h); }
  };
  AB.fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  D.view = function () { return view; };
  D.image = function (k) { return img[k]; };
})();
