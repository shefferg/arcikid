const F = makeFire("arcikid-team"), app = document.getElementById("app"), $ = (q, e = document) => e.querySelector(q);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KIND = { new: ["🎮", "משחק חדש"], better: ["✨", "שיפור למשחק"], bug: ["🐞", "משהו לא עובד"] };
const STATUS = { new: "מחכה למנכ״ל", yes: "התקבל!", no: "לא הפעם", built: "נבנה!" };
const WEB = window.ARCIKID_WEB_GAMES || [], DOWN = window.ARCIKID_GAMES || [];
const GAMES = [...new Map([...DOWN, ...WEB].map((g) => [g.id, g])).values()];
const TIPS = ["לשחק במשחק אחד ולמצוא בו דבר אחד שאפשר לשפר", "להמציא דמות חדשה למשחק שאוהבים", "לחפש משהו שלא עובד ולספר למנכ״ל", "לחשוב על משחק שעוד אין לנו", "לבדוק משחק בטלפון ולכתוב איך היה"];
const APPS = { tasks: ["🎯", "משימות"], early: ["🧪", "לפני כולם"], games: ["🕹️", "המשחקים"], idea: ["💡", "רעיון חדש"], chat: ["💬", "הצ'אט"], month: ["🏆", "משחק החודש"], mine: ["📁", "הרעיונות שלי"], points: ["⭐", "הנקודות שלי"] };
// המשימות והמשחקים-לפני-כולם שהמנכ"ל שם על הלוח, ומה שכבר עשיתי בהם
let quests = [], early = [], done = [], tests = [];
// רק קישורים לתיקייה של המשחקים-לפני-כולם באתר הזה
const openEarly = () => early.filter((g) => g.open === true && /^early\/[a-z0-9-]+\/$/.test(g.url) && /^early\/[a-z0-9-]+\/[\w.-]+$/.test(g.cover));
const apps = () => Object.entries(APPS).filter(([k]) => k !== "early" || openEarly().length);
const doneId = (q) => (q.repeat === "day" ? `${q.id}_${today10()}` : q.id);
const todo = () => quests.filter((q) => q.open === true && !done.some((d) => d.id === doneId(q))).length + openEarly().filter((g) => !tests.some((t) => t.id === g.id)).length;
const MOOD = { fun: ["😀", "כיף!"], ok: ["🙂", "בסדר"], bug: ["🐞", "משהו לא עבד"] }, PLAY_MIN = 3;
const S = null; // בשביל avatar.js
const NADAV = { id: "nadav", name: "נדב", g: "m", look: { bg: "#ffd0b0", skin: "#c98f62", hair: "#3b2417", style: "curly", shirt: "#e2662f", extra: "headset", glasses: 1 } };
let vote = null, votes = [], plays = [], me = null, chats = [], now = "ceo", ideas = [], open = "", timer = 0, tick = 0, active = 0;
const chat = (k) => chats.find((c) => c.key === k), unread = () => chats.reduce((n, c) => n + c.unread, 0), seenKey = (c) => `arcikid-team-seen-${me.id}-${c.key}`;

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
const toast = (t) => { const b = $("#toast"); b.textContent = t; b.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => b.classList.remove("on"), 4500); };
const when = (iso) => new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
const clock = () => new Date().toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
const hello = () => { const h = new Date().getHours(); return h < 5 ? "לילה טוב" : h < 12 ? "בוקר טוב" : h < 18 ? "צהריים טובים" : "ערב טוב"; };
function fail(e) {
  Sound("no");
  if (e.code === "LOGIN") return login("צריך להיכנס שוב");
  if (e.code === "PERMISSION_DENIED" && me) return enter(); // אולי המשתמש נחסם באמצע
  toast(e.message);
}

