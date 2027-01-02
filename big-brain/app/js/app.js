// מוח גדול - app shell: state, secret gate, home, level maps, game, results, daily challenge.
"use strict";
window.BB = window.BB || {};

(function () {
  const VERSION = "1.3.0";
  const PUBLIC_URL = "https://shefferg.github.io/arcikid/big-brain/app/";
  const KEY = "bigbrain-v1";
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => [...(root || document).querySelectorAll(s)];
  const esc = (s) => BB.play.esc(s);
  const rnd = Math.random;
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  // ------------------------------------------------------------ state
  function today(offset) {
    const d = new Date(); d.setDate(d.getDate() + (offset || 0));
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  const perSubject = () => Object.fromEntries(Object.keys(BB.SUBJECTS).map((s) => [s, []]));
  function fresh() {
    return {
      v: 1, profile: null, entered: 0, points: 0,
      stars: perSubject(), best: perSubject(),
      chess: { games: 0, wins: 0 },
      streak: { count: 0, last: "", best: 0, bonusDay: "" },
      daily: { date: "", best: null, tries: 0 }, friends: { date: "", list: [] },
      settings: { sound: true, music: true, voice: true },
      stats: { correct: 0, answered: 0, games: 0 },
    };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) { const f = fresh(); return Object.assign({}, f, s, { settings: Object.assign(f.settings, s.settings),
          stars: Object.assign(f.stars, s.stars), best: Object.assign(f.best, s.best) }); }
    } catch (e) { /* ignore */ }
    return fresh();
  }
  const S = BB.state = load();
  let save = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

  function rankOf(points) { let r = 0; BB.RANKS.forEach((k, i) => { if (points >= k.min) r = i; }); return r; }
  function gtext(s) {
    const f = S.profile && S.profile.gender === "f";
    return s.replace(/\{([^|{}]*)\|([^|{}]*)\}/g, (_, m, w) => (f ? w : m))
      .replace(/\{name\}/g, S.profile ? S.profile.name : "");
  }
  function line(kind) { return gtext(pick(BB.LINES[kind])); }
  function totalStars(subj) { return (S.stars[subj] || []).reduce((a, b) => a + (b || 0), 0); }
  function unlockedLevel(subj) { let n = 1; const st = S.stars[subj] || []; while (n < 10 && (st[n - 1] || 0) > 0) n++; return n; }

  const hasLessons = (s) => s === "chess" || BB.lab.isLab(s);
  const isLesson = () => G.mode === "chess" || G.mode === "lesson";

  // ------------------------------------------------------------ screens
  let current = null;
  function show(id) {
    $$(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    current = id;
    const mind = $("#mind");
    mind.classList.toggle("hidden", !["home", "levels", "result", "daily"].includes(id));
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------ effects
  const fx = { parts: [], cv: null, ctx: null, running: false };
  function confetti(n, x, y) {
    if (!fx.cv) { fx.cv = $("#fx"); fx.ctx = fx.cv.getContext("2d"); }
    const W = fx.cv.width = innerWidth * devicePixelRatio, H = fx.cv.height = innerHeight * devicePixelRatio;
    const cx = (x == null ? innerWidth / 2 : x) * devicePixelRatio, cy = (y == null ? innerHeight * 0.35 : y) * devicePixelRatio;
    const cols = ["#ff4f81", "#ffd84d", "#38c6ff", "#3ee08f", "#b46bff", "#ff9a3c", "#ffffff"];
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, sp = (4 + rnd() * 12) * devicePixelRatio;
      fx.parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 8 * devicePixelRatio, r: rnd() * 6.28,
        vr: (rnd() - 0.5) * 0.4, s: (6 + rnd() * 8) * devicePixelRatio, c: pick(cols), life: 1, star: rnd() < 0.25 });
    }
    if (!fx.running) { fx.running = true; requestAnimationFrame(stepFx); }
    void W; void H;
  }
  function stepFx() {
    const c = fx.ctx, W = fx.cv.width, H = fx.cv.height;
    c.clearRect(0, 0, W, H);
    fx.parts = fx.parts.filter((p) => p.life > 0 && p.y < H + 40);
    for (const p of fx.parts) {
      p.vy += 0.35 * devicePixelRatio; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 0.006;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = Math.min(1, p.life * 2); c.fillStyle = p.c;
      if (p.star) { c.font = `${p.s * 2}px sans-serif`; c.fillText("⭐", -p.s, p.s); }
      else c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      c.restore();
    }
    if (fx.parts.length) requestAnimationFrame(stepFx); else { fx.running = false; c.clearRect(0, 0, W, H); }
  }
  function floatText(txt, x, y, cls) {
    const d = document.createElement("div");
    d.className = "float-txt " + (cls || ""); d.textContent = txt;
    d.style.left = x + "px"; d.style.top = y + "px";
    document.body.appendChild(d); setTimeout(() => d.remove(), 1100);
  }
  function toast(html, ms) {
    const t = $("#toast"); t.innerHTML = html; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), ms || 2600);
  }

  // ------------------------------------------------------------ ArciMind helper
  function mindSay(text, mood, speak) {
    const m = $("#mind"); const b = $("#mind-bubble");
    b.textContent = text; m.classList.remove("talk"); void m.offsetWidth; m.classList.add("talk");
    $("#mind-face").innerHTML = BB.art.arcimind(mood || "");
    if (speak) BB.audio.say(text, "he-IL");
  }

  // ------------------------------------------------------------ the secret gate 💩
  const SECRET = "POOP";
  let typed = "", fails = 0, gateBusy = false;
  function gateText() {
    return S.profile && S.profile.gender === "f"
      ? "כדי להיכנס למוח גדול, תכתבי את המילה הסודית באנגלית... רמז: זה מה שיוצא מהטוסיק! 💩"
      : "כדי להיכנס למוח גדול, תכתוב את המילה הסודית באנגלית... רמז: זה מה שיוצא מהטוסיק! 💩";
  }
  function typeOut(el, text, done) {
    el.textContent = ""; let i = 0;
    const chars = [...text];
    clearInterval(typeOut._t);
    typeOut._t = setInterval(() => {
      el.textContent += chars[i++] || "";
      if (i >= chars.length) { clearInterval(typeOut._t); if (done) done(); }
    }, 32);
  }
  function startGate() {
    show("gate");
    typed = ""; fails = 0; gateBusy = false; renderSlots();
    $("#prof").innerHTML = BB.art.professor();
    const p = $("#prof"); p.className = "prof enter";
    $("#gate-hint").textContent = "";
    const bubble = $("#prof-say");
    bubble.textContent = "";
    $("#gate-bubble").classList.remove("show");
    setTimeout(() => {
      BB.audio.play("boing");
      $("#gate-bubble").classList.add("show");
      const t = gateText();
      typeOut(bubble, t);
      BB.audio.say(t.replace("💩", ""), "he-IL");
    }, 650);
    setTimeout(() => p.classList.remove("enter"), 1300);
  }
  function renderSlots() {
    const box = $("#slots"); box.innerHTML = "";
    const n = Math.max(SECRET.length, typed.length);
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "slot" + (typed[i] ? " full" : "") + (i === typed.length ? " cur" : "");
      s.textContent = typed[i] || "";
      box.appendChild(s);
    }
  }
  function gateKey(k) {
    if (gateBusy) return;
    BB.audio.unlock();
    if (k === "⌫") { typed = typed.slice(0, -1); BB.audio.play("click", { rate: 0.8 }); }
    else if (k === "OK") { checkGate(); return; }
    else if (typed.length < 8) { typed += k; BB.audio.play("click", { jitter: 0.3 }); }
    renderSlots();
    if (typed.length === SECRET.length && typed === SECRET) setTimeout(checkGate, 250);
  }
  function checkGate() {
    if (!typed.length) return;
    const p = $("#prof"), bubble = $("#prof-say");
    if (typed.toUpperCase() === SECRET) {
      gateBusy = true;
      p.className = "prof happy";
      BB.audio.play("correct"); setTimeout(() => BB.audio.play("levelup"), 300);
      confetti(160);
      const msg = "נכון!!! ברוך הבא! למדת כבר מילה ראשונה באנגלית!";
      const m = S.profile && S.profile.gender === "f" ? "נכון!!! ברוכה הבאה! למדת כבר מילה ראשונה באנגלית!" : msg;
      typeOut(bubble, m);
      BB.audio.say(m, "he-IL");
      $("#gate-hint").innerHTML = `<div class="learned"><span class="en">POOP</span> = קקי 💩</div>`;
      setTimeout(() => BB.audio.say("Poop!", "en-US", { rate: 0.8 }), 2600);
      $$(".slot").forEach((s, i) => setTimeout(() => s.classList.add("win"), i * 90));
      S.entered++; save();
      setTimeout(() => {
        BB.audio.play("whoosh");
        if (!S.profile) startWelcome(); else goHome(true);
      }, 4200);
    } else {
      fails++;
      p.className = "prof laugh";
      BB.audio.play(fails % 2 ? "fart" : "laugh");
      if (fails % 2) setTimeout(() => BB.audio.play("laugh"), 500);
      const m = gtext(BB.LINES.profWrong[(fails - 1) % BB.LINES.profWrong.length]);
      typeOut(bubble, m);
      BB.audio.say(m.replace(/[💨😂🤭😜]/g, ""), "he-IL");
      $("#slots").classList.remove("shake"); void $("#slots").offsetWidth; $("#slots").classList.add("shake");
      const hint = fails >= 4 ? "רמז ענק: P - O - O - P 😉" : fails >= 2 ? "רמז: מתחיל ב-P, נגמר ב-P ויש בה 4 אותיות!" : "";
      $("#gate-hint").textContent = hint;
      if (fails >= 4) $$(".key").forEach((k) => k.classList.toggle("glow", "PO".includes(k.dataset.k)));
      setTimeout(() => { typed = ""; renderSlots(); p.className = "prof"; }, 1500);
    }
  }
  function buildKeyboard() {
    const rows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
    const kb = $("#keyboard"); kb.innerHTML = "";
    rows.forEach((r, i) => {
      const row = document.createElement("div"); row.className = "krow";
      if (i === 2) row.insertAdjacentHTML("beforeend", `<button class="key wide" data-k="⌫" aria-label="מחק">⌫</button>`);
      for (const c of r) row.insertAdjacentHTML("beforeend", `<button class="key" data-k="${c}">${c}</button>`);
      if (i === 2) row.insertAdjacentHTML("beforeend", `<button class="key wide ok" data-k="OK">✔</button>`);
      kb.appendChild(row);
    });
    kb.addEventListener("pointerdown", (e) => {
      const b = e.target.closest(".key"); if (!b) return;
      e.preventDefault(); b.classList.add("down"); setTimeout(() => b.classList.remove("down"), 120);
      gateKey(b.dataset.k);
    });
  }
  // Hebrew keyboard layout -> English letters (so a kid on a Hebrew keyboard still types P,O,O,P)
  const HEB2EN = { "פ": "P", "ם": "O", "ן": "I", "ו": "U", "ט": "Y", "א": "T", "ר": "R", "ק": "E", "/": "Q", "'": "W",
    "ש": "A", "ד": "S", "ג": "D", "כ": "F", "ע": "G", "י": "H", "ח": "J", "ל": "K", "ך": "L", "ז": "Z", "ס": "X",
    "ב": "C", "ה": "V", "נ": "B", "מ": "N", "צ": "M" };
  document.addEventListener("keydown", (e) => {
    if (current !== "gate") return;
    if (e.key === "Backspace") { gateKey("⌫"); e.preventDefault(); return; }
    if (e.key === "Enter") { gateKey("OK"); return; }
    let k = e.key.length === 1 ? e.key : "";
    if (HEB2EN[k]) k = HEB2EN[k];
    k = k.toUpperCase();
    if (/^[A-Z]$/.test(k)) gateKey(k);
  });

  // ------------------------------------------------------------ welcome (first time)
  const AVATARS = ["🦊", "🐼", "🦄", "🐯", "🐸", "🐵", "🐶", "🐱", "🐲", "🦁", "🐧", "🐙"];
  let wGender = "m", wAvatar = "🦊";
  function startWelcome() {
    show("welcome");
    $("#w-mind").innerHTML = BB.art.arcimind("happy");
    const av = $("#w-avatars"); av.innerHTML = "";
    AVATARS.forEach((a) => av.insertAdjacentHTML("beforeend", `<button class="avatar${a === wAvatar ? " on" : ""}" data-a="${a}">${a}</button>`));
    BB.audio.say("היי! אני ארקימיינד, המורה החמוד שלך. איך קוראים לך?", "he-IL");
  }
  function finishWelcome() {
    const name = $("#w-name").value.trim().slice(0, 16);
    if (!name) { $("#w-name").focus(); $("#w-name").classList.add("shake"); setTimeout(() => $("#w-name").classList.remove("shake"), 500); return; }
    S.profile = { name, gender: wGender, avatar: wAvatar, since: today() };
    save(); BB.audio.play("star"); confetti(80);
    goHome(true);
  }

  // ------------------------------------------------------------ home
  function goHome(greet) {
    show("home");
    BB.audio.music("music_home");
    renderHome();
    if (greet) setTimeout(() => mindSay(line("mindHello"), "happy", true), 500);
    else mindSay(line("mindTip"));
  }
  function renderHome() {
    const p = S.profile, rk = rankOf(S.points), R = BB.RANKS[rk], next = BB.RANKS[rk + 1];
    $("#h-avatar").textContent = p.avatar;
    $("#h-name").textContent = p.name;
    $("#h-rank").textContent = R.name;
    $("#h-points").textContent = S.points.toLocaleString("he-IL");
    $("#h-stars").textContent = Object.keys(BB.SUBJECTS).reduce((a, s) => a + totalStars(s), 0);
    const alive = S.streak.last === today() || S.streak.last === today(-1);
    $("#h-streak").textContent = alive ? S.streak.count : 0;
    $("#streak-chip").classList.toggle("hot", S.streak.last === today());
    // rank road
    const road = $("#rank-road"); road.innerHTML = "";
    BB.RANKS.forEach((k, i) => {
      road.insertAdjacentHTML("beforeend",
        `<div class="rk ${i < rk ? "done" : i === rk ? "now" : "lock"}" style="--s:${k.scale}">
           <div class="rk-brain">${BB.art.rankBrain(i)}</div><div class="rk-name">${k.name}</div>
           <div class="rk-min">${k.min ? k.min.toLocaleString("he-IL") + " נק'" : "התחלה"}</div></div>`);
      if (i < BB.RANKS.length - 1) road.insertAdjacentHTML("beforeend", `<div class="rk-line ${i < rk ? "done" : ""}"></div>`);
    });
    const now = $(".rk.now", road);
    if (now) requestAnimationFrame(() => { const a = now.getBoundingClientRect(), z = road.getBoundingClientRect(); road.scrollLeft += a.left + a.width / 2 - z.left - z.width / 2; });
    if (next) {
      const pct = Math.min(100, Math.round((S.points - R.min) / (next.min - R.min) * 100));
      $("#rank-bar").style.width = pct + "%";
      $("#rank-next").textContent = `עוד ${next.min - S.points} נקודות ל${next.name}!`;
    } else { $("#rank-bar").style.width = "100%"; $("#rank-next").textContent = gtext("הגעת לפסגה! {אתה|את} מוח מלך! 👑"); }
    // subject cards
    Object.keys(BB.SUBJECTS).forEach((s) => {
      const c = $(`.subject[data-s="${s}"]`);
      $(".s-stars", c).textContent = `⭐ ${totalStars(s)}/30`;
      $(".s-level", c).textContent = `${hasLessons(s) ? "שיעור" : "שלב"} ${unlockedLevel(s)}`;
    });
    $('.subject[data-s="chess"] .s-icon').innerHTML = BB.chess.piece("N");
    // daily
    const d = S.daily.date === today() ? S.daily.best : null;
    $("#daily-sub").textContent = d ? `השיא שלך היום: ${d.toFixed(1)} שניות ⚡` : "10 שאלות - מי עונה הכי מהר?";
    const fr = friendsToday();
    $("#daily-badge").textContent = fr.length ? `🥊 ${fr.length}` : "חדש!";
    renderChallengeBanner();
  }

  // ------------------------------------------------------------ level map
  let mapSubject = "math";
  function openLevels(s) {
    mapSubject = s; show("levels");
    const sub = BB.SUBJECTS[s];
    $("#levels").style.setProperty("--g1", sub.grad[0]); $("#levels").style.setProperty("--g2", sub.grad[1]);
    $("#lv-title").textContent = `${sub.icon} ${sub.name}`;
    const map = $("#lv-map"); map.innerHTML = "";
    $("#lv-play").classList.toggle("show", s === "chess"); $("#lv-quiz").classList.toggle("show", BB.lab.isLab(s));
    if (s === "chess") $("#lv-wins").textContent = S.chess.wins ? `ניצחונות: ${S.chess.wins} 🏆` : "כל מהלך מקבל הסבר!";
    const open = unlockedLevel(s);
    for (let i = 1; i <= 10; i++) {
      const st = S.stars[s][i - 1] || 0, best = S.best[s][i - 1] || 0;
      const state = i < open || st ? "done" : i === open ? "open" : "lock";
      map.insertAdjacentHTML("beforeend",
        `<button class="node ${state}" data-l="${i}" style="--x:${[50, 26, 50, 74][i % 4]}%" ${state === "lock" ? "disabled" : ""}>
           <span class="n-num">${state === "lock" ? "🔒" : i}</span>
           <span class="n-stars">${[1, 2, 3].map((k) => `<i class="${k <= st ? "on" : ""}">★</i>`).join("")}</span>
           <span class="n-name">${sub.levels[i - 1]}${best ? ` · שיא ${best}` : ""}</span>
         </button>`);
    }
    if (s === "chess") mindSay(open === 1 && !S.stars.chess[0] ? gtext("{מתחיל|מתחילה} משיעור 1? שם מכירים את הלוח והכלים ♟️") : gtext(`שיעור ${open} מחכה לך! או {בוא|בואי} לשחק נגדי ♟️`));
    else if (BB.lab.isLab(s)) mindSay(gtext(`שיעור ${open} מחכה לך! ניסויים, משחקים ושאלות 🧪`));
    else mindSay(open === 1 && !S.stars[s][0] ? gtext(`{בחר|בחרי} את שלב 1 ונתחיל! כל משחק 60 שניות ⏱️`) : gtext(`שלב ${open} מחכה לך! {קדימה|קדימה} 🚀`));
    setTimeout(() => { const n = $(".node.open", map); if (n) n.scrollIntoView({ block: "center", behavior: "smooth" }); }, 80);
  }

  // ------------------------------------------------------------ the game
  const G = { mode: "", subject: "", level: 1, q: null, score: 0, correct: 0, answered: 0, combo: 0, maxCombo: 0,
    t0: 0, dur: 60, timer: 0, lock: false, recent: [], list: null, idx: 0, penalty: 0, rng: rnd, over: false };

  function startGame(mode, subject, level) {
    Object.assign(G, { mode, subject, level, dur: 60, score: 0, correct: 0, answered: 0, combo: 0, maxCombo: 0, lock: false,
      recent: [], idx: 0, penalty: 0, over: false, lastTick: -1 });
    G.practice = mode === "practice"; G.list = mode === "daily" ? BB.play.dailySet(today()) : null;
    show("game");
    const sub = mode === "daily" ? { name: "אתגר יומי", icon: "⚡", grad: ["#ffb800", "#ff5e3a"] } : BB.SUBJECTS[subject];
    $("#game").style.setProperty("--g1", sub.grad[0]); $("#game").style.setProperty("--g2", sub.grad[1]);
    $("#g-title").textContent = mode === "daily" ? "⚡ אתגר יומי" : `${sub.icon} ${sub.name} · ${mode === "practice" ? "תרגול" : "שלב " + level}`;
    $("#g-score").textContent = "0"; $("#g-combo").textContent = "";
    $("#g-mind").innerHTML = BB.art.arcimind("");
    BB.audio.music("music_game");
    // 3-2-1 countdown
    clearInterval(G.cd);
    const cd = $("#countdown"); cd.classList.add("show");
    let n = 3; cd.textContent = n; BB.audio.play("tick", { rate: 0.7 });
    const iv = G.cd = setInterval(() => {
      if (current !== "game") { clearInterval(iv); cd.classList.remove("show"); return; }
      n--;
      if (n > 0) { cd.textContent = n; BB.audio.play("tick", { rate: 0.7 }); }
      else if (n === 0) { cd.textContent = "יאללה!"; BB.audio.play("whoosh"); }
      else { clearInterval(iv); cd.classList.remove("show"); G.t0 = performance.now(); nextQ(); loop(); }
    }, 700);
  }
  function elapsed() { return (performance.now() - G.t0) / 1000; }
  function loop() {
    if (current !== "game" || G.over) return;
    const ring = $("#g-ring");
    if (G.mode === "daily") {
      const t = elapsed() + G.penalty;
      $("#g-time").textContent = t.toFixed(1);
      ring.style.setProperty("--p", ((G.idx / G.list.length) * 100) + "%");
    } else {
      const left = Math.max(0, G.dur - elapsed());
      $("#g-time").textContent = Math.ceil(left);
      ring.style.setProperty("--p", (left / G.dur * 100) + "%");
      ring.classList.toggle("hurry", left <= 10);
      const sec = Math.ceil(left);
      if (left <= 10 && sec !== G.lastTick) { G.lastTick = sec; BB.audio.play("tick"); }
      if (left <= 0) { endGame(); return; }
    }
    requestAnimationFrame(loop);
  }
  function nextQ() {
    let q;
    if (G.mode === "daily") {
      if (G.idx >= G.list.length) { endGame(); return; }
      q = G.list[G.idx];
    } else {
      let guard = 0;
      do { q = BB.play.makeQ(G.subject, G.level, rnd); } while (G.recent.includes(q.key) && guard++ < 25);
      G.recent.push(q.key); if (G.recent.length > 8) G.recent.shift();
    }
    G.q = q; G.lock = false;
    const box = $("#g-q");
    box.classList.remove("in"); void box.offsetWidth; box.classList.add("in");
    box.innerHTML = q.prompt;
    const ans = $("#g-answers"); ans.innerHTML = "";
    ans.className = "answers " + (q.answers.some((a) => a.pic) ? "pics" : q.subject === "science" || q.texts ? "texts" : "");
    q.answers.forEach((a, i) => {
      ans.insertAdjacentHTML("beforeend", `<button class="ans" data-i="${i}" style="--d:${i * 60}ms">${a.html}</button>`);
    });
    if (G.mode === "daily") $("#g-count").textContent = `${G.idx + 1}/${G.list.length}`;
    else $("#g-count").textContent = `✔ ${G.correct}`;
    if (q.sayFirst) BB.audio.say(q.sayFirst, "en-US", { force: true });
  }
  function answer(i, btn) {
    if (G.lock || G.over || !G.q) return;
    G.lock = true;
    const q = G.q, ok = i === q.correct;
    G.answered++;
    const btns = $$("#g-answers .ans");
    const rect = btn.getBoundingClientRect();
    if (ok) {
      G.correct++; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
      const bonus = G.combo >= 5 ? 10 : G.combo >= 3 ? 5 : 0;
      const pts = 10 + bonus;
      G.score += pts;
      btn.classList.add("right");
      BB.audio.play("correct", { rate: 1 + Math.min(G.combo, 8) * 0.03 });
      floatText("+" + pts, rect.left + rect.width / 2, rect.top, "good");
      if (G.combo >= 3) {
        $("#g-combo").textContent = `🔥 x${G.combo}`;
        $("#g-combo").classList.remove("pop"); void $("#g-combo").offsetWidth; $("#g-combo").classList.add("pop");
      }
      if (G.combo === 5 || G.combo === 10) { confetti(40, rect.left + rect.width / 2, rect.top); BB.audio.play("star"); }
      gMind(G.combo >= 3 ? "happy" : "");
    } else {
      G.combo = 0; $("#g-combo").textContent = "";
      btn.classList.add("wrong");
      btns[q.correct].classList.add("right", "reveal");
      BB.audio.play("wrong");
      if (G.mode === "daily") { G.penalty += 5; floatText("+5 שניות", rect.left + rect.width / 2, rect.top, "bad"); }
      gMind("oops");
    }
    if (q.sayAfter) setTimeout(() => BB.audio.say(q.sayAfter, "en-US", { force: true }), ok ? 150 : 350);
    $("#g-score").textContent = G.score;
    if (G.mode === "daily") G.idx++;
    clearTimeout(G.nq); G.nq = setTimeout(() => { if (current === "game" && !G.over) nextQ(); }, ok ? 650 : 1500);
  }
  function gMind(m) {
    const el = $("#g-mind"); el.innerHTML = BB.art.arcimind(m);
    el.classList.remove("bop"); void el.offsetWidth; el.classList.add("bop");
  }

  function touchStreak() {
    const t = today();
    if (S.streak.last === t) return 0;
    S.streak.count = S.streak.last === today(-1) ? S.streak.count + 1 : 1;
    S.streak.last = t; S.streak.best = Math.max(S.streak.best, S.streak.count);
    return 10 * Math.min(S.streak.count, 7);
  }

  // a finished lesson (chess or the lab subjects)
  const chessDone = (r) => lessonDone("chess", r);
  function lessonDone(subj, r) {
    const before = rankOf(S.points), prev = S.stars[subj][r.level - 1] || 0, streakBonus = touchStreak();
    const pts = prev ? 30 : 100, starBonus = Math.max(0, r.stars - prev) * 25;
    S.stars[subj][r.level - 1] = Math.max(prev, r.stars);
    S.points += pts + starBonus + streakBonus; S.stats.games++;
    save();
    Object.assign(G, { mode: subj === "chess" ? "chess" : "lesson", subject: subj, level: r.level });
    showResult({ stars: r.stars, prevStars: prev, pts, starBonus, streakBonus, unlocked: !prev && r.level < 10,
      sub: r.miss ? `סיימת את השיעור! טעויות: ${r.miss}` : "סיימת את השיעור בלי אף טעות! 👏",
      rankUp: rankOf(S.points) > before ? rankOf(S.points) : 0 });
  }
  // a finished chess game against ArciMind
  function chessGameOver(r) {
    const before = rankOf(S.points), real = r.moves >= 8 || r.win;
    const streakBonus = real ? touchStreak() : 0;
    const pts = r.win ? (r.level ? 300 : 150) : !real ? 0 : r.draw ? 80 : 40;
    S.chess.games++; if (r.win) S.chess.wins++;
    S.points += pts + streakBonus; S.stats.games++;
    save();
    Object.assign(G, { mode: "chessplay", subject: "chess", level: r.level });
    showResult({ play: true, win: r.win, pts, streakBonus, stars: r.win ? 3 : r.draw ? 2 : 1,
      title: r.win ? "🏆 שח-מט! ניצחת!" : r.draw ? "🤝 תיקו!" : "שח-מט... הפעם אני ניצחתי",
      sub: r.win ? `ב-${r.moves} מהלכים!` : r.draw ? r.why : "כל אלוף הפסיד הרבה משחקים לפני שניצח 💜",
      rankUp: rankOf(S.points) > before ? rankOf(S.points) : 0 });
  }

  function endGame() {
    if (G.over) return;
    G.over = true; G.lock = true;
    BB.audio.hush();
    S.stats.correct += G.correct; S.stats.answered += G.answered; S.stats.games++;
    // streak (counts once per day)
    const t = today(), streakBonus = touchStreak();
    const rankBefore = rankOf(S.points);
    let res;
    if (G.mode === "daily") {
      const time = elapsed() + G.penalty;
      const first = S.daily.date !== t;
      if (first) S.daily = { date: t, best: null, tries: 0 };
      S.daily.tries++;
      const newBest = S.daily.best == null || time < S.daily.best;
      if (newBest) S.daily.best = time;
      const pts = (first ? 50 : 0) + G.correct * 5;
      S.points += pts + streakBonus;
      res = { daily: true, time, newBest, pts, streakBonus, correct: G.correct };
    } else if (G.mode === "practice") { // quick practice of a lab subject: points, no level stars
      S.points += G.score + streakBonus;
      res = { practice: true, title: "⏱️ תרגול מהיר", stars: BB.play.starsFor(G.subject, G.correct), pts: G.score, streakBonus, correct: G.correct };
    } else {
      const stars = BB.play.starsFor(G.subject, G.correct);
      const arr = S.stars[G.subject], best = S.best[G.subject];
      const prevStars = arr[G.level - 1] || 0;
      const newBest = G.score > (best[G.level - 1] || 0);
      arr[G.level - 1] = Math.max(prevStars, stars);
      if (newBest) best[G.level - 1] = G.score;
      const starBonus = Math.max(0, stars - prevStars) * 25;
      S.points += G.score + starBonus + streakBonus;
      res = { stars, prevStars, newBest, pts: G.score, starBonus, streakBonus, correct: G.correct,
        unlocked: stars > 0 && prevStars === 0 && G.level < 10 };
    }
    res.rankUp = rankOf(S.points) > rankBefore ? rankOf(S.points) : 0;
    save();
    BB.audio.play(G.mode === "daily" ? "win" : "timeup");
    setTimeout(() => showResult(res), G.mode === "daily" ? 300 : 900);
  }

  // ------------------------------------------------------------ results
  function showResult(r) {
    show("result");
    BB.audio.music("music_home");
    const box = $("#r-box");
    $("#result").style.setProperty("--g1", G.mode === "daily" ? "#ffb800" : BB.SUBJECTS[G.subject].grad[0]);
    $("#result").style.setProperty("--g2", G.mode === "daily" ? "#ff5e3a" : BB.SUBJECTS[G.subject].grad[1]);
    let html = "";
    if (r.daily) {
      const fr = friendsToday();
      const all = [...fr.map((f) => ({ n: f.n, t: f.t, me: false })), { n: S.profile.name, t: S.daily.best, me: true }]
        .sort((a, b) => a.t - b.t);
      const place = all.findIndex((x) => x.me) + 1;
      html = `<div class="r-title">⚡ אתגר יומי</div>
        <div class="r-time"><span>${r.time.toFixed(1)}</span> שניות</div>
        <div class="r-sub">${r.correct}/10 נכונות ${r.newBest ? "· 🏆 שיא חדש להיום!" : ""}</div>
        ${fr.length ? `<div class="board">${all.map((x, i) => `<div class="b-row ${x.me ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][i] || i + 1}</span><b>${esc(x.n)}</b><span>${x.t.toFixed(1)} ש'</span></div>`).join("")}</div>
           <div class="r-sub big">${place === 1 ? "🏆 ניצחת את כולם!" : `מקום ${place}! ${gtext("{נסה|נסי}")} שוב לשבור את השיא`}</div>`
          : `<div class="r-sub">${gtext("{שלח|שלחי}")} לחברים ותראו מי הכי מהיר!</div>`}
        <button class="btn share" id="r-share">📤 ${gtext("{אתגר|אתגרי}")} חברים</button>`;
    } else {
      html = `<div class="r-title">${r.title || `${BB.SUBJECTS[G.subject].icon} ${isLesson() ? "שיעור" : "שלב"} ${G.level}`}</div>
        <div class="r-stars"${r.play ? " hidden" : ""}>${[1, 2, 3].map((k) => `<span class="rs ${k <= r.stars ? "on" : ""}" style="--d:${k * 0.35}s">★</span>`).join("")}</div>
        <div class="r-score"><span id="r-count">0</span><small>נקודות</small></div>
        <div class="r-sub">${r.sub || `${r.correct} תשובות נכונות ${r.newBest ? "· 🏆 שיא חדש!" : ""}`}</div>`;
    }
    const extras = [];
    if (r.starBonus) extras.push(`⭐ בונוס כוכבים <bdi>+${r.starBonus}</bdi>`);
    if (r.streakBonus) extras.push(`🔥 רצף ${S.streak.count} ${S.streak.count === 1 ? "יום" : "ימים"} <bdi>+${r.streakBonus}</bdi>`);
    if (r.daily && r.pts) extras.push(`⚡ אתגר <bdi>+${r.pts}</bdi>`);
    if (r.unlocked) extras.push(`🔓 ${isLesson() ? "שיעור" : "שלב"} ${G.level + 1} נפתח!`);
    html += extras.length ? `<div class="r-extras">${extras.map((e, i) => `<span style="--d:${0.9 + i * 0.25}s">${e}</span>`).join("")}</div>` : "";
    html += `<div class="r-btns">
        ${r.daily ? `<button class="btn" id="r-again">🔁 עוד פעם</button>`
          : `<button class="btn" id="r-again">🔁 שוב</button>${!r.play && !r.practice && r.stars > 0 && G.level < 10 ? `<button class="btn go" id="r-next">${isLesson() ? "השיעור הבא" : "שלב הבא"} ⬅</button>` : ""}`}
        <button class="btn home" id="r-home">🏠 בית</button></div>`;
    box.innerHTML = html;
    if (!r.daily) {
      // count up + stars
      let v = 0; const target = r.pts, el = $("#r-count");
      const iv = setInterval(() => { v = Math.min(target, v + Math.max(1, Math.ceil(target / 30))); el.textContent = v; if (v >= target) clearInterval(iv); }, 30);
      if (r.play) { if (r.win) { BB.audio.play("win"); confetti(200); } }
      else for (let k = 1; k <= r.stars; k++) setTimeout(() => { BB.audio.play("star", { rate: 0.9 + k * 0.1 }); confetti(25 * k); }, 350 * k + 200);
      if (r.unlocked) setTimeout(() => BB.audio.play("unlock"), 1600);
    } else { confetti(r.newBest ? 120 : 40); }
    const mood = r.daily ? (r.correct >= 8 ? "happy" : "") : r.stars >= 2 ? "happy" : r.stars === 1 ? "" : "oops";
    const kind = r.daily ? (r.correct >= 8 ? "mindGood" : "mindOk") : r.stars >= 2 ? "mindGood" : r.stars === 1 ? "mindOk" : "mindLow";
    setTimeout(() => mindSay(line(kind), mood, true), 1200);
    if (r.rankUp) setTimeout(() => rankUp(r.rankUp), 2400);
  }
  function rankUp(rk) {
    const R = BB.RANKS[rk];
    const ov = $("#rankup");
    $("#ru-brain").innerHTML = BB.art.rankBrain(rk);
    $("#ru-name").textContent = R.name;
    $("#ru-prof").innerHTML = BB.art.professor();
    ov.classList.add("show");
    BB.audio.play("levelup"); confetti(220);
    const msg = gtext(`{עלית|עלית} דרגה! עכשיו {אתה|את} ${R.name}!`);
    $("#ru-text").textContent = msg;
    BB.audio.say(msg, "he-IL");
  }

  // ------------------------------------------------------------ daily challenge & friends
  function friendsToday() { return S.friends.date === today() ? S.friends.list : []; }
  function encodeChallenge(name, t) {
    const json = JSON.stringify({ n: name, t: Math.round(t * 10) / 10, d: today() });
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function readChallenge() {
    const m = /[?&]c=([A-Za-z0-9_-]+)/.exec(location.search);
    if (!m) return;
    try {
      const b = m[1].replace(/-/g, "+").replace(/_/g, "/");
      const o = JSON.parse(decodeURIComponent(escape(atob(b))));
      if (!o || typeof o.n !== "string" || typeof o.t !== "number") return;
      if (o.d !== today()) { BB.pendingOld = o; return; }
      if (S.friends.date !== today()) S.friends = { date: today(), list: [] };
      const name = o.n.slice(0, 16);
      const ex = S.friends.list.find((f) => f.n === name);
      if (ex) ex.t = Math.min(ex.t, o.t); else S.friends.list.push({ n: name, t: o.t });
      BB.challenger = { n: name, t: o.t };
      save();
      history.replaceState(null, "", location.pathname);
    } catch (e) { /* ignore bad links */ }
  }
  function renderChallengeBanner() {
    const b = $("#challenge-banner");
    const c = BB.challenger;
    if (c && S.friends.date === today()) {
      b.innerHTML = `🥊 <b>${esc(c.n)}</b> ${gtext("מאתגר אותך")}! ${c.t.toFixed(1)} שניות. ${gtext("{תנצח|תנצחי}")}? <button class="btn mini" id="cb-go">⚡ לאתגר</button>`;
      b.classList.add("show");
    } else b.classList.remove("show");
  }
  function openDaily() {
    show("daily");
    const fr = friendsToday();
    const mine = S.daily.date === today() ? S.daily.best : null;
    const list = [...fr.map((f) => ({ n: f.n, t: f.t })), ...(mine != null ? [{ n: S.profile.name + " (אני)", t: mine, me: true }] : [])].sort((a, b) => a.t - b.t);
    $("#d-board").innerHTML = list.length
      ? list.map((x, i) => `<div class="b-row ${x.me ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][i] || i + 1}</span><b>${esc(x.n)}</b><span>${x.t.toFixed(1)} ש'</span></div>`).join("")
      : `<div class="empty">עוד אין תוצאות היום. ${gtext("{תהיה|תהיי}")} ראשון!</div>`;
    $("#d-share").style.display = mine != null ? "" : "none";
    mindSay(gtext("10 שאלות מעורבבות. כל טעות מוסיפה 5 שניות! {מוכן|מוכנה}? ⚡"));
  }
  async function share() {
    BB.audio.play("click");
    const t = S.daily.best;
    if (t == null) return;
    const url = (location.protocol.startsWith("http") && !location.hostname.endsWith(".local") ? location.origin + location.pathname : PUBLIC_URL) + "?c=" + encodeChallenge(S.profile.name, t);
    const text = `🧠 אתגר "מוח גדול" היומי! סיימתי ב-${t.toFixed(1)} שניות ⚡ מי מנצח אותי? 👇`;
    try {
      if (window.AndroidBridge && AndroidBridge.share) { AndroidBridge.share(text + "\n" + url); return; }
      if (navigator.share) { await navigator.share({ title: "מוח גדול", text, url }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text + "\n" + url); toast("📋 הקישור הועתק! עכשיו אפשר להדביק בווטסאפ"); }
    catch (e) { window.open("https://wa.me/?text=" + encodeURIComponent(text + "\n" + url), "_blank"); }
  }

  // ------------------------------------------------------------ settings
  function openSettings() {
    $("#settings").classList.add("show");
    ["sound", "music", "voice"].forEach((k) => { $(`#set-${k}`).checked = !!S.settings[k]; });
    $("#set-stats").textContent = `משחקים: ${S.stats.games} · תשובות נכונות: ${S.stats.correct} · רצף שיא: ${S.streak.best} ימים · גרסה ${VERSION}`;
  }

  // ------------------------------------------------------------ back button (also used by the Android app)
  BB.back = function () {
    if ($("#rankup").classList.contains("show")) { $("#rankup").classList.remove("show"); return true; }
    if ($("#settings").classList.contains("show")) { $("#settings").classList.remove("show"); return true; }
    if (current === "game") { if (!G.over) { G.over = true; BB.audio.hush(); } openLevelsOrHome(); return true; }
    if (current === "chess") { BB.chess.leave(); openLevels("chess"); return true; }
    if (current === "lab") { const s = BB.lab.V.subj; BB.lab.leave(); openLevels(s); return true; }
    if (current === "levels" || current === "result" || current === "daily") { goHome(); return true; }
    return false;
  };
  function openLevelsOrHome() { if (G.mode === "daily") goHome(); else openLevels(G.subject); }

  function begin(subject, level) { if (subject === "chess") BB.chess.startLesson(level); else if (BB.lab.isLab(subject)) BB.lab.start(subject, level); else startGame("level", subject, level); }

  // ------------------------------------------------------------ wiring
  function wire() {
    buildKeyboard();
    document.addEventListener("click", (e) => {
      const t = e.target;
      const by = (sel) => t.closest(sel);
      if (by(".speak-btn")) { BB.audio.say(by(".speak-btn").dataset.say, "en-US", { force: true }); return; }
      if (by("#w-gender button")) {
        wGender = by("#w-gender button").dataset.g; $$("#w-gender button").forEach((b) => b.classList.toggle("on", b.dataset.g === wGender));
        BB.audio.play("click"); return;
      }
      if (by(".avatar")) {
        wAvatar = by(".avatar").dataset.a; $$(".avatar").forEach((b) => b.classList.toggle("on", b.dataset.a === wAvatar));
        BB.audio.play("click", { rate: 1.2 }); return;
      }
      if (by("#w-go")) { finishWelcome(); return; }
      if (by(".subject")) { BB.audio.play("whoosh"); openLevels(by(".subject").dataset.s); return; }
      if (by(".node:not(.lock)")) { BB.audio.play("click"); begin(mapSubject, +by(".node").dataset.l); return; }
      if (by("[data-play]")) { BB.audio.play("whoosh"); BB.chess.startPlay(+by("[data-play]").dataset.play); return; }
      if (by("#c-quit")) { BB.audio.play("click"); BB.back(); return; }
      if (by(".c-new")) { BB.audio.play("click"); openLevels("chess"); return; }
      if (by("#lv-quiz")) { BB.audio.play("whoosh"); startGame("practice", mapSubject, unlockedLevel(mapSubject)); return; }
      if (by("#lab-quit")) { BB.audio.play("click"); BB.back(); return; }
      if (by("#lab-say")) { BB.audio.say(BB.lab.V.spoken, "he-IL", { force: true }); return; }
      if (by(".lab-opt")) { BB.lab.answer(+by(".lab-opt").dataset.o, by(".lab-opt")); return; }
      if (by(".lab-next")) { BB.lab.next(); return; }
      if (by(".lab-prev")) { BB.lab.prev(); return; }
      if (by(".ans")) { const b = by(".ans"); answer(+b.dataset.i, b); return; }
      if (by("#daily-card") || by("#cb-go")) { BB.audio.play("whoosh"); openDaily(); return; }
      if (by("#d-go")) { startGame("daily", "mix", 0); return; }
      if (by("#d-share") || by("#r-share")) { share(); return; }
      if (by("#r-again")) { BB.audio.play("click"); G.mode === "daily" ? startGame("daily", "mix", 0) : G.mode === "chessplay" ? BB.chess.startPlay(G.level) : G.mode === "practice" ? startGame("practice", G.subject, G.level) : begin(G.subject, G.level); return; }
      if (by("#r-next")) { BB.audio.play("click"); begin(G.subject, G.level + 1); return; }
      if (by("#r-home") || by(".to-home")) { BB.audio.play("click"); goHome(); return; }
      if (by("#g-quit")) { BB.audio.play("click"); BB.back(); return; }
      if (by("#ru-ok")) { $("#rankup").classList.remove("show"); BB.audio.play("click"); return; }
      if (by("#mind-face") || by("#mind-bubble")) { BB.audio.play("boing", { rate: 1.3 }); mindSay(line("mindTip"), "happy", true); return; }
      if (by("#h-settings")) { BB.audio.play("click"); openSettings(); return; }
      if (by("#set-close") || t.id === "settings") { $("#settings").classList.remove("show"); return; }
      if (by("#set-reset")) {
        if (confirm("למחוק את כל ההתקדמות ולהתחיל מחדש?")) { localStorage.removeItem(KEY); location.reload(); }
        return;
      }
      if (by("#set-profile")) { $("#settings").classList.remove("show"); wGender = S.profile.gender; wAvatar = S.profile.avatar; startWelcome(); $("#w-name").value = S.profile.name; $$("#w-gender button").forEach((b) => b.classList.toggle("on", b.dataset.g === wGender)); return; }
    });
    ["sound", "music", "voice"].forEach((k) => $(`#set-${k}`).addEventListener("change", (e) => {
      S.settings[k] = e.target.checked; save(); if (k === "music") BB.audio.refreshMusic(); if (k === "voice" && !e.target.checked) BB.audio.hush();
    }));
    $("#w-name").addEventListener("keydown", (e) => { if (e.key === "Enter") finishWelcome(); });
    document.addEventListener("pointerdown", () => BB.audio.unlock(), { once: false, passive: true });
    window.addEventListener("popstate", () => { if (BB.back()) history.pushState(null, ""); });
    history.pushState(null, "");
    document.addEventListener("visibilitychange", () => { if (document.hidden) BB.audio.suspend(); else BB.audio.resume(); });
  }

  // ------------------------------------------------------------ start
  // ?shot=<screen> : demo state for the site's screenshots (never saved)
  function shotMode(which) {
    const demo = fresh();
    demo.profile = { name: "נועם", gender: "m", avatar: "🦊", since: today() };
    demo.points = 1240; demo.streak = { count: 4, last: today(), best: 6 };
    demo.stars = Object.assign(perSubject(), { math: [3, 3, 2, 1], english: [3, 2, 2], science: [2, 1], chess: [3, 3, 2], physics: [3, 3, 2], robotics: [3, 2], electronics: [3, 3, 3, 2], aviation: [3, 3, 2], coding: [3, 2], space: [3, 3, 3] });
    demo.best = { math: [190, 170, 120, 80], english: [180, 120, 110], science: [100, 70], chess: [] }; demo.best = Object.assign(perSubject(), demo.best);
    demo.daily = { date: today(), best: 18.7, tries: 1 };
    demo.friends = { date: today(), list: [{ n: "מאיה", t: 16.2 }, { n: "יונתן", t: 24.9 }] };
    Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, demo);
    BB.state = S;
    document.body.classList.add("shot");
    const arg = (k, d) => (new RegExp("[?&]" + k + "=(\\w+)").exec(location.search) || [0, d])[1];
    const go = {
      gate: () => startGate(), home: () => goHome(true), levels: () => openLevels("english"),
      math: () => startGame("level", "math", 6), english: () => startGame("level", "english", 1),
      science: () => startGame("level", "science", 5), daily: () => openDaily(),
      labmap: () => openLevels(arg("s", "physics")), lab: () => BB.lab.start(arg("s", "physics"), +arg("n", 1), +arg("i", 0)),
      chessmap: () => openLevels("chess"), lesson: () => BB.chess.startLesson(6), chessplay: () => BB.chess.startPlay(0),
      king: () => { S.points = 34000; goHome(); }, rankup: () => { show("home"); renderHome(); rankUp(+(/r=(\d)/.exec(location.search) || [0, 8])[1]); },
      result: () => { Object.assign(G, { mode: "level", subject: "math", level: 4 }); showResult({ stars: 3, prevStars: 1, newBest: true, pts: 190, starBonus: 50, streakBonus: 40, correct: 15, unlocked: true }); },
    }[which];
    if (go) go();
  }

  function start() {
    wire();
    const shot = /[?&]shot=(\w+)/.exec(location.search);
    if (shot) { save = () => {}; $("#mind-face").innerHTML = BB.art.arcimind(""); shotMode(shot[1]); return; }
    readChallenge();
    $("#mind-face").innerHTML = BB.art.arcimind("");
    $("#start-mind").innerHTML = BB.art.arcimind("happy");
    show("splash");
    $("#start-btn").addEventListener("click", () => {
      BB.audio.unlock(); BB.audio.play("click");
      BB.audio.music("music_home");
      startGate();
    });
  }
  BB.app = { gtext, chessDone, lessonDone, chessGameOver, start, show, goHome, openLevels, startGame, confetti, S, VERSION, testEnd: () => endGame(), G };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  if ("serviceWorker" in navigator && location.protocol === "https:" && !window.AndroidBridge) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
