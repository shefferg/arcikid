// מוח גדול - question generators (math / English / science) and the 60-second game loop.
"use strict";
window.BB = window.BB || {};

BB.play = (function () {
  // ------------------------------------------------------------ random helpers
  function rngFrom(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(r, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ------------------------------------------------------------ math
  function numDistractors(r, ans, spread) {
    const set = new Set([ans]);
    const cands = [ans + 1, ans - 1, ans + 2, ans - 2, ans + 10, ans - 10, ans + spread, ans - spread, ans + 3, ans - 3];
    let guard = 0;
    while (set.size < 4 && guard++ < 60) {
      const c = guard < 20 ? pick(r, cands) : ans + ri(r, -spread - 3, spread + 3);
      if (c >= 0 && c !== ans) set.add(c);
    }
    return shuffle(r, [...set]);
  }

  const FRUITS = ["🍎", "⭐", "🍓", "🐟", "🎈", "🍪", "🐥", "⚽"];

  function mathQ(level, r) {
    let a, b, ans, text, visual = "";
    const L = level;
    const op = (x, o, y) => `<span class="eq">${x} <b>${o}</b> ${y} <b>=</b> <span class="qmark">?</span></span>`;
    if (L === 1) {
      a = ri(r, 1, 5); b = ri(r, 1, 5); ans = a + b; text = op(a, "+", b);
      const f = pick(r, FRUITS);
      visual = `<div class="count-row"><span>${f.repeat(a)}</span><b>+</b><span>${f.repeat(b)}</span></div>`;
    } else if (L === 2) {
      a = ri(r, 3, 10); b = ri(r, 1, a); ans = a - b; text = op(a, "−", b);
      const f = pick(r, FRUITS);
      visual = `<div class="count-row"><span>${f.repeat(ans)}<s>${f.repeat(b)}</s></span></div>`;
    } else if (L === 3) {
      if (r() < 0.5) { a = ri(r, 5, 15); b = ri(r, 2, 20 - a); ans = a + b; text = op(a, "+", b); }
      else { a = ri(r, 10, 20); b = ri(r, 2, a - 1); ans = a - b; text = op(a, "−", b); }
    } else if (L === 4) {
      if (r() < 0.5) { a = ri(r, 12, 70); b = ri(r, 5, 99 - a); ans = a + b; text = op(a, "+", b); }
      else { a = ri(r, 30, 99); b = ri(r, 5, a - 5); ans = a - b; text = op(a, "−", b); }
    } else if (L === 5) {
      a = pick(r, [2, 5, 10]); b = ri(r, 1, 10); if (r() < 0.5) [a, b] = [b, a]; ans = a * b; text = op(a, "×", b);
    } else if (L === 6) {
      a = ri(r, 2, 10); b = ri(r, 2, 10); ans = a * b; text = op(a, "×", b);
    } else if (L === 7) {
      b = ri(r, 2, 10); ans = ri(r, 1, 10); a = b * ans; text = op(a, "÷", b);
    } else if (L === 8) {
      const kind = ri(r, 0, 2);
      if (kind === 0) { a = ri(r, 5, 40); ans = ri(r, 3, 40); b = a + ans;
        text = `<span class="eq">${a} <b>+</b> <span class="qmark">?</span> <b>=</b> ${b}</span>`; }
      else if (kind === 1) { a = ri(r, 2, 10); ans = ri(r, 2, 10); b = a * ans;
        text = `<span class="eq">${a} <b>×</b> <span class="qmark">?</span> <b>=</b> ${b}</span>`; }
      else { ans = ri(r, 10, 50); a = ri(r, 2, ans - 1); b = ans - a;
        text = `<span class="eq"><span class="qmark">?</span> <b>−</b> ${a} <b>=</b> ${b}</span>`; }
    } else if (L === 9) {
      a = ri(r, 2, 9); b = ri(r, 2, 6); const c = ri(r, 1, 20);
      const q = '<span class="qmark">?</span>';
      if (r() < 0.5) { ans = c + a * b; text = `<span class="eq" dir="ltr">${c} <b>+</b> ${a} <b>×</b> ${b} <b>=</b> ${q}</span>`; }
      else { ans = (a + c) * b; text = `<span class="eq" dir="ltr">(${a} <b>+</b> ${c}) <b>×</b> ${b} <b>=</b> ${q}</span>`; }
    } else {
      const k = ri(r, 0, 3);
      if (k === 0) { a = ri(r, 11, 20); b = ri(r, 3, 9); ans = a * b; text = op(a, "×", b); }
      else if (k === 1) { b = ri(r, 3, 12); ans = ri(r, 5, 12); a = b * ans; text = op(a, "÷", b); }
      else if (k === 2) { a = ri(r, 120, 600); b = ri(r, 50, 399); ans = a + b; text = op(a, "+", b); }
      else { a = ri(r, 300, 999); b = ri(r, 50, a - 50); ans = a - b; text = op(a, "−", b); }
    }
    const spread = ans > 50 ? 10 : ans > 20 ? 5 : 3;
    const opts = numDistractors(r, ans, spread);
    return {
      subject: "math", key: "m" + text,
      prompt: `${visual}<div class="q-math">${text}</div>`,
      answers: opts.map((v) => ({ html: `<span class="num">${v}</span>`, value: v })),
      correct: opts.indexOf(ans), reveal: String(ans),
    };
  }

  // ------------------------------------------------------------ English
  function wordPic(w) {
    return w[2].startsWith("#") ? `<span class="swatch" style="background:${w[2]}"></span>` : `<span class="pic">${w[2]}</span>`;
  }

  function englishQ(level, r) {
    let pool, lvlIdx;
    if (level >= 10) { lvlIdx = ri(r, 0, BB.WORDS.length - 1); pool = BB.WORDS[lvlIdx]; }
    else { lvlIdx = level - 1; pool = BB.WORDS[lvlIdx]; }
    // mix in a few words from earlier levels for review
    if (level > 1 && level < 10 && r() < 0.25) pool = BB.WORDS[ri(r, 0, level - 2)];
    const w = pick(r, pool);
    const others = shuffle(r, pool.filter((x) => x !== w)).slice(0, 3);
    const roll = r();
    const kind = level <= 1 ? (roll < 0.65 ? 0 : 1) : level <= 4 ? (roll < 0.5 ? 0 : roll < 0.85 ? 1 : 2) : (roll < 0.4 ? 0 : roll < 0.7 ? 1 : 2);
    if (kind === 0) { // picture + Hebrew -> English word
      const opts = shuffle(r, [w, ...others]);
      return {
        subject: "english", key: "e0" + w[0],
        prompt: `<div class="q-pic">${wordPic(w)}</div><div class="q-text">איך אומרים <b>${esc(w[1])}</b> באנגלית?</div>`,
        answers: opts.map((o) => ({ html: `<span class="en">${o[0]}</span>`, speak: o[0] })),
        correct: opts.indexOf(w), reveal: w[0], sayAfter: w[0],
      };
    }
    if (kind === 1) { // English word (spoken) -> picture
      const opts = shuffle(r, [w, ...others]);
      return {
        subject: "english", key: "e1" + w[0],
        prompt: `<div class="q-word"><button class="speak-btn" data-say="${esc(w[0])}" aria-label="להשמיע">🔊</button><span class="en big">${w[0]}</span></div><div class="q-text">מה זה?</div>`,
        answers: opts.map((o) => ({ html: `${wordPic(o)}<small>${esc(o[1])}</small>`, pic: true })),
        correct: opts.indexOf(w), reveal: w[1], sayFirst: w[0], sayAfter: w[0],
      };
    }
    // missing letter
    const word = w[0].replace(/ /g, "");
    const letters = [...word].map((c, i) => ({ c, i })).filter((x) => /[A-Z]/.test(x.c));
    const hole = pick(r, letters).i;
    const shown = [...w[0]].map((c, i) => i === hole ? "<span class='hole'>_</span>" : c === " " ? "&nbsp;" : c).join("");
    const correctL = w[0][hole];
    const set = new Set([correctL]);
    const ALPH = "AEIOUBCDGHKLMNPRSTWY";
    while (set.size < 4) set.add(ALPH[Math.floor(r() * ALPH.length)]);
    const opts = shuffle(r, [...set]);
    return {
      subject: "english", key: "e2" + w[0],
      prompt: `<div class="q-pic">${wordPic(w)}</div><div class="q-text">${esc(w[1])} - איזו אות חסרה?</div><div class="spell en">${shown}</div>`,
      answers: opts.map((o) => ({ html: `<span class="en letter">${o}</span>` })),
      correct: opts.indexOf(correctL), reveal: w[0], sayAfter: w[0],
    };
  }

  // ------------------------------------------------------------ science
  function scienceQ(level, r) {
    const pool = level >= 10 ? BB.SCIENCE[ri(r, 0, BB.SCIENCE.length - 1)] : BB.SCIENCE[level - 1];
    const q = pick(r, pool);
    const opts = shuffle(r, [q[1], q[2], q[3], q[4]]);
    return {
      subject: "science", key: "s" + q[0],
      prompt: `<div class="q-pic small"><span class="pic">${q[5]}</span></div><div class="q-text sci">${esc(q[0])}</div>`,
      answers: opts.map((o) => ({ html: `<span class="txt">${esc(o)}</span>` })),
      correct: opts.indexOf(q[1]), reveal: q[1], sayQ: q[0],
    };
  }

  // physics / robotics / electronics: practice bank + the questions of the lessons learned so far
  function labQ(subject, level, r) {
    const top = Math.max(3, level);
    const pool = BB.LABQ[subject].filter((q) => q[0] <= top).map((q) => q.slice(1))
      .concat(...BB.LESSONS[subject].slice(0, top).map((l) => l.filter((s) => s.k === "ask").map((s) => [s.t, ...s.o, s.pic || "🧪", s.code])));
    const q = pick(r, pool), opts = shuffle(r, q.slice(1, 5)), T = BB.app.gtext;
    return {
      subject, texts: true, key: subject + q[0],
      prompt: (q[6] ? `<div class="lab-code">${q[6].map((l) => `<div${l[0] === ">" ? ` class="in"` : ""}>${esc(l.replace(/^>/, ""))}</div>`).join("")}</div>` : `<div class="q-pic small"><span class="pic">${q[5]}</span></div>`) + `<div class="q-text sci">${esc(T(q[0]))}</div>`,
      answers: opts.map((o) => ({ html: `<span class="txt">${esc(T(o))}</span>` })),
      correct: opts.indexOf(q[1]), reveal: q[1],
    };
  }

  function makeQ(subject, level, r) {
    if (subject === "math") return mathQ(level, r);
    if (subject === "english") return englishQ(level, r);
    if (BB.LABQ[subject]) return labQ(subject, level, r);
    return scienceQ(level, r);
  }

  // daily challenge: the same 10 questions for everyone today
  function dailySet(dateStr) {
    let seed = 0;
    for (const ch of dateStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const r = rngFrom(seed);
    const plan = shuffle(r, ["math", "math", "math", "math", "english", "english", "english", "science", "science", "science"]);
    const seen = new Set();
    return plan.map((s) => {
      let q, guard = 0;
      do {
        const lvl = s === "math" ? ri(r, 3, 7) : s === "english" ? ri(r, 1, 6) : ri(r, 1, 6);
        q = makeQ(s, lvl, r);
      } while (seen.has(q.key) && guard++ < 20);
      seen.add(q.key);
      return q;
    });
  }

  // ------------------------------------------------------------ stars
  function starsFor(subject, correct) {
    const t = subject === "science" || BB.LABQ[subject] ? [4, 7, 10] : [5, 9, 13];
    return correct >= t[2] ? 3 : correct >= t[1] ? 2 : correct >= t[0] ? 1 : 0;
  }

  return { makeQ, dailySet, starsFor, rngFrom, shuffle, esc };
})();
