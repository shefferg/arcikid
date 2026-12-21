// מוח גדול - chess: rules engine, 10 lessons (every piece, every move) and a game against ArciMind
// in which every single move is explained in words.
"use strict";
window.BB = window.BB || {};

BB.chess = (function () {
  // ================================================================ rules
  // state: { b: 64 squares ("" or PNBRQK / pnbrqk, a8 = 0), w: white to move, c: castling rights, ep: square or -1, half }
  const FILES = "abcdefgh";
  const sq = (s) => (8 - +s[1]) * 8 + FILES.indexOf(s[0]);
  const nm = (i) => FILES[i % 8] + (8 - (i >> 3));
  const isW = (p) => p !== "" && p === p.toUpperCase();
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const val = (p) => VAL[p.toLowerCase()];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const HOPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const START = "ra8 nb8 bc8 qd8 ke8 bf8 ng8 rh8 pa7 pb7 pc7 pd7 pe7 pf7 pg7 ph7 " +
    "Pa2 Pb2 Pc2 Pd2 Pe2 Pf2 Pg2 Ph2 Ra1 Nb1 Bc1 Qd1 Ke1 Bf1 Ng1 Rh1";

  function setup(str, o) { // "Ke1 Rh1 ke8" - capital letter = white
    const b = Array(64).fill("");
    str.split(/\s+/).filter(Boolean).forEach((t) => { b[sq(t.slice(1))] = t[0]; });
    o = o || {};
    return { b, w: !o.black, c: o.castle || "", ep: o.ep ? sq(o.ep) : -1, half: 0 };
  }
  const newGame = () => setup(START, { castle: "KQkq" });

  function attacked(b, s, byW) {
    const r = s >> 3, c = s % 8;
    const at = (rr, cc) => (rr < 0 || rr > 7 || cc < 0 || cc > 7 ? null : b[rr * 8 + cc]);
    const is = (p, t) => p && p === (byW ? t.toUpperCase() : t);
    const pr = byW ? r + 1 : r - 1;
    if (is(at(pr, c - 1), "p") || is(at(pr, c + 1), "p")) return true;
    for (const [dr, dc] of HOPS) if (is(at(r + dr, c + dc), "n")) return true;
    for (const [dirs, t] of [[DIAG, "b"], [LINE, "r"]]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc, p = at(rr, cc);
        if (is(p, "k")) return true;
        while (p === "") { rr += dr; cc += dc; p = at(rr, cc); }
        if (is(p, t) || is(p, "q")) return true;
      }
    }
    return false;
  }
  const kingSq = (b, w) => b.indexOf(w ? "K" : "k");
  function inCheck(st, w) {
    w = w === undefined ? st.w : w;
    const k = kingSq(st.b, w);
    return k >= 0 && attacked(st.b, k, !w);
  }

  function pseudo(st, i) {
    const { b } = st, p = b[i], out = [];
    if (!p || isW(p) !== st.w) return out;
    const r = i >> 3, c = i % 8, w = st.w;
    const add = (t, extra) => out.push(Object.assign({ f: i, t, p, x: b[t] }, extra));
    const t = p.toLowerCase();
    if (t === "p") {
      const d = w ? -1 : 1, put = (to, extra) => {
        if ((to >> 3) === (w ? 0 : 7)) for (const q of "qrbn") add(to, Object.assign({ promo: w ? q.toUpperCase() : q }, extra));
        else add(to, extra);
      };
      const r1 = r + d;
      if (r1 < 0 || r1 > 7) return out;
      if (!b[r1 * 8 + c]) {
        put(r1 * 8 + c);
        if (r === (w ? 6 : 1) && !b[(r + 2 * d) * 8 + c]) add((r + 2 * d) * 8 + c, { dbl: true });
      }
      for (const dc of [-1, 1]) {
        if (c + dc < 0 || c + dc > 7) continue;
        const to = r1 * 8 + c + dc;
        if (b[to] && isW(b[to]) !== w) put(to);
        else if (to === st.ep && !b[to]) add(to, { ep: true, x: w ? "p" : "P" });
      }
      return out;
    }
    const step = (dr, dc, far) => {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const to = rr * 8 + cc;
        if (b[to]) { if (isW(b[to]) !== w) add(to); return; }
        add(to);
        if (!far) return;
        rr += dr; cc += dc;
      }
    };
    if (t === "n") HOPS.forEach(([a, z]) => step(a, z, false));
    if (t === "b" || t === "q" || t === "k") DIAG.forEach(([a, z]) => step(a, z, t !== "k"));
    if (t === "r" || t === "q" || t === "k") LINE.forEach(([a, z]) => step(a, z, t !== "k"));
    if (t === "k" && st.c) {
      const home = w ? 60 : 4, R = w ? "R" : "r";
      if (i === home && !attacked(b, home, !w)) {
        if (st.c.includes(w ? "K" : "k") && b[home + 3] === R && !b[home + 1] && !b[home + 2] &&
          !attacked(b, home + 1, !w) && !attacked(b, home + 2, !w)) add(home + 2, { castle: "K" });
        if (st.c.includes(w ? "Q" : "q") && b[home - 4] === R && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
          !attacked(b, home - 1, !w) && !attacked(b, home - 2, !w)) add(home - 2, { castle: "Q" });
      }
    }
    return out;
  }

  const CORNER = { 63: "K", 56: "Q", 7: "k", 0: "q", 60: "KQ", 4: "kq" };
  function make(st, m) {
    const b = st.b.slice();
    b[m.t] = m.promo || m.p; b[m.f] = "";
    if (m.ep) b[m.t + (st.w ? 8 : -8)] = "";
    if (m.castle === "K") { b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = ""; }
    if (m.castle === "Q") { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = ""; }
    let c = st.c;
    for (const s of [m.f, m.t]) if (c && CORNER[s]) for (const k of CORNER[s]) c = c.replace(k, "");
    return { b, w: !st.w, c, ep: m.dbl ? (m.f + m.t) / 2 : -1, half: m.x || m.p.toLowerCase() === "p" ? 0 : st.half + 1 };
  }
  function legal(st, from) {
    const out = [];
    for (let i = from === undefined ? 0 : from; i < (from === undefined ? 64 : from + 1); i++) {
      for (const m of pseudo(st, i)) if (!inCheck(make(st, m), st.w)) out.push(m);
    }
    return out;
  }
  function status(st) {
    const any = legal(st).length > 0, chk = inCheck(st);
    if (!any) return chk ? "mate" : "pat";
    const rest = st.b.filter((p) => p && p.toLowerCase() !== "k");
    if (!rest.length || (rest.length === 1 && "nb".includes(rest[0].toLowerCase()))) return "few";
    if (st.half >= 100) return "fifty";
    return chk ? "check" : "ok";
  }
  const keyOf = (st) => st.b.map((p) => p || ".").join("") + st.w + st.c + st.ep;

  // ================================================================ ArciMind's thinking
  const CP = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 0 };
  function evaluate(st) { // centipawns for the side to move
    let s = 0;
    for (let i = 0; i < 64; i++) {
      const p = st.b[i]; if (!p) continue;
      const w = isW(p), t = p.toLowerCase(), r = i >> 3, c = i % 8;
      const mid = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); // 0 edge .. 3 centre
      const up = w ? 7 - r : r;
      let v = CP[t];
      if (t === "p") v += up * 5 + mid * 6;
      else if (t === "n") v += mid * 14;
      else if (t === "b") v += mid * 8 + (up ? 6 : 0);
      else if (t === "q") v += mid * 3;
      else if (t === "k") v += up === 0 && (c === 6 || c === 2) ? 35 : -up * 8;
      s += w ? v : -v;
    }
    return st.w ? s : -s;
  }
  const order = (ms) => ms.sort((a, z) => (z.x ? val(z.x) * 10 - val(z.p) : -1) - (a.x ? val(a.x) * 10 - val(a.p) : -1));
  function quiet(st, a, z, d) {
    const base = evaluate(st);
    if (d === 0 || base >= z) return base;
    if (base > a) a = base;
    const caps = [];
    for (let i = 0; i < 64; i++) for (const m of pseudo(st, i)) if (m.x) caps.push(m);
    for (const m of order(caps)) {
      const n = make(st, m);
      if (inCheck(n, st.w)) continue;
      const v = -quiet(n, -z, -a, d - 1);
      if (v >= z) return v;
      if (v > a) a = v;
    }
    return a;
  }
  function search(st, d, a, z) {
    if (d === 0) return quiet(st, a, z, 4);
    const ms = legal(st);
    if (!ms.length) return inCheck(st) ? -100000 - d : 0;
    for (const m of order(ms)) {
      const v = -search(make(st, m), d - 1, -z, -a);
      if (v >= z) return v;
      if (v > a) a = v;
    }
    return a;
  }
  function think(st, level) { // level 0 easy (looks one step), 1 real thinking
    let best = null, bv = -Infinity;
    for (const m of order(legal(st))) {
      const n = make(st, m);
      let v;
      if (level === 0) v = legal(n).length ? -evaluate(n) + (Math.random() - 0.5) * 260 : inCheck(n) ? 1e6 : -500;
      else v = -search(n, 2, -Infinity, -(bv === -Infinity ? -Infinity : bv - 12)) + Math.random() * 12;
      if (v > bv) { bv = v; best = m; }
    }
    return best;
  }

  // ================================================================ words
  const NAME = { p: "רגלי", n: "פרש", b: "רץ", r: "צריח", q: "מלכה", k: "מלך" };
  const name = (p) => NAME[p.toLowerCase()];
  const fem = (p) => p.toLowerCase() === "q";
  const HOW = {
    p: "הרגלי הולך רק קדימה, צעד אחד (מהמקום ההתחלתי מותר גם שניים), ואוכל רק באלכסון.",
    n: "הפרש קופץ בצורת האות ר: שני צעדים ישר ואחד הצידה. רק לו מותר לקפוץ מעל כלים!",
    b: "הרץ זז באלכסון כמה משבצות שרוצים, ותמיד נשאר על אותו צבע.",
    r: "הצריח זז ישר: קדימה, אחורה, ימינה ושמאלה, כמה משבצות שרוצים.",
    q: "המלכה הכי חזקה: זזה גם ישר כמו צריח וגם באלכסון כמו רץ.",
    k: "המלך זז צעד אחד לכל כיוון. אסור לו להיכנס למשבצת שמאיימים עליה.",
  };
  const pts = (p) => (val(p) === 1 ? "נקודה אחת" : val(p) + " נקודות");

  // the most valuable piece of `w` that the other side can win right now (st: other side to move)
  function hanging(st) {
    let best = null;
    for (const m of legal(st)) {
      if (!m.x || m.ep) continue;
      const gain = val(m.x) - (attacked(st.b, m.t, !st.w) ? val(m.p) : 0);
      if (gain > 0 && (!best || gain > best.gain)) best = { gain, m };
    }
    return best && best.m;
  }

  // explains one move. who: "me" = the child (white), "ai" = ArciMind (black), "hint" = a suggestion
  function explain(st, m, who) {
    const n = make(st, m), t = m.p.toLowerCase(), P = name(m.p), f = fem(m.p);
    const mine = who === "ai" ? "שלי" : "שלך", yours = who === "ai" ? "שלך" : "שלי";
    const a = [];
    if (m.castle) {
      a.push((who === "hint" ? "כדאי לעשות" : who === "ai" ? "עשיתי" : "עשית") + (m.castle === "K" ? " הצרחה קצרה" : " הצרחה ארוכה") +
        "! המלך זז שתי משבצות לכיוון הצריח, והצריח קופץ לצד השני שלו. עכשיו המלך מוגן.");
    } else {
      const go = who === "hint" ? "כדאי להזיז את ה" : who === "ai" ? "הזזתי את ה" : "הזזת את ה";
      if (m.ep) a.push(`${go}${P} מ-${nm(m.f)} ל-${nm(m.t)}. זאת הכאה דרך הילוכו! הרגלי השני קפץ שני צעדים ונחת ממש לידו, אז מותר לאכול אותו כאילו זז רק צעד אחד.`);
      else if (m.x) a.push(`${go}${P} מ-${nm(m.f)} ל-${nm(m.t)} ולאכול שם ${m.x.toLowerCase() === "q" ? "מלכה" : name(m.x)}`.replace("ולאכול שם", who === "hint" ? "ולאכול שם" : who === "ai" ? "ואכלתי שם" : "ואכלת שם") +
        ` (${pts(m.x)}). ` + (t === "p" ? "זוכרים? רגלי אוכל רק באלכסון." : ""));
      else {
        a.push(`${go}${P} מ-${nm(m.f)} ל-${nm(m.t)}.`);
        if (who !== "hint") a.push(m.dbl ? "מהמקום ההתחלתי מותר לרגלי לקפוץ שני צעדים." : t === "p" ? "הרגלי מתקדם צעד אחד קדימה." :
          t === "n" ? "הפרש קפץ בצורת ר." : t === "b" ? "הרץ זז באלכסון." : t === "r" ? "הצריח זז בקו ישר." :
            t === "k" ? "המלך זז צעד אחד." : (m.f >> 3) === (m.t >> 3) || m.f % 8 === m.t % 8 ? "המלכה זזה ישר, כמו צריח." : "המלכה זזה באלכסון, כמו רץ.");
      }
      if (m.promo) a.push(`הכתרה! הרגלי הגיע לסוף הלוח והפך ל${name(m.promo)} 👑`);
    }
    const s = kingSq(n.b, n.w) < 0 ? "ok" : status(n);
    if (s === "mate") a.push("שח-מט! המלך מאוים ואין לו לאן לברוח 🏁");
    else if (s === "pat") a.push("פט! אין מהלך חוקי ואין שח, אז זה תיקו.");
    else {
      if (s === "check") a.push(who === "ai" ? "שח! המלך שלך מאוים, וחייבים להציל אותו עכשיו." : who === "hint" ? "זה ייתן שח!" : "שח! המלך שלי מאוים.");
      // why: what does the piece attack from its new square?
      let target = null;
      const flipped = Object.assign({}, n, { w: st.w, ep: -1, c: "" });
      for (const k of pseudo(flipped, m.t)) {
        if (!k.x || k.x.toLowerCase() === "k") continue;
        if ((val(k.x) > val(k.p) || !attacked(n.b, k.t, !st.w)) && (!target || val(k.x) > val(target.x))) target = k;
      }
      const home = (st.w ? 7 : 0) === m.f >> 3;
      const centre = [27, 28, 35, 36].includes(m.t);
      if (target) a.push(`${f ? "היא מאיימת" : "הוא מאיים"} עכשיו על ה${name(target.x)} ${yours} ב-${nm(target.t)}.`);
      else if (t === "p" && centre) a.push("ככה תופסים את מרכז הלוח ופותחים דרך לכלים האחרים.");
      else if ((t === "n" || t === "b") && home && !m.x) a.push("טוב להוציא פרשים ורצים מוקדם - ככה הם עוזרים בקרב.");
      if (who === "me") {
        const h = hanging(n);
        if (h) a.push(`⚠️ {שים|שימי} לב: ה${name(h.x)} ${mine} ב-${nm(h.t)} בסכנה! אפשר לבטל את המהלך ולחשוב שוב.`);
      } else if (who === "ai" && s !== "check") {
        const own = Object.assign({}, n, { w: false, ep: -1 });
        const h = hanging(own); // what black could win next: a warning for the child
        if (h && !(target && target.t === h.t)) a.push(`👀 {שים|שימי} לב: ה${name(h.x)} שלך ב-${nm(h.t)} ${fem(h.x) ? "מאוימת" : "מאוים"}.`);
      }
    }
    return a.join(" ");
  }

  // ================================================================ pieces (SVG)
  const SHAPES = {
    p: `<path d="M36 80 Q47 62 43 50 H57 Q53 62 64 80Z"/><circle cx="50" cy="33" r="18"/><ellipse cx="50" cy="52" rx="17" ry="5"/>`,
    r: `<path d="M31 80 L36 42 H64 L69 80Z"/><path d="M27 44 V17 H38 V25 H45 V17 H55 V25 H62 V17 H73 V44Z"/>`,
    b: `<path d="M35 80 Q46 64 42 54 H58 Q54 64 65 80Z"/><path d="M50 15 Q75 36 62 54 H38 Q25 36 50 15Z"/><circle cx="50" cy="12" r="6"/><ellipse cx="50" cy="55" rx="18" ry="5"/><path d="M57 21 L50 31" class="ln"/>`,
    n: `<path d="M32 80 Q31 66 45 55 L32 59 Q19 58 23 45 L37 28 L38 11 L50 19 Q77 25 74 55 Q73 69 69 80Z"/><path d="M56 23 Q70 34 66 60" class="ln"/><circle cx="28" cy="49" r="2" class="dk"/>`,
    q: `<path d="M34 80 L40 54 H60 L66 80Z"/><path d="M22 24 L35 56 H65 L78 24 L62 36 L50 15 L38 36Z"/><circle cx="22" cy="22" r="5"/><circle cx="50" cy="13" r="5.5"/><circle cx="78" cy="22" r="5"/><ellipse cx="50" cy="56" rx="18" ry="5"/>`,
    k: `<path d="M34 80 L40 56 H60 L66 80Z"/><path d="M34 57 Q15 30 41 29 Q50 31 59 29 Q85 30 66 57Z"/><path d="M46 5 h8 v7 h7 v8 h-7 v9 h-8 v-9 h-7 v-8 h7z"/><ellipse cx="50" cy="57" rx="19" ry="5"/>`,
  };
  const FACE = { p: [43, 57, 33], r: [43, 57, 53], b: [43, 57, 41], n: [43, 43, 36], q: [43, 57, 46], k: [42, 58, 43] };
  function piece(p) {
    const t = p.toLowerCase(), w = isW(p), [x1, x2, y] = FACE[t], eye = w ? "#24124a" : "#fff";
    const eyes = (x1 === x2 ? [x1] : [x1, x2]).map((x) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${eye}"/><circle cx="${x + 1.2}" cy="${y - 1.2}" r="1.2" fill="${w ? "#fff" : "#24124a"}"/>`).join("");
    const smile = x1 === x2 ? "" : `<path d="M46 ${y + 6} Q50 ${y + 10} 54 ${y + 6}" fill="none" stroke="${eye}" stroke-width="2" stroke-linecap="round"/>`;
    return `<svg class="cp ${w ? "cw" : "cb"}" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="92" rx="31" ry="5" fill="#000" opacity=".22"/>` +
      `<g class="body">${SHAPES[t]}<path d="M23 91 Q23 78 35 78 H65 Q77 78 77 91Z"/></g><path d="M31 85 Q34 82 42 82" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none" opacity=".6"/>${eyes}${smile}</svg>`;
  }

  // ================================================================ lessons
  // info: explanation (sel = show where that piece can go) · do: make a move that reaches the goal
  // stars: collect all stars · tap: find a square · ask: pick an answer (first option is the right one)
  const LESSONS = [
    [ // 1
      { k: "info", b: START, t: "ברוכים הבאים לשחמט! שני צבאות עומדים זה מול זה: הלבן למטה והסגול למעלה. {אתה|את} הלבן, והלבן תמיד מתחיל." },
      { k: "info", b: "", t: "הלוח הוא 8 על 8 - ביחד 64 משבצות, בהירות וכהות. לכל משבצת יש שם: אות ומספר. האותיות a עד h בשורה למטה, והמספרים 1 עד 8 בצד." },
      { k: "tap", b: "", sq: "e4", t: "{מצא|מצאי} את המשבצת e4: קודם האות e למטה, ואז עולים עד השורה 4. {לחץ|לחצי} עליה!" },
      { k: "tap", b: "", sq: "b6", t: "מעולה! ועכשיו {מצא|מצאי} את b6." },
      { k: "info", b: START, m: "a1 h1 b1 g1 c1 f1", t: "ככה מסדרים: בפינות עומדים הצריחים, לידם הפרשים, ואחריהם הרצים." },
      { k: "info", b: START, m: "d1 e1 d8 e8", t: "באמצע עומדים המלכה והמלך. טריק לזכור: המלכה עומדת על הצבע שלה - הלבנה על משבצת בהירה!" },
      { k: "info", b: START, m: "a2 b2 c2 d2 e2 f2 g2 h2", t: "בשורה הקדמית עומדים 8 רגלים, ששומרים על כולם." },
      { k: "info", b: "Pa4 Nb4 Bc4 Rd4 Qe4 Kf4", t: "כל כלי שווה נקודות: רגלי 1, פרש 3, רץ 3, צריח 5, מלכה 9. למלך אין מחיר - בלעדיו מפסידים!" },
      { k: "ask", b: "kg8 pf7 pg7 ph7 Ra8 Kg1", t: "מה המטרה של המשחק?", o: ["לתפוס את המלך - שח-מט", "לאכול את כל הרגלים", "להגיע ראשון לסוף הלוח"], ok: "נכון! מאיימים על המלך כך שאין לו לאן לברוח. קוראים לזה שח-מט." },
    ],
    [ // 2 pawn
      { k: "info", b: "Pe2", sel: "e2", t: "זה הרגלי (קוראים לו גם חייל). הוא הולך רק קדימה, צעד אחד. מהמקום ההתחלתי מותר לו גם שני צעדים! הנקודות מראות לאן אפשר ללכת." },
      { k: "do", b: "Pe2", g: { to: "e4" }, t: "{הזז|הזיזי} את הרגלי שני צעדים קדימה, ל-e4. {לחץ|לחצי} עליו ואז על המשבצת." },
      { k: "info", b: "Pe4 pd5 pe5 pf5", sel: "e4", t: "הפתעה: הרגלי הולך ישר, אבל אוכל רק באלכסון! הרגלי שעומד מולו חוסם אותו, אבל את שני אלה שבאלכסון מותר לאכול." },
      { k: "do", b: "Pc3 pd4 pc4", g: { cap: "d4" }, t: "{אכול|אכלי} את הרגלי הסגול!" },
      { k: "info", b: "Pe4 pe5", sel: "e4", t: "כאן שני הרגלים תקועים אף מול אף. אין להם לאן לזוז, ורגלי אף פעם לא הולך אחורה." },
      { k: "do", b: "Pa7", g: { promo: 1 }, t: "לרגלי יש כוח סודי: כשהוא מגיע לסוף הלוח הוא הופך לכלי אחר! {הזז|הזיזי} אותו ל-a8 {ובחר|ובחרי} במה להפוך." },
      { k: "ask", b: "Pe4 pd5", t: "איך רגלי אוכל?", o: ["באלכסון קדימה", "ישר קדימה", "אחורה"], ok: "נכון! הולך ישר, אוכל באלכסון. הרגלי שווה נקודה אחת." },
    ],
    [ // 3 rook
      { k: "info", b: "Rd4", sel: "d4", t: "זה הצריח. הוא זז בקו ישר - קדימה, אחורה, ימינה ושמאלה - כמה משבצות שרוצים." },
      { k: "info", b: "Rd4 Pd6 pg4", sel: "d4", t: "הצריח לא קופץ מעל כלים. כלי שלנו עוצר אותו, וכלי של היריב אפשר לאכול ולעמוד במקומו." },
      { k: "stars", b: "Ra1", st: "a7 h7 h2", t: "{אסוף|אספי} את כל הכוכבים עם הצריח!" },
      { k: "do", b: "Rd2 Pa2 pd7 pf5", g: { cap: "d7" }, t: "איזה רגלי הצריח יכול לאכול? {אכול|אכלי} אותו!" },
      { k: "ask", b: "Rd4", t: "כמה נקודות שווה צריח?", o: ["5", "1", "9"], ok: "נכון! הצריח שווה 5 נקודות, כמו חמישה רגלים." },
    ],
    [ // 4 bishop
      { k: "info", b: "Bd4", sel: "d4", t: "זה הרץ. הוא זז רק באלכסון, כמה משבצות שרוצים." },
      { k: "info", b: "Bc1 Bf1", m: "c1 f1", t: "לכל צבא יש שני רצים: אחד על משבצות בהירות ואחד על כהות. רץ אף פעם לא מחליף צבע!" },
      { k: "stars", b: "Bc1", st: "g5 e7 b4", t: "{אסוף|אספי} את הכוכבים באלכסונים!" },
      { k: "do", b: "Bf1 Pg2 pb5 pf6", g: { cap: "b5" }, t: "{אכול|אכלי} את הרגלי שנמצא באלכסון של הרץ." },
      { k: "ask", b: "Bd4", t: "רץ שמתחיל על משבצת כהה - יכול להגיע לבהירה?", o: ["לא, אף פעם", "כן, אם הוא זז רחוק", "רק כשהוא אוכל"], ok: "נכון! הוא נשאר על הצבע שלו כל המשחק. הרץ שווה 3 נקודות." },
    ],
    [ // 5 queen
      { k: "info", b: "Qd4", sel: "d4", t: "זאת המלכה - הכלי הכי חזק! היא זזה גם ישר כמו צריח וגם באלכסון כמו רץ, כמה משבצות שרוצים." },
      { k: "stars", b: "Qd1", st: "d7 h3 a3", t: "{אסוף|אספי} את הכוכבים עם המלכה!" },
      { k: "do", b: "Qd1 pa5 ph5", g: { cap: "h5" }, t: "יש כאן שני רגלים. לאחד מהם המלכה מגיעה בצעד אחד - {אכול|אכלי} אותו!" },
      { k: "info", b: "Qd4 pe6 pd7", m: "d5", t: "זהירות! המלכה שווה 9 נקודות. אם היא תלך ל-d5 הרגלי יאכל אותה. לפני כל מהלך בודקים: מי יכול לאכול אותי שם?" },
      { k: "ask", b: "Qd4", t: "מה המלכה לא יכולה לעשות?", o: ["לקפוץ כמו פרש", "לזוז באלכסון", "לזוז אחורה"], ok: "נכון! רק הפרש קופץ." },
    ],
    [ // 6 knight
      { k: "info", b: "Nd4", sel: "d4", t: "זה הפרש, הסוס של השחמט! הוא זז בצורת האות ר: שני צעדים ישר ועוד אחד הצידה." },
      { k: "info", b: "Nd4 Pd5 Pd3 Pc4 Pe4 pc5 pe5 pc3 pe3", sel: "d4", t: "הפרש הוא היחיד שקופץ מעל כלים! גם כשכולם מסביבו, הוא פשוט מדלג." },
      { k: "stars", b: "Nb1", st: "c3 e4 f6", t: "{קפוץ|קפצי} עם הפרש {ואסוף|ואספי} את הכוכבים!" },
      { k: "do", b: "Ng1 Pf2 Pg2 Ph2 pe2 ph4", g: { cap: "e2" }, t: "הפרש כלוא מאחורי הרגלים? לא נורא! {קפוץ|קפצי} {ואכול|ואכלי} את הרגלי ב-e2." },
      { k: "ask", b: "Nd4", sel: "d4", t: "הפרש עומד על משבצת כהה. על איזה צבע הוא ינחת?", o: ["בהיר", "כהה", "פעם ככה ופעם ככה"], ok: "נכון! בכל קפיצה הפרש מחליף צבע. הוא שווה 3 נקודות." },
    ],
    [ // 7 king
      { k: "info", b: "Kd4", sel: "d4", t: "זה המלך - הכלי הכי חשוב! הוא זז צעד אחד לכל כיוון." },
      { k: "info", b: "Kd4 rh5", sel: "d4", t: "למלך אסור להיכנס למשבצת שמאיימים עליה. הצריח שומר על כל השורה 5, ולכן המלך לא יכול לעלות אליה." },
      { k: "stars", b: "Ke1", st: "e2 f3", t: "{טייל|טיילי} עם המלך {ואסוף|ואספי} את הכוכבים." },
      { k: "do", b: "Kd4 rd5 pa7", g: { cap: "d5" }, t: "הצריח נצמד למלך ואף אחד לא שומר עליו. גם מלך יודע לאכול - {אכול|אכלי} אותו!" },
      { k: "ask", b: "Kd4 rh5", t: "לאן אסור למלך ללכת?", o: ["למשבצת שמאיימים עליה", "אחורה", "באלכסון"], ok: "נכון! שומרים על המלך כל המשחק." },
    ],
    [ // 8 check, mate, stalemate
      { k: "info", b: "ke8 Re1 Kg1", m: "e8 e1", t: "כשמאיימים על המלך אומרים 'שח!'. כאן הצריח הלבן מאיים על המלך הסגול. מי שקיבל שח חייב להציל את המלך מיד." },
      { k: "do", b: "ke8 Ra1 Kg1", g: { check: 1 }, t: "{תן|תני} שח עם הצריח!" },
      { k: "do", b: "Ke1 Pd2 Pf2 re8 kg8", g: { any: 1 }, t: "עכשיו שח עליך! דרך הצלה ראשונה: לברוח. {הזז|הזיזי} את המלך למקום בטוח." },
      { k: "do", b: "Kg1 Pf2 Pg2 Ph2 Bd3 re1 kg8", g: { to: "f1" }, t: "דרך הצלה שנייה: לחסום. {שים|שימי} את הרץ בין הצריח למלך." },
      { k: "do", b: "Kg1 Pf2 Pg2 Ph2 Ba5 re1 kg8", g: { cap: "e1" }, t: "דרך הצלה שלישית: לאכול את מי שמאיים!" },
      { k: "info", b: "kg8 pf7 pg7 ph7 Ra8 Kg1", m: "g8 a8", t: "וזה שח-מט: יש שח, ואי אפשר לברוח, לחסום או לאכול. המלך הסגול כלוא מאחורי הרגלים שלו - והלבן ניצח!" },
      { k: "do", b: "kh8 pg7 ph7 Re1 Kg1", g: { mate: 1 }, t: "{תורך|תורך}: שח-מט במהלך אחד!" },
      { k: "info", b: "ka8 Qb6 Kc2", m: "a8 b6", t: "וזה פט: תורו של הסגול, אין עליו שח, אבל אין לו שום מהלך מותר. פט הוא תיקו! כשמנצחים - נזהרים לא לעשות פט." },
      { k: "ask", b: "ka8 Qb6 Kc2", t: "מה ההבדל בין מט לפט?", o: ["במט יש שח, בפט אין", "אין הבדל", "בפט מנצחים"], ok: "בדיוק! מט = ניצחון, פט = תיקו." },
    ],
    [ // 9 special moves
      { k: "info", b: "Ke1 Rh1 Pf2 Pg2 Ph2 ke8", castle: "K", sel: "e1", t: "הצרחה: המהלך היחיד שבו זזים שני כלים ביחד! המלך זז שתי משבצות לכיוון הצריח, והצריח קופץ לצד השני שלו." },
      { k: "do", b: "Ke1 Rh1 Pf2 Pg2 Ph2 ke8", castle: "K", g: { castle: "K" }, t: "{עשה|עשי} הצרחה קצרה: {לחץ|לחצי} על המלך ואז על g1." },
      { k: "do", b: "Ke1 Ra1 Pa2 Pb2 Pc2 ke8", castle: "Q", g: { castle: "Q" }, t: "ועכשיו הצרחה ארוכה, לצד של המלכה: המלך ל-c1." },
      { k: "info", b: "Ke1 Rh1 rf8 kh8", castle: "K", sel: "e1", m: "f1", t: "מתי אסור להצריח? אם המלך או הצריח כבר זזו, אם יש כלים ביניהם, אם יש שח, או אם המלך עובר או נוחת במשבצת מאוימת - כמו כאן, f1." },
      { k: "do", b: "Pb7 Kg1 kh5", g: { promo: 1 }, t: "הכתרה: רגלי שמגיע לסוף הלוח הופך למלכה, צריח, רץ או פרש. {הזז|הזיזי} ל-b8 {ובחר|ובחרי}!" },
      { k: "info", b: "Pe5 pd5 Kg1 kg8", ep: "d6", sel: "e5", last: "d7 d5", t: "הכאה דרך הילוכו: הרגלי הסגול קפץ שני צעדים, מ-d7 ל-d5, ונחת צמוד לרגלי שלנו. מותר לאכול אותו כאילו זז רק צעד אחד!" },
      { k: "do", b: "Pe5 pd5 Kg1 kg8", ep: "d6", last: "d7 d5", g: { ep: 1 }, t: "{אכול|אכלי} אותו: {הזז|הזיזי} את הרגלי באלכסון ל-d6. הרגלי ב-d5 ייעלם!" },
      { k: "ask", b: "Pe5 pd5 Kg1 kg8", t: "מתי מותר להכות דרך הילוכו?", o: ["רק מיד בתור הבא", "מתי שרוצים", "רק בסוף המשחק"], ok: "נכון! אם מחכים תור אחד - כבר אי אפשר." },
    ],
    [ // 10 tricks
      { k: "do", b: START, castle: "KQkq", g: { to: "e4 d4" }, t: "טיפ 1 - מתחילים מהמרכז! {הזז|הזיזי} את הרגלי של המלך או של המלכה שני צעדים." },
      { k: "info", b: "ra8 bc8 qd8 ke8 bf8 ng8 rh8 pa7 pb7 pc7 pd7 pf7 pg7 ph7 nc6 pe5 Pe4 Nf3 Bc4 Pa2 Pb2 Pc2 Pd2 Pf2 Pg2 Ph2 Ra1 Nb1 Bc1 Qd1 Rf1 Kg1", m: "f3 c4 g1", t: "טיפ 2 - ככה נראית פתיחה טובה: רגלי במרכז, פרש ורץ בחוץ, והמלך מוגן אחרי הצרחה." },
      { k: "do", b: "Nd5 ke8 ra8 Kg1", g: { to: "c7" }, t: "טריק המזלג: כלי אחד מאיים על שניים בבת אחת! {מצא|מצאי} קפיצה של הפרש שמאיימת גם על המלך וגם על הצריח." },
      { k: "info", b: "ke8 ne6 Re1 Kg1", black: 1, sel: "e6", m: "e8 e1", t: "טריק הריתוק: הפרש הסגול לא יכול לזוז בכלל! אם הוא יזוז, הצריח שלנו יתפוס את המלך." },
      { k: "do", b: "kg8 pf7 pg7 ph7 Qd1 Kg1", g: { mate: 1 }, t: "מט במהלך אחד עם המלכה!" },
      { k: "do", b: "kg8 Kg6 Qb2", g: { mate: 1 }, t: "ועוד אחד: המלך והמלכה עובדים ביחד. {מצא|מצאי} מט!" },
      { k: "ask", b: START, t: "מה שואלים לפני כל מהלך?", o: ["מה היריב מאיים לעשות?", "איזה כלי הכי יפה?", "מה השעה?"], ok: "בול! ככה חושבים אלופים. עכשיו {אתה מוכן|את מוכנה} למשחק אמיתי נגדי!" },
    ],
  ];

  function reached(st, m, g) {
    if (g.any) return true;
    if (g.to) return g.to.split(" ").includes(nm(m.t));
    if (g.cap) return !!m.x && nm(m.t) === g.cap;
    if (g.castle) return m.castle === g.castle;
    if (g.promo) return !!m.promo;
    if (g.ep) return !!m.ep;
    const s = status(make(st, m));
    return g.mate ? s === "mate" : s === "check" || s === "mate";
  }

  // ================================================================ screen
  const $ = (s) => document.querySelector(s);
  const T = (s) => BB.app.gtext(s);
  const html = (s) => BB.play.esc(s).replace(/(^|[^a-zA-Z0-9])([a-h][1-8])(?![a-zA-Z0-9])/g, "$1<bdi class=\"sqn\">$2</bdi>");
  const V = { mode: "", st: null, sel: -1, moves: [], last: null, marks: [], stars: [], lock: true, token: 0 };
  let L = null, P = null; // lesson run / full game

  function draw(anim) {
    const el = $("#c-board"), st = V.st, chk = inCheck(st) ? kingSq(st.b, st.w) : -1;
    const dots = {}; V.moves.forEach((m) => { dots[m.t] = m.x ? "cap" : "dot"; });
    let h = "";
    for (let i = 0; i < 64; i++) {
      const r = i >> 3, c = i % 8, p = st.b[i];
      const cls = ["sq", (r + c) % 2 ? "dk" : "lt", i === V.sel ? "sel" : "", dots[i] || "", V.marks.includes(i) ? "mark" : "",
        V.last && (V.last.f === i || V.last.t === i) ? "last" : "", i === chk ? "chk" : "", V.hint && V.hint.includes(i) ? "hint" : ""].filter(Boolean).join(" ");
      let mv = "";
      if (anim && V.last) {
        let from = V.last.t === i ? V.last.f : -1;
        if (V.last.castle === "K" && i === V.last.f + 1) from = V.last.f + 3;
        if (V.last.castle === "Q" && i === V.last.f - 1) from = V.last.f - 4;
        if (from >= 0) mv = ` slide" style="--dx:${(from % 8 - c) * 100}%;--dy:${((from >> 3) - r) * 100}%`;
      }
      const label = nm(i) + (p ? " " + name(p) + (isW(p) ? " לבן" : " סגול") : "");
      h += `<button class="${cls}" data-i="${i}" aria-label="${label}">` +
        (c === 0 ? `<i class="rk-n">${8 - r}</i>` : "") + (r === 7 ? `<i class="fl-n">${FILES[c]}</i>` : "") +
        (V.stars.includes(i) ? `<span class="c-star">⭐</span>` : "") + (p ? `<span class="pc${mv}">${piece(p)}</span>` : "") + `</button>`;
    }
    el.innerHTML = h;
  }
  function say(text, mood, quietly) {
    const s = T(text);
    $("#c-text").innerHTML = html(s);
    $("#c-face").innerHTML = BB.art.arcimind(mood || "");
    V.spoken = s;
    if (!quietly) BB.audio.say(s, "he-IL");
  }
  function open(title) {
    V.token++; BB.audio.hush();
    BB.app.show("chess");
    $("#c-title").textContent = title;
    $("#c-promo").classList.remove("show");
    $("#c-log").innerHTML = "";
    Object.assign(V, { sel: -1, moves: [], last: null, marks: [], stars: [], hint: null, lock: true });
  }
  function later(ms, fn) { const t = V.token; setTimeout(() => { if (t === V.token) fn(); }, ms); }
  function leave() { V.token++; V.lock = true; $("#c-promo").classList.remove("show"); BB.audio.hush(); }

  // ------------------------------------------------------------ lessons
  function startLesson(n) {
    open(`♟️ שיעור ${n}: ${BB.SUBJECTS.chess.levels[n - 1]}`);
    V.mode = "lesson"; L = { n, i: 0, miss: 0, steps: LESSONS[n - 1] };
    BB.audio.music("music_home");
    step();
  }
  const squares = (s) => (s ? s.split(" ").map(sq) : []);
  function setStep(s) {
    V.st = setup(s.b, { castle: s.castle, ep: s.ep, black: s.black });
    const l = squares(s.last);
    Object.assign(V, { sel: -1, moves: [], marks: squares(s.m), stars: squares(s.st), hint: null, last: l.length ? { f: l[0], t: l[1] } : null });
    if (s.sel) { V.sel = sq(s.sel); V.moves = legal(V.st, V.sel); }
  }
  function step() {
    const s = L.steps[L.i];
    setStep(s); L.tries = 0; L.done = s.k === "info";
    V.lock = s.k === "info" || s.k === "ask";
    draw(false); say(s.t, "");
    $("#c-dots").innerHTML = L.steps.map((_, i) => `<i class="${i < L.i ? "on" : i === L.i ? "now" : ""}"></i>`).join("");
    const a = $("#c-acts");
    if (s.k === "ask") {
      a.innerHTML = BB.play.shuffle(Math.random, s.o.map((t, i) => ({ t, i })))
        .map((o) => `<button class="btn c-opt" data-o="${o.i}">${html(o.t)}</button>`).join("");
    } else buttons();
  }
  function buttons() {
    $("#c-acts").innerHTML = (L.i ? `<button class="btn c-prev">הקודם</button>` : "") +
      (L.done ? `<button class="btn go c-next">${L.i === L.steps.length - 1 ? "סיימתי! 🎉" : "הבא ⬅"}</button>` : `<span class="c-turn">👆 ${T("{תורך|תורך}!")}</span>`);
  }
  function success(text) {
    L.done = true; V.lock = true; V.hint = null;
    BB.audio.play("correct"); BB.app.confetti(30);
    say(text, "happy"); buttons();
  }
  function lessonMove(m) {
    const s = L.steps[L.i], before = V.st;
    if (s.k === "stars") {
      V.st = Object.assign(make(before, m), { w: true }); V.last = m; draw(true);
      if (V.stars.includes(m.t)) {
        V.stars = V.stars.filter((x) => x !== m.t); BB.audio.play("star");
        later(260, () => draw(false));
        if (!V.stars.length) { V.lock = true; later(400, () => success("כל הכבוד! אספת את כל הכוכבים ⭐")); } else say(`יופי! נשארו עוד ${V.stars.length === 1 ? "כוכב אחד" : V.stars.length + " כוכבים"}.`, "happy");
      } else BB.audio.play("move");
      return;
    }
    const ok = reached(before, m, s.g);
    V.st = make(before, m); V.last = m; V.lock = true; draw(true);
    BB.audio.play(m.x ? "capture" : "move");
    if (ok) later(350, () => success("נכון! " + explain(before, m, "me").replace(/⚠️.*$/, "")));
    else {
      L.miss++; L.tries++;
      later(450, () => { BB.audio.play("wrong"); say("זה מהלך מותר, אבל לא מה שחיפשנו. {נסה|נסי} שוב! " + (L.tries > 1 ? "סימנתי לך רמז." : ""), "oops"); });
      later(1700, () => {
        setStep(s); V.lock = false;
        if (L.tries > 1) { const g = legal(V.st).find((k) => reached(V.st, k, s.g)); if (g) V.hint = [g.f, g.t]; }
        draw(false);
      });
    }
  }
  function lessonTap(i) {
    const s = L.steps[L.i];
    if (i === sq(s.sq)) { V.marks = [i]; draw(false); success(`נכון! זאת ${s.sq}.`); } else {
      L.miss++; L.tries++; BB.audio.play("wrong");
      say(`זאת ${nm(i)}. אנחנו מחפשים את ${s.sq}: העמודה של ${s.sq[0]}, שורה ${s.sq[1]}.`, "oops");
      if (L.tries > 1) { V.hint = [sq(s.sq)]; draw(false); }
    }
  }
  function lessonAnswer(o, btn) {
    const s = L.steps[L.i];
    if (L.done) return;
    if (o === 0) success(s.ok);
    else { L.miss++; btn.disabled = true; btn.classList.add("danger"); BB.audio.play("wrong"); say("לא בדיוק... {נסה|נסי} עוד פעם! " + s.t, "oops"); }
  }
  function next() {
    if (!L.done) return;
    BB.audio.play("click");
    if (L.i < L.steps.length - 1) { L.i++; step(); return; }
    const stars = L.miss === 0 ? 3 : L.miss <= 3 ? 2 : 1;
    leave();
    BB.app.chessDone({ level: L.n, stars, miss: L.miss });
  }

  // ------------------------------------------------------------ full game against ArciMind
  function startPlay(level) {
    open(level ? "♟️ נגד ArciMind - מאתגר" : "♟️ נגד ArciMind - קל");
    V.mode = "play"; V.st = newGame(); V.lock = false;
    P = { level, hist: [], count: {}, over: false, moves: 0 };
    P.count[keyOf(V.st)] = 1;
    BB.audio.music("music_home");
    $("#c-dots").innerHTML = "";
    draw(false);
    say("אני הסגול ו{אתה|את} הלבן. {לחץ|לחצי} על כלי ואסביר איך הוא זז. אחרי כל מהלך אסביר מה קרה. {תורך|תורך}!", "happy");
    playButtons();
  }
  function playButtons() {
    $("#c-acts").innerHTML = P.over ? `<button class="btn go c-new">🔁 משחק חדש</button>` :
      `<button class="btn c-hint">💡 רמז</button><button class="btn home c-undo"${P.hist.length ? "" : " disabled"}>↩️ ביטול</button>`;
  }
  function log(text, who) {
    const d = document.createElement("div"); d.className = "c-line by-" + who;
    d.innerHTML = `<b>${who === "me" ? BB.play.esc(BB.state.profile.name) : "ArciMind"}:</b> ` + html(T(text));
    $("#c-log").prepend(d);
  }
  function apply(m, who) {
    const text = explain(V.st, m, who);
    V.st = make(V.st, m); V.last = m; V.sel = -1; V.moves = []; V.hint = null;
    const k = keyOf(V.st); P.count[k] = (P.count[k] || 0) + 1;
    draw(true);
    BB.audio.play(m.x ? "capture" : "move");
    log(text, who); say(text, who === "me" ? "happy" : "");
    let s = status(V.st);
    if (P.count[k] >= 3) s = "three";
    if (s === "check") later(200, () => BB.audio.play("timeup", { rate: 1.3, vol: 0.6 }));
    if (s !== "ok" && s !== "check") { finish(s, who); return true; }
    return false;
  }
  function playMove(m) {
    P.hist.push({ st: V.st, last: V.last, count: Object.assign({}, P.count) });
    P.moves++; V.lock = true;
    if (apply(m, "me")) return;
    playButtons();
    $("#c-think").classList.add("show");
    P.wait = true;
    // leave time to read (and undo) before the reply; the search itself runs after the paint
    later(m.x || V.spoken.includes("⚠") ? 3200 : 2200, () => {
      $("#c-think").classList.remove("show"); P.wait = false;
      if (!apply(think(V.st, P.level), "ai")) { V.lock = false; playButtons(); }
    });
  }
  function undo() {
    if (!P.hist.length || P.over) return;
    V.token++; BB.audio.hush(); $("#c-think").classList.remove("show");
    const h = P.hist.pop();
    V.st = h.st; V.last = h.last; P.count = h.count; P.moves--;
    Object.assign(V, { sel: -1, moves: [], hint: null, lock: false });
    const lg = $("#c-log");
    if (!P.wait) lg.firstChild && lg.firstChild.remove();
    lg.firstChild && lg.firstChild.remove();
    P.wait = false;
    BB.audio.play("whoosh"); draw(false); playButtons();
    say("ביטלנו! {חשוב|חשבי} שוב: מה אני יכול לאכול? ומה {אתה יכול|את יכולה} לאכול?", "");
  }
  function hint() {
    if (V.lock) return;
    const m = think(V.st, 1); if (!m) return;
    V.sel = -1; V.moves = []; V.hint = [m.f, m.t]; draw(false);
    BB.audio.play("star"); say("💡 " + explain(V.st, m, "hint"), "happy");
  }
  function finish(s, who) {
    P.over = true; V.lock = true; playButtons();
    const win = s === "mate" && who === "me", draw_ = s !== "mate";
    const why = { pat: "פט - אין מהלך מותר ואין שח", few: "לא נשארו מספיק כלים כדי לעשות מט", fifty: "50 מהלכים בלי אכילה ובלי רגלי", three: "אותו מצב חזר 3 פעמים" }[s];
    later(2600, () => { leave(); BB.app.chessGameOver({ win, draw: draw_, why, level: P.level, moves: P.moves }); });
  }

  // ------------------------------------------------------------ input
  function pickMove(ms) {
    const go = (m) => { V.sel = -1; V.moves = []; if (V.mode === "lesson") lessonMove(m); else playMove(m); };
    if (ms.length === 1) { go(ms[0]); return; }
    const box = $("#c-promo");
    box.innerHTML = `<div class="card"><h3>הכתרה! במה להפוך?</h3><div class="pr">` +
      ms.map((m, i) => `<button data-p="${i}" aria-label="${name(m.promo)}">${piece(m.promo)}<small>${name(m.promo)}</small></button>`).join("") + `</div></div>`;
    box.classList.add("show");
    box.onclick = (e) => { const b = e.target.closest("[data-p]"); if (!b) return; box.classList.remove("show"); go(ms[+b.dataset.p]); };
  }
  function tap(i) {
    if (V.lock) return;
    if (V.mode === "lesson" && L.steps[L.i].k === "tap") { lessonTap(i); return; }
    const ms = V.moves.filter((m) => m.t === i);
    if (V.sel >= 0 && ms.length) { pickMove(ms); return; }
    const p = V.st.b[i];
    if (p && isW(p)) {
      V.sel = i; V.moves = legal(V.st, i); BB.audio.play("click", { rate: 1.2 });
      if (V.mode === "play") {
        say(HOW[p.toLowerCase()] + (V.moves.length ? "" : inCheck(V.st) ? " אבל עכשיו יש שח, והכלי הזה לא יכול לעזור." : " עכשיו אין לו לאן לזוז.".replace("לו", fem(p) ? "לה" : "לו")), "", true);
      }
    } else {
      V.sel = -1; V.moves = [];
      if (p && V.mode === "play") say(`זה ${fem(p) ? "המלכה" : "ה" + name(p)} שלי. `.replace("זה המלכה", "זאת המלכה") + HOW[p.toLowerCase()], "", true);
    }
    draw(false);
  }
  document.addEventListener("click", (e) => {
    const by = (s) => e.target.closest(s);
    if (!by("#chess")) return;
    if (by(".sq")) tap(+by(".sq").dataset.i);
    else if (by(".c-next")) next();
    else if (by(".c-prev")) { BB.audio.play("click"); V.token++; L.i--; step(); }
    else if (by(".c-opt")) lessonAnswer(+by(".c-opt").dataset.o, by(".c-opt"));
    else if (by(".c-hint")) hint();
    else if (by(".c-undo")) undo();
    else if (by("#c-say")) BB.audio.say(V.spoken || "", "he-IL", { force: true });
  });

  return { startLesson, startPlay, leave, piece, LESSONS, reached,
    engine: { setup, newGame, legal, make, status, think, explain, sq, nm, inCheck }, V, get P() { return P; }, get L() { return L; } };
})();