/* ---------- הכניסה לבניין */
const home = `<a class="home" href="../">🏠 חזרה לאתר ArciKid</a>`;
function login(note = "") {
  me = null;
  clearInterval(timer);
  Room.lobby();
  app.innerHTML = `<form class="badge" data-f="login"><div class="strap" aria-hidden="true"></div><header><img src="../favicon.svg" alt="" width="44" height="44"><div><b>כרטיס עובד</b><span dir="ltr">ArciKid</span></div><i class="led" aria-hidden="true"></i></header>
  <h1>באים לעבודה?</h1><p>מעבירים כרטיס ונכנסים למשרד.</p>${note ? `<p class="note" role="alert">${esc(note)}</p>` : ""}
  <label>שם משתמש<input name="user" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
  <label>סיסמה<input name="pass" type="password" dir="ltr" autocomplete="current-password" required></label>
  <label class="check"><input type="checkbox" name="long"> לזכור אותי במכשיר הזה (רק אם הוא שלי)</label><button class="go">להעביר כרטיס</button><p class="or">עוד אין לך כרטיס?</p><button type="button" class="ask" id="join">🙋 אני רוצה לעבוד ב-ArciKid</button>${home}</form>`;
}
const cardTop = (t, s) => `<div class="strap" aria-hidden="true"></div><header><img src="../favicon.svg" alt="" width="44" height="44"><div><b>${t}</b><span>${s}</span></div><i class="led" aria-hidden="true"></i></header>`;
const back = `<button type="button" class="ask" id="back">חזרה לדלת</button>${home}`;
function join() {
  Room.lobby();
  if (Date.now() - Number(localStorage.getItem("arcikid-team-asked") || 0) < 7 * 864e5) return asked();
  app.innerHTML = `<form class="badge" data-f="join">${cardTop("בקשה לעבודה", "ArciKid")}
  <p>מספרים לנו מי אתם, והמנכ״ל קורא כל בקשה.</p>
  <div class="two"><label>שם פרטי<input name="first" maxlength="30" autocomplete="given-name" required></label><label>שם משפחה<input name="last" maxlength="40" autocomplete="family-name" required></label></div>
  <label>גיל<input name="age" type="number" inputmode="numeric" min="6" max="99" required></label>
  <label><span id="whose">מספר טלפון</span><input name="phone" type="tel" dir="ltr" pattern="[0-9+ \\-]{9,16}" title="9 עד 16 ספרות" autocomplete="tel" required></label>
  <label class="check" id="parent" hidden><input type="checkbox" name="parent"> הורה שלי יודע ומסכים שאשלח את הבקשה</label>
  <label>מי אתם, ולמה כיף לכם לעבוד איתנו?<textarea name="about" rows="4" minlength="10" maxlength="600" placeholder="מה אוהבים לעשות, ואיזה משחק שלנו הכי אהבתם?" required></textarea></label>
  <p class="small">רק המנכ״ל רואה את הפרטים, והם משמשים רק כדי לענות לבקשה. אם הבקשה לא תתקבל, הם יימחקו. לא כותבים כאן כתובת או סיסמאות.</p>
  <button class="go">לשלוח בקשה</button>${back}</form>`;
}
function asked() {
  app.innerHTML = `<div class="badge">${cardTop("הבקשה נשלחה!", "ArciKid")}<h1>תודה!</h1><p>הבקשה הגיעה למנכ״ל. אם היא תתקבל, יתקשרו למספר שכתבתם ויתנו שם משתמש וסיסמה.</p>${back}</div>`;
  $(".led").classList.add("ok");
}
function first() {
  Room.lobby();
  app.innerHTML = `<form class="badge" data-f="first"><div class="strap" aria-hidden="true"></div><header><img src="../favicon.svg" alt="" width="44" height="44"><div><b>היום הראשון בעבודה</b><span>${esc(me.name)}</span></div><i class="led ok" aria-hidden="true"></i></header>
  <p>ברוכים הבאים לצוות! קודם בוחרים סיסמה חדשה, שהמנכ״ל לא יודע.</p>
  <label>סיסמה חדשה (לפחות 8 תווים)<input name="a" type="password" dir="ltr" minlength="8" autocomplete="new-password" required></label>
  <label>שוב אותה סיסמה<input name="b" type="password" dir="ltr" minlength="8" autocomplete="new-password" required></label>
  <ul><li>ההודעות והרעיונות מגיעים למנכ״ל.</li><li>נדב, אחראי העובדים, הוא עובד מחשב (AI). המנכ״ל יכול לקרוא גם את השיחות איתו.</li><li>לא כותבים כאן כתובת, טלפון או סיסמאות.</li></ul><button class="go">להתחיל לעבוד</button>${home}</form>`;
}
async function enter(arrive) {
  clearInterval(timer);
  try { me = (await F.list("volunteers", { mine: ["login", F.uid()] }))[0]; } catch (e) { return login(e.code === "LOGIN" ? "" : e.message); }
  if (!me || me.active !== true) { F.logout(); return login("הכרטיס הזה לא פעיל. אפשר לדבר עם המנכ״ל."); }
  if (me.first) return first();
  chats = [];
  try { [, ideas] = await Promise.all([people(), F.list(`volunteers/${me.id}/ideas`)]); } catch (e) { return login(e.message); }
  await records();
  if (arrive) { $(".led")?.classList.add("ok"); Sound("beep"); document.body.classList.add("opened"); await wait(900); }
  Room.desk(me.name, [...GAMES].sort(() => Math.random() - .5));
  computer();
  score();
  setTimeout(askPlay, 2500);
  active = Date.now();
  timer = setInterval(poll, 6000);
}

