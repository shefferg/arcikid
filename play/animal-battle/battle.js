/* חוקי הקרב. בלי ציור ובלי צליל: כל מה שקורה נכתב ל-b.events */
(function () {
  'use strict';
  var AB = window.AB;
  var ATK_HIT = 0.12, ATK_END = 0.34, RANGE = 330, HIGH = 150, GRAV = 2700, JUMP = 1080, BODY = 250;
  var SP_HIT = 0.4, SP_END = 0.8, GUARD_LOW = 0.04, GUARD_HIGH = 0.9;
  AB.FIGHT_TIME = 90;
  AB.ATK_END = ATK_END; AB.SP_END = SP_END;

  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  AB.emptyInput = function () { return { left: false, right: false, jump: false, atk: false, shield: false, special: false, jumpBuf: 0, atkBuf: 0, specialBuf: 0 }; };

  function fighter(id, level, map, x, face) {
    var a = AB.ANIMALS[id], p = AB.power(level), home = AB.MAPS[map].animal === id;
    var hp = Math.round(a.hp * p);
    return { id: id, a: a, level: level, home: home, hp: hp, maxHp: hp, atk: a.atk * p * (home ? AB.MAP_BONUS : 1),
      x: x, y: 0, vx: 0, vy: 0, kb: 0, face: face, moving: false, charge: 0, stamina: 100, broken: false, shielding: false,
      atkT: 0, atkDone: false, cd: 0, combo: 0, comboT: 0, spT: 0, spDone: false, stun: 0, frozen: 0, blind: 0, burn: 0, burnDmg: 0, burnTick: 0,
      hurtT: 0, dealt: 0, input: AB.emptyInput() };
  }

  AB.enemyLevel = function (level, r) {
    var spread = Math.max(1, Math.round(level * 0.02));
    return AB.cleanLevel(level + Math.floor(r * (2 * spread + 1)) - spread);
  };

  AB.newAi = function (t, skill) { return { t: t, skill: skill, saw: false, sawSp: false, quiet: 9, row: 0, next: '', plan: '', block: false }; };

  AB.newBattle = function (o) {
    var seed = o.seed === undefined ? (Math.random() * 4294967296) >>> 0 : o.seed, r = rng(seed);
    var others = AB.IDS.filter(function (i) { return i !== o.animal; });
    var enemy = o.enemy || others[Math.floor(r() * others.length)];
    var level = AB.cleanLevel(o.level), el = o.enemyLevel ? AB.cleanLevel(o.enemyLevel) : AB.enemyLevel(level, r());
    var b = { map: o.map, rnd: r, time: 0, intro: o.intro === undefined ? 1.6 : o.intro, half: 640, hitstop: 0, over: false, won: false, events: [],
      p: fighter(o.animal, level, o.map, -330, 1), e: fighter(enemy, el, o.map, 330, -1) };
    b.skill = 0.8 * (level - 1) / (AB.MAX_LEVEL - 1);     // never perfect: level 2000 can be won
    b.e.atk *= lerp(0.76, 0.84, b.skill);        // the computer is always a little gentler
    b.ai = AB.newAi(0.5); b.bot = null;
    return b;
  };

  function ev(b, t, f, more) { var e = { t: t, f: f, x: f.x, y: f.y }; for (var k in more) e[k] = more[k]; b.events.push(e); }

  function hurt(b, src, dst, mult, o) {
    if (b.over) return false;
    var d = src.atk * mult * (src.blind > 0 ? 0.5 : 1) * (0.92 + b.rnd() * 0.16), blocked = dst.shielding;
    if (blocked) {
      d *= 0.2; dst.stamina -= 16;
      if (dst.stamina <= 0) { dst.stamina = 0; dst.broken = true; dst.shielding = false; ev(b, 'break', dst); }
    }
    d = Math.max(1, Math.round(d));
    dst.hp = Math.max(0, dst.hp - d); src.dealt += d;
    dst.hurtT = 0.25;
    if (!blocked && dst.spT <= 0) dst.stun = Math.max(dst.stun, 0.16);
    dst.kb = (o.kb || 260) * (blocked ? 0.4 : 1) * (dst.x >= src.x ? 1 : -1);
    src.charge = Math.min(100, src.charge + (o.special ? 0 : blocked ? 3 : 9)); dst.charge = Math.min(100, dst.charge + 6);
    b.hitstop = o.big ? 0.09 : 0.04;
    ev(b, 'hit', dst, { dmg: d, blocked: blocked, big: !!o.big, by: src.id });
    return !blocked;
  }

  function special(b, f, o) {
    var d = Math.abs(o.x - f.x), ahead = (o.x - f.x) * f.face > -60, level = Math.abs(o.y - f.y) < HIGH, clean;
    ev(b, 'special', f, { id: f.id, face: f.face, tx: o.x });
    if (f.id === 'phoenix') {
      var h = Math.round(f.maxHp * 0.08); h = Math.min(h, f.maxHp - f.hp); f.hp += h; f.burn = 0;
      ev(b, 'heal', f, { dmg: h });
      if (d < 400) hurt(b, f, o, 1.3, { kb: 560, big: true, special: true });
    } else if (f.id === 'fox') {
      if (d < 900) { clean = hurt(b, f, o, 1.5, { kb: 120, big: true, special: true }); o.frozen = clean ? 1.4 : 0.4; o.atkT = 0; ev(b, 'freeze', o); }
    } else if (f.id === 'lion') {
      if (d < 640) { clean = hurt(b, f, o, 1.9, { kb: 420, big: true, special: true }); o.blind = clean ? 3 : 1; }
    } else if (f.id === 'dragon') {
      if (d < 680 && ahead && level) { clean = hurt(b, f, o, 1.9, { kb: 380, big: true, special: true }); o.burn = clean ? 3 : 1; o.burnDmg = f.atk * 0.35; o.burnTick = 0.5; }
    } else if (d < 360 && ahead && level) hurt(b, f, o, 3.4, { kb: 700, big: true, special: true });
  }

  function dec(f, k, dt) { if (f[k] > 0) f[k] = Math.max(0, f[k] - dt); }

  function act(b, f, o, dt) {
    var i = f.input, was = f.atkT;
    dec(f, 'cd', dt); dec(f, 'stun', dt); dec(f, 'blind', dt); dec(f, 'hurtT', dt); dec(f, 'comboT', dt);
    if (f.comboT <= 0) f.combo = 0;
    f.charge = Math.min(100, f.charge + 3.5 * dt);
    if (f.burn > 0) {
      f.burn -= dt; f.burnTick -= dt;
      if (f.burnTick <= 0 && !b.over) { f.burnTick += 0.5; var bd = Math.max(1, Math.round(f.burnDmg * 0.5)); f.hp = Math.max(0, f.hp - bd); ev(b, 'burn', f, { dmg: bd }); }
    }
    var free = f.frozen <= 0 && f.stun <= 0 && !b.over && b.intro <= 0;
    if (f.frozen > 0) { f.frozen -= dt; if (f.frozen <= 0) { f.frozen = 0; ev(b, 'thaw', f); } }

    // shield
    var idle = free && f.atkT <= 0 && f.spT <= 0;
    f.shielding = idle && i.shield && !f.broken && f.y <= 0 && f.stamina > 0;
    if (f.shielding) { f.stamina -= 30 * dt; if (f.stamina <= 0) { f.stamina = 0; f.broken = true; f.shielding = false; ev(b, 'break', f); } }
    else { f.stamina = Math.min(100, f.stamina + 24 * dt); if (f.stamina >= 40) f.broken = false; }

    // start moves
    if (idle && !f.shielding) {
      if ((i.special || i.specialBuf > 0) && f.charge >= 100) {
        f.charge = 0; f.spT = 0.0001; f.spDone = false; i.specialBuf = 0; f.face = o.x >= f.x ? 1 : -1; ev(b, 'charge', f, { id: f.id });
      } else if ((i.atk || i.atkBuf > 0) && f.cd <= 0) {
        f.atkT = 0.0001; f.atkDone = false; i.atkBuf = 0; f.face = o.x >= f.x ? 1 : -1; ev(b, 'swing', f, { face: f.face });
      }
      if ((i.jump || i.jumpBuf > 0) && f.y <= 0 && f.spT <= 0) { f.vy = JUMP; f.y = 0.01; i.jumpBuf = 0; ev(b, 'jump', f); }
    }
    dec(i, 'jumpBuf', dt); dec(i, 'atkBuf', dt); dec(i, 'specialBuf', dt);

    // hit moment
    if (f.frozen > 0) f.atkT = 0;
    if (f.atkT > 0) {
      f.atkT += dt;
      if (!f.atkDone && f.atkT >= ATK_HIT) {
        var near = Math.abs(o.x - f.x) < RANGE && Math.abs(o.y - f.y) < HIGH;
        if (near) {
          f.atkDone = true; f.combo = f.combo % 3 + 1; f.comboT = 1.6;
          var third = f.combo === 3;
          hurt(b, f, o, third ? 1.45 : 1, { kb: third ? 640 : 260, big: third });
        } else if (f.atkT > ATK_HIT + 0.09) f.atkDone = true;
      }
      if (f.atkT >= ATK_END) { f.atkT = 0; f.cd = f.a.cd; }
    }
    if (f.spT > 0) {
      f.spT += dt;
      if (!f.spDone && f.spT >= SP_HIT) { f.spDone = true; if (!b.over) special(b, f, o); }
      if (f.spT >= SP_END) f.spT = 0;
    }

    // movement
    var dir = (i.right ? 1 : 0) - (i.left ? 1 : 0), sp = 0;
    if (free && !f.shielding && f.spT <= 0) sp = dir * f.a.speed * (f.blind > 0 ? 0.55 : 1) * (f.atkT > 0 ? 0.45 : 1);
    if (f.id === 'trex' && f.spT > 0.12 && f.spT < SP_HIT && Math.abs(o.x - f.x) > BODY) sp = f.face * 1150;
    f.moving = Math.abs(sp) > 1;
    if (dir && f.moving && f.atkT <= 0 && f.spT <= 0) f.face = dir;
    if (!dir && idle && f.y <= 0) f.face = o.x >= f.x ? 1 : -1;
    f.vx += (sp - f.vx) * Math.min(1, dt * 16);
    f.x += (f.vx + f.kb) * dt;
    f.kb -= f.kb * Math.min(1, dt * 7);
    if (f.y > 0) { f.vy -= GRAV * f.a.grav * dt; f.y += f.vy * dt; if (f.y <= 0) { f.y = 0; f.vy = 0; ev(b, 'land', f); } }
    f.x = Math.max(-b.half, Math.min(b.half, f.x));
    return was;
  }

  // Reads the rhythm of repeated hits: after two hits in a row it may block or step back from the next one, and hit back.
  // A player who pauses, blocks or changes the rhythm is not read. Almost never happens at level 1.
  function guard(b, f, o, ai, skill, dt) {
    var i = f.input, r = b.rnd, swing = o.atkT > 0, d = Math.abs(o.x - f.x), away = o.x > f.x ? 'left' : 'right';
    if (swing && !ai.saw) {
      ai.row = ai.quiet < o.a.cd + 0.25 ? ai.row + 1 : 1; ai.quiet = 0;
      ai.next = ai.row >= 2 && r() < lerp(GUARD_LOW, GUARD_HIGH, skill) ? (f.stamina < 45 || r() < 0.25 ? 'dodge' : 'block') : '';
    }
    if (!swing && ai.saw) { ai.plan = ai.next; ai.next = ''; }
    if (o.spT > 0 && !ai.sawSp) ai.block = ai.row >= 2 && r() < lerp(GUARD_LOW, GUARD_HIGH, skill);
    ai.saw = swing; ai.sawSp = o.spT > 0;
    if (!swing) ai.quiet += dt;
    if (ai.quiet > o.a.cd + 0.25) { ai.plan = ''; ai.row = 0; }
    var sp = ai.block && o.spT > 0 && !o.spDone;
    if (!sp && (!ai.plan || d > 430 || f.frozen > 0 || f.blind > 0)) return false;
    if (!sp && swing && o.atkDone) {           // the hit is over: hit back
      ai.plan = ''; i.left = i.right = i.jump = i.shield = i.special = false; i.atk = d < RANGE; ai.t = 0.12; return true;
    }
    if (!sp && !swing && o.cd > 0.14) { if (o.cd < ATK_END + 0.14) i.atk = false; return false; }
    i.left = i.right = i.jump = i.atk = i.shield = i.special = false;
    if (!sp && ai.plan === 'dodge') i[away] = true; else i.shield = true;
    return true;
  }

  // The computer presses the same buttons as the player.
  function think(b, f, o, ai, skill, dt) {
    if (guard(b, f, o, ai, skill, dt)) return;
    ai.t -= dt; if (ai.t > 0) return;
    var i = f.input, r = b.rnd, d = Math.abs(o.x - f.x), to = o.x > f.x ? 'right' : 'left', away = to === 'left' ? 'right' : 'left';
    i.left = i.right = i.jump = i.atk = i.shield = i.special = false;
    ai.t = lerp(0.46, 0.2, skill) * (0.7 + 0.6 * r());
    if (f.blind > 0 && r() < 0.5) { i[r() < 0.5 ? to : away] = true; return; }
    if (f.charge >= 100 && r() < lerp(0.4, 0.85, skill)) {
      var reach = { phoenix: 9999, fox: 850, lion: 600, dragon: 620, trex: 480 }[f.id];
      if (d < reach && (f.id !== 'phoenix' || f.hp < f.maxHp * 0.75)) { i.special = true; return; }
    }
    if ((o.atkT > 0 || (o.spT > 0 && !o.spDone)) && d < (o.spT > 0 ? 700 : 350) && r() < lerp(0.1, 0.45, skill)) {
      if (o.spT > 0 && r() < 0.4) i.jump = true; else { i.shield = true; ai.t = 0.4; }
      return;
    }
    if (d > RANGE * 0.88) { i[to] = true; if (d > 420 && r() < 0.12) i.jump = true; return; }
    var q = r(), hit = lerp(0.52, 0.8, skill);
    if (q < hit) i.atk = true;
    else if (q < hit + 0.1) { i[away] = true; ai.t += 0.12; }
    else if (q < hit + 0.15) { i.jump = true; i[to] = true; }
  }

  // The screen changed size: bring both animals inside, without one on top of the other.
  AB.fit = function (b, half) {
    b.half = half;
    [b.p, b.e].forEach(function (f) { f.x = Math.max(-half, Math.min(half, f.x)); });
    apart(b);
  };
  function apart(b) {
    var p = b.p, e = b.e, gap = e.x - p.x, side = gap >= 0 ? 1 : -1, push = BODY - Math.abs(gap);
    if (push > 0 && Math.abs(p.y - e.y) < 170) {      // bodies do not overlap, also next to a wall
      p.x -= side * push / 2; e.x += side * push / 2;
      if (Math.abs(p.x) > b.half) { p.x = Math.sign(p.x) * b.half; e.x = p.x + side * BODY; }
      if (Math.abs(e.x) > b.half) { e.x = Math.sign(e.x) * b.half; p.x = e.x - side * BODY; }
    }
  }
  AB.step = function (b, dt) {
    if (b.hitstop > 0) { b.hitstop -= dt; return; }
    var p = b.p, e = b.e;
    if (b.intro > 0) { b.intro -= dt; if (b.intro <= 0) { b.intro = 0; ev(b, 'go', p); } }
    else if (!b.over) {
      b.time += dt;
      think(b, e, p, b.ai, b.skill, dt);
      if (b.bot) think(b, p, e, b.bot, b.bot.skill, dt);
    } else e.input = AB.emptyInput();
    act(b, p, e, dt); act(b, e, p, dt);
    apart(b);
    if (!b.over && (p.hp <= 0 || e.hp <= 0 || b.time >= AB.FIGHT_TIME)) {
      b.over = true; b.timeUp = p.hp > 0 && e.hp > 0;
      b.won = b.timeUp ? p.hp / p.maxHp >= e.hp / e.maxHp : e.hp <= 0;
      var loser = b.won ? e : p; loser.down = true; loser.shielding = false;
      ev(b, 'end', loser, { won: b.won });
    }
  };
})();
