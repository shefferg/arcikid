// החיבור ל-Firebase. אותו קובץ נמצא באתר העובדים ובמשרד. אין כאן סודות: ההגנה היא הסיסמאות וכללי הגישה.
function makeFire(KEEP) {
  const KEY = "AIzaSyA5ok3MLNZT7z4GOPUvQlx-AclXZxWu6tc", PROJECT = "arkikid-office", MAIL = "@arkikid-office.firebaseapp.com";
  const ID = "https://identitytoolkit.googleapis.com/v1/accounts:", TOKEN = "https://securetoken.googleapis.com/v1/token", DB = "https://firestore.googleapis.com/v1/";
  const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
  const SAY = {
    INVALID_LOGIN_CREDENTIALS: "שם המשתמש או הסיסמה לא נכונים", EMAIL_NOT_FOUND: "שם המשתמש או הסיסמה לא נכונים", INVALID_PASSWORD: "שם המשתמש או הסיסמה לא נכונים",
    INVALID_EMAIL: "שם המשתמש או הסיסמה לא נכונים",
    USER_DISABLED: "המשתמש הזה חסום", TOO_MANY_ATTEMPTS_TRY_LATER: "יותר מדי ניסיונות. אפשר לנסות שוב עוד כמה דקות",
    EMAIL_EXISTS: "שם המשתמש הזה כבר תפוס", WEAK_PASSWORD: "הסיסמה קצרה מדי", PASSWORD_DOES_NOT_MEET_REQUIREMENTS: "הסיסמה חלשה מדי",
    OPERATION_NOT_ALLOWED: "הכניסה עם סיסמה עוד לא הופעלה ב-Firebase", PASSWORD_LOGIN_DISABLED: "הכניסה עם סיסמה עוד לא הופעלה ב-Firebase",
    CREDENTIAL_TOO_OLD_LOGIN_AGAIN: "צריך לצאת ולהיכנס שוב, ואז להחליף סיסמה",
    PERMISSION_DENIED: "אין הרשאה לפעולה הזאת", RESOURCE_EXHAUSTED: "נגמרה המכסה של היום. מחר זה יחזור לעבוד",
  };
  class FireError extends Error { constructor(code) { super(SAY[code] || "משהו השתבש. אפשר לנסות שוב"); this.code = code; } }
  const store = () => (localStorage.getItem(KEEP) ? localStorage : sessionStorage);
  let me = null;
  try { me = JSON.parse(store().getItem(KEEP)); } catch { /* נכנסים מחדש */ }

  async function call(url, body, auth) {
    const headers = { "Content-Type": "application/json" };
    if (auth) headers.Authorization = "Bearer " + (await token());
    let r, j;
    try {
      r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
      j = await r.json();
    } catch { const e = new FireError("OFFLINE"); e.message = "אין חיבור כרגע. אפשר לנסות שוב"; throw e; }
    if (r.ok) return j;
    const e = (Array.isArray(j) ? j[0] : j).error || {};
    throw new FireError(auth ? e.status : String(e.message || "").split(" ")[0]);
  }
  function keep(x, long) {
    me = x;
    localStorage.removeItem(KEEP);
    sessionStorage.removeItem(KEEP);
    if (x) (long ? localStorage : sessionStorage).setItem(KEEP, JSON.stringify({ uid: x.uid, refresh: x.refresh }));
  }
  const until = (s) => Date.now() + (Number(s) - 120) * 1000;
  const fresh = (j) => ({ uid: j.localId, refresh: j.refreshToken, id: j.idToken, until: until(j.expiresIn) });
  let asking = null;
  async function token() {
    if (!me) throw new FireError("LOGIN");
    if (me.id && Date.now() < me.until) return me.id;
    asking ||= call(`${TOKEN}?key=${KEY}`, { grant_type: "refresh_token", refresh_token: me.refresh })
      .then((j) => { const long = store() === localStorage; keep({ uid: me.uid, id: j.id_token, refresh: j.refresh_token, until: until(j.expires_in) }, long); })
      .catch((e) => { if (e.code !== "OFFLINE") { keep(null); e.code = "LOGIN"; e.message = "צריך להיכנס שוב"; } throw e; })
      .finally(() => (asking = null));
    await asking;
    return me.id;
  }
  // סיסמה חדשה פותחת כניסה חדשה לאותו שם. מי ששמו לא נמצא ב-names משתמש בכניסה הראשונה
  const mail = (u, n = 1) => u.trim().toLowerCase() + (n > 1 ? "+" + n : "") + MAIL;
  async function turn(u) {
    const k = u.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,19}$/.test(k)) return 1;
    try { const j = await call(`${DB}${ROOT}:batchGet`, { documents: [`${ROOT}/names/${k}`] }); return Number(j[0]?.found?.fields?.n?.stringValue) || 1; } catch (e) { if (e.code === "OFFLINE") throw e; return 1; }
  }

  /* ---------- מסמכים */
  const enc = (v) => (typeof v === "boolean" ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : v && typeof v === "object" ? { mapValue: { fields: fields(v) } } : { stringValue: String(v) });
  const dec = (d) => ({ id: d.name.split("/").pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, Object.values(v)[0]])) });
  const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
  const commit = (...writes) => call(`${DB}${ROOT}:commit`, { writes }, true);
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => "abcdefghijklmnopqrstuvwxyz012345"[b & 31]).join("");

  return {
    uid: () => me?.uid || "",
    async login(user, pass, long) { keep(fresh(await call(`${ID}signInWithPassword?key=${KEY}`, { email: mail(user, await turn(user)), password: pass, returnSecureToken: true })), long); },
    logout: () => keep(null),
    async password(now) {
      const long = store() === localStorage, uid = me.uid;
      const j = await call(`${ID}update?key=${KEY}`, { idToken: await token(), password: now, returnSecureToken: true });
      keep(fresh({ ...j, localId: uid }), long);
    },
    // פתיחת משתמש. אם הרישום לא נשמר, המשתמש החדש נמחק כדי שהשם לא יישאר תפוס
    async create(user, pass, save, n) {
      const j = await call(`${ID}signUp?key=${KEY}`, { email: mail(user, n), password: pass, returnSecureToken: true });
      try { await save(j.localId); } catch (e) { await call(`${ID}delete?key=${KEY}`, { idToken: j.idToken }).catch(() => {}); throw e; }
    },
    // הוספה. השעה נקבעת בשרת ולא במחשב של מי ששולח
    add: (path, o, id = newId()) => commit({ update: { name: `${ROOT}/${path}/${id}`, fields: fields(o) }, updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }),
    edit: (path, o) => commit({ update: { name: `${ROOT}/${path}`, fields: fields(o) }, updateMask: { fieldPaths: Object.keys(o) }, currentDocument: { exists: true } }),
    // רשימה. after: רק מה שחדש יותר. last: רק האחרונים. mine: [שדה, ערך]
    async list(path, { after, last, mine } = {}) {
      const at = path.lastIndexOf("/"), q = { from: [{ collectionId: path.slice(at + 1) }] };
      const op = (f, o, value) => ({ fieldFilter: { field: { fieldPath: f }, op: o, value } });
      if (after) q.where = op("at", "GREATER_THAN", { timestampValue: after });
      if (mine) q.where = op(mine[0], "EQUAL", enc(mine[1]));
      else q.orderBy = [{ field: { fieldPath: "at" }, direction: last ? "DESCENDING" : "ASCENDING" }];
      if (last) q.limit = last;
      const out = (await call(`${DB}${ROOT}${at < 0 ? "" : "/" + path.slice(0, at)}:runQuery`, { structuredQuery: q }, true)).filter((x) => x.document).map((x) => dec(x.document));
      return out.sort((a, b) => (a.at < b.at ? -1 : 1));
    },
    newId,
    remove: (path) => commit({ delete: `${ROOT}/${path}` }),
    // בקשה להצטרף, בלי משתמש. יש 30 מקומות ביום, ומנסים כמה עד שנמצא מקום פנוי
    async apply(o) {
      const d = new Date(), day = `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
      const places = Array.from({ length: 30 }, (_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).slice(0, 10);
      for (const [, n] of places) {
        try { return await call(`${DB}${ROOT}:commit`, { writes: [{ update: { name: `${ROOT}/applications/${day}_${n}`, fields: fields(o) }, updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }] }); } catch (e) { if (e.code === "OFFLINE") throw e; }
      }
      const e = new FireError("FULL");
      e.message = "הבקשה לא נשלחה. אולי כבר הגיעו היום הרבה בקשות. אפשר לנסות שוב מחר";
      throw e;
    },
    // בלי משתמש: האם מותר לקרוא את זה. כך המשרד יודע איזו גרסה של כללי הגישה מודבקת
    async allowed(path) {
      try { await call(`${DB}${ROOT}:batchGet`, { documents: [`${ROOT}/${path}`] }); return true; } catch (e) { if (e.code === "OFFLINE") throw e; return false; }
    },
    async get(path) {
      const j = await call(`${DB}${ROOT}:batchGet`, { documents: [`${ROOT}/${path}`] }, true);
      return j[0]?.found ? dec(j[0].found) : null;
    },
    // כמה שינויים יחד: [נתיב, שדות, האם לרשום שעה]. הכול נשמר או כלום
    save: (...all) => commit(...all.map(([path, o, stamp]) => ({ update: { name: `${ROOT}/${path}`, fields: fields(o) }, updateMask: { fieldPaths: Object.keys(o) }, ...(stamp && { updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }] }) }))),
    // כניסה חדשה לעובד קיים. שני השינויים נשמרים יחד או לא נשמרים בכלל
    relogin: (id, user, uid, n) => commit({ update: { name: `${ROOT}/volunteers/${id}`, fields: fields({ login: uid, first: true, n }) }, updateMask: { fieldPaths: ["login", "first", "n"] }, currentDocument: { exists: true } },
      { update: { name: `${ROOT}/names/${user}`, fields: fields({ n }) } }),
  };
}

// נקודות לפי תרומה. השעה נרשמת בשרת, אז אי אפשר להרוויח יותר מהמכסה של יום אחד
const POINTS = { sent: 2, yes: 20, built: 50, play: 5, vote: 5, daily: 3, early: 15, most: 200 };
const LEVELS = [[0, "🌱", "נבט"], [30, "⭐", "כוכב"], [100, "🚀", "רקטה"], [250, "🏆", "גביע"], [600, "👑", "אגדה"]];
// done: משימות שהעובד/ת סיימו (המנכ"ל מאשר וקובע got). tests: בדיקות של משחקים לפני כולם. early: המשחקים האלה מהלוח
function teamPoints({ ideas = [], plays = [], votes = [], done = [], tests = [], early = [] } = {}) {
  const capped = (list) => { const day = {}; return list.filter((x) => (day[String(x.at).slice(0, 10)] = (day[String(x.at).slice(0, 10)] || 0) + 1) <= POINTS.daily).length; };
  const has = (s) => ideas.filter((i) => i.status === s).length;
  const ok = done.filter((d) => d.status === "yes"), worth = (t) => Math.min(POINTS.most, Number(early.find((g) => g.id === t.id)?.pts) || 0), tried = tests.filter(worth);
  const parts = [["משימות שהושלמו", ok.length, 0, ok.reduce((n, d) => n + Math.min(POINTS.most, Number(d.got) || 0), 0)], ["משחקים שבדקת לפני כולם", tried.length, 0, tried.reduce((n, t) => n + worth(t), 0)],
    ...[["רעיונות שנבנו", has("built"), POINTS.built], ["רעיונות שהתקבלו", has("yes"), POINTS.yes], ["רעיונות שנשלחו", capped(ideas), POINTS.sent], ["משחקים שנבדקו", capped(plays), POINTS.play], ["המלצות למשחק החודש", votes.length, POINTS.vote]].map(([n, k, p]) => [n, k, p, k * p])];
  const sum = parts.reduce((n, p) => n + p[3], 0), at = LEVELS.findLastIndex((l) => sum >= l[0]);
  return { sum, parts, icon: LEVELS[at][1], name: LEVELS[at][2], from: LEVELS[at][0], next: LEVELS[at + 1] || null };
}
