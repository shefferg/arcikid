/* מסכים, מקשים, מגע ולולאת המשחק */
(function () {
  'use strict';
  var AB = window.AB, $ = function (s) { return document.querySelector(s); }, all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var S = AB.save, b = null, screen = 'menu', paused = false, manual = false, acc = 0, last = 0, endT = 0, result = null, msgT = 0;
  var STEP = 1 / 60;

  function show(id, on) { $(id).classList.toggle('hidden', !on); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function pic(src, alt) {
    var i = el('img', 'pic'); i.alt = alt; i.draggable = false;
    i.onerror = function () { i.replaceWith(el('div', 'pic nopic')); };
    i.src = src; return i;
  }

  /* ---------- menu ---------- */
  function buildMenu() {
    AB.IDS.forEach(function (id) {
      var a = AB.ANIMALS[id], c = el('button', 'card'); c.type = 'button'; c.dataset.id = id; c.style.setProperty('--c', a.color);
      c.append(pic('assets/' + id + '.png', ''), el('span', 'rare', 'נדיר'), el('b', '', a.name), el('span', 'lv'), el('span', 'tier'));
      c.onclick = function () { S.animal = id; AB.store(); AB.audio.unlock(); AB.audio.play('click'); refresh(); };
      $('#animals').append(c);
    });
    AB.MAP_IDS.forEach(function (id) {
      var m = AB.MAPS[id], a = AB.ANIMALS[m.animal], c = el('button', 'card'); c.type = 'button'; c.dataset.id = id; c.style.setProperty('--c', a.color);
      c.append(pic('assets/map_' + id + '.jpg', ''), el('b', '', m.name), el('small', '', a.name + ': 10% יותר כוח'));
      c.onclick = function () { S.map = id; AB.store(); AB.audio.unlock(); AB.audio.play('click'); refresh(); };
      $('#maps').append(c);
    });
  }
  function refresh() {
    all('#animals .card').forEach(function (c) {
      var lv = S.levels[c.dataset.id]; c.setAttribute('aria-pressed', c.dataset.id === S.animal);
      c.querySelector('.lv').textContent = 'רמה ' + lv; c.querySelector('.tier').textContent = AB.TIERS[AB.tier(lv)].name;
    });
    all('#maps .card').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.id === S.map); });
    var a = AB.ANIMALS[S.animal], lv = S.levels[S.animal], next = AB.TIERS[AB.tier(lv) + 1], box = $('#info'), t = el('div', 'txt'), st = el('div', 'stats');
    var l1 = el('div'); l1.append(el('b', '', a.name), ' (' + a.trait + '). מתקפה מיוחדת: ', el('b', '', a.special));
    t.append(l1, el('div', '', a.about), el('div', '', next ? 'הדרגה הבאה: ' + next.name + ', ברמה ' + next.from : 'הגעת לרמה הכי גבוהה: 2000!'));
    ['חיים', 'כוח', 'מהירות'].forEach(function (n, i) { var m = el('div', 'meter'), f = el('i'); f.style.width = a.bars[i] * 20 + '%'; m.append(f); st.append(el('span', '', n), m); });
    box.replaceChildren(t, st);
    all('.mute').forEach(function (m) { m.textContent = S.muted ? 'קול כבוי' : 'קול פועל'; m.setAttribute('aria-pressed', S.muted); });
  }
  function mute() { S.muted = !S.muted; AB.store(); AB.audio.unlock(); AB.audio.setMuted(S.muted); refresh(); }

  function toMenu() {
    b = null; screen = 'menu'; paused = false; result = null; clearInput();
    show('#fight', false); show('#pause', false); show('#result', false); show('#menu', true);
    AB.audio.music(null); refresh();
  }

  /* ---------- battle ---------- */
  function start(o) {
    o = o || {}; clearInput();
    b = AB.newBattle({ animal: S.animal, map: S.map, level: S.levels[S.animal], enemy: o.enemy, enemyLevel: o.enemyLevel, seed: o.seed, intro: o.intro });
    if (o.bot !== undefined) b.bot = AB.newAi(0, o.bot);
    screen = 'fight'; paused = false; result = null; endT = 0; acc = 0;
    AB.draw.reset();
    show('#menu', false); show('#result', false); show('#pause', false); show('#fight', true);
    [['#hudP', b.p], ['#hudE', b.e]].forEach(function (h) { $(h[0] + ' b').textContent = h[1].a.name; $(h[0] + ' .nm span').textContent = 'רמה ' + h[1].level; });
    layout(); hud(); message(b.intro > 0 ? 'מוכנים?' : '', b.intro);
    if (document.activeElement) document.activeElement.blur();
    AB.audio.unlock(); AB.audio.music(b.map);
    AB.draw.tick(0, b); AB.draw.render(b);
  }
  function layout() {
    if (!b) return;
    var s = $('#stage').getBoundingClientRect(), p = $('#pad'), fixed = getComputedStyle(p).position === 'static';
    var v = AB.draw.layout($('#cv'), s.width, s.height, fixed ? s.height * 0.1 : Math.max(p.getBoundingClientRect().height + 12, s.height * 0.1));
    AB.fit(b, v.half); AB.draw.render(b);
  }
  function message(t, sec) { $('#msg').textContent = t; $('#msg').classList.toggle('on', !!t); msgT = sec; }

  var cache = {};
  function set(k, node, prop, v) { if (cache[k] !== v) { cache[k] = v; if (prop === 'text') node.textContent = v; else node.style.transform = v; } }
  function side(sel, f) {
    var q = 'scaleX(' + (f.hp / f.maxHp).toFixed(3) + ')';
    set(sel + 'n', $(sel + ' .now'), 't', q); set(sel + 'l', $(sel + ' .late'), 't', q);
    set(sel + 'e', $(sel + ' em'), 'text', AB.fmt(f.hp)); set(sel + 's', $(sel + ' .st i'), 't', 'scaleX(' + (f.charge / 100).toFixed(2) + ')');
    $(sel + ' .hp').classList.toggle('low', f.hp < f.maxHp * 0.3);
  }
  function hud() {
    side('#hudP', b.p); side('#hudE', b.e);
    set('clock', $('#clock'), 'text', String(Math.max(0, Math.ceil(AB.FIGHT_TIME - b.time))));
    set('u', $('#pad u'), 't', 'scaleY(' + (b.p.charge / 100).toFixed(2) + ')');
    $('[data-k=special]').classList.toggle('ready', b.p.charge >= 100);
  }

  function tick(dt) {
    if (!b.bot) b.p.input = input;
    AB.step(b, dt); AB.draw.tick(dt, b);
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) message('', 0); }
    b.events.splice(0).forEach(function (e) {
      AB.draw.event(e, b);
      if (e.t === 'hit') AB.audio.play(e.blocked ? 'block' : e.big ? 'big' : 'hit');
      else if (e.t === 'special') { AB.audio.play(e.id); message(AB.ANIMALS[e.id].special + '!', 0.9); }
      else if (e.t === 'go') { AB.audio.play('go'); message('קרב!', 0.7); }
      else if (e.t === 'end') finish();
      else AB.audio.play(e.t);
    });
    if (b.over && !result.shown) { endT -= dt; if (endT <= 0) showResult(); }
    else if (b.over && !result.open) { result.age += dt; result.calm += dt; if (result.age >= 1 && (result.calm >= 0.4 || result.age >= 3)) openResult(); }
  }

  // The level is saved at the moment the fight ends, before any animation.
  function finish() {
    if (result) return;
    var left = b.p.hp / b.p.maxHp, r = AB.addLevels(b.p.id, AB.reward(b.won, left));
    result = { won: b.won, from: r.from, to: r.to, left: left, shown: false, open: false, age: 0, calm: 0 }; endT = 1.7;
    AB.audio.music(null); AB.audio.play(b.won ? 'win' : 'lose');
    message(b.timeUp ? 'נגמר הזמן!' : b.won ? 'ניצחת!' : 'כמעט!', 1.5);
  }
  function showResult() {
    result.shown = true; clearInput();
    var up = result.to - result.from, lost = AB.TIERS[AB.tier(result.to)], t0 = AB.tier(result.from) !== AB.tier(result.to);
    $('#resTitle').textContent = result.won ? 'ניצחון!' : 'הפעם הפסדנו';
    $('#resImg').onerror = function () { this.style.visibility = 'hidden'; }; $('#resImg').onload = function () { this.style.visibility = ''; };
    $('#resImg').src = 'assets/' + b.p.id + '.png';
    $('#resWhy').textContent = !result.won ? (up ? 'גם מהפסד לומדים ועולים רמה.' : 'לא נורא, בקרב הבא ננצח.') : result.left >= 0.8 ? 'קרב מושלם! כמעט לא נפגעת.' : result.left >= 0.5 ? 'ניצחון נקי, עם הרבה חיים.' : 'יותר חיים בסוף הקרב נותנים יותר רמות.';
    $('#resLevel').replaceChildren('רמה ' + result.to + ' ', el('small', '', up ? 'עלית ' + (up === 1 ? 'רמה אחת' : up + ' רמות') : 'הרמה הכי גבוהה'));
    $('#resTier').textContent = t0 ? 'דרגה חדשה: ' + lost.name + '!' : '';
    $('#result').classList.add('wait'); show('#result', true);
  }
  // The buttons wake up after a second, once the player stopped pressing, so the result is always seen.
  var stale = false;       // this press began before the buttons woke up
  function openResult() { result.open = true; $('#result').classList.remove('wait'); $('#btnAgain').focus({ preventScroll: true }); }
  function resultReady() { return !result || (result.open && !stale); }
  function pressed() { stale = !!(b && b.over && result && !result.open); if (stale) result.calm = 0; }
  function lifted() { setTimeout(function () { stale = false; }, 60); }     // the click comes right after the finger is lifted
  function pause(on) {
    if (!b || b.over || screen !== 'fight') return;
    paused = on; clearInput(); show('#pause', on);
    if (on) { AB.audio.music(null); $('#btnResume').focus({ preventScroll: true }); } else { document.activeElement.blur(); AB.audio.unlock(); AB.audio.music(b.map); }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    if (!b || paused || manual) return;
    acc += dt;
    while (acc >= STEP && b) { acc -= STEP; tick(STEP); }
    if (b) { hud(); AB.draw.render(b); }
  }

  /* ---------- keys and touch ---------- */
  var input = AB.emptyInput(), KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'atk', KeyJ: 'atk', KeyX: 'shield', KeyK: 'shield', ArrowDown: 'shield', KeyS: 'shield', KeyC: 'special', KeyL: 'special' };
  var held = {};        // source (key code or finger) -> action
  function sync() {
    ['left', 'right', 'jump', 'atk', 'shield', 'special'].forEach(function (k) {
      var on = Object.keys(held).some(function (s) { return held[s] === k; }); input[k] = on;
      $('#pad [data-k=' + k + ']').classList.toggle('on', on);
    });
  }
  function press(src, k) {
    if (held[src] === k) return;
    held[src] = k; if (k + 'Buf' in input) input[k + 'Buf'] = 0.18; sync();
  }
  function release(src) { if (src in held) { delete held[src]; sync(); } }
  function clearInput() { held = {}; input = AB.emptyInput(); sync(); }

  addEventListener('pointerdown', pressed, true); addEventListener('pointerup', lifted, true); addEventListener('pointercancel', lifted, true);
  addEventListener('keyup', lifted, true);
  addEventListener('keydown', function (e) {
    if (!e.repeat) pressed();
    if (b && b.over && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && (e.repeat || !resultReady())) { e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && !$('#help').classList.contains('hidden')) { show('#help', false); return; }
    if (screen !== 'fight') return;
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { pause(!paused); return; }
    if (e.code === 'KeyM' && !e.repeat) { mute(); return; }
    var k = KEYS[e.code]; if (!k || paused || b.over) return;
    e.preventDefault(); if (!e.repeat) press(e.code, k);
  });
  addEventListener('keyup', function (e) { release(e.code); });

  function padDown(e) {
    var t = e.target.closest('button'); if (!t || paused || !b || b.over) return;
    e.preventDefault(); AB.audio.unlock(); press('p' + e.pointerId, t.dataset.k);
    try { t.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ }
  }
  $('#pad').addEventListener('pointerdown', padDown);
  $('#pad').addEventListener('pointermove', function (e) {     // a finger may slide between left and right
    var s = 'p' + e.pointerId; if (held[s] !== 'left' && held[s] !== 'right') return;
    var r = $('#move').getBoundingClientRect(); press(s, e.clientX < r.left + r.width / 2 ? 'left' : 'right');
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { $('#pad').addEventListener(n, function (e) { release('p' + e.pointerId); }); });
  $('#fight').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  $('#fight').addEventListener('touchstart', function (e) { if (!e.target.closest('#btnPause')) e.preventDefault(); }, { passive: false });

  addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { pause(true); AB.audio.sleep(); } else if (AB.audio.started) AB.audio.unlock(); });
  addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe($('#stage'));

  $('#btnFight').onclick = function () { start(); };
  $('#btnAgain').onclick = function () { if (resultReady()) start(); };
  $('#btnMenu').onclick = function () { if (resultReady()) toMenu(); }; $('#btnQuit').onclick = toMenu;
  $('#btnPause').onclick = function () { pause(true); };
  $('#btnResume').onclick = function () { pause(false); };
  $('#btnHelp').onclick = function () { show('#help', true); $('#btnHelpOk').focus(); };
  $('#btnHelpOk').onclick = function () { show('#help', false); };
  all('.mute').forEach(function (m) { m.onclick = mute; });

  AB.draw.load(); buildMenu(); refresh(); requestAnimationFrame(loop);

})();