/* ---------- השיחות: המנכ"ל, נדב והקבוצות שהמנכ"ל פתח */
async function people() {
  const ids = (me.groups || "").split(",").filter(Boolean), groups = (await Promise.all(ids.map((id) => F.get("groups/" + id)))).filter((g) => g && !g.closed);
  const want = [{ key: "ceo", name: "המנכ״ל", sub: "שיחה פרטית", path: `volunteers/${me.id}/messages`, mine: "vol" },
    { key: "nadav", name: "נדב, אחראי העובדים", sub: "עובד מחשב (AI). המנכ״ל יכול לקרוא", path: `volunteers/${me.id}/coord`, mine: "vol" },
    ...groups.map((g) => ({ key: g.id, name: g.name, sub: ["המנכ״ל", ...(g.coord ? ["נדב"] : []), g.people].filter(Boolean).join(", "), path: `groups/${g.id}/messages`, mine: me.id, group: true, coord: g.coord }))];
  const same = JSON.stringify(want) === JSON.stringify(chats.map(({ msgs, unread, ...c }) => c));
  if (same) return false;
  chats = want.map((c) => ({ ...c, msgs: chat(c.key)?.msgs || [], unread: chat(c.key)?.unread || 0 }));
  if (!chat(now)) now = "ceo";
  await Promise.all(chats.filter((c) => !c.msgs.length).map(async (c) => {
    c.msgs = await F.list(c.path, { last: 100 });
    const seen = localStorage.getItem(seenKey(c)) || "";
    c.unread = c.msgs.filter((m) => m.from !== c.mine && m.at > seen).length;
  }));
  return true;
}

