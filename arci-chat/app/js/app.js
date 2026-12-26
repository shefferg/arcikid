/* ארקי-צ'אט 2: מספר של 20 ספרות שנגזר מהמפתח של המכשיר, והודעות, הקלטות ושיחות מוצפנות בין חברים בלבד.
 * ההצפנה: js/crypto.js. ההעברה: שרתי ntfy קהילתיים (תיבה לכל מספר). השרת רואה רק מעטפות סגורות.
 * על הקו יש רק שתי צורות: hello גלוי {v,k:'hello',t,p} ומעטפה סגורה {v,t,i,c}. כל דבר אחר נזרק.
 * חברות: כל צד מקליד את המספר של השני. עד שמגיעה מעטפה תקינה מהחבר (ok) הכתיבה והשיחות נעולות.
 * אין כאן innerHTML: הכל נבנה עם el() ו-textContent, וה-CSP ב-index.html אוכף את זה.
 * ?u=b = משתמש נוסף באותו דפדפן (לבדיקות).  ?demo=1&screen=home|contacts|chat|spam|call|incoming|setup|newnum|add|ask|wait|settings = הדגמה. */
(() => {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const DEMO = Q.has('demo');
  const SLOT = DEMO ? 'demo' : (Q.get('u') || '').replace(/\W/g, '').slice(0, 20);
  const KEY = 'arcichat-v2' + (SLOT ? '-' + SLOT : '');
  const OLD_KEY = 'arcichat-v1' + (SLOT ? '-' + SLOT : '');
  // שולחים לשרת הראשון שעובד, מאזינים לשניהם. (ntfy.sh חוסם שליחה מדפדפנים.)
  const SERVERS = ['https://ntfy.adminforge.de', 'https://ntfy.envs.net'];
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const PREFIX = LOCAL ? 'arcichat2-dev-' : 'arcichat2-';
  const APP_URL = 'https://shefferg.github.io/arcikid/arci-chat/app/';
  const ICE = LOCAL ? [] : [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐧', '🦄', '🐲', '🐙', '🐶', '🐱', '🐨', '🐰', '🦖', '🐝', '🦉', '🐬'];
  const COLORS = ['#ff8a5c', '#5cc8ff', '#ffd166', '#b28dff', '#6ee7a8', '#ff7eb6', '#7aa2ff', '#ffb36b', '#4fd1c5'];
  const VOICE_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4'];
  const BYE = ['cancel', 'decline', 'busy', 'hangup', 'noanswer', 'error'];
  const MAX_REC = 60, MAX_ENV = 4096, MAX_SEND = 3900, MAX_INNER = 2700, MAX_FILE = 2 * 1024 * 1024, MAX_SDP = 64 * 1024;
  const HELLO_EVERY = 10 * 60000, RING_MS = 40000, CONNECT_MS = 30000, MAX_PENDING = 20, REPLAY = 500;

  /* ---------------- עזרים ---------------- */
  const $ = s => document.querySelector(s);
  function el(tag, o, ...kids) { // הדרך היחידה לבנות מסך: טקסט הוא תמיד טקסט
    const e = document.createElement(tag); o = o || {};
    if (o.c) e.className = o.c;
    if (o.t != null) e.textContent = o.t;
    if (o.title) e.title = o.title;
    if (o.d) for (const k of Object.keys(o.d)) e.dataset[k] = o.d[k];
    if (o.bg) e.style.background = o.bg;
    if (o.on) e.onclick = o.on;
    for (const k of kids) if (k) e.append(k);
    return e;
  }
  const fill = (box, ...kids) => { box.textContent = ''; for (const k of kids) if (k) box.append(k); return box; };
  const clip = (s, n) => (typeof s === 'string' ? s : '').slice(0, n);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rid = () => 'l' + Date.now().toString(36) + ACX.randHex(4);
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const numIn = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
  const colorOf = n => COLORS[Number(String(n).slice(-6)) % COLORS.length || 0];
  const fmtNum = n => n.match(/.{4}/g).join(' ');
  const fmtDur = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtTime = ts => { const d = new Date(ts); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function dayLabel(ts) {
    const d = new Date(ts), now = new Date();
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((b - a) / 864e5);
    if (diff === 0) return 'היום';
    if (diff === 1) return 'אתמול';
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
  }
  const numTiles = (box, n) => fill(box, ...n.match(/.{4}/g).map(g => el('b', { t: g })));

  /* --- בדיקות קלט --- */
  const validNum = ACX.validNum;
  const isHex = (s, n) => typeof s === 'string' && s.length === n && /^[0-9a-f]+$/.test(s);
  const isB64 = (s, a, b) => typeof s === 'string' && s.length >= a && s.length <= b && /^[A-Za-z0-9_-]+$/.test(s);
  const isPic64 = (s, max) => typeof s === 'string' && s.length <= (max || 2200) && /^\/9j\/[A-Za-z0-9+/]{20,}={0,2}$/.test(s);
  const JPG = 'data:image/jpeg;base64,';
  const isPicUrl = s => typeof s === 'string' && s.startsWith(JPG) && isPic64(s.slice(JPG.length));
  const isMsgId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s);
  const isFileUrl = (srv, u) => SERVERS.includes(srv) && typeof u === 'string' && u.startsWith(srv + '/file/') && /^[A-Za-z0-9_-]{1,64}(\.[A-Za-z0-9]{1,8})?$/.test(u.slice(srv.length + 6));
  function findNum(text) { // מוצא מספר תקין בתוך הודעת שיתוף שלמה
    const t = String(text).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    const c = [(t.match(/#add=(\d{20})(?!\d)/) || [])[1]];
    for (const m of t.match(/\d(?:[\s\u00a0-]*\d)*/g) || []) c.push(m.replace(/\D/g, ''));
    return c.find(validNum) || '';
  }

  /* ---------------- מצב ושמירה ---------------- */
  // replay: לכל מספר, מה כבר קיבלנו ושלחנו. נשאר גם אחרי חסימה, כדי שהודעה ישנה לא תחזור.
  const blank = () => ({ v: 2, num: '', me: null, contacts: {}, chats: {}, blocked: {}, replay: {}, pending: [], nope: [], lastIds: {}, remind: [], showNew: '' });
  let S = blank(), ME = null, live = false;
  const cleanRep = r => { r = isObj(r) ? r : {}; return {
    out: Number.isSafeInteger(r.out) && r.out > 0 ? r.out : 0, floor: Number.isSafeInteger(r.floor) && r.floor > 0 ? r.floor : 0,
    in: (Array.isArray(r.in) ? r.in : []).filter(n => Number.isSafeInteger(n) && n > 0).sort((a, b) => a - b).slice(-REPLAY),
    pub: isB64(r.pub, 87, 87) ? r.pub : '' }; };
  const time = v => numIn(v, 0, 9e15) ? v : 0;
  function cleanMsg(m) {
    if (!isObj(m) || !isMsgId(m.id)) return null;
    const o = { id: m.id, me: m.me === true, ts: time(m.ts), k: m.k };
    if (m.k === 'text') { o.text = clip(m.text, 1000); if (!o.text) return null; }
    else if (m.k === 'voice') {
      o.dur = numIn(m.dur, 0, MAX_REC + 2) ? m.dur : 0; o.type = VOICE_TYPES.includes(m.type) ? m.type : VOICE_TYPES[0];
      if (m.ok === true) o.ok = true;
      if (m.lost === true) o.lost = true;
      if (!o.me && !o.ok && !o.lost) {
        if (isFileUrl(m.srv, m.url) && isB64(m.key, 43, 43)) { o.srv = m.srv; o.url = m.url; o.key = m.key; o.exp = time(m.exp); o.tries = numIn(m.tries, 0, 5) ? m.tries : 0; }
        else o.lost = true;
      }
    } else if (m.k === 'call') o.dur = numIn(m.dur, 0, 864e5) ? m.dur : 0;
    else if (m.k !== 'missed') return null;
    if (o.me && (m.k === 'text' || m.k === 'voice')) {
      o.st = ['sent', 'spam'].includes(m.st) ? m.st : 'fail';   // נסגר באמצע שליחה: אפשר ללחוץ ולנסות שוב
      if (o.st === 'spam') o.why = clip(m.why, 80);
      if (o.st === 'fail' && typeof m.env === 'string' && m.env.length <= MAX_SEND) o.env = m.env;
    }
    return o;
  }
  function cleanMe(m) {
    if (!isObj(m) || !clip(m.name, 20).trim()) return null;
    const pic = isPicUrl(m.pic) ? m.pic : '';
    return { name: clip(m.name, 20), avatar: AVATARS.includes(m.avatar) ? m.avatar : AVATARS[0], pic, pv: pic ? clip(m.pv, 16) : '', since: time(m.since) || Date.now() };
  }
  function loadState() { // בונים מצב נקי ומעתיקים אליו רק שדות שעברו בדיקה
    const s = blank(); let o = null;
    try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* */ }
    if (!isObj(o) || o.v !== 2) return s;
    const ent = x => Object.entries(isObj(x) ? x : {}).filter(([n]) => validNum(n));
    s.num = validNum(o.num) ? o.num : ''; s.me = cleanMe(o.me);
    for (const [n, c] of ent(o.contacts).slice(0, 500)) {
      if (!isObj(c)) continue;
      const pub = isB64(c.pub, 87, 87) ? c.pub : '';
      s.contacts[n] = { name: clip(c.name, 20) || 'חבר', avatar: AVATARS.includes(c.avatar) ? c.avatar : '', pic: isPicUrl(c.pic) ? c.pic : '', pub, ok: c.ok === true && !!pub,
        helloAt: time(c.helloAt), replyAt: time(c.replyAt), prof: clip(c.prof, 40) };
    }
    for (const [n, c] of ent(o.chats)) if (isObj(c)) s.chats[n] = { msgs: (Array.isArray(c.msgs) ? c.msgs : []).slice(-400).map(cleanMsg).filter(Boolean), unread: numIn(c.unread, 0, 9999) ? Math.floor(c.unread) : 0, last: time(c.last) };
    for (const [n] of ent(o.blocked)) { s.blocked[n] = 1; delete s.contacts[n]; }
    for (const [n, r] of ent(o.replay)) s.replay[n] = cleanRep(r);
    s.pending = (Array.isArray(o.pending) ? o.pending : []).filter(x => isObj(x) && isHex(x.t, 32) && isB64(x.p, 87, 87)).slice(0, MAX_PENDING).map(x => ({ t: x.t, p: x.p }));
    s.nope = (Array.isArray(o.nope) ? o.nope : []).filter(x => isB64(x, 87, 87)).slice(-100);
    for (const srv of SERVERS) if (isObj(o.lastIds) && isMsgId(o.lastIds[srv])) s.lastIds[srv] = o.lastIds[srv];
    s.remind = (Array.isArray(o.remind) ? o.remind : []).map(x => clip(x, 20).trim()).filter(Boolean).slice(0, 60);
    s.showNew = ['old', 'lost'].includes(o.showNew) ? o.showNew : '';
    return s;
  }
  async function fromV1(s) { //מהגרסה הישנה עוברים רק שם, דמות, תמונה ושמות החברים. הזיכרון הישן נשאר כמו שהוא.
    let o = null; try { o = JSON.parse(localStorage.getItem(OLD_KEY)); } catch (e) { /* */ }
    if (!isObj(o)) return false;
    const m = cleanMe(o.me); if (!m) return false;
    const old = o.me.pic;
    if (typeof old === 'string' && old.startsWith(JPG) && isPic64(old.slice(JPG.length), 6000)) { // תמונה ישנה גדולה מדי למעטפה: מקטינים
      m.pic = await new Promise(res => { const i = new Image(); i.onload = () => { try { res(shrink(i)); } catch (e) { res(''); } }; i.onerror = () => res(''); i.src = old; });
    }
    m.since = Date.now(); m.pv = m.pic ? Date.now().toString(36) : '';
    s.me = m;
    s.remind = [...new Set(Object.values(isObj(o.contacts) ? o.contacts : {}).map(c => clip(isObj(c) && c.name, 20).trim()).filter(Boolean))].slice(0, 60);
    return true;
  }
  let saveT = 0;
  function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 60); }
  function saveNow() {
    clearTimeout(saveT);
    if (DEMO || !live) return true;
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { // מקום מלא: מקצרים שיחות ישנות
      for (const c of Object.values(S.chats)) c.msgs = c.msgs.slice(-150);
      try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e2) { return false; }
    }
  }
  const friend = n => validNum(n) && !S.blocked[n] && S.contacts[n] || null;
  const okFriend = n => { const f = friend(n); return f && f.ok && f.pub ? f : null; };
  const getChat = n => S.chats[n] || (S.chats[n] = { msgs: [], unread: 0, last: 0 });
  const rep = n => S.replay[n] || (S.replay[n] = cleanRep(null));
  const nameOf = n => (S.contacts[n] && S.contacts[n].name) || 'חבר';
  const picOf = n => (S.contacts[n] && S.contacts[n].pic) || '';
  function face(pic, avatar) { // תמונה אם יש, אחרת אימוג'י
    if (isPicUrl(pic)) { const i = document.createElement('img'); i.alt = ''; i.src = pic; return i; }
    return document.createTextNode(avatar || '🙂');
  }
  const faceOf = n => face(picOf(n), S.contacts[n] && S.contacts[n].avatar);
  const setAv = (box, n) => { fill(box, faceOf(n)); box.style.background = colorOf(n); };

  /* הקלטות נשמרות ב-IndexedDB */
  const DB = (() => {
    let p = null;
    const db = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open(KEY, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('voice');
      r.onsuccess = () => res(r.result);
      r.onerror = () => { p = null; rej(r.error); };
    }));
    const run = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('voice', mode), r = fn(t.objectStore('voice')); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error); }); };
    return { put: (k, v) => run('readwrite', s => s.put(v, k)), get: k => run('readonly', s => s.get(k)), del: k => run('readwrite', s => s.delete(k)).catch(() => { }) };
  })();

  /* ---------------- צלילים (מסונתזים) ---------------- */
  const SFX = (() => {
    let ctx = null, master = null, ringT = 0;
    function ac() {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        ctx = new C(); master = ctx.createGain(); master.gain.value = 0.55;
        const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(f, t0, dur, type, vol, f2) {
      const c = ac(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, c.currentTime + t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, c.currentTime + t0 + dur);
      g.gain.setValueAtTime(0.0001, c.currentTime + t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.3, c.currentTime + t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
      o.connect(g); g.connect(master); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
    }
    function bell(f, t0, vol) { tone(f, t0, 0.5, 'sine', vol); tone(f * 2.01, t0, 0.3, 'sine', vol * 0.35); tone(f * 3.02, t0, 0.18, 'triangle', vol * 0.12); }
    return {
      unlock() { ac(); },
      ping() { bell(988, 0, 0.32); bell(1319, 0.09, 0.28); },
      sent() { tone(520, 0, 0.16, 'sine', 0.18, 1100); },
      recStart() { tone(660, 0, 0.09, 'triangle', 0.25); tone(990, 0.08, 0.12, 'triangle', 0.25); },
      pop() { tone(300, 0, 0.12, 'sine', 0.25, 120); },
      win() { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.11, 0.3)); },
      tick() { tone(1400 + Math.random() * 400, 0, 0.03, 'square', 0.05); },
      hang() { tone(480, 0, 0.18, 'sine', 0.3); tone(380, 0.2, 0.3, 'sine', 0.3); },
      ring(kind) { // 'in' = צלצול נכנס, 'out' = צליל המתנה
        SFX.stopRing();
        const play = () => {
          if (kind === 'in') { [0, 0.16, 0.32].forEach((t, i) => { bell(784 + i * 196, t, 0.35); bell(784 + i * 196, t + 0.7, 0.3); }); }
          else { tone(440, 0, 1.0, 'sine', 0.13); tone(480, 0, 1.0, 'sine', 0.13); }
        };
        play(); ringT = setInterval(play, kind === 'in' ? 2200 : 3000);
      },
      stopRing() { clearInterval(ringT); ringT = 0; }
    };
  })();
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => SFX.unlock(), { once: true, passive: true }));

  let toastT = 0;
  function toast(t, ms) { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.add('hidden'), ms || 2600); }

  /* ---------------- זוגות: מפתחות ותגים של החברים ---------------- */
  const pairs = new Map(), tagIn = new Map(), helloTags = new Map();   // num->זוג, תג->num, תג hello->num
  async function watchHello(num) { helloTags.set(await ACX.helloTag(num, ME.num), num); }
  async function pairFor(num) {
    if (pairs.has(num)) return pairs.get(num);
    const f = friend(num); if (!f || !f.pub) return null;
    const pub = f.pub, p = await ACX.pair(ME, num, pub);
    const g = friend(num); if (!g || g.pub !== pub) return null;   // נחסם בזמן החישוב
    pairs.set(num, p); tagIn.set(p.tagIn, num);
    return p;
  }
  function dropPair(num) { const p = pairs.get(num); if (p) { tagIn.delete(p.tagIn); pairs.delete(num); } }

  /* ---------------- רשת ---------------- */
  async function timed(ms, fn, outer) { // בקשה עם זמן קצוב. outer = ביטול מבחוץ (חסימה, סוף שיחה)
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms), stop = () => ac.abort();
    if (outer) { if (outer.aborted) ac.abort(); outer.addEventListener('abort', stop); }
    try { return await fn(ac.signal); } finally { clearTimeout(t); if (outer) outer.removeEventListener('abort', stop); }
  }
  const NET = { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store' };
  async function post(num, env, file) { // אותה מעטפה בדיוק לשרת הראשון, ואם נכשל לשני
    const url = '/' + await ACX.inboxTopic(PREFIX, num);
    let last;
    for (const srv of SERVERS) {
      try {
        const r = await timed(file ? 45000 : 15000, signal => fetch(srv + url + (file ? '?filename=b.bin&message=' + encodeURIComponent(env) : ''), Object.assign({ method: file ? 'PUT' : 'POST', body: file || env, signal }, NET)));
        if (r.ok) return;
        last = new Error('ntfy ' + r.status);
      } catch (e) { last = e; }
    }
    throw last;
  }
  async function download(srv, url, max, outer) {
    if (!isFileUrl(srv, url)) throw new Error('url');
    return timed(30000, async signal => {
      const r = await fetch(url, Object.assign({ signal }, NET));
      if (!r.ok) throw new Error('http ' + r.status);
      if (+r.headers.get('content-length') > max) throw new Error('big');
      const rd = r.body.getReader(), parts = []; let n = 0;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        n += value.length; if (n > max) { rd.cancel().catch(() => { }); throw new Error('big'); }
        parts.push(value);
      }
      const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
      return out;
    }, outer);
  }

  /* --- שליחה --- */
  function nextN(num) { // נשמר לפני השליחה, כדי שאותו מספר סידורי לא ישמש פעמיים
    const r = rep(num); r.out = Math.max(r.out + 1, Date.now());
    if (!saveNow()) throw new Error('storage');
    return r.out;
  }
  async function sealFor(num, k, body) {
    const p = await pairFor(num); if (!p || !friend(num)) throw new Error('friend');
    const inner = Object.assign({ n: nextN(num), k }, body);
    if (ACX.utf8(JSON.stringify(inner)).length > MAX_INNER) throw new Error('size');
    const env = JSON.stringify(await ACX.seal(p, inner));
    if (env.length > MAX_SEND) throw new Error('size');
    return env;
  }
  async function sendHello(num) {
    const f = friend(num); if (!f) return;
    const before = f.helloAt; f.helloAt = Date.now(); save();
    try { await post(num, JSON.stringify({ v: 2, k: 'hello', t: await ACX.helloTag(ME.num, num), p: ME.pub })); }
    catch (e) { f.helloAt = before; save(); }
  }
  const myProf = () => S.me.avatar + '|' + (S.me.pic ? S.me.pv : '');
  async function sendProfile(num) {
    const f = friend(num); if (!f || !f.pub) return;
    const v = myProf(); if (f.prof === v && f.ok) return;
    await pushProfile(num, v);
  }
  async function pushProfile(num, v) {
    try {
      await post(num, await sealFor(num, 'profile', { a: S.me.avatar, pic: S.me.pic ? S.me.pic.slice(JPG.length) : '' }));
      const f = friend(num); if (f) { f.prof = v; save(); }
    } catch (e) { /* ננסה שוב עם ההודעה הבאה */ }
  }
  async function introduce(num) { await sendHello(num); await pushProfile(num, myProf()); }
  function broadcastProfile() { Object.keys(S.contacts).filter(okFriend).forEach((n, i) => setTimeout(() => sendProfile(n), i * 400)); }
  let helloBusy = false;
  async function helloAgain() { // חבר שעוד לא ענה: שולחים שוב, לכל היותר פעם ב-10 דקות
    if (!live || helloBusy || DEMO) return; helloBusy = true;
    try { for (const n of Object.keys(S.contacts)) { const f = friend(n); if (f && !f.ok && Date.now() - f.helloAt > HELLO_EVERY) { await sendHello(n); if (f.pub) await pushProfile(n, myProf()); } } }
    finally { helloBusy = false; }
  }

  /* --- קבלה (ntfy SSE) --- */
  const ES = {}, esTimer = {}, esOk = {}, esWait = {}, clock = {};
  function setNet() {
    const ok = Object.values(esOk).some(Boolean);
    const d = $('#netDot'); d.classList.toggle('on', ok); d.classList.toggle('off', !ok); d.title = ok ? 'מחובר' : 'אין חיבור…';
  }
  let myTopic = '';
  function listen() { if (!DEMO && live) SERVERS.forEach(listenOn); }
  function listenOn(srv) {
    clearTimeout(esTimer[srv]);
    if (ES[srv]) { ES[srv].close(); ES[srv] = null; }
    const since = S.lastIds[srv] || Math.max(1, Math.floor(S.me.since / 1000) - 60);
    const es = ES[srv] = new EventSource(srv + '/' + myTopic + '/sse?since=' + encodeURIComponent(since));
    const tick = ev => { // שעון השרת, לבדיקת גיל של צלצול
      if (typeof ev.data !== 'string' || ev.data.length > 1000) return;
      try { const t = JSON.parse(ev.data).time; if (numIn(t, 1e9, 1e11)) clock[srv] = t * 1000 - Date.now(); } catch (e) { /* */ }
    };
    es.addEventListener('open', ev => { esOk[srv] = true; esWait[srv] = 0; setNet(); tick(ev); });
    es.addEventListener('keepalive', tick);
    es.onmessage = ev => enqueue(srv, ev.data);
    es.onerror = () => {
      if (ES[srv] !== es) return;
      esOk[srv] = false; setNet(); es.close(); ES[srv] = null;
      esWait[srv] = Math.min(60000, (esWait[srv] || 2500) * 2);
      esTimer[srv] = setTimeout(() => listenOn(srv), esWait[srv]);
    };
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !live || DEMO) return;
    SERVERS.forEach(s => { if (!ES[s]) listenOn(s); });
    markRead(); helloAgain();
  });
  window.addEventListener('online', () => { if (live) { for (const s of SERVERS) esWait[s] = 0; listen(); } });

  const queue = []; let pumping = false;
  function enqueue(srv, data) { if (typeof data === 'string' && data.length <= 12000 && queue.length < 3000) { queue.push([srv, data]); pump(); } }
  async function pump() { // בתור, אחת אחת
    if (pumping) return; pumping = true;
    while (queue.length) {
      const [srv, data] = queue.shift(); let m = null;
      try { m = JSON.parse(data); } catch (e) { /* */ }
      if (!isObj(m) || (m.event !== undefined && m.event !== 'message')) continue;
      try { await receive(srv, m); } catch (e) { console.warn('receive', e && e.name); }
      if (isMsgId(m.id)) { S.lastIds[srv] = m.id; save(); }
    }
    pumping = false;
  }
  function fresh(num, n) { // הודעה שכבר הגיעה (או ישנה מדי) לא מתקבלת שוב
    const r = rep(num);
    if (n <= r.floor || r.in.includes(n) || (r.in.length >= REPLAY && n < r.in[0])) return false;
    let i = r.in.length; while (i && r.in[i - 1] > n) i--;
    r.in.splice(i, 0, n); if (r.in.length > REPLAY) r.in.shift();
    return true;
  }
  const SCHEMA = { // מה מותר בכל סוג. מחזיר רק את השדות המוכרים, או null
    text: b => typeof b.t === 'string' && b.t.trim() && b.t.length <= 1000 ? { t: b.t } : null,
    voice: b => numIn(b.d, 0, MAX_REC + 2) && isB64(b.key, 43, 43) && VOICE_TYPES.includes(b.type) ? { d: b.d, key: b.key, type: b.type } : null,
    profile: b => AVATARS.includes(b.a) && (b.pic === '' || isPic64(b.pic)) ? { a: b.a, pic: b.pic } : null,
    ring: b => isHex(b.id, 32) && isB64(b.key, 43, 43) ? { id: b.id, key: b.key } : null,
    answer: b => isHex(b.id, 32) && isB64(b.key, 43, 43) ? { id: b.id, key: b.key } : null,
    bye: b => isHex(b.id, 32) && BYE.includes(b.why) ? { id: b.id, why: b.why } : null
  };
  async function receive(srv, m) {
    if (typeof m.message !== 'string' || m.message.length > MAX_ENV) return;
    let e; try { e = JSON.parse(m.message); } catch (x) { return; }
    if (!isObj(e) || e.v !== 2) return;
    if (e.k !== undefined) { if (e.k === 'hello' && isHex(e.t, 32) && isB64(e.p, 87, 87)) await onHello(e.t, e.p); return; }
    if (!isHex(e.t, 16) || !isB64(e.i, 16, 16) || !isB64(e.c, 22, MAX_SEND)) return;
    const num = tagIn.get(e.t);
    if (!num || !friend(num)) return;                       // לא מחבר: נזרק בלי שום חישוב
    const p = pairs.get(num), b = await ACX.open(p, e);
    const f = friend(num);
    if (!f || pairs.get(num) !== p || !isObj(b)) return;    // לא נפתח, או שנחסם בינתיים
    if (!Number.isSafeInteger(b.n) || b.n <= 0 || typeof b.k !== 'string' || !Object.prototype.hasOwnProperty.call(SCHEMA, b.k)) return;
    const d = SCHEMA[b.k](b); if (!d || !fresh(num, b.n)) return;
    if (!saveNow()) return;
    if (!f.ok) { // המעטפה התקינה הראשונה: עכשיו אפשר לדבר
      f.ok = true; saveNow();
      pushProfile(num, myProf());
      toast('🎉 ' + f.name + ' גם הוסיף/ה אותך! אפשר לדבר'); SFX.win(); refreshAll(num);
    }
    const now = Date.now() + (clock[srv] || 0), t = numIn(m.time, 1e9, 1e11) ? m.time * 1000 : now, ts = Math.min(Date.now(), t - (clock[srv] || 0));
    const at = isObj(m.attachment) && isFileUrl(srv, m.attachment.url) ? { srv, url: m.attachment.url, exp: numIn(m.attachment.expires, 1e9, 1e11) ? m.attachment.expires * 1000 : 0 } : null;
    if (b.k === 'text') addMsg(num, { id: rid(), me: false, ts, k: 'text', text: d.t }, true);
    else if (b.k === 'voice') {
      if (!at) return;
      const msg = { id: rid(), me: false, ts, k: 'voice', dur: d.d, type: d.type, key: d.key, srv, url: at.url, exp: at.exp, tries: 0 };
      addMsg(num, msg, true); fetchVoice(num, msg);
    } else if (b.k === 'profile') { f.avatar = d.a; f.pic = d.pic ? JPG + d.pic : ''; save(); refreshAll(num); }
    else if (b.k === 'ring') onRing(num, d, at, now - t, ts);
    else if (b.k === 'answer') onAnswer(num, d, at);
    else if (b.k === 'bye') onBye(num, d);
  }

  /* --- hello: "אני רוצה להיות חבר" --- */
  const badHello = new Map();
  async function onHello(t, p) {
    if (p === ME.pub) return;
    const num = helloTags.get(t);
    if (num && S.blocked[num]) return;
    if (!num || !S.contacts[num]) { // מישהו שלא הוספנו: שומרים רק את הבקשה, בלי חישוב ובלי צליל
      if (S.pending.length >= MAX_PENDING || S.nope.includes(p) || S.pending.some(x => x.p === p)) return;
      S.pending.push({ t, p }); save(); if (curScreen === 'home') renderList();
      return;
    }
    const f = S.contacts[num];
    if (f.pub) {
      if (f.pub !== p || Date.now() - f.replyAt < HELLO_EVERY) return;
      f.replyAt = Date.now(); save(); introduce(num); return;
    }
    if (await learnPub(num, p)) introduce(num);
  }
  async function learnPub(num, p) { // מקבלים מפתח רק אם המספר באמת נגזר ממנו
    const f = friend(num); if (!f) return false;
    if (f.pub) return f.pub === p;
    const b = badHello.get(num);
    if (b && b.n >= 20 && Date.now() - b.t < HELLO_EVERY) return false;   // הצפה של מפתחות מזויפים
    let good = false;
    try { good = await ACX.numberOf((await ACX.importPub(p)).raw) === num; } catch (e) { /* */ }
    if (friend(num) !== f) return false;
    if (!good) { if (b && Date.now() - b.t < HELLO_EVERY) b.n++; else badHello.set(num, { n: 1, t: Date.now() }); return false; }
    f.pub = p; rep(num).pub = p; save();
    return !!(await pairFor(num));
  }
  async function addFriend(num, name) {
    delete S.blocked[num];
    const f = S.contacts[num] = { name: clip(name, 20), avatar: '', pic: '', pub: '', ok: false, helloAt: 0, replyAt: 0, prof: '' };
    await watchHello(num);
    const t = await ACX.helloTag(num, ME.num);
    const had = rep(num).pub; if (had) await learnPub(num, had);
    for (const x of S.pending.filter(x => x.t === t)) if (!f.pub) await learnPub(num, x.p);
    S.pending = S.pending.filter(x => x.t !== t);
    S.remind = S.remind.filter(x => x !== f.name);
    saveNow();
    if (friend(num) !== f) return;
    if (f.pub) introduce(num); else sendHello(num);
  }

  /* --- הקלטות: יורדות רק אחרי שההודעה אומתה --- */
  const loads = new Map();   // msg.id -> {num, ac}
  async function fetchVoice(num, msg) {
    if (loads.has(msg.id)) return;
    const job = { num, ac: new AbortController() }; loads.set(msg.id, job);
    const alive = () => friend(num) && getChat(num).msgs.includes(msg) && !job.ac.signal.aborted;
    try {
      while (alive()) {
        if (msg.tries >= 5 || (msg.exp && Date.now() > msg.exp)) { msg.lost = true; break; }
        msg.tries++; save();
        try {
          const data = await ACX.openBlob(msg.key, await download(msg.srv, msg.url, MAX_FILE, job.ac.signal));
          if (!alive()) break;
          await DB.put(msg.id, new Blob([data], { type: msg.type }));
          if (!alive()) { DB.del(msg.id); break; }
          msg.ok = true; break;
        } catch (e) { if (!alive()) break; if (msg.tries < 5) await sleep(3000 * msg.tries); }
      }
    } finally { loads.delete(msg.id); }
    if (msg.ok || msg.lost) { delete msg.key; delete msg.url; delete msg.srv; delete msg.exp; delete msg.tries; }
    save(); if (curChat === num) renderMsgs();
  }

  function addMsg(num, msg, incoming) {
    const chat = getChat(num);
    chat.msgs.push(msg);
    if (chat.msgs.length > 400) chat.msgs.splice(0, chat.msgs.length - 400).forEach(m => { if (m.k === 'voice') { DB.del(m.id); DB.del('out-' + m.id); } });
    chat.last = msg.ts;
    if (incoming) {
      if (curChat === num && !document.hidden) SFX.pop(); else { chat.unread = (chat.unread || 0) + 1; SFX.ping(); }
      updateTitle();
    }
    save();
    if (curChat === num) renderMsgs(true);
    if (curScreen === 'home') renderList();
  }
  function updateTitle() {
    const u = Object.keys(S.contacts).reduce((a, n) => a + ((S.chats[n] && S.chats[n].unread) || 0), 0);
    document.title = (u ? '(' + u + ') ' : '') + "ארקי-צ'אט";
  }
  function markRead() { if (curChat && S.chats[curChat] && S.chats[curChat].unread) { S.chats[curChat].unread = 0; save(); updateTitle(); } }

  /* --- בדיקת ספאם: 3 שניות לפני שההודעה יוצאת --- */
  const SPAM_WORDS = ['רובקס בחינם', 'רובקס חינם', 'free robux', 'זכית', 'הגרלה', 'פרס כספי', 'לחץ כאן', 'לחצו כאן', 'click here', 'קנו עכשיו', 'קנה עכשיו', 'מבצע מטורף',
    'שלח את זה ל', 'שלחו את זה ל', 'תעביר את זה ל', 'תעבירו את זה ל', 'העבר את זה ל', 'אם לא תשלח', 'אם לא תעביר', 'עד 10 חברים', 'ל-10 חברים', 'ל10 חברים', 'giveaway', 'promo code', 'סיסמה שלך', 'הסיסמה שלך'];
  function myRecent(ms, excludeId) {
    const out = [], now = Date.now();
    for (const [n, c] of Object.entries(S.chats)) for (const m of c.msgs) if (m.me && m.id !== excludeId && m.st !== 'spam' && now - m.ts < ms && (m.k === 'text' || m.k === 'voice')) out.push([n, m]);
    return out;
  }
  function spamCheck(num, msg) {
    if (myRecent(20000, msg.id).length >= 6) return 'יותר מדי הודעות ברצף. חכו רגע 🙂';
    if (msg.k !== 'text') return '';
    const t = msg.text.trim(), low = t.toLowerCase();
    const same = myRecent(5 * 60000, msg.id).filter(([, m]) => m.k === 'text' && m.text.trim().toLowerCase() === low);
    if (t.length > 3 && same.filter(([n]) => n === num).length >= 2) return 'אותה הודעה שוב ושוב';
    if (t.length > 3 && new Set(same.map(([n]) => n).concat(num)).size >= 4) return 'אותה הודעה להרבה אנשים';
    if (/(.)\1{14,}/u.test(t)) return 'יותר מדי אותיות שחוזרות';
    const words = low.split(/\s+/).filter(Boolean);
    if (words.length >= 8) { const cnt = new Map(); words.forEach(w => cnt.set(w, (cnt.get(w) || 0) + 1)); if (Math.max(...cnt.values()) / words.length >= 0.6) return 'אותה מילה שוב ושוב'; }
    const emo = t.match(/\p{Extended_Pictographic}/gu) || [];
    if (emo.length > 30) return "יותר מדי אימוג'ים";
    if (SPAM_WORDS.some(w => low.includes(w))) return 'נראה כמו פרסומת או הודעת שרשרת';
    if (/(https?:\/\/|www\.)\S+/i.test(t) && /(free|robux|gift|prize|win|רובקס|מתנה|פרס|זכית|חינם|קוד)/i.test(t)) return 'קישור חשוד';
    return '';
  }
  // מחזיר true אם אפשר לשלוח
  async function guard(num, msg) {
    msg.st = 'checking'; save(); if (curChat === num) renderMsgs();
    await sleep(3000);
    const why = spamCheck(num, msg);
    if (why) { msg.st = 'spam'; msg.why = why; save(); if (curChat === num) renderMsgs(); SFX.hang(); toast('🚫 לא נשלח: ' + why, 3500); return false; }
    return true;
  }

  function splitText(t, max) { // הודעה ארוכה מדי למעטפה אחת מתחלקת לכמה הודעות, עדיף ברווח
    const out = []; let cur = '', size = 0;
    for (const ch of t) {
      const n = ACX.utf8(JSON.stringify(ch)).length - 2;
      if (size + n > max) {
        const cut = cur.lastIndexOf(' ');
        const at = cut > cur.length / 2 ? cut + 1 : cur.length;
        out.push(cur.slice(0, at)); cur = cur.slice(at); size = ACX.utf8(JSON.stringify(cur)).length - 2;
      }
      cur += ch; size += n;
    }
    if (cur) out.push(cur);
    return out.map(s => s.trim()).filter(Boolean);
  }
  async function sendText(num, text) {
    if (!okFriend(num)) return;
    for (const part of splitText(text, 2500)) {
      const msg = { id: rid(), me: true, ts: Date.now(), k: 'text', text: part, st: 'checking' };
      addMsg(num, msg);
      if (!(await guard(num, msg))) return;
      await transmit(num, msg);
    }
  }
  async function sendVoice(num, blob, dur) {
    const type = VOICE_TYPES.find(t => blob.type.startsWith(t));
    if (!okFriend(num) || !type) return;
    const msg = { id: rid(), me: true, ts: Date.now(), k: 'voice', dur: Math.min(MAX_REC + 2, Math.round(dur * 10) / 10), type, st: 'checking' };
    try { await DB.put(msg.id, blob); msg.ok = true; } catch (e) { toast('אין מקום לשמור את ההקלטה'); return; }
    addMsg(num, msg);
    if (await guard(num, msg)) await transmit(num, msg);
  }
  async function transmit(num, msg) { // גם ניסיון חוזר: המעטפה נשמרת ונשלחת שוב בדיוק כמו שהיא
    const paint = () => { save(); if (curChat === num) renderMsgs(); };
    msg.st = 'sending'; paint();
    if (DEMO) { msg.st = 'sent'; paint(); return; }
    try {
      if (!okFriend(num)) throw new Error('friend');
      await sendProfile(num);
      let file = null;
      if (msg.k === 'voice') {
        if (msg.env) file = await DB.get('out-' + msg.id);
        if (!file) {
          const blob = await DB.get(msg.id), s = await ACX.sealBlob(new Uint8Array(await blob.arrayBuffer()));
          await DB.put('out-' + msg.id, s.data);
          msg.env = await sealFor(num, 'voice', { d: msg.dur, key: s.key, type: msg.type }); file = s.data;
        }
      } else if (!msg.env) msg.env = await sealFor(num, 'text', { t: msg.text });
      if (!okFriend(num)) throw new Error('friend');
      await post(num, msg.env, file);
      msg.st = 'sent'; delete msg.env; if (file) DB.del('out-' + msg.id); SFX.sent();
    } catch (e) {
      msg.st = 'fail';
      if (friend(num)) toast((msg.k === 'voice' ? 'ההקלטה' : 'ההודעה') + ' לא נשלחה. נגעו בה כדי לנסות שוב');
    }
    paint();
  }

  /* ---------------- מסכים ---------------- */
  let curScreen = '', curChat = null, curTab = 'chats';
  function show(id) {
    ['notice', 'setup', 'newnum', 'home', 'chat'].forEach(s => $('#' + s).classList.toggle('hidden', s !== id));
    curScreen = id;
    if (id !== 'chat') { curChat = null; stopPlayback(); }
  }
  function notice(t) { show('notice'); $('#noticeText').textContent = t; }

  /* --- הרשמה --- */
  let pickedAvatar = AVATARS[Math.floor(Math.random() * 12)];
  function avatarGrid(box, on, pick) {
    fill(box, ...AVATARS.map(a => el('button', { t: a, c: a === on ? 'on' : '', on: () => { SFX.tick(); pick(a); } })));
  }
  const renderAvatarPick = () => avatarGrid($('#avatarPick'), pickedAvatar, a => { pickedAvatar = a; renderAvatarPick(); });
  $('#btnClaim').onclick = async () => {
    const btn = $('#btnClaim'), slot = $('#slot'), msg = $('#setupMsg');
    btn.disabled = true; slot.classList.remove('hidden', 'done'); slot.classList.add('rolling'); msg.textContent = 'יוצרים לכם מספר סודי…';
    const spin = setInterval(() => { numTiles(slot, Array.from({ length: 20 }, () => Math.floor(Math.random() * 10)).join('')); SFX.tick(); }, 80);
    try {
      const [id] = await Promise.all([ACX.loadIdentity(SLOT), sleep(1400)]);
      clearInterval(spin); ME = id; numTiles(slot, id.num);
      slot.classList.remove('rolling'); slot.classList.add('done'); SFX.win();
      msg.textContent = '🎉 זה המספר שלך! לא צריך לזכור, שולחים אותו בלחיצה';
      btn.classList.add('hidden'); $('#profileForm').classList.remove('hidden');
      renderAvatarPick(); setTimeout(() => $('#inName').focus(), 300);
    } catch (e) {
      clearInterval(spin); slot.classList.remove('rolling'); slot.classList.add('hidden'); btn.disabled = false;
      msg.textContent = 'לא הצלחנו לשמור את המפתח במכשיר. אם אתם בגלישה פרטית, פתחו חלון רגיל';
    }
  };
  $('#btnStart').onclick = () => {
    const name = $('#inName').value.trim();
    if (!name) { toast('כתבו את השם שלכם 🙂'); $('#inName').focus(); return; }
    if (!ME || S.me) return;
    S.num = ME.num; S.me = { name: clip(name, 20), avatar: pickedAvatar, pic: '', pv: '', since: Date.now() };
    startApp();
  };
  $('#inName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnStart').click(); });

  /* --- מספר חדש (מעבר מהגרסה הישנה, או מפתח שנעלם) --- */
  function showNewNum() {
    show('newnum'); numTiles($('#newNumBox'), ME.num);
    $('#newWhy').textContent = S.showNew === 'lost'
      ? 'המפתח הסודי נמחק מהמכשיר הזה, ולכן אי אפשר להמשיך עם המספר הקודם. החברים צריכים להוסיף את המספר החדש.'
      : "ארקי-צ'אט נהיה בטוח יותר: מדברים רק עם חברים שהוסיפו אחד את השני. צריך להוסיף את החברים מחדש, עם המספר החדש שלהם.";
  }
  $('#btnNewShare').onclick = () => share();
  $('#btnNewOk').onclick = () => { S.showNew = ''; saveNow(); goHome(); checkHash(); };

  /* --- בית --- */
  function renderMe() {
    fill($('#meAv'), face(S.me.pic, S.me.avatar)); $('#meAv').style.background = colorOf(S.num) + '55';
    $('#meName').textContent = S.me.name; numTiles($('#meNum'), S.num);
  }
  document.querySelectorAll('.tab').forEach(t => t.onclick = () => { curTab = t.dataset.tab; document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t)); renderList(); });

  const avBox = n => el('div', { c: 'av', bg: colorOf(n) }, faceOf(n));
  function lastText(n, m) {
    if (!okFriend(n)) return '⏳ מחכים שגם החבר יוסיף אותך';
    if (!m) return 'אפשר לדבר! 👋';
    if (m.k === 'voice') return '🎤 הקלטה ' + fmtDur(m.dur || 0);
    if (m.k === 'missed') return '📵 שיחה שלא נענתה';
    if (m.k === 'call') return '📹 שיחת וידאו' + (m.dur ? ' · ' + fmtDur(m.dur) : '');
    return (m.me ? 'אני: ' : '') + m.text;
  }
  function empty(icon, ...lines) { const e = el('div', { c: 'empty' }, el('span', { c: 'big', t: icon })); lines.forEach((l, i) => { if (i) e.append(el('br')); e.append(l); }); return e; }
  function askCard() { // לא מציגים שום ספרה של מי שביקש: החבר עצמו צריך לתת את המספר
    return el('div', { c: 'ask-card' }, el('b', { t: '👋 מישהו רוצה להיות חבר' }), 'שאלו אותו מה המספר שלו.', el('div', { c: 'ask-btns' },
      el('button', { c: 'big-btn', t: 'כן, אני מכיר/ה', on: () => openAdd() }),
      el('button', { c: 'big-btn ghost', t: 'לא', on: () => { S.nope = S.nope.concat(S.pending.map(x => x.p)).slice(-100); S.pending = []; saveNow(); renderList(); } })));
  }
  function renderList() {
    const box = $('#list'), out = [];
    if (S.pending.length) out.push(askCard());
    if (curTab === 'chats') {
      const nums = Object.keys(S.contacts).filter(friend).sort((a, b) => getChat(b).last - getChat(a).last);
      if (!nums.length) out.push(empty('💌', 'עוד אין שיחות.', 'שלחו לחברים את המספר שלכם עם 📤,', 'ולחצו על ➕ כדי להוסיף את המספר שלהם!'));
      for (const n of nums) {
        const c = getChat(n), m = c.msgs[c.msgs.length - 1];
        out.push(el('button', { c: 'row', d: { n } }, avBox(n), el('div', { c: 'row-main' },
          el('div', { c: 'row-top' }, el('span', { c: 'row-name', t: nameOf(n) }), el('span', { c: 'row-time', t: m ? (dayLabel(m.ts) === 'היום' ? fmtTime(m.ts) : dayLabel(m.ts)) : '' })),
          el('div', { c: 'row-sub' }, el('span', { c: 'row-last', t: lastText(n, m) }), c.unread ? el('span', { c: 'badge', t: c.unread }) : null))));
      }
    } else {
      const nums = Object.keys(S.contacts).filter(friend).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'he'));
      if (!nums.length) out.push(empty('📒', 'אין עדיין חברים.', 'לחצו על ➕ והדביקו את המספר של החבר.'));
      for (const n of nums) {
        const call = el('button', { c: 'icon-btn', d: { call: n }, title: 'שיחת וידאו', t: '📹' }); call.disabled = !okFriend(n);
        out.push(el('div', { c: 'row', d: { n } }, avBox(n), el('div', { c: 'row-main' }, el('div', { c: 'row-name', t: nameOf(n) }), el('div', { c: 'row-sub' }, el('span', { c: 'pill-num', t: fmtNum(n) }))),
          el('div', { c: 'row-acts' }, el('button', { c: 'icon-btn', title: 'הודעה', t: '💬' }), call)));
      }
    }
    if (S.remind.length) {
      out.push(el('div', { c: 'remind', t: 'חברים מהמספר הישן. בקשו מהם את המספר החדש:' }));
      for (const name of S.remind) out.push(el('button', { c: 'row remind-row', on: () => openAdd('', name) }, el('div', { c: 'av', t: '➕', bg: 'rgba(255,255,255,.12)' }), el('div', { c: 'row-main' }, el('div', { c: 'row-name', t: name }))));
    }
    fill(box, ...out);
  }
  $('#list').addEventListener('click', e => {
    const call = e.target.closest('[data-call]'); if (call) { if (!call.disabled) startCall(call.dataset.call); return; }
    const row = e.target.closest('[data-n]'); if (row) openChat(row.dataset.n);
  });
  async function share() {
    const text = "זה המספר שלי בארקי-צ'אט:\n" + fmtNum(S.num) + '\nמוסיפים אותי כאן: ' + APP_URL + '#add=' + S.num + "\nואז שולחים לי בחזרה את המספר שלכם.";
    try {
      if (window.AndroidBridge && AndroidBridge.share) { AndroidBridge.share(text); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); toast('📋 הועתק! אפשר להדביק לחברים');
    } catch (e) { if (!e || e.name !== 'AbortError') toast('אפשר להעתיק את המספר מהמסך הראשי'); }
  }
  $('#btnShare').onclick = share; $('#btnWaitShare').onclick = share;

  /* --- הוספת חבר --- */
  let renameOf = '';
  function openAdd(num, name) {
    renameOf = '';
    $('#addTitle').textContent = '📒 חבר חדש'; $('#addNumPart').classList.remove('hidden'); $('#addCheckRow').classList.remove('hidden');
    $('#inNum').value = num ? fmtNum(num) : ''; $('#inContactName').value = name || ''; $('#inKnow').checked = false; $('#addErr').textContent = '';
    syncNum(); $('#addModal').classList.remove('hidden');
    setTimeout(() => (num ? $('#inContactName') : $('#inNum')).focus(), 200);
  }
  function openRename(num) {
    renameOf = num;
    $('#addTitle').textContent = '✏️ לשנות שם'; $('#addNumPart').classList.add('hidden'); $('#addCheckRow').classList.add('hidden');
    $('#inContactName').value = nameOf(num); $('#addErr').textContent = ''; $('#addModal').classList.remove('hidden');
  }
  function closeAdd() { $('#addModal').classList.add('hidden'); }
  function syncNum() {
    const inp = $('#inNum'), n = findNum(inp.value), c = $('#numCount'), digits = inp.value.replace(/\D/g, '').length;
    if (n && inp.value !== fmtNum(n)) inp.value = fmtNum(n);
    c.classList.toggle('good', !!n);
    c.textContent = n ? '✓ המספר תקין' : digits >= 20 ? 'יש טעות במספר. בדקו שוב' : digits ? digits + ' מתוך 20 ספרות' : '';
  }
  $('#inNum').addEventListener('input', () => { $('#addErr').textContent = ''; syncNum(); });
  $('#btnAddCancel').onclick = closeAdd;
  $('#addModal').onclick = e => { if (e.target.id === 'addModal') closeAdd(); };
  $('#btnAddSave').onclick = async () => {
    const name = $('#inContactName').value.trim(), err = $('#addErr'), btn = $('#btnAddSave');
    if (renameOf) {
      if (!name) { err.textContent = 'כתבו שם'; return; }
      const f = friend(renameOf); if (f) { f.name = clip(name, 20); saveNow(); refreshAll(renameOf); }
      closeAdd(); return;
    }
    const n = findNum($('#inNum').value);
    if (!n) { err.textContent = 'צריך את המספר המלא, 20 ספרות'; return; }
    if (n === S.num) { err.textContent = 'זה המספר שלך 😄'; return; }
    if (friend(n)) { err.textContent = 'החבר הזה כבר שמור: ' + nameOf(n); return; }
    if (!name) { err.textContent = 'כתבו שם לחבר'; $('#inContactName').focus(); return; }
    if (!$('#inKnow').checked) { err.textContent = 'סמנו שאתם מכירים את החבר ושאלתם הורה'; return; }
    if (DEMO) { closeAdd(); return; }
    btn.disabled = true;
    try { await addFriend(n, name); } finally { btn.disabled = false; }
    closeAdd(); SFX.win(); toast('⭐ ' + name + ' נשמר/ה!'); openChat(n);
  };
  $('#btnAdd').onclick = () => openAdd();
  let hashNum = '';
  function checkHash() { // קישור #add= ממלא את המספר, אבל לא שומר לבד
    const m = location.hash.match(/^#add=(\d{20})$/);
    if (location.hash.startsWith('#add=')) history.replaceState(null, '', location.pathname + location.search);
    if (m && validNum(m[1])) hashNum = m[1];
    if (hashNum && live && !S.showNew && !call) {
      const n = hashNum; hashNum = '';
      if (friend(n)) openChat(n); else openAdd(n);
    }
  }
  window.addEventListener('hashchange', checkHash);

  /* --- צ'אט --- */
  function openChat(n) {
    if (!friend(n)) return;
    if (rec) cancelRec();
    show('chat'); curChat = n; getChat(n);
    $('#chatMenu').classList.add('hidden');
    renderChatHead(); markRead(); renderMsgs(true); resetComposer();
  }
  function renderChatHead() {
    const n = curChat, ok = !!okFriend(n);
    setAv($('#chatAv'), n);
    $('#chatName').textContent = nameOf(n); $('#chatNum').textContent = fmtNum(n);
    $('#btnVideo').disabled = !ok;
    $('#waitbar').classList.toggle('hidden', ok);
    $('#composer').classList.toggle('hidden', !ok || !!rec);
    if (!ok) $('#waitText').textContent = '⏳ מחכים ש' + nameOf(n) + ' יוסיף/תוסיף גם את המספר שלך. אחר כך אפשר לכתוב ולהתקשר.';
  }
  function wave(id, count) {
    let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const w = el('div', { c: 'wave' });
    for (let i = 0; i < count; i++) { h = (h * 1103515245 + 12345) >>> 0; const b = el('i'); b.style.height = Math.round((0.25 + ((h >>> 16) % 100) / 100 * 0.75) * 100) + '%'; w.append(b); }
    return w;
  }
  function msgBox(m) {
    if (m.k === 'missed') return el('div', { c: 'b sys missed', t: '📵 ' + (m.me ? 'התקשרת ולא ענו' : 'שיחה שלא נענתה מ' + nameOf(curChat)) + ' · ' + fmtTime(m.ts) });
    if (m.k === 'call') return el('div', { c: 'b sys', t: '📹 שיחת וידאו' + (m.dur ? ' · ' + fmtDur(m.dur) : '') + ' · ' + fmtTime(m.ts) });
    const st = m.me ? ({ checking: '🛡️ בודק…', sending: '🕓', fail: '❗', spam: '🚫' }[m.st] || '✓') : '';
    const box = el('div', { c: 'b ' + (m.me ? 'me' : 'them') + (['fail', 'spam', 'checking'].includes(m.st) ? ' ' + m.st : ''), d: { id: m.id } });
    if (m.k === 'voice') {
      const icon = m.lost ? '⌛' : (!m.ok ? '⏬' : (playing && playing.id === m.id ? '⏸' : '▶'));
      box.append(el('div', { c: 'voice' }, el('button', { c: 'play', d: { play: m.id }, t: icon }), wave(m.id, 26), el('span', { c: 'vdur', t: m.lost ? 'פג תוקף' : fmtDur(m.dur || 0) })));
    } else box.append(m.text);
    if (m.st === 'spam') box.append(el('span', { c: 'spam-note', t: '🚫 לא נשלח – ' + (m.why || 'נראה כמו ספאם') }));
    box.append(el('div', { c: 'meta' }, el('span', { t: fmtTime(m.ts) }), st ? el('span', { t: st }) : null));
    return box;
  }
  function renderMsgs(scroll) {
    if (!curChat) return;
    const box = $('#msgs'), c = getChat(curChat), out = [];
    const top = box.scrollTop, atBottom = box.scrollHeight - top - box.clientHeight < 80;
    if (!c.msgs.length) {
      const e = okFriend(curChat) ? empty('', 'תגידו שלום ל' + nameOf(curChat) + '!', 'אפשר לכתוב, להקליט 🎤 או להתקשר 📹') : empty('', nameOf(curChat) + ' נשמר/ה.', 'עכשיו צריך שגם הוא/היא יוסיפו אותך');
      e.firstChild.append(faceOf(curChat)); if (picOf(curChat)) e.firstChild.classList.add('pic');
      out.push(e);
    }
    let lastDay = '';
    for (const m of c.msgs) { const d = dayLabel(m.ts); if (d !== lastDay) { out.push(el('div', { c: 'day', t: d })); lastDay = d; } out.push(msgBox(m)); }
    fill(box, ...out);
    box.scrollTop = scroll || atBottom ? box.scrollHeight : top;
  }
  $('#msgs').addEventListener('click', async e => {
    const p = e.target.closest('[data-play]');
    const b = e.target.closest('.b.fail');
    if (b) {
      const num = curChat, m = getChat(num).msgs.find(x => x.id === b.dataset.id); if (!m || m.st !== 'fail') return;
      if (!okFriend(num)) return;
      if (m.env || await guard(num, m)) transmit(num, m);
      return;
    }
    if (p) togglePlay(p.dataset.play);
  });
  $('#btnBack').onclick = () => goHome();
  function goHome() { if (rec) cancelRec(); show('home'); renderMe(); renderList(); updateTitle(); }
  $('#btnVideo').onclick = () => startCall(curChat);
  $('#btnMenu').onclick = e => { e.stopPropagation(); $('#chatMenu').classList.toggle('hidden'); };
  document.addEventListener('click', e => { if (!e.target.closest('#chatMenu')) $('#chatMenu').classList.add('hidden'); });
  $('#chatMenu').onclick = e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    $('#chatMenu').classList.add('hidden');
    const n = curChat;
    if (a.dataset.act === 'rename') openRename(n);
    else if (a.dataset.act === 'clear') {
      if (!confirm('לנקות את כל ההודעות בשיחה הזאת?')) return;
      stopPlayback(); getChat(n).msgs.forEach(m => { if (m.k === 'voice') { DB.del(m.id); DB.del('out-' + m.id); } });
      getChat(n).msgs = []; save(); renderMsgs();
    } else if (a.dataset.act === 'block') { if (confirm('לחסום את ' + nameOf(n) + '? לא תקבלו ממנו/ה הודעות.')) blockNum(n); }
  };
  function blockNum(n) {
    if (rec) cancelRec();
    if (call && call.num === n) endCall('blocked', call.state === 'incoming' ? 'decline' : 'hangup');
    S.blocked[n] = 1; delete S.contacts[n]; dropPair(n);
    const r = rep(n); r.floor = Math.max(r.floor, ...r.in); r.in = [];   // הודעות ישנות לא יחזרו גם אם יוסיפו שוב
    for (const j of loads.values()) if (j.num === n) j.ac.abort();
    saveNow(); toast('🚫 נחסם'); goHome();
  }

  /* --- כתיבה --- */
  const inMsg = $('#inMsg');
  function resetComposer() { inMsg.value = ''; autoGrow(); syncSendBtn(); }
  function autoGrow() { inMsg.style.height = 'auto'; if (inMsg.scrollHeight) /* 0 = מוסתר, אין מה למדוד */ inMsg.style.height = Math.min(130, inMsg.scrollHeight + 2) + 'px'; }
  function syncSendBtn() { $('#btnSend').textContent = inMsg.value.trim() ? '➤' : '🎤'; $('#btnSend').title = inMsg.value.trim() ? 'לשלוח' : 'להקליט'; }
  inMsg.addEventListener('input', () => { autoGrow(); syncSendBtn(); });
  inMsg.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); if (inMsg.value.trim()) $('#btnSend').click(); } });
  $('#btnSend').onclick = () => {
    if (!okFriend(curChat)) return;
    const t = inMsg.value.trim();
    if (!t) { startRec(); return; }
    sendText(curChat, t); resetComposer(); inMsg.focus();
  };

  /* --- הקלטה --- */
  let rec = null, recBusy = false;
  async function startRec() {
    if (rec || recBusy || call) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('הדפדפן הזה לא יודע להקליט 😕'); return; }
    const num = curChat, type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t));
    if (!type) { toast('הדפדפן הזה לא יודע להקליט 😕'); return; }
    let stream; recBusy = true;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { toast('צריך לאשר גישה למיקרופון 🎤'); return; }
    finally { recBusy = false; }
    if (curChat !== num || call || !okFriend(num)) { stopTracks(stream); return; }
    const mr = new MediaRecorder(stream, { audioBitsPerSecond: 32000, mimeType: type }), chunks = [];
    mr.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    const r = rec = { mr, t0: Date.now(), send: false, timer: 0, an: null };
    mr.onstop = () => {
      stopTracks(stream); clearInterval(r.timer); if (rec === r) rec = null;
      $('#recbar').classList.add('hidden'); if (curChat) renderChatHead();
      const dur = (Date.now() - r.t0) / 1000;
      if (r.send && dur >= 0.6 && chunks.length) sendVoice(num, new Blob(chunks, { type: mr.mimeType || type }), dur);
      else if (r.send) toast('ההקלטה קצרה מדי');
    };
    mr.start(250); SFX.recStart();
    $('#composer').classList.add('hidden'); $('#recbar').classList.remove('hidden');
    const box = fill($('#recWave'));
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)();
      const src = c.createMediaStreamSource(stream), an = c.createAnalyser(); an.fftSize = 256; src.connect(an); r.an = an; r.ac = c;
    } catch (e) { /* */ }
    const buf = new Uint8Array(128);
    r.timer = setInterval(() => {
      const s = (Date.now() - r.t0) / 1000;
      $('#recTime').textContent = fmtDur(s);
      let lvl = 0.3 + Math.random() * 0.2;
      if (r.an) { r.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); lvl = Math.min(1, 0.08 + m / 60); }
      const i = el('i'); i.style.height = Math.round(lvl * 100) + '%'; box.append(i);
      while (box.children.length > 70) box.firstChild.remove();
      if (s >= MAX_REC) stopRec(true);
    }, 100);
  }
  function stopRec(send) { if (!rec) return; rec.send = send; if (rec.ac) { rec.ac.close().catch(() => { }); rec.ac = null; } if (rec.mr.state !== 'inactive') rec.mr.stop(); }
  function cancelRec() { stopRec(false); }
  $('#btnRecSend').onclick = () => stopRec(true);
  $('#btnRecCancel').onclick = () => { cancelRec(); SFX.pop(); };

  /* --- ניגון הקלטות --- */
  let playing = null;
  function stopPlayback() { if (playing) { playing.audio.pause(); URL.revokeObjectURL(playing.url); cancelAnimationFrame(playing.raf); playing = null; } }
  async function togglePlay(id) {
    const num = curChat, m = getChat(num).msgs.find(x => x.id === id); if (!m) return;
    if (playing && playing.id === id) { stopPlayback(); renderMsgs(); return; }
    stopPlayback();
    if (m.lost) { toast('ההקלטה הזאת פגה ⌛'); return; }
    if (!m.ok) { toast('ההקלטה עוד יורדת…'); fetchVoice(num, m); return; }
    const blob = await DB.get(id).catch(() => null); if (!blob) { toast('ההקלטה לא נמצאה'); return; }
    if (curChat !== num) return;
    const url = URL.createObjectURL(blob), audio = new Audio(url);
    stopPlayback(); playing = { id, audio, url, raf: 0 };
    renderMsgs();
    const box = () => [...document.querySelectorAll('#msgs .b')].find(b => b.dataset.id === id);
    const tick = () => {
      if (!playing || playing.id !== id) return;
      const d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (m.dur || 1), p = audio.currentTime / d, b = box();
      if (b) { const bs = b.querySelectorAll('.wave i'); bs.forEach((x, i) => x.classList.toggle('p', i / bs.length < p)); b.querySelector('.vdur').textContent = fmtDur(audio.currentTime); }
      playing.raf = requestAnimationFrame(tick);
    };
    audio.onended = () => { stopPlayback(); renderMsgs(); };
    audio.play().then(tick).catch(() => { if (playing && playing.audio === audio) { toast('לא הצלחתי לנגן את ההקלטה'); stopPlayback(); renderMsgs(); } });
  }

  /* ---------------- שיחות וידאו (WebRTC, החיבור עובר מוצפן דרך תיבות ההודעות) ---------------- */
  let call = null; // { num, id, dir, state: starting|ringing|incoming|accepting|connecting|live, pc, local, offer, timer, tick, ac, facing }
  function awake(on) { try { if (window.AndroidBridge && AndroidBridge.keepAwake) AndroidBridge.keepAwake(on); } catch (e) { /* */ } }
  function logCall(num, kind, me, dur) { addMsg(num, { id: rid(), me, ts: Date.now(), k: kind, dur: dur || 0 }, false); }
  const stopTracks = s => { if (s) s.getTracks().forEach(t => t.stop()); };
  async function getLocalStream() {
    const tries = [
      { video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: { echoCancellation: true, noiseSuppression: true } },
      { video: false, audio: true },
      { video: true, audio: false }
    ];
    if (navigator.mediaDevices) for (const c of tries) { try { return await navigator.mediaDevices.getUserMedia(c); } catch (e) { /* הבא */ } }
    return null;
  }
  function callUI(num, status, incoming) {
    $('#call').classList.remove('hidden', 'live'); awake(true);
    setAv($('#callAv'), num);
    $('#callName').textContent = nameOf(num); $('#callStatus').textContent = status;
    $('#ctrlsIncoming').classList.toggle('hidden', !incoming); $('#ctrlsActive').classList.toggle('hidden', !!incoming);
    $('#vRemote').srcObject = null; $('#vLocal').srcObject = null; $('#vLocal').classList.add('hidden');
    ['#btnMute', '#btnCam'].forEach(b => $(b).classList.remove('off'));
  }
  function showLocal(c) {
    const v = $('#vLocal'), has = !!c.local && c.local.getVideoTracks().length > 0;
    v.srcObject = has ? c.local : null; v.classList.toggle('hidden', !has); v.classList.toggle('back', c.facing === 'environment');
    $('#btnCam').classList.toggle('hidden', !has);
    $('#btnFlip').classList.toggle('hidden', !has || !('ontouchstart' in window));
  }
  function sendBye(num, id, why) { // לוקחים את המפתח מיד, כי אולי חוסמים את החבר באותו רגע
    const p = pairs.get(num); if (!p || !okFriend(num)) return;
    try { ACX.seal(p, { n: nextN(num), k: 'bye', id, why }).then(e => post(num, JSON.stringify(e))).catch(() => { }); } catch (e) { /* */ }
  }
  function makePc(c) {
    const pc = c.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.ontrack = ev => { if (call !== c) return; const v = $('#vRemote'); if (ev.streams[0] && v.srcObject !== ev.streams[0]) { v.srcObject = ev.streams[0]; v.play().catch(() => { }); } };
    pc.onconnectionstatechange = () => {
      if (call !== c) return;
      clearTimeout(c.drop);
      if (pc.connectionState === 'connected') goLive(c);
      else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') endCall('error', 'error');
      else if (pc.connectionState === 'disconnected') c.drop = setTimeout(() => { if (call === c) endCall('error', 'error'); }, 8000);
    };
    return pc;
  }
  function goLive(c) {
    if (c.state === 'live') return;
    clearTimeout(c.timer); c.state = 'live'; c.t0 = Date.now(); $('#call').classList.add('live');
    const show = () => { $('#callStatus').textContent = '🟢 ' + fmtDur((Date.now() - c.t0) / 1000); };
    show(); c.tick = setInterval(show, 500);
  }
  function waitConnect(c) { // עד 30 שניות להתחבר
    clearTimeout(c.timer); c.state = 'connecting'; $('#callStatus').textContent = 'מתחברים…';
    c.timer = setTimeout(() => { if (call === c && c.state === 'connecting') endCall('error', 'error'); }, CONNECT_MS);
  }
  const gathered = pc => new Promise(res => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 4000);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
  async function sdpFile(c) { const s = c.pc.localDescription; return ACX.sealBlob(ACX.utf8(JSON.stringify({ type: s.type, sdp: s.sdp }))); }
  async function readSdp(c, key, at, type) {
    const o = JSON.parse(ACX.text(await ACX.openBlob(key, await download(at.srv, at.url, MAX_SDP, c.ac.signal))));
    if (!isObj(o) || o.type !== type || typeof o.sdp !== 'string' || !o.sdp.startsWith('v=0')) throw new Error('sdp');
    return { type, sdp: o.sdp };
  }

  async function startCall(num) {
    if (!okFriend(num)) { toast('אפשר להתקשר רק אחרי שגם החבר הוסיף אותך'); return; }
    if (call) { toast('כבר יש שיחה'); return; }
    if (DEMO) { toast('בהדגמה אין שיחות אמיתיות'); return; }
    if (!window.RTCPeerConnection) { toast('הדפדפן הזה לא יודע לעשות שיחות וידאו 😕'); return; }
    if (rec) cancelRec();
    const c = call = { num, id: ACX.randHex(16), dir: 'out', state: 'starting', facing: 'user', ac: new AbortController() };
    callUI(num, 'מפעילים מצלמה…');
    const local = await getLocalStream();
    if (call !== c) { stopTracks(local); return; }
    if (!local) { endCall('nomedia'); return; }
    c.local = local; showLocal(c); $('#callStatus').textContent = 'מתקשרים…';
    try {
      const pc = makePc(c);
      local.getTracks().forEach(t => pc.addTrack(t, local));
      for (const k of ['audio', 'video']) if (!local.getTracks().some(t => t.kind === k)) pc.addTransceiver(k, { direction: 'recvonly' });
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc); if (call !== c) return;
      const f = await sdpFile(c), env = await sealFor(num, 'ring', { id: c.id, key: f.key });
      if (call !== c) return;
      c.state = 'ringing'; $('#callStatus').textContent = 'מצלצל…'; SFX.ring('out');
      await post(num, env, f.data);
      if (call !== c) { sendBye(num, c.id, 'cancel'); return; }   // ניתקנו בזמן ההעלאה: שלא יצלצל שם לחינם
      if (c.state === 'ringing') c.timer = setTimeout(() => { if (call === c && c.state === 'ringing') { logCall(num, 'missed', true); endCall('noanswer', 'cancel'); } }, RING_MS);
    } catch (e) { if (call === c) endCall('net'); }
  }
  function onRing(num, d, at, age, ts) { // הגענו לכאן רק אחרי מעטפה תקינה מחבר
    if (!okFriend(num) || !at) return;
    const missed = () => addMsg(num, { id: rid(), me: false, ts, k: 'missed', dur: 0 }, true);
    if (age > RING_MS) { missed(); return; }
    if (call) { sendBye(num, d.id, 'busy'); missed(); return; }
    const c = call = { num, id: d.id, dir: 'in', state: 'incoming', facing: 'user', offer: { key: d.key, at }, ac: new AbortController() };
    callUI(num, 'רוצה לדבר איתך בווידאו! 📹', true);
    SFX.ring('in');
    c.timer = setTimeout(() => { if (call === c && c.state === 'incoming') { logCall(num, 'missed', false); endCall('noanswer'); } }, Math.max(3000, RING_MS - Math.max(0, age) + 3000));
  }
  $('#btnAccept').onclick = async () => {
    const c = call; if (!c || c.state !== 'incoming') return;
    if (!okFriend(c.num)) { endCall('error'); return; }
    if (rec) cancelRec();
    c.state = 'accepting'; SFX.stopRing(); clearTimeout(c.timer);
    $('#ctrlsIncoming').classList.add('hidden'); $('#ctrlsActive').classList.remove('hidden');
    $('#callStatus').textContent = 'מפעילים מצלמה…';
    const local = await getLocalStream();   // מצלמה וחיבור נוצרים רק אחרי שלחצו "לענות"
    if (call !== c) { stopTracks(local); return; }
    if (!local) { endCall('nomedia', 'decline'); return; }
    c.local = local; showLocal(c); $('#callStatus').textContent = 'מתחברים…';
    try {
      const offer = await readSdp(c, c.offer.key, c.offer.at, 'offer'); if (call !== c) return;
      const pc = makePc(c);
      await pc.setRemoteDescription(offer); if (call !== c) return;
      local.getTracks().forEach(t => pc.addTrack(t, local));
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc); if (call !== c) return;
      const f = await sdpFile(c), env = await sealFor(c.num, 'answer', { id: c.id, key: f.key });
      if (call !== c) return;
      if (c.state === 'accepting') waitConnect(c);
      await post(c.num, env, f.data);
    } catch (e) { if (call === c) endCall('error', 'error'); }
  };
  async function onAnswer(num, d, at) {
    const c = call;
    if (!c || c.num !== num || c.id !== d.id || c.dir !== 'out' || c.state !== 'ringing' || !at) return;
    SFX.stopRing(); waitConnect(c);
    try {
      const sdp = await readSdp(c, d.key, at, 'answer'); if (call !== c) return;
      await c.pc.setRemoteDescription(sdp);
    } catch (e) { if (call === c) endCall('error', 'error'); }
  }
  function onBye(num, d) {
    const c = call; if (!c || c.num !== num || c.id !== d.id) return;
    if (c.dir === 'in') { if (c.state === 'incoming') logCall(num, 'missed', false); endCall(c.state === 'incoming' ? 'cancelled' : d.why === 'error' ? 'error' : 'hangup'); }
    else { if (c.state === 'ringing') logCall(num, 'missed', true); endCall(c.state === 'ringing' && (d.why === 'busy' || d.why === 'decline') ? (d.why === 'busy' ? 'busy' : 'declined') : d.why === 'error' ? 'error' : 'hangup'); }
  }
  $('#btnDecline').onclick = () => { if (!call) return; logCall(call.num, 'missed', false); endCall('declined-me', 'decline'); };
  $('#btnHang').onclick = () => {
    if (!call) return;
    if (call.state === 'ringing') { logCall(call.num, 'missed', true); endCall('me', 'cancel'); }
    else endCall('me', call.state === 'starting' ? '' : call.state === 'incoming' ? 'decline' : 'hangup');
  };
  function toggleTrack(kind, btn) {
    if (!call || !call.local) return;
    const t = call.local.getTracks().filter(x => x.kind === kind); if (!t.length) return;
    t.forEach(x => x.enabled = !x.enabled); $(btn).classList.toggle('off', !t[0].enabled);
  }
  $('#btnMute').onclick = () => toggleTrack('audio', '#btnMute');
  $('#btnCam').onclick = () => toggleTrack('video', '#btnCam');
  $('#btnFlip').onclick = async () => {
    const c = call; if (!c || !c.local || !c.pc || c.flipping) return;
    const old = c.local.getVideoTracks()[0]; if (!old) return;
    const snd = c.pc.getSenders().find(x => x.track === old), on = old.enabled; if (!snd) return;
    const open = f => navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: f }, width: { ideal: 640 }, height: { ideal: 480 } } });
    const back = c.facing, want = back === 'user' ? 'environment' : 'user';
    c.flipping = true;
    let s = null, facing = want;
    old.stop();   // בהרבה טלפונים אי אפשר לפתוח שתי מצלמות יחד
    try { s = await open(want); }
    catch (e) { facing = back; try { s = await open(back); } catch (e2) { try { s = await navigator.mediaDevices.getUserMedia({ video: true }); } catch (e3) { /* */ } } if (call === c) toast('אין מצלמה נוספת'); }
    try {
      if (call !== c) { stopTracks(s); return; }
      c.local.removeTrack(old);
      if (s) { const nt = s.getVideoTracks()[0]; nt.enabled = on; c.local.addTrack(nt); c.facing = facing; await snd.replaceTrack(nt); }
      else await snd.replaceTrack(null);
      if (call === c) showLocal(c);
    } catch (e) { /* השיחה נסגרה באמצע */ } finally { c.flipping = false; }
  };
  const END_TEXT = { noanswer: 'לא ענו 😕', declined: 'לא יכולים לענות עכשיו', busy: 'בשיחה אחרת כרגע 📞', error: 'השיחה נותקה', net: 'לא הצלחנו להתקשר. בדקו את האינטרנט' };
  function endCall(reason, bye) { // bye = מה להגיד לצד השני, אם צריך
    if (!call) return;
    const c = call; call = null;
    clearTimeout(c.timer); clearTimeout(c.drop); clearInterval(c.tick); SFX.stopRing(); c.ac.abort();
    if (bye) sendBye(c.num, c.id, bye);
    if (c.state === 'live') logCall(c.num, 'call', c.dir === 'out', (Date.now() - c.t0) / 1000);
    if (c.pc) { c.pc.onconnectionstatechange = null; c.pc.ontrack = null; c.pc.close(); }
    stopTracks(c.local);
    $('#vRemote').srcObject = null; $('#vLocal').srcObject = null;
    $('#call').classList.add('hidden'); $('#call').classList.remove('live'); awake(false);
    if (reason !== 'declined-me' && reason !== 'cancelled') SFX.hang();
    if (reason === 'nomedia') toast('צריך לאשר גישה למצלמה או למיקרופון 📷', 3500);
    else if (END_TEXT[reason] && !(c.dir === 'in' && reason === 'noanswer')) toast(nameOf(c.num) + ': ' + END_TEXT[reason], 3500);
    if (curChat === c.num) renderMsgs(true);
    checkHash();
  }

  /* ---------------- הגדרות: תמונה, שם, דמות ---------------- */
  function refreshAll(n) {
    if (curScreen === 'home') { renderMe(); renderList(); }
    if (curScreen === 'chat' && (!n || curChat === n)) { renderChatHead(); renderMsgs(); }
  }
  let draft = null; // { avatar, pic }
  function openSettings() {
    draft = { avatar: S.me.avatar, pic: S.me.pic || '' };
    $('#inSetName').value = S.me.name; numTiles($('#setNum'), S.num); $('#setErr').textContent = '';
    renderSetDraft(); $('#setModal').classList.remove('hidden');
  }
  function closeSettings() { $('#setModal').classList.add('hidden'); draft = null; }
  function renderSetDraft() {
    fill($('#setAv'), face(draft.pic, draft.avatar)).style.background = colorOf(S.num);
    $('#btnDelPic').classList.toggle('hidden', !draft.pic);
    avatarGrid($('#setAvatarPick'), draft.pic ? '' : draft.avatar, a => { draft.avatar = a; draft.pic = ''; renderSetDraft(); });
  }
  function shrink(img) { // ריבוע קטן שנכנס במעטפה אחת (עד 2200 תווים)
    const s = Math.min(img.naturalWidth, img.naturalHeight); if (!s) throw new Error('empty');
    for (const size of [96, 72, 56, 40]) {
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
      g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      for (let q = 0.85; q > (size > 40 ? 0.3 : 0.05); q -= 0.08) { const d = cv.toDataURL('image/jpeg', q); if (isPicUrl(d)) return d; }
    }
    throw new Error('big');
  }
  function loadPicture(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { try { res(shrink(img)); } catch (e) { rej(e); } URL.revokeObjectURL(url); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }
  $('#btnSettings').onclick = openSettings;
  $('#meAv').onclick = openSettings;
  $('#btnSetCancel').onclick = closeSettings;
  $('#setModal').onclick = e => { if (e.target.id === 'setModal') closeSettings(); };
  $('#btnPickPic').onclick = () => { $('#inPic').value = ''; $('#inPic').click(); };
  $('#inPic').onchange = async () => {
    const f = $('#inPic').files[0], d = draft; if (!f || !d) return;
    try { const pic = await loadPicture(f); if (draft !== d) return; d.pic = pic; SFX.win(); renderSetDraft(); }
    catch (e) { $('#setErr').textContent = 'לא הצלחתי לפתוח את התמונה הזאת 😕'; }
  };
  $('#btnDelPic').onclick = () => { draft.pic = ''; SFX.pop(); renderSetDraft(); };
  $('#btnSetSave').onclick = () => {
    const name = $('#inSetName').value.trim();
    if (!name) { $('#setErr').textContent = 'כתבו שם 🙂'; $('#inSetName').focus(); return; }
    if (draft.pic !== S.me.pic) S.me.pv = draft.pic ? Date.now().toString(36) : '';
    S.me.name = clip(name, 20); S.me.avatar = draft.avatar; S.me.pic = draft.pic;
    saveNow(); closeSettings(); refreshAll(); SFX.win(); toast('💾 נשמר!');
    if (!DEMO) broadcastProfile();
  };
  $('#inSetName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSetSave').click(); });

  /* ---------------- כפתור חזרה (אנדרואיד) ---------------- */
  window.AC = {
    back() {
      if (call) { $('#btnHang').click(); return true; }
      if (!$('#setModal').classList.contains('hidden')) { closeSettings(); return true; }
      if (!$('#addModal').classList.contains('hidden')) { closeAdd(); return true; }
      if (rec) { cancelRec(); return true; }
      if (curScreen === 'chat') { goHome(); return true; }
      return false;
    }
  };
  if (LOCAL) window.AC.state = () => ({ S, call, screen: curScreen, loads: loads.size, pub: ME && ME.pub });

  /* ---------------- הדגמה (צילומי מסך לאתר) ---------------- */
  function seedDemo() {
    const now = Date.now(), m = 60000, mkNum = d => d + ACX.luhn(d);
    const N = { me: mkNum('4271830596274018362'), maya: mkNum('3158206947135520849'), yoav: mkNum('8624017359482610573'), saba: mkNum('5409738216405927183'), uri: mkNum('1936250847193640258') };
    S = blank(); S.num = N.me; S.me = { name: 'נועה', avatar: '🦊', pic: '', pv: '', since: now };
    const mk = (n, name, avatar, msgs, unread, ok) => { S.contacts[n] = { name, avatar, pic: '', pub: 'x', ok: ok !== false, helloAt: now, replyAt: 0, prof: '' }; S.chats[n] = { unread: unread || 0, msgs, last: msgs.length ? msgs[msgs.length - 1].ts : 0 }; };
    mk(N.maya, 'מאיה', '🦄', [
      { id: 'd1', me: false, ts: now - 50 * m, k: 'text', text: 'היי נועה! מה קורה? 😄' },
      { id: 'd2', me: true, ts: now - 48 * m, k: 'text', text: 'היי מאיה! סיימתי שיעורי בית 🎉', st: 'sent' },
      { id: 'd3', me: false, ts: now - 46 * m, k: 'voice', dur: 12, ok: true },
      { id: 'd4', me: true, ts: now - 40 * m, k: 'call', dur: 263 },
      { id: 'd5', me: true, ts: now - 12 * m, k: 'voice', dur: 7, ok: true, st: 'sent' },
      { id: 'd6', me: false, ts: now - 3 * m, k: 'text', text: 'נפגשים מחר בפארק? 🌳⚽' }
    ], 1);
    mk(N.yoav, 'יואב', '🐯', [{ id: 'e1', me: false, ts: now - 90 * m, k: 'text', text: 'ראית את המשחק החדש באתר?' }, { id: 'e2', me: true, ts: now - 80 * m, k: 'text', text: 'כן! הוא מטורף 🐉', st: 'sent' },
      { id: 'e3', me: true, ts: now - 6 * m, k: 'text', text: 'תשלחו את זה ל-10 חברים או שיקרה משהו רע!!!', st: 'spam', why: 'נראה כמו פרסומת או הודעת שרשרת' },
      { id: 'e4', me: true, ts: now - m, k: 'text', text: 'בא לך לשחק אחרי בית הספר? ⚽', st: 'checking' }]);
    mk(N.saba, 'סבא', '🦉', [{ id: 'f1', me: false, ts: now - 26 * 60 * m, k: 'voice', dur: 21, ok: true }]);
    mk(N.uri, 'אורי', '', [], 0, false);
    return N;
  }
  function demoScreen(sc, N) {
    if (sc === 'setup') {
      show('setup'); numTiles($('#slot'), S.num); $('#slot').classList.remove('hidden'); $('#setupMsg').textContent = '🎉 זה המספר שלך! לא צריך לזכור, שולחים אותו בלחיצה';
      $('#btnClaim').classList.add('hidden'); $('#profileForm').classList.remove('hidden'); pickedAvatar = '🦊'; renderAvatarPick(); $('#inName').value = 'נועה'; return;
    }
    if (sc === 'newnum') { ME = { num: S.num }; showNewNum(); return; }
    if (sc === 'ask') S.pending = [{ t: '', p: '' }];
    show('home'); renderMe(); esOk.demo = true; setNet(); renderList();
    if (sc === 'contacts') document.querySelector('.tab[data-tab=contacts]').click();
    if (sc === 'add') openAdd(N.yoav, 'יואב');
    if (sc === 'chat') openChat(N.maya);
    if (sc === 'spam') openChat(N.yoav);
    if (sc === 'wait') openChat(N.uri);
    if (sc === 'settings') openSettings();
    if (sc === 'call' || sc === 'incoming') {
      openChat(N.maya); callUI(N.maya, sc === 'incoming' ? 'רוצה לדבר איתך בווידאו! 📹' : '🟢 2:14', sc === 'incoming');
      if (sc === 'call') {
        $('#call').classList.add('live');
        const pic = (w, h, bg, t, size) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.font = size + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2); return cv.toDataURL(); };
        $('#vRemote').poster = pic(480, 640, ['#7ec8ff', '#ffd9a8'], '🦄', 300);
        $('#vLocal').poster = pic(240, 320, ['#ffb36b', '#ffb36b'], '🦊', 150); $('#vLocal').classList.remove('hidden');
      }
    }
  }

  /* ---------------- התחלה ---------------- */
  async function startApp() {
    live = true; if (!saveNow()) toast('אין מקום לשמור במכשיר', 4000);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    myTopic = await ACX.inboxTopic(PREFIX, ME.num);
    for (const n of Object.keys(S.contacts).concat(Object.keys(S.blocked))) await watchHello(n);
    for (const n of Object.keys(S.contacts)) if (S.contacts[n].pub) { try { await pairFor(n); } catch (e) { S.contacts[n].pub = ''; S.contacts[n].ok = false; } }
    if (S.showNew) showNewNum(); else goHome();
    setNet(); listen(); helloAgain(); setInterval(helloAgain, 60000);
    for (const n of Object.keys(S.contacts)) for (const m of getChat(n).msgs) if (m.k === 'voice' && !m.me && !m.ok && !m.lost) fetchVoice(n, m);
    checkHash();
  }
  async function boot() {
    if (!ACX.available || !window.indexedDB) { notice("הדפדפן הזה ישן מדי בשביל ארקי-צ'אט הבטוח. עדכנו אותו או נסו דפדפן אחר."); return; }
    S = loadState();
    if (!S.me && await fromV1(S)) S.showNew = 'old';
    if (!S.me) { show('setup'); checkHash(); return; }
    ME = await ACX.loadIdentity(SLOT);
    if (S.num !== ME.num) {
      if (S.num) { // המפתח נעלם מהמכשיר: מספר חדש, וכל חבר צריך לאשר מחדש
        S.showNew = 'lost'; S.lastIds = {}; S.pending = []; S.me.since = Date.now();
        for (const f of Object.values(S.contacts)) { f.ok = false; f.helloAt = 0; f.replyAt = 0; f.prof = ''; }
        for (const c of Object.values(S.chats)) for (const m of c.msgs) delete m.env;
      }
      S.num = ME.num;
    }
    await startApp();
  }
  const oops = e => { console.warn('boot', e); notice('לא הצלחנו לפתוח את המפתח ששמור במכשיר. סגרו את האפליקציה ופתחו שוב.'); };

  /* עדכון אוטומטי: הדפדפן שומר את הדף בזיכרון, אז בודקים בשרת אם יש גרסה חדשה וטוענים אותה */
  const APP_V = +(([...document.scripts].map(s => s.src).find(s => /app\.js\?v=\d+/.test(s)) || '').match(/v=(\d+)/) || [0, 0])[1];
  async function checkUpdate() {
    if (DEMO || LOCAL || location.protocol !== 'https:' || location.hostname.endsWith('.local')) return;
    try {
      const html = await (await fetch(location.pathname, { cache: 'reload' })).text();
      const v = +((html.match(/app\.js\?v=(\d+)/) || [0, 0])[1]);
      if (v > APP_V && !call && !rec && sessionStorage.getItem('ac-upd') !== String(v)) { sessionStorage.setItem('ac-upd', String(v)); saveNow(); location.reload(); }
    } catch (e) { /* בלי אינטרנט - ננסה בפעם הבאה */ }
  }
  checkUpdate();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  window.addEventListener('beforeunload', saveNow);
  window.addEventListener('pagehide', saveNow);

  if (DEMO) { live = true; const N = seedDemo(); demoScreen(Q.get('screen') || 'home', N); }
  else if (navigator.locks) { // שני חלונות על אותו זיכרון היו מוחקים זה לזה הודעות
    const t = setTimeout(() => notice("ארקי-צ'אט כבר פתוח בחלון אחר. סגרו אותו, והחלון הזה ייפתח לבד."), 1500);
    navigator.locks.request('arcichat-v2-' + SLOT, () => { clearTimeout(t); boot().catch(oops); return new Promise(() => { }); }).catch(oops);
  } else boot().catch(oops);
})();