/* ---------- המחשב שעל השולחן */
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
async function records() {
  [votes, plays, done, tests, quests, early] = await Promise.all([...["votes", "plays", "done", "early"].map((k) => `volunteers/${me.id}/${k}`), "board/quests/items", "board/early/items"]
    .map((p) => F.list(p).catch(() => [])));
  vote = votes.find((v) => v.id === thisMonth()) || null;
}
// נקודות: מציג את המספר, וחוגג כשהוא עלה
const mark = () => teamPoints({ ideas, plays, votes, done, tests, early });
function score() {
  const p = mark(), key = "arcikid-team-points-" + me.id, was = Number(localStorage.getItem(key) ?? p.sum);
  document.querySelectorAll(".pts").forEach((b) => (b.textContent = `${p.icon} ${p.sum} נקודות`));
  document.querySelectorAll('[data-app="tasks"] em').forEach((e) => { e.hidden = !todo(); e.textContent = todo(); });
  localStorage.setItem(key, p.sum);
  if (p.sum > was) { Sound("beep"); toast(`${p.icon} קיבלת ${p.sum - was} נקודות! יש לך ${p.sum}`); }
}
// משחק שפתחו מכאן: אחרי כמה דקות שואלים איך היה
const today10 = () => { const d = new Date(); return `${thisMonth()}-${String(d.getDate()).padStart(2, "0")}`; };
const played = () => { try { const x = JSON.parse(localStorage.getItem("arcikid-team-play-" + me.id)); return x && GAMES.some((g) => g.id === x.game) && !plays.some((p) => p.id === `${today10()}_${x.game}`) ? x : null; } catch { return null; } };
const ready = (x) => Date.now() - x.at >= PLAY_MIN * 6e4;
function askPlay() {
  const x = me && $(".monitor") && played();
  if (!x || document.hidden || open) return;
  if (ready(x)) { if (!x.asked) { localStorage.setItem("arcikid-team-play-" + me.id, JSON.stringify({ ...x, asked: true })); launch("points"); } }
  else toast(`אחרי ${PLAY_MIN} דקות של משחק חוזרים לכאן, מספרים איך היה ומקבלים ${POINTS.play} נקודות`);
}
const votePath = () => `volunteers/${me.id}/votes/${thisMonth()}`;
const playAt = (g) => `../${WEB.some((w) => w.id === g.id) ? "web" : "games"}/${esc(g.id)}/`;
function today() {
  const e = openEarly().find((x) => !tests.some((t) => t.id === x.id)) || openEarly()[0];
  if (e) return `<section class="today early"><img src="${esc(e.cover)}" alt=""><span>🧪 חדש! רק לעובדים, לפני כולם<h2>${esc(e.name)}</h2><div><a data-early="${esc(e.id)}" href="${esc(e.url)}" target="_blank" rel="noopener">▶ לשחק</a><button data-app="early">✍️ לספר איך היה (+${esc(e.pts)})</button></div></span></section>`;
  const g =(WEB.length ? WEB : GAMES)[Math.floor(Date.now() / 864e5) % (WEB.length || GAMES.length)];
  return g ? `<section class="today"><img src="../${esc(g.cover)}" alt=""><span>המשחק לבדיקה היום<h2>${esc(g.name)}</h2><div><a data-play="${esc(g.id)}" href="${playAt(g)}" target="_blank" rel="noopener">▶ לשחק</a><button data-better="${esc(g.id)}">💡 להציע שיפור</button></div></span></section>` : "";
}
function computer() {
  open = "";
  app.innerHTML = `<div class="monitor"><div class="screen"><div class="boot" aria-hidden="true"><img src="../favicon.svg" alt="" width="84" height="84"><b>${hello()}, ${esc(me.name)}!</b><span><i></i></span></div>
    <div class="desktop"><h1>${hello()}, ${esc(me.name)}! <button class="pts" data-app="points"></button></h1><div class="icons">${apps().map(([k, [i, n]]) => `<button data-app="${k}"><span>${i}</span>${n}<em hidden></em></button>`).join("")}</div>
      <aside class="sticky"><b>רעיון להיום</b>${TIPS[new Date().getDate() % TIPS.length]}</aside>${today()}</div>
    <section class="win" hidden><header><h2></h2><button data-close aria-label="לסגור את החלון">✕</button></header><div class="body"></div></section>
    <footer><button class="logo" data-close aria-label="לשולחן העבודה"><img src="../favicon.svg" alt="" width="26" height="26"></button>${apps().map(([k, [i, n]]) => `<button data-app="${k}" title="${n}" aria-label="${n}">${i}<em hidden></em></button>`).join("")}<span class="tray"><a class="site" href="../" title="חזרה לאתר ArciKid">🏠 לאתר</a><button id="mute"></button><time>${clock()}</time><button id="out">סיום משמרת</button></span></footer></div><div class="chin" dir="ltr">ArciKid</div></div><div class="stand" aria-hidden="true"></div>`;
  mute(); badge();
  Sound("boot");
}
const mute = () => { const b = $("#mute"); b.textContent = Sound.off ? "🔇" : "🔊"; b.setAttribute("aria-label", Sound.off ? "להפעיל צלילים" : "להשתיק צלילים"); };
function badge() { document.querySelectorAll('[data-app="chat"] em').forEach((e) => { e.hidden = !unread(); e.textContent = unread(); }); }
function seen() {
  const c = chat(now);
  c.unread = 0;
  if (c.msgs.length) localStorage.setItem(seenKey(c), c.msgs.at(-1).at);
  badge();
}
const sel = (id) => `<option value="">בכל האתר</option>${GAMES.map((g) => `<option value="${esc(g.id)}" ${g.id === id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}`;
// משימה אחת: כמה נקודות היא שווה, ומה המצב שלה אצלי
const QSTAT = { new: ["⏳", "מחכה לאישור של המנכ״ל"], yes: ["✅", "אושר!"], no: ["↩️", "לא אושר הפעם"] };
function questCard(q) {
  const d = done.find((x) => x.id === doneId(q)), s = d && QSTAT[d.status], g = GAMES.find((x) => x.id === q.game);
  return `<article class="quest ${d ? "did " + esc(d.status) : ""}"><span class="worth"><b dir="ltr">+${esc(q.pts)}</b><small>נקודות</small></span><h3>${esc(q.title)}</h3>${q.text ? `<p>${esc(q.text)}</p>` : ""}
    <p class="tags"><span>${q.repeat === "day" ? "🔁 אפשר כל יום" : "⭐ פעם אחת"}</span>${g ? `<a data-play="${esc(g.id)}" href="${playAt(g)}" target="_blank" rel="noopener">▶ ${esc(g.name)}</a>` : ""}</p>
    ${d ? `<p class="state">${s[0]} ${s[1]}${d.status === "yes" ? ` קיבלת ${esc(d.got)} נקודות` : ""}</p>${d.reply ? `<p class="reply"><b>המנכ״ל:</b> ${esc(d.reply)}</p>` : ""}`
      : `<details><summary class="go">סיימתי!</summary><form data-f="quest" data-q="${esc(q.id)}"><label>מה עשית? (למשל: למי שלחת, מה מצאת)<textarea name="text" rows="3" maxlength="500" required></textarea></label><button class="go">לשלוח למנכ״ל</button></form></details>`}</article>`;
}
// משימות קבועות: תמיד אפשר לעשות אותן, והנקודות נספרות לבד
function always() {
  const list = [
    ...openEarly().filter((g) => !tests.some((t) => t.id === g.id)).map((g) => ["🧪", `לבדוק את ${g.name} לפני כולם`, "לשחק, ולספר מה היה כיף ומה לא עבד", g.pts, "early"]),
    ["🕹️", "לבדוק משחק", `פותחים משחק מכאן, משחקים ${PLAY_MIN} דקות ומספרים איך היה. עד ${POINTS.daily} ביום`, POINTS.play, "games"],
    ["💡", "לשלוח רעיון", `ועוד ${POINTS.yes} אם המנכ״ל מקבל אותו, ו-${POINTS.built} אם הוא נבנה!`, POINTS.sent, "idea"],
    ...(vote ? [] : [["🏆", "להמליץ על משחק החודש", "פעם בחודש", POINTS.vote, "month"]]),
  ];
  return list.map(([i, t, s, pts, k]) => `<button class="quest easy" data-app="${k}"><span class="worth"><b dir="ltr">+${esc(pts)}</b><small>נקודות</small></span><h3>${i} ${esc(t)}</h3><p>${esc(s)}</p></button>`).join("");
}
function sayTest(g) {
  const t = tests.find((x) => x.id === g.id);
  return `<article class="earlyg"><img src="${esc(g.cover)}" alt="" loading="lazy"><div><h3>${esc(g.name)}</h3>${g.note ? `<p>${esc(g.note)}</p>` : ""}<a class="go" data-early="${esc(g.id)}" href="${esc(g.url)}" target="_blank" rel="noopener">▶ לשחק</a></div>
    <form data-f="test" data-g="${esc(g.id)}" class="idea"><h4>${t ? "✅ שלחת! אפשר לעדכן" : `איך היה? (+${esc(g.pts)} נקודות)`}</h4><div class="kinds">${Object.entries(MOOD).map(([k, [i, n]]) => `<label><input type="radio" name="mood" value="${k}" required ${t?.mood === k ? "checked" : ""}><span><b>${i}</b>${n}</span></label>`).join("")}</div>
    <label>מה היה הכי כיף?<textarea name="good" rows="2" maxlength="500" required>${esc(t?.good)}</textarea></label><label>מה לא עבד, או מה כדאי לשפר?<textarea name="bad" rows="2" maxlength="500" required>${esc(t?.bad)}</textarea></label><button class="go">${t ? "לעדכן" : "לשלוח למנכ״ל"}</button></form></article>`;
}
const PAGE = {
  tasks: () => {
    const p = mark(), mine = quests.filter((q) => q.open === true), old = [...done].reverse().filter((d) => d.status !== "new").slice(0, 8);
    return `<div class="tasks"><div class="sum">${p.icon} יש לך <b>${p.sum}</b> נקודות${p.next ? `<small>עוד ${p.next[0] - p.sum} לדרגה ${p.next[1]} ${p.next[2]}</small>` : ""}</div>
      <h3>משימות מהמנכ״ל</h3>${mine.length ? `<div class="qlist">${mine.map(questCard).join("")}</div>` : `<p class="empty">עוד אין משימות חדשות. בקרוב!</p>`}
      <h3>תמיד אפשר</h3><div class="qlist">${always()}</div>
      ${old.length ? `<h3>מה כבר עשית</h3><ul class="history">${old.map((d) => `<li>${QSTAT[d.status]?.[0] || ""} ${esc(quests.find((q) => q.id === d.quest)?.title || "משימה")}${d.status === "yes" ? ` <b>+${esc(d.got)}</b>` : ""}</li>`).join("")}</ul>` : ""}
      <p class="small">על משימה מהמנכ״ל מקבלים נקודות אחרי שהוא מאשר. הנקודות הן לכיף, ולא כסף.</p></div>`;
  },
  early: () => `<div class="earlyp"><p class="note">🤫 המשחקים האלה עוד לא באתר. רק עובדים רואים אותם, אז לא שולחים את הקישור לאף אחד. מה שתכתבו יעזור לנו לתקן לפני שכולם ישחקו.</p>${openEarly().map(sayTest).join("") || `<p class="empty">כרגע אין משחק חדש לבדוק.</p>`}</div>`,
  games: () => `<div class="shelfs">${GAMES.map((g) => { const web = WEB.some((w) => w.id === g.id); return `<article><img src="../${esc(g.cover)}" alt="" loading="lazy"><h3>${esc(g.name)}</h3><div><a data-play="${esc(g.id)}" href="${playAt(g)}" target="_blank" rel="noopener">${web ? "▶ לשחק" : "לעמוד המשחק"}</a><button data-better="${esc(g.id)}">💡 להציע שיפור</button></div></article>`; }).join("")}</div>`,
  idea: (game) => `<form data-f="idea" class="idea"><div class="kinds">${Object.entries(KIND).map(([k, [i, n]]) => `<label><input type="radio" name="kind" value="${k}" ${k === (game ? "better" : "new") ? "checked" : ""}><span><b>${i}</b>${n}</span></label>`).join("")}</div>
    <label class="which" ${game ? "" : "hidden"}>באיזה משחק?<select name="game">${sel(game)}</select></label>
    <label>מה הרעיון?<textarea name="text" rows="5" maxlength="1500" placeholder="מה עושים, ומה יהיה בזה כיף?" required></textarea></label><button class="go">לשלוח למנכ״ל</button></form>`,
  chat: () => `<div class="chat"><nav id="people" aria-label="שיחות"></nav><div class="talk"><p id="with"></p><div id="msgs" aria-live="polite"></div><form data-f="say"><label class="sr" for="say">הודעה</label><textarea id="say" name="text" rows="1" maxlength="1000" placeholder="כותבים כאן" required></textarea><button class="go">שליחה</button></form></div></div>`,
  points: () => {
    const p = mark(), x = played(), g = x && GAMES.find((y) => y.id === x.game), part = p.next ? Math.round(((p.sum - p.from) / (p.next[0] - p.from)) * 100) : 100;
    return `<div class="score">${g ? (ready(x) ? `<form data-f="play" class="idea"><h3>איך היה ב-${esc(g.name)}?</h3><div class="kinds">${Object.entries(MOOD).map(([k, [i, n]]) => `<label><input type="radio" name="mood" value="${k}" required><span><b>${i}</b>${n}</span></label>`).join("")}</div><label>מה כדאי שנדע? (לא חובה)<input name="text" maxlength="300" autocomplete="off"></label><button class="go">לשלוח ולקבל ${POINTS.play} נקודות</button></form>` : `<p class="note">פתחת את ${esc(g.name)}. אחרי ${PLAY_MIN} דקות של משחק אפשר לספר כאן איך היה, ולקבל נקודות.</p>`) : ""}
    <div class="big"><span>${p.icon}</span><div><h3>${p.name}: ${p.sum} נקודות</h3><div class="bar"><i></i></div><p>${p.next ? `עוד ${p.next[0] - p.sum} נקודות, והדרגה הבאה היא ${p.next[1]} ${p.next[2]}` : "הגעת לדרגה הכי גבוהה!"}</p></div></div>
    <table><tr><th>על מה</th><th>כמה</th><th>נקודות</th></tr>${p.parts.map(([n, k, each, all]) => `<tr><td>${n}<small>${each ? `${each} לכל אחד` : "כמה שכתוב על המשימה"}</small></td><td>${k}</td><td>${all}</td></tr>`).join("")}</table>
    <p><button class="go" data-app="tasks">🎯 למשימות, ולעוד נקודות</button></p>
    <p class="small">משחק נחשב כשפותחים אותו מכאן, משחקים ${PLAY_MIN} דקות ומספרים איך היה. נספרים עד ${POINTS.daily} משחקים ו-${POINTS.daily} רעיונות חדשים ביום. הנקודות הן לכיף, ולא כסף.</p></div>`.replace("<i></i>", `<progress max="100" value="${part}"></progress>`);
  },
  month: () => `<form data-f="month" class="idea vote"><p>${vote ? `ההמלצה שלך החודש: <b>${esc(GAMES.find((g) => g.id === vote.game)?.name)}</b>. אפשר לשנות.` : `איזה משחק צריך להיות משחק החודש של ${new Date().toLocaleDateString("he-IL", { month: "long" })}?`} המנכ״ל רואה את כל ההמלצות ובוחר.</p>
    <div class="picks">${GAMES.map((g) => `<label><input type="radio" name="game" value="${esc(g.id)}" required ${vote?.game === g.id ? "checked" : ""}><span><img src="../${esc(g.cover)}" alt="" loading="lazy"><b>${esc(g.name)}</b></span></label>`).join("")}</div>
    <label>למה דווקא הוא? (לא חובה)<input name="why" maxlength="200" autocomplete="off" value="${esc(vote?.why)}"></label><button class="go">להמליץ למנכ״ל</button></form>`,
  mine: () => `<div class="files">${[...ideas].reverse().map((i) => { const g = GAMES.find((x) => x.id === i.game), k = KIND[i.kind] || ["", ""]; return `<article class="${esc(i.status)}"><span class="stamp">${STATUS[i.status] || ""}</span><h3>${k[0]} ${k[1]}${g ? ": " + esc(g.name) : ""}</h3><p>${esc(i.text)}</p>${i.reply ? `<p class="reply"><b>המנכ״ל:</b> ${esc(i.reply)}</p>` : ""}<time>${when(i.at)}</time></article>`; }).join("") || `<p class="empty">התיקייה עוד ריקה.<br><button class="go" data-app="idea">לרעיון הראשון שלי</button></p>`}</div>`,
};
function launch(k, arg) {
  open = k;
  const w = $(".win");
  w.hidden = !k;
  $(".desktop").toggleAttribute("inert", !!k);
  document.querySelectorAll("footer [data-app]").forEach((b) => b.toggleAttribute("aria-current", b.dataset.app === k));
  if (!k) return;
  $("h2", w).textContent = APPS[k].join(" ");
  $(".body", w).innerHTML = PAGE[k](arg);
  w.classList.remove("pop"); void w.offsetWidth; w.classList.add("pop");
  if (k === "chat") { now = arg || (chat(now).unread ? now : chats.find((c) => c.unread)?.key || now); pick(now); }
  ($("textarea", w) && matchMedia("(pointer: fine)").matches ? $("textarea", w) : $("[data-close]", w)).focus({ preventScroll: true });
}
function pick(k) {
  now = k;
  active = Date.now();
  seen();
  const c = chat(k);
  $("#with").textContent = c.sub + (k === "nadav" ? ". עונה כשהמשרד של המנכ״ל פתוח, ולפעמים זה לוקח דקה." : c.coord ? ". כדי שנדב יענה כותבים \"נדב\" בהודעה." : "");
  drawPeople();
  drawMsgs(true);
}
function drawPeople() {
  const b = $("#people");
  if (b) b.innerHTML = chats.map((c) => `<button data-talk="${esc(c.key)}" ${c.key === now ? "aria-current" : ""}>${c.key === "nadav" ? avatar(NADAV) : `<span class="pic">${c.group ? "👥" : "👑"}</span>`}<span>${esc(c.name.split(",")[0])}</span><em ${c.unread ? "" : "hidden"}>${c.unread}</em></button>`).join("");
}
function drawMsgs(down) {
  const b = $("#msgs"), c = chat(now), by = (m) => (m.from === c.mine ? "אני" : m.from === "ceo" ? "המנכ״ל" : m.from === "coord" ? "נדב" : m.name);
  if (!b) return;
  const end = down || b.scrollHeight - b.scrollTop - b.clientHeight < 60;
  b.innerHTML = c.msgs.map((m) => `<div class="m ${m.from === c.mine ? "mine" : ""}"><b>${esc(by(m))}</b><p>${esc(m.text)}</p><time>${when(m.at)}</time></div>`).join("") || `<p class="empty">עוד אין הודעות. אפשר להגיד שלום!</p>`;
  if (end) b.scrollTop = 1e9;
}
async function news(k, down) {
  const c = chat(k), more = await F.list(c.path, c.msgs.length ? { after: c.msgs.at(-1).at } : {});
  const have = new Set(c.msgs.map((m) => m.id)), add = more.filter((m) => !have.has(m.id));
  if (!add.length) return;
  c.msgs.push(...add);
  active = Date.now();
  const others = add.filter((m) => m.from !== c.mine).length;
  if (others) Sound("msg");
  if (open === "chat" && now === k && !document.hidden) { drawMsgs(down); seen(); } else { c.unread += others; badge(); }
  drawPeople();
}
async function poll() {
  if (document.hidden || !me || !$(".monitor")) return;
  Room.time();
  $("footer time").textContent = clock();
  try {
    // השיחה שפתוחה מתעדכנת מהר, וכל השאר לאט, כדי לא לבזבז את המכסה החינמית
    tick++;
    const here = open === "chat" ? now : "";
    if (here && (tick % 4 === 0 || Date.now() - active < 18e4)) await news(here);
    if (tick % 6 === 0) await Promise.all(chats.filter((c) => c.key !== here).map((c) => news(c.key)));
    if (tick % 15 === 0) {
      const fresh = (await F.list("volunteers", { mine: ["login", F.uid()] }))[0];
      if (!fresh?.active) return enter();
      me = fresh;
      if (await people()) { badge(); if (open === "chat") pick(now); }
      ideas = await F.list(`volunteers/${me.id}/ideas`);
      const had = openEarly().length;
      await records();
      score();
      if (open === "mine") $(".body").innerHTML = PAGE.mine();
      // לא מחליפים חלון שכותבים בו
      if (open === "tasks" && !$(".win details[open]")) $(".body").innerHTML = PAGE.tasks();
      if (!open && had !== openEarly().length) { computer(); score(); }
    }
  } catch (e) { if (e.code !== "OFFLINE") fail(e); }
}

const DO = {
  async login(d) { await F.login(d.user, d.pass, !!d.long); await enter(true); },
  async first(d) {
    if (d.a !== d.b) return toast("שתי הסיסמאות לא זהות");
    await F.password(d.a);
    await F.edit("volunteers/" + me.id, { first: false });
    await enter(true);
  },
  async join(d) {
    const minor = Number(d.age) < 18, x = { first: d.first.trim(), last: d.last.trim(), age: String(Number(d.age)), phone: d.phone.trim(), about: d.about.trim(), parent: minor && !!d.parent, status: "new" };
    if (!x.first || !x.last || x.about.length < 10) return toast("צריך למלא את כל הפרטים");
    await F.apply(x);
    localStorage.setItem("arcikid-team-asked", Date.now());
    Sound("send");
    asked();
  },
  async play(d) {
    const x = played();
    if (!x) return launch("points");
    try { await F.add(`volunteers/${me.id}/plays`, { game: x.game, mood: d.mood, text: d.text.trim() }, `${today10()}_${x.game}`); } catch (e) { if (e.code === "PERMISSION_DENIED") return toast("הבדיקה לא נשמרה. אפשר לנסות שוב אחר כך"); throw e; }
    localStorage.removeItem("arcikid-team-play-" + me.id);
    await records();
    launch("points");
    score();
  },
  async quest(d, f) {
    const q = quests.find((x) => x.id === f.dataset.q), text = d.text.trim();
    if (!q || !text) return;
    try { await F.add(`volunteers/${me.id}/done`, { quest: q.id, text, status: "new", got: "0", reply: "" }, doneId(q)); } catch (e) { if (e.code === "PERMISSION_DENIED") return toast("זה לא נשמר. אפשר לנסות שוב אחר כך"); throw e; }
    await records();
    Sound("send");
    toast(`נשלח למנכ״ל! כשהוא יאשר, יתווספו ${q.pts} נקודות`);
    launch("tasks");
    score();
  },
  async test(d, f) {
    const g = openEarly().find((x) => x.id === f.dataset.g), was = tests.some((t) => t.id === g?.id);
    if (!g) return;
    const x = { game: g.id, mood: d.mood, good: d.good.trim(), bad: d.bad.trim() };
    if (!x.good || !x.bad) return toast("כותבים משהו בשתי השאלות");
    await F.save([`volunteers/${me.id}/early/${g.id}`, x, true]);
    await records();
    Sound("send");
    toast(was ? "עודכן. תודה!" : `תודה! קיבלת ${g.pts} נקודות`);
    launch("early");
    score();
  },
  async month(d) {
    const x = { game: d.game, why: d.why.trim() };
    await F.save([votePath(), x, true]);
    await records();
    Sound("send");
    toast("ההמלצה נשלחה למנכ״ל. תודה!");
    launch("");
    score();
  },
  async say(d, f) {
    if (!d.text.trim()) return;
    const c = chat(now);
    await F.add(c.path, { from: c.mine, ...(c.group && { name: me.name }), text: d.text.trim() });
    f.reset();
    Sound("send");
    await news(c.key, true);
  },
  async idea(d) {
    if (!d.text.trim()) return;
    await F.add(`volunteers/${me.id}/ideas`, { kind: d.kind, game: d.kind === "new" ? "" : d.game, text: d.text.trim(), status: "new", reply: "" });
    Sound("send");
    toast("הרעיון נשלח למנכ״ל. תודה!");
    ideas = await F.list(`volunteers/${me.id}/ideas`);
    launch("mine");
    setTimeout(score, 1500);
  },
};
document.addEventListener("submit", async (ev) => {
  const f = ev.target, b = $("button.go", f);
  ev.preventDefault();
  if (b.disabled) return;
  b.disabled = true;
  try { await DO[f.dataset.f](Object.fromEntries(new FormData(f)), f); } catch (e) { fail(e); }
  b.disabled = false;
});
document.addEventListener("change", (ev) => { if (ev.target.name === "kind") $(".which").hidden = ev.target.value === "new"; });
document.addEventListener("input", (ev) => {
  if (ev.target.name !== "age") return;
  const kid = Number(ev.target.value) > 0 && Number(ev.target.value) < 18;
  $("#parent").hidden = !kid;
  $("#parent input").required = kid;
  $("#whose").textContent = kid ? "מספר טלפון של הורה" : "מספר טלפון";
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && open) launch("");
  if (ev.target.id === "say" && ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && matchMedia("(pointer: fine)").matches) { ev.preventDefault(); ev.target.form.requestSubmit(); }
});
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("a[data-play]");
  if (a && me) localStorage.setItem("arcikid-team-play-" + me.id, JSON.stringify({ game: a.dataset.play, at: Date.now() }));
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.talk) { Sound("pop"); pick(b.dataset.talk); }
  else if (b.dataset.app) { Sound("open"); launch(b.dataset.app); }
  else if (b.dataset.better) { Sound("open"); launch("idea", b.dataset.better); }
  else if ("close" in b.dataset) { Sound("pop"); launch(""); }
  else if (b.id === "join") { Sound("pop"); join(); }
  else if (b.id === "back") { Sound("pop"); login(); }
  else if (b.id === "mute") { Sound.off = !Sound.off; localStorage.setItem("arcikid-team-mute", Sound.off ? "1" : "0"); mute(); Sound("pop"); }
  else if (b.id === "out") { F.logout(); login("להתראות, ותודה על העבודה!"); }
});
document.addEventListener("visibilitychange", () => { poll(); if (!document.hidden) setTimeout(askPlay, 600); });
F.uid() ? enter() : login();
