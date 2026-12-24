/* ארקי-צ'אט — כל אחד מקבל מספר של 3 ספרות, הודעות, הקלטות ושיחות וידאו.
 * מספרים: Abacus (create = תפיסה אטומית של מספר).  הודעות + הקלטות: שרתי ntfy קהילתיים (נושא לכל מספר).
 * שיחות וידאו: WebRTC דרך PeerJS (שרת התיאום הציבורי).
 * ?u=b  = משתמש נוסף באותו דפדפן (לבדיקות).   ?demo=1&screen=home|contacts|chat|call|incoming|setup|add  = מסכי הדגמה. */
(() => {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const DEMO = Q.has('demo');
  const SLOT = DEMO ? 'demo' : (Q.get('u') || '').replace(/\W/g, '');
  const KEY = 'arcichat-v1' + (SLOT ? '-' + SLOT : '');
  // ntfy.sh חוסם שליחה מדפדפנים, לכן שרתי ntfy קהילתיים: שולחים לראשון שעובד, מאזינים לכולם.
  const SERVERS = ['https://ntfy.envs.net/', 'https://ntfy.adminforge.de/'];
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // בדיקות מקומיות לא תופסות מספרים אמיתיים
  const PREFIX = LOCAL ? 'arcichat-dev-q7k3-' : 'arcichat-q7k3-';
  const ABACUS = 'https://abacus.jasoncameron.dev/';
  const ABNS = LOCAL ? 'arcichat-numbers-dev' : 'arcichat-numbers';
  const SITE = 'https://shefferg.github.io/arcikid/arci-chat/';
  const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐧', '🦄', '🐲', '🐙', '🐶', '🐱', '🐨', '🐰', '🦖', '🐝', '🦉', '🐬'];
  const COLORS = ['#ff8a5c', '#5cc8ff', '#ffd166', '#b28dff', '#6ee7a8', '#ff7eb6', '#7aa2ff', '#ffb36b', '#4fd1c5'];
  const MAX_REC = 60;

  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const topic = n => PREFIX + n;
  const colorOf = n => COLORS[(+n || 0) % COLORS.length];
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
  function numTiles(n) { return String(n).split('').map(c => '<b>' + c + '</b>').join(''); }

  /* ---------------- מצב ושמירה ---------------- */
  const blank = () => ({ me: null, contacts: {}, chats: {}, blocked: {}, lastIds: {}, seen: [] });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { S = blank(); }
  let saveT = 0;
  function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 60); }
  function saveNow() {
    clearTimeout(saveT);
    if (DEMO) return;
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { // מקום מלא: מקצרים שיחות ישנות
      for (const c of Object.values(S.chats)) c.msgs = c.msgs.slice(-150);
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e2) { /* ignore */ }
    }
  }
  function getChat(n) {
    if (!S.chats[n]) S.chats[n] = { msgs: [], unread: 0, name: '', avatar: '' };
    return S.chats[n];
  }
  const nameOf = n => (S.contacts[n] && S.contacts[n].name) || (S.chats[n] && S.chats[n].name) || ('מספר ' + n);
  const avatarOf = n => (S.chats[n] && S.chats[n].avatar) || (S.contacts[n] && S.contacts[n].avatar) || '🙂';
  const picOf = n => (S.chats[n] && S.chats[n].pic) || '';
  // תוכן של עיגול דמות: תמונה אם יש, אחרת אימוג'י
  const avInner = n => picOf(n) ? '<img alt="" src="' + picOf(n) + '">' : esc(avatarOf(n));
  const meInner = () => S.me.pic ? '<img alt="" src="' + S.me.pic + '">' : esc(S.me.avatar);
  function setAv(el, n) { el.innerHTML = avInner(n); el.style.background = colorOf(n); }

  /* הקלטות נשמרות ב-IndexedDB */
  const DB = (() => {
    let p = null;
    const db = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open(KEY, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('voice');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    return {
      async put(k, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('voice', 'readwrite'); t.objectStore('voice').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
      async get(k) { const d = await db(); return new Promise((res, rej) => { const r = d.transaction('voice').objectStore('voice').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
      async del(k) { const d = await db(); return new Promise(res => { const t = d.transaction('voice', 'readwrite'); t.objectStore('voice').delete(k); t.oncomplete = res; t.onerror = res; }); }
    };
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

  /* ---------------- הודעות קופצות ---------------- */
  let toastT = 0;
  function toast(t, ms) { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.add('hidden'), ms || 2600); }

  /* ---------------- שרת: מספרים ---------------- */
  async function claimNumber() {
    const tried = new Set();
    for (let i = 0; i < 60; i++) {
      let n; do { n = 100 + Math.floor(Math.random() * 900); } while (tried.has(n) && tried.size < 900);
      tried.add(n);
      const r = await fetch(ABACUS + 'create/' + ABNS + '/n' + n);
      if (r.ok) { let k = ''; try { k = (await r.json()).admin_key || ''; } catch (e) { /* */ } return { num: String(n), key: k }; }
      if (r.status === 429) await sleep(2000);
      else if (r.status !== 409) throw new Error('net ' + r.status);
    }
    throw new Error('full');
  }
  async function numberExists(n) {
    try {
      const r = await fetch(ABACUS + 'get/' + ABNS + '/n' + n);
      if (r.status === 404) return false;
      return r.ok ? true : null;
    } catch (e) { return null; }
  }

  /* ---------------- שרת: קבלת הודעות (ntfy SSE) ---------------- */
  const ES = {}, esTimer = {}, esOk = {};
  function setNet() {
    const ok = Object.values(esOk).some(Boolean);
    const d = $('#netDot'); d.classList.toggle('on', ok); d.classList.toggle('off', !ok); d.title = ok ? 'מחובר' : 'אין חיבור…';
  }
  function listen() { if (DEMO || !S.me) return; SERVERS.forEach(listenOn); }
  function listenOn(srv) {
    clearTimeout(esTimer[srv]);
    if (ES[srv]) { ES[srv].close(); ES[srv] = null; }
    if (!S.lastIds) S.lastIds = {};
    const since = S.lastIds[srv] || (S.me.since ? Math.floor(S.me.since / 1000) - 60 : 'all');
    const es = ES[srv] = new EventSource(srv + topic(S.me.num) + '/sse?since=' + encodeURIComponent(since));
    es.onopen = () => { esOk[srv] = true; setNet(); };
    es.onmessage = ev => { try { onNtfy(srv, JSON.parse(ev.data)); } catch (e) { console.warn(e); } };
    es.onerror = () => { esOk[srv] = false; setNet(); es.close(); ES[srv] = null; esTimer[srv] = setTimeout(() => listenOn(srv), 5000); };
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S.me && !DEMO) {
      SERVERS.forEach(s => { if (!ES[s]) listenOn(s); });
      if (peer && peer.disconnected && !peer.destroyed) peer.reconnect();
      markRead();
    }
  });
  window.addEventListener('online', () => { if (S.me && !DEMO) listen(); });

  function onNtfy(srv, m) {
    if (!m || (m.event && m.event !== 'message')) return;
    S.lastIds[srv] = m.id;
    if (S.seen.includes(m.id)) return save();
    S.seen.push(m.id); if (S.seen.length > 600) S.seen.splice(0, S.seen.length - 600);
    save();
    let p; try { p = JSON.parse(m.message); } catch (e) { return; }
    if (!p || p.app !== 'ac' || !/^\d{3}$/.test(p.f) || p.f === S.me.num || S.blocked[p.f]) return;
    const chat = getChat(p.f);
    chat.name = clip(p.n, 20); if (AVATARS.includes(p.a)) chat.avatar = p.a;
    if (p.k === 'profile') { // תמונה / שם חדשים של החבר
      if (p.pic === '') { chat.pic = ''; chat.pv = ''; }
      else if (typeof p.pic === 'string' && p.pic.length < 6000 && /^[A-Za-z0-9+/=]+$/.test(p.pic)) { chat.pic = 'data:image/jpeg;base64,' + p.pic; chat.pv = clip(p.pv, 16); }
      save(); refreshAll(p.f); return;
    }
    const msg ={ id: m.id, me: false, ts: (m.time || 0) * 1000 || Date.now(), k: p.k };
    if (p.k === 'text') msg.text = clip(p.t, 1000);
    else if (p.k === 'voice') {
      if (!m.attachment) return;
      msg.dur = Math.min(MAX_REC + 2, +p.d || 0); msg.url = m.attachment.url; msg.exp = (m.attachment.expires || 0) * 1000;
      fetchVoice(p.f, msg);
    } else if (p.k === 'missed') msg.text = '';
    else return;
    addMsg(p.f, msg, true);
  }

  async function fetchVoice(num, msg) {
    if (msg.exp && Date.now() > msg.exp) { msg.lost = true; save(); return; }
    try {
      const r = await fetch(msg.url); if (!r.ok) throw new Error(r.status);
      const blob = await r.blob();
      await DB.put(msg.id, blob); msg.ok = true; delete msg.url;
    } catch (e) { msg.lost = !!(msg.exp && Date.now() > msg.exp); if (!msg.lost) setTimeout(() => fetchVoice(num, msg), 8000); }
    save(); if (curChat === num) renderMsgs();
  }

  function addMsg(num, msg, incoming) {
    const chat = getChat(num);
    chat.msgs.push(msg); if (chat.msgs.length > 400) chat.msgs.splice(0, chat.msgs.length - 400);
    chat.last = msg.ts;
    if (incoming) {
      if (curChat === num && !document.hidden) { SFX.pop(); } else { chat.unread = (chat.unread || 0) + 1; SFX.ping(); }
      updateTitle();
    }
    save();
    if (curChat === num) renderMsgs(true);
    if (curScreen === 'home') renderList();
  }
  function updateTitle() {
    const u = Object.values(S.chats).reduce((a, c) => a + (c.unread || 0), 0);
    document.title = (u ? '(' + u + ') ' : '') + "ארקי-צ'אט";
  }
  function markRead() { if (curChat && S.chats[curChat] && S.chats[curChat].unread) { S.chats[curChat].unread = 0; save(); updateTitle(); } }

  /* ---------------- שרת: שליחה ---------------- */
  function payload(k, extra) { return Object.assign({ app: 'ac', v: 1, k, f: S.me.num, n: S.me.name, a: S.me.avatar }, extra || {}); }
  async function postNtfy(num, body, q) {
    let last;
    for (const srv of SERVERS) {
      try {
        const r = await fetch(srv + topic(num) + (q || ''), q ? { method: 'PUT', body } : { method: 'POST', body });
        if (r.ok) return r.json().catch(() => ({}));
        last = new Error('ntfy ' + r.status);
      } catch (e) { last = e; }
    }
    throw last;
  }
  /* --- פרופיל (תמונה + שם) נשלח לחבר לפני ההודעה הראשונה, ושוב אחרי כל שינוי --- */
  function profilePayload() { return payload('profile', { pic: S.me.pic ? S.me.pic.split(',')[1] : '', pv: S.me.pv || '' }); }
  async function ensureProfile(num) {
    const chat = getChat(num);
    if ((chat.picSent || '') === (S.me.pv || '') && chat.nameSent === S.me.name) return;
    try { await postNtfy(num, JSON.stringify(profilePayload())); chat.picSent = S.me.pv || ''; chat.nameSent = S.me.name; save(); } catch (e) { /* ננסה בהודעה הבאה */ }
  }
  function broadcastProfile() {
    if (DEMO) return;
    const nums = Object.keys(S.chats).filter(n => !S.blocked[n] && (S.contacts[n] || S.chats[n].msgs.length)).slice(0, 40);
    nums.forEach((n, i) => setTimeout(() => ensureProfile(n), i * 400));
  }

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
    if (words.length >= 8) { const cnt = {}; words.forEach(w => cnt[w] = (cnt[w] || 0) + 1); if (Math.max(...Object.values(cnt)) / words.length >= 0.6) return 'אותה מילה שוב ושוב'; }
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
    msg.st = 'sending'; if (curChat === num) renderMsgs();
    return true;
  }

  async function sendText(num, text, old) {
    let t = text;
    while (new Blob([JSON.stringify(payload('text', { t }))]).size > 3900) t = t.slice(0, -20);
    const msg = old || { id: rid(), me: true, ts: Date.now(), k: 'text', text: t };
    if (!old) { msg.st = 'checking'; addMsg(num, msg); if (!(await guard(num, msg))) return; }
    msg.st = 'sending'; renderMsgs();
    if (DEMO) { msg.st = 'sent'; renderMsgs(); return; }
    await ensureProfile(num);
    try { await postNtfy(num, JSON.stringify(payload('text', { t: msg.text }))); msg.st = 'sent'; SFX.sent(); }
    catch (e) { msg.st = 'fail'; toast('ההודעה לא נשלחה. נגעו בה כדי לנסות שוב'); }
    save(); if (curChat === num) renderMsgs();
  }
  async function sendVoice(num, blob, dur) {
    const msg = { id: rid(), me: true, ts: Date.now(), k: 'voice', dur, st: 'checking' };
    try { await DB.put(msg.id, blob); msg.ok = true; } catch (e) { /* */ }
    addMsg(num, msg);
    if (!(await guard(num, msg))) return;
    if (DEMO) { msg.st = 'sent'; renderMsgs(); return; }
    await ensureProfile(num);
    await uploadVoice(num, msg, blob);
  }
  async function uploadVoice(num, msg, blob) {
    msg.st = 'sending'; renderMsgs();
    const ext = /mp4|aac/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
    try {
      await postNtfy(num, blob, '?filename=voice.' + ext + '&message=' + encodeURIComponent(JSON.stringify(payload('voice', { d: Math.round(msg.dur) }))));
      msg.st = 'sent'; SFX.sent();
    } catch (e) { msg.st = 'fail'; toast('ההקלטה לא נשלחה. נגעו בה כדי לנסות שוב'); }
    save(); if (curChat === num) renderMsgs();
  }
  function sendMissed(num) {
    if (DEMO) return;
    postNtfy(num, JSON.stringify(payload('missed'))).catch(() => { });
  }

  /* ---------------- מסכים ---------------- */
  let curScreen = '', curChat = null, curTab = 'chats';
  function show(id) {
    ['setup', 'home', 'chat'].forEach(s => $('#' + s).classList.toggle('hidden', s !== id));
    curScreen = id;
    if (id !== 'chat') { curChat = null; stopPlayback(); }
  }

  /* --- הרשמה --- */
  let pickedAvatar = AVATARS[Math.floor(Math.random() * 12)];
  function renderAvatarPick() {
    const box = $('#avatarPick'); box.innerHTML = '';
    AVATARS.forEach(a => {
      const b = document.createElement('button'); b.textContent = a; b.className = a === pickedAvatar ? 'on' : '';
      b.onclick = () => { pickedAvatar = a; SFX.tick(); renderAvatarPick(); };
      box.appendChild(b);
    });
  }
  let claimed = null;
  $('#btnClaim').onclick = async () => {
    const btn = $('#btnClaim'), slot = $('#slot'), msg = $('#setupMsg');
    btn.disabled = true; slot.classList.remove('hidden', 'done'); slot.classList.add('rolling'); msg.textContent = 'מגרילים לכם מספר…';
    const bs = slot.querySelectorAll('b');
    const spin = setInterval(() => { bs.forEach((b, i) => { b.textContent = i === 0 ? 1 + Math.floor(Math.random() * 9) : Math.floor(Math.random() * 10); }); SFX.tick(); }, 70);
    try {
      const [res] = await Promise.all([claimNumber(), sleep(1600)]);
      clearInterval(spin);
      claimed = res;
      res.num.split('').forEach((c, i) => bs[i].textContent = c);
      slot.classList.remove('rolling'); slot.classList.add('done'); SFX.win();
      msg.textContent = '🎉 זה המספר שלך! זכרו אותו ותנו אותו לחברים';
      btn.classList.add('hidden'); $('#profileForm').classList.remove('hidden');
      renderAvatarPick(); setTimeout(() => $('#inName').focus(), 300);
    } catch (e) {
      clearInterval(spin); slot.classList.remove('rolling'); slot.classList.add('hidden');
      btn.disabled = false;
      msg.textContent = e.message === 'full' ? 'אוי, כל המספרים תפוסים 😮' : 'אין חיבור לאינטרנט. נסו שוב';
    }
  };
  $('#btnStart').onclick = () => {
    const name = $('#inName').value.trim();
    if (!name) { toast('כתבו את השם שלכם 🙂'); $('#inName').focus(); return; }
    S.me = { num: claimed.num, key: claimed.key, name: clip(name, 20), avatar: pickedAvatar, since: Date.now() };
    saveNow(); startApp();
  };
  $('#inName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnStart').click(); });

  /* --- בית --- */
  function renderMe() {
    $('#meAv').innerHTML = meInner(); $('#meAv').style.background = colorOf(S.me.num) + '55';
    $('#meName').textContent = S.me.name;
    $('#meNum').innerHTML = numTiles(S.me.num);
  }
  document.querySelectorAll('.tab').forEach(t => t.onclick = () => { curTab = t.dataset.tab; document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t)); renderList(); });

  function avHtml(n, cls) { return '<div class="av ' + (cls || '') + '" style="background:' + colorOf(n) + '">' + avInner(n) + '</div>'; }
  function lastText(m) {
    if (!m) return '';
    if (m.k === 'voice') return '🎤 הקלטה ' + fmtDur(m.dur || 0);
    if (m.k === 'missed') return '📵 שיחה שלא נענתה';
    if (m.k === 'call') return '📹 שיחת וידאו' + (m.dur ? ' · ' + fmtDur(m.dur) : '');
    return (m.me ? 'אני: ' : '') + m.text;
  }
  function renderList() {
    const box = $('#list');
    if (curTab === 'chats') {
      const nums = Object.keys(S.chats).filter(n => S.chats[n].msgs.length && !S.blocked[n]).sort((a, b) => (S.chats[b].last || 0) - (S.chats[a].last || 0));
      if (!nums.length) { box.innerHTML = '<div class="empty"><span class="big">💌</span>עוד אין שיחות.<br>לחצו על ➕ כדי לשמור מספר של חבר,<br>או תנו לחברים את המספר שלכם!</div>'; return; }
      box.innerHTML = nums.map(n => {
        const c = S.chats[n], m = c.msgs[c.msgs.length - 1];
        return '<button class="row" data-n="' + n + '">' + avHtml(n) + '<div class="row-main"><div class="row-top"><span class="row-name">' + esc(nameOf(n)) +
          '</span><span class="row-time">' + (m ? (dayLabel(m.ts) === 'היום' ? fmtTime(m.ts) : dayLabel(m.ts)) : '') + '</span></div><div class="row-sub"><span class="row-last">' +
          esc(lastText(m)) + '</span>' + (c.unread ? '<span class="badge">' + c.unread + '</span>' : '') + '</div></div></button>';
      }).join('');
    } else {
      const nums = Object.keys(S.contacts).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'he'));
      if (!nums.length) { box.innerHTML = '<div class="empty"><span class="big">📒</span>אין עדיין אנשי קשר.<br>לחצו על ➕ והקלידו מספר של 3 ספרות.</div>'; return; }
      box.innerHTML = nums.map(n => '<div class="row" data-n="' + n + '">' + avHtml(n) + '<div class="row-main"><div class="row-name">' + esc(nameOf(n)) +
        '</div><div class="row-sub"><span class="pill-num">' + n + '</span></div></div><div class="row-acts"><button class="icon-btn" data-chat="' + n + '" title="הודעה">💬</button>' +
        '<button class="icon-btn" data-call="' + n + '" title="שיחת וידאו">📹</button></div></div>').join('');
    }
  }
  $('#list').addEventListener('click', e => {
    const call = e.target.closest('[data-call]'); if (call) { startCall(call.dataset.call); return; }
    const row = e.target.closest('[data-n]'); if (row) openChat(row.dataset.n);
  });
  $('#btnShare').onclick = async () => {
    const text = "המספר שלי בארקי-צ'אט הוא " + S.me.num + ' ' + S.me.avatar + '\nתורידו ותשמרו אותי: ' + SITE;
    try {
      if (window.AndroidBridge && AndroidBridge.share) { AndroidBridge.share(text); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); toast('📋 הועתק! אפשר להדביק לחברים');
    } catch (e) { toast('המספר שלך: ' + S.me.num); }
  };

  /* --- הוספת איש קשר (חייגן) --- */
  let dial = '', addFor = null;
  function openAdd(num, name) {
    addFor = num || null; dial = num || '';
    $('#addTitle').textContent = num ? '⭐ לשמור את ' + num : '📒 איש קשר חדש';
    $('#dialpad').classList.toggle('hidden', !!num); $('#dialDisplay').classList.toggle('hidden', !!num);
    $('#inContactName').value = name || ''; $('#addErr').textContent = '';
    renderDial(); $('#addModal').classList.remove('hidden');
    if (num) setTimeout(() => $('#inContactName').focus(), 200);
  }
  function closeAdd() { $('#addModal').classList.add('hidden'); }
  function renderDial() {
    const bs = $('#dialDisplay').querySelectorAll('b');
    bs.forEach((b, i) => { b.textContent = dial[i] || ''; b.classList.toggle('cur', i === dial.length); });
  }
  (function buildPad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
    $('#dialpad').innerHTML = keys.map(k => '<button data-k="' + k + '" class="' + (/\d/.test(k) ? '' : 'fn') + '">' + k + '</button>').join('');
    $('#dialpad').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const k = b.dataset.k; SFX.tick();
      if (k === 'C') dial = ''; else if (k === '⌫') dial = dial.slice(0, -1); else if (dial.length < 3) dial += k;
      $('#addErr').textContent = ''; renderDial();
      if (dial.length === 3 && !$('#inContactName').value) { const known = S.chats[dial] && S.chats[dial].name; if (known) $('#inContactName').value = known; }
    };
  })();
  document.addEventListener('keydown', e => {
    if ($('#addModal').classList.contains('hidden') || addFor || document.activeElement === $('#inContactName')) return;
    if (/^\d$/.test(e.key) && dial.length < 3) { dial += e.key; renderDial(); }
    else if (e.key === 'Backspace') { dial = dial.slice(0, -1); renderDial(); }
  });
  $('#btnAddCancel').onclick = closeAdd;
  $('#addModal').onclick = e => { if (e.target.id === 'addModal') closeAdd(); };
  $('#btnAddSave').onclick = async () => {
    const n = dial, name = $('#inContactName').value.trim(), err = $('#addErr');
    if (!/^\d{3}$/.test(n) || n[0] === '0') { err.textContent = 'צריך מספר של 3 ספרות (100 עד 999)'; return; }
    if (n === S.me.num) { err.textContent = 'זה המספר שלך 😄'; return; }
    if (!name) { err.textContent = 'כתבו שם לאיש הקשר'; $('#inContactName').focus(); return; }
    if (!addFor && !DEMO) {
      $('#btnAddSave').disabled = true; err.textContent = 'בודקים את המספר…';
      const ex = await numberExists(n);
      $('#btnAddSave').disabled = false;
      if (ex === false) { err.textContent = 'עוד אין אף אחד עם המספר ' + n + ' 🤔'; return; }
      err.textContent = '';
    }
    S.contacts[n] = { name: clip(name, 20) };
    delete S.blocked[n];
    saveNow(); closeAdd(); SFX.win(); toast('⭐ ' + name + ' נשמר/ה!');
    if (curScreen === 'chat' && curChat === n) renderChatHead(); else openChat(n);
  };
  $('#btnAdd').onclick = () => openAdd();

  /* --- צ'אט --- */
  function openChat(n) {
    curChat = n; getChat(n);
    show('chat'); curChat = n;
    $('#chatMenu').classList.add('hidden');
    renderChatHead(); markRead(); renderMsgs(true); resetComposer();
  }
  function renderChatHead() {
    const n = curChat;
    setAv($('#chatAv'), n);
    $('#chatName').textContent = nameOf(n); $('#chatNum').textContent = 'מספר ' + n;
    const known = !!S.contacts[n];
    $('#unknownBar').classList.toggle('hidden', known);
    $('#chatMenu [data-act=save]').classList.toggle('hidden', known);
    $('#chatMenu [data-act=rename]').classList.toggle('hidden', !known);
  }
  function waveBars(id, count) {
    let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    let out = '';
    for (let i = 0; i < count; i++) { h = (h * 1103515245 + 12345) >>> 0; const v = 0.25 + ((h >>> 16) % 100) / 100 * 0.75; out += '<i style="height:' + Math.round(v * 100) + '%"></i>'; }
    return out;
  }
  function renderMsgs(scroll) {
    if (!curChat) return;
    const box = $('#msgs'), c = getChat(curChat);
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    let html = '', lastDay = '';
    if (!c.msgs.length) html = '<div class="empty"><span class="big' + (picOf(curChat) ? ' pic' : '') + '">' + avInner(curChat) + '</span>תגידו שלום ל' + esc(nameOf(curChat)) + '!<br>אפשר לכתוב, להקליט 🎤 או להתקשר 📹</div>';
    c.msgs.forEach(m => {
      const d = dayLabel(m.ts); if (d !== lastDay) { html += '<div class="day">' + d + '</div>'; lastDay = d; }
      const st = m.me ? ({ checking: '🛡️ בודק…', sending: '🕓', fail: '❗', spam: '🚫' }[m.st] || '✓') : '';
      const meta = '<div class="meta"><span>' + fmtTime(m.ts) + '</span>' + (st ? '<span>' + st + '</span>' : '') + '</div>';
      if (m.k === 'missed') { html += '<div class="b sys missed">📵 ' + (m.me ? 'התקשרת ולא ענו' : 'שיחה שלא נענתה מ' + esc(nameOf(curChat))) + ' · ' + fmtTime(m.ts) + '</div>'; return; }
      if (m.k === 'call') { html += '<div class="b sys">📹 שיחת וידאו' + (m.dur ? ' · ' + fmtDur(m.dur) : '') + ' · ' + fmtTime(m.ts) + '</div>'; return; }
      const cls = 'b ' + (m.me ? 'me' : 'them') + (m.st === 'fail' ? ' fail' : '') + (m.st === 'spam' ? ' spam' : '') + (m.st === 'checking' ? ' checking' : '');
      const note = m.st === 'spam' ? '<span class="spam-note">🚫 לא נשלח – ' + esc(m.why || 'נראה כמו ספאם') + '</span>' : '';
      if (m.k === 'voice') {
        const icon = m.lost ? '⌛' : (!m.ok ? '⏬' : (playing && playing.id === m.id ? '⏸' : '▶'));
        html += '<div class="' + cls + '" data-id="' + m.id + '"><div class="voice"><button class="play" data-play="' + m.id + '">' + icon + '</button><div class="wave">' +
          waveBars(m.id, 26) + '</div><span class="vdur">' + (m.lost ? 'פג תוקף' : fmtDur(m.dur || 0)) + '</span></div>' + note + meta + '</div>';
      } else {
        html += '<div class="' + cls + '" data-id="' + m.id + '">' + esc(m.text) + note + meta + '</div>';
      }
    });
    box.innerHTML = html;
    if (scroll || atBottom) box.scrollTop = box.scrollHeight;
  }
  $('#msgs').addEventListener('click', e => {
    const p = e.target.closest('[data-play]'); if (p) { togglePlay(p.dataset.play); return; }
    const b = e.target.closest('.b.fail'); if (!b) return;
    const m = getChat(curChat).msgs.find(x => x.id === b.dataset.id); if (!m) return;
    if (m.k === 'text') sendText(curChat, m.text, m);
    else if (m.k === 'voice') DB.get(m.id).then(blob => blob && uploadVoice(curChat, m, blob));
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
    if (a.dataset.act === 'save') openAdd(n, S.chats[n] && S.chats[n].name);
    else if (a.dataset.act === 'rename') openAdd(n, nameOf(n));
    else if (a.dataset.act === 'clear') { if (confirm('לנקות את כל ההודעות בשיחה הזאת?')) { getChat(n).msgs.forEach(m => m.k === 'voice' && DB.del(m.id)); getChat(n).msgs = []; save(); renderMsgs(); } }
    else if (a.dataset.act === 'block') blockNum(n);
  };
  function blockNum(n) {
    if (!confirm('לחסום את ' + nameOf(n) + '? לא תקבלו ממנו/ה הודעות.')) return;
    S.blocked[n] = 1; delete S.contacts[n]; save(); toast('🚫 נחסם'); goHome();
  }
  $('#btnSaveUnknown').onclick = () => openAdd(curChat, S.chats[curChat] && S.chats[curChat].name);
  $('#btnBlockUnknown').onclick = () => blockNum(curChat);

  /* --- כתיבה --- */
  const inMsg = $('#inMsg');
  function resetComposer() { inMsg.value = ''; autoGrow(); syncSendBtn(); }
  function autoGrow() { inMsg.style.height = 'auto'; inMsg.style.height = Math.min(130, inMsg.scrollHeight) + 'px'; }
  function syncSendBtn() { $('#btnSend').textContent = inMsg.value.trim() ? '➤' : '🎤'; $('#btnSend').title = inMsg.value.trim() ? 'לשלוח' : 'להקליט'; }
  inMsg.addEventListener('input', () => { autoGrow(); syncSendBtn(); });
  inMsg.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); $('#btnSend').click(); } });
  $('#btnSend').onclick = () => {
    const t = inMsg.value.trim();
    if (!t) { startRec(); return; }
    sendText(curChat, t); resetComposer(); inMsg.focus();
  };

  /* --- הקלטה --- */
  let rec = null;
  async function startRec() {
    if (rec) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('הדפדפן הזה לא יודע להקליט 😕'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { toast('צריך לאשר גישה למיקרופון 🎤'); return; }
    const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
    const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond: 32000 }, type ? { mimeType: type } : {}));
    const chunks = [];
    mr.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    rec = { mr, stream, chunks, t0: Date.now(), send: false, timer: 0, an: null };
    mr.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const r = rec; rec = null; clearInterval(r.timer);
      $('#recbar').classList.add('hidden'); $('#composer').classList.remove('hidden');
      const dur = (Date.now() - r.t0) / 1000;
      if (r.send && dur >= 0.6 && chunks.length) sendVoice(curChat, new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' }), dur);
      else if (r.send) toast('ההקלטה קצרה מדי');
    };
    mr.start(250); SFX.recStart();
    $('#composer').classList.add('hidden'); $('#recbar').classList.remove('hidden');
    const wave = $('#recWave'); wave.innerHTML = '';
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)();
      const src = c.createMediaStreamSource(stream), an = c.createAnalyser(); an.fftSize = 256; src.connect(an); rec.an = an; rec.ac = c;
    } catch (e) { /* */ }
    const buf = new Uint8Array(128);
    rec.timer = setInterval(() => {
      if (!rec) return;
      const s = (Date.now() - rec.t0) / 1000;
      $('#recTime').textContent = fmtDur(s);
      let lvl = 0.3 + Math.random() * 0.2;
      if (rec.an) { rec.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); lvl = Math.min(1, 0.08 + m / 60); }
      const i = document.createElement('i'); i.style.height = Math.round(lvl * 100) + '%'; wave.appendChild(i);
      while (wave.children.length > 70) wave.removeChild(wave.firstChild);
      if (s >= MAX_REC) stopRec(true);
    }, 100);
  }
  function stopRec(send) { if (!rec) return; rec.send = send; if (rec.ac) rec.ac.close().catch(() => { }); if (rec.mr.state !== 'inactive') rec.mr.stop(); }
  function cancelRec() { stopRec(false); }
  $('#btnRecSend').onclick = () => stopRec(true);
  $('#btnRecCancel').onclick = () => { cancelRec(); SFX.pop(); };

  /* --- ניגון הקלטות --- */
  let playing = null;
  function stopPlayback() { if (playing) { playing.audio.pause(); URL.revokeObjectURL(playing.url); cancelAnimationFrame(playing.raf); playing = null; } }
  async function togglePlay(id) {
    const m = getChat(curChat).msgs.find(x => x.id === id); if (!m) return;
    if (playing && playing.id === id) { stopPlayback(); renderMsgs(); return; }
    stopPlayback();
    if (m.lost) { toast('ההקלטה הזאת פגה ⌛'); return; }
    if (!m.ok) { toast('ההקלטה עוד יורדת…'); if (m.url) fetchVoice(curChat, m); return; }
    const blob = await DB.get(id); if (!blob) { toast('ההקלטה לא נמצאה'); return; }
    const url = URL.createObjectURL(blob), audio = new Audio(url);
    playing = { id, audio, url, raf: 0 };
    renderMsgs();
    const bars = () => document.querySelectorAll('[data-id="' + id + '"] .wave i');
    const tick = () => {
      if (!playing || playing.id !== id) return;
      const d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (m.dur || 1);
      const p = audio.currentTime / d, bs = bars();
      bs.forEach((b, i) => b.classList.toggle('p', i / bs.length < p));
      const vd = document.querySelector('[data-id="' + id + '"] .vdur'); if (vd) vd.textContent = fmtDur(audio.currentTime);
      playing.raf = requestAnimationFrame(tick);
    };
    audio.onended = () => { stopPlayback(); renderMsgs(); };
    audio.play().then(tick).catch(() => { toast('לא הצלחתי לנגן את ההקלטה'); stopPlayback(); renderMsgs(); });
  }

  /* ---------------- שיחות וידאו (PeerJS) ---------------- */
  let peer = null, peerTries = 0;
  let call = null; // { num, dir:'out'|'in', conn, media, local, state, t0, timer, timeout, facing }
  function initPeer() {
    if (DEMO || !window.Peer || !S.me) return;
    peer = new Peer(PREFIX + S.me.num, { debug: 0 });
    peer.on('open', () => { peerTries = 0; });
    peer.on('connection', conn => {
      conn.on('data', d => onCtrl(conn, d));
      conn.on('close', () => { if (call && call.conn === conn) endCall('closed'); });
    });
    peer.on('call', media => {
      if (call && call.num === media.peer.slice(PREFIX.length) && call.state === 'accepted') {
        call.media = media; media.answer(call.local); hookMedia(media);
      } else media.close();
    });
    peer.on('disconnected', () => { setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2500); });
    peer.on('error', err => {
      if (err.type === 'peer-unavailable') {
        if (call && call.dir === 'out' && call.state === 'ringing') { sendMissed(call.num); logCall(call.num, 'missed', true); endCall('offline'); }
      } else if (err.type === 'unavailable-id') {
        toast('ארקי-צ\'אט פתוח כבר בחלון אחר – שיחות וידאו יעבדו שם', 5000);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        if (peer.destroyed) { peerTries++; setTimeout(initPeer, Math.min(30000, 3000 * peerTries)); }
      } else console.warn('peer', err.type, err);
    });
  }
  function awake(on) { try { if (window.AndroidBridge && AndroidBridge.keepAwake) AndroidBridge.keepAwake(on); } catch (e) { /* */ } }
  function logCall(num, kind, me, dur) { addMsg(num, { id: rid(), me, ts: Date.now(), k: kind, dur: dur || 0 }, false); }

  async function getLocalStream(facing) {
    const tries = [
      { video: { facingMode: facing || 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: { echoCancellation: true, noiseSuppression: true } },
      { video: false, audio: true },
      { video: true, audio: false }
    ];
    for (const c of tries) { try { return await navigator.mediaDevices.getUserMedia(c); } catch (e) { /* next */ } }
    return null;
  }
  function callUI(num, status, incoming) {
    const sc = $('#call'); sc.classList.remove('hidden', 'live'); awake(true);
    setAv($('#callAv'), num);
    $('#callName').textContent = nameOf(num); $('#callStatus').textContent = status;
    $('#ctrlsIncoming').classList.toggle('hidden', !incoming); $('#ctrlsActive').classList.toggle('hidden', !!incoming);
    $('#vRemote').srcObject = null; $('#vLocal').srcObject = null; $('#vLocal').classList.add('hidden');
    ['#btnMute', '#btnCam'].forEach(b => $(b).classList.remove('off'));
  }
  function showLocal(stream) {
    const v = $('#vLocal');
    if (stream && stream.getVideoTracks().length) { v.srcObject = stream; v.classList.remove('hidden'); v.classList.toggle('back', call && call.facing === 'environment'); }
    $('#btnCam').classList.toggle('hidden', !(stream && stream.getVideoTracks().length));
    $('#btnFlip').classList.toggle('hidden', !(stream && stream.getVideoTracks().length) || !('ontouchstart' in window));
  }

  async function startCall(num) {
    if (!num) return;
    if (call) { toast('כבר יש שיחה'); return; }
    if (DEMO) { toast('בהדגמה אין שיחות אמיתיות'); return; }
    if (!peer || peer.disconnected) { toast('מתחברים לשרת השיחות… נסו שוב עוד רגע'); if (!peer || peer.destroyed) initPeer(); else peer.reconnect(); return; }
    call = { num, dir: 'out', state: 'starting', facing: 'user' };
    callUI(num, 'מפעילים מצלמה…');
    const local = await getLocalStream('user');
    if (!call) { if (local) local.getTracks().forEach(t => t.stop()); return; }
    if (!local) { endCall(); toast('צריך לאשר גישה למצלמה או למיקרופון 📷'); return; }
    call.local = local; showLocal(local);
    call.state = 'ringing'; $('#callStatus').textContent = 'מצלצל…'; SFX.ring('out');
    const conn = peer.connect(PREFIX + num, { reliable: true });
    call.conn = conn;
    conn.on('open', () => conn.send({ k: 'ring', f: S.me.num, n: S.me.name, a: S.me.avatar }));
    conn.on('data', d => onCtrl(conn, d));
    conn.on('close', () => { if (call && call.conn === conn) endCall('closed'); });
    call.timeout = setTimeout(() => {
      if (call && call.state === 'ringing') { try { conn.send({ k: 'cancel' }); } catch (e) { /* */ } sendMissed(num); logCall(num, 'missed', true); endCall('noanswer'); }
    }, 40000);
  }

  function onCtrl(conn, d) {
    if (!d || typeof d !== 'object') return;
    const from = conn.peer.slice(PREFIX.length);
    if (d.k === 'ring') {
      if (S.blocked[from]) { conn.send({ k: 'decline' }); setTimeout(() => conn.close(), 500); return; }
      if (call) { conn.send({ k: 'busy' }); setTimeout(() => conn.close(), 500); return; }
      const chat = getChat(from); if (d.n) chat.name = clip(d.n, 20); if (AVATARS.includes(d.a)) chat.avatar = d.a;
      call = { num: from, dir: 'in', conn, state: 'incoming', facing: 'user' };
      callUI(from, 'רוצה לדבר איתך בווידאו! 📹', true);
      SFX.ring('in');
      call.timeout = setTimeout(() => { if (call && call.state === 'incoming') { logCall(from, 'missed', false); endCall('noanswer'); } }, 45000);
      return;
    }
    if (!call || call.conn !== conn) return;
    if (d.k === 'accept' && call.dir === 'out' && call.state === 'ringing') {
      clearTimeout(call.timeout); SFX.stopRing();
      call.state = 'accepted'; $('#callStatus').textContent = 'מתחברים…';
      const media = peer.call(PREFIX + call.num, call.local);
      call.media = media; hookMedia(media);
    } else if (d.k === 'decline') { logCall(call.num, 'missed', true); endCall('declined'); }
    else if (d.k === 'busy') { endCall('busy'); }
    else if (d.k === 'cancel') { logCall(call.num, 'missed', false); endCall('cancelled'); }
    else if (d.k === 'hangup') { endCall('hangup'); }
  }
  function hookMedia(media) {
    media.on('stream', rs => {
      if (!call) return;
      const v = $('#vRemote'); v.srcObject = rs; v.play().catch(() => { });
      if (call.state !== 'live') {
        call.state = 'live'; call.t0 = Date.now(); $('#call').classList.add('live');
        call.timer = setInterval(() => { if (call) $('#callStatus').textContent = '🟢 ' + fmtDur((Date.now() - call.t0) / 1000); }, 500);
      }
    });
    media.on('close', () => { if (call && call.media === media) endCall('hangup'); });
    media.on('error', () => { if (call && call.media === media) endCall('error'); });
  }
  $('#btnAccept').onclick = async () => {
    if (!call || call.state !== 'incoming') return;
    SFX.stopRing(); clearTimeout(call.timeout);
    $('#ctrlsIncoming').classList.add('hidden'); $('#ctrlsActive').classList.remove('hidden');
    $('#callStatus').textContent = 'מפעילים מצלמה…';
    const local = await getLocalStream('user');
    if (!call) { if (local) local.getTracks().forEach(t => t.stop()); return; }
    if (!local) { try { call.conn.send({ k: 'decline' }); } catch (e) { /* */ } endCall(); toast('צריך לאשר גישה למצלמה או למיקרופון 📷'); return; }
    call.local = local; showLocal(local);
    call.state = 'accepted'; $('#callStatus').textContent = 'מתחברים…';
    call.conn.send({ k: 'accept' });
  };
  $('#btnDecline').onclick = () => { if (!call) return; try { call.conn.send({ k: 'decline' }); } catch (e) { /* */ } logCall(call.num, 'missed', false); endCall('declined-me'); };
  $('#btnHang').onclick = () => {
    if (!call) return;
    try { call.conn && call.conn.open && call.conn.send({ k: call.state === 'ringing' ? 'cancel' : 'hangup' }); } catch (e) { /* */ }
    if (call.state === 'ringing') { sendMissed(call.num); logCall(call.num, 'missed', true); }
    endCall('me');
  };
  $('#btnMute').onclick = () => {
    if (!call || !call.local) return;
    const t = call.local.getAudioTracks(); if (!t.length) return;
    t.forEach(x => x.enabled = !x.enabled); $('#btnMute').classList.toggle('off', !t[0].enabled);
  };
  $('#btnCam').onclick = () => {
    if (!call || !call.local) return;
    const t = call.local.getVideoTracks(); if (!t.length) return;
    t.forEach(x => x.enabled = !x.enabled); $('#btnCam').classList.toggle('off', !t[0].enabled);
  };
  $('#btnFlip').onclick = async () => {
    if (!call || !call.local) return;
    const facing = call.facing === 'user' ? 'environment' : 'user';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } });
      const nt = s.getVideoTracks()[0], old = call.local.getVideoTracks()[0];
      if (call.media && call.media.peerConnection) {
        const snd = call.media.peerConnection.getSenders().find(x => x.track && x.track.kind === 'video');
        if (snd) await snd.replaceTrack(nt);
      }
      if (old) { call.local.removeTrack(old); old.stop(); }
      call.local.addTrack(nt); call.facing = facing; showLocal(call.local);
    } catch (e) { toast('אין מצלמה נוספת'); }
  };
  const END_TEXT = { offline: '😴 ' + 'לא מחובר/ת עכשיו. השארנו הודעה על שיחה שלא נענתה', noanswer: 'לא ענו 😕', declined: 'לא יכולים לענות עכשיו', busy: 'בשיחה אחרת כרגע 📞', error: 'השיחה נותקה' };
  function endCall(reason) {
    if (!call) return;
    const c = call; call = null;
    clearTimeout(c.timeout); clearInterval(c.timer); SFX.stopRing();
    if (c.state === 'live' && c.t0) logCall(c.num, 'call', c.dir === 'out', (Date.now() - c.t0) / 1000);
    try { c.media && c.media.close(); } catch (e) { /* */ }
    setTimeout(() => { try { c.conn && c.conn.close(); } catch (e) { /* */ } }, 400);
    if (c.local) c.local.getTracks().forEach(t => t.stop());
    $('#vRemote').srcObject = null; $('#vLocal').srcObject = null;
    $('#call').classList.add('hidden'); $('#call').classList.remove('live'); awake(false);
    if (reason !== 'declined-me' && reason !== 'cancelled') SFX.hang();
    if (END_TEXT[reason]) toast(nameOf(c.num) + ': ' + END_TEXT[reason], 3500);
    if (curScreen === 'chat' && curChat === c.num) renderMsgs(true);
  }

  /* ---------------- הגדרות: תמונה, שם, דמות ---------------- */
  function refreshAll(n) {
    if (curScreen === 'home') { renderMe(); renderList(); }
    if (curScreen === 'chat' && (!n || curChat === n)) { renderChatHead(); renderMsgs(); }
  }
  let draft = null; // { name, avatar, pic }
  function openSettings() {
    draft = { name: S.me.name, avatar: S.me.avatar, pic: S.me.pic || '' };
    $('#inSetName').value = draft.name; $('#setNum').textContent = S.me.num; $('#setErr').textContent = '';
    renderSetDraft(); $('#setModal').classList.remove('hidden');
  }
  function closeSettings() { $('#setModal').classList.add('hidden'); draft = null; }
  function renderSetDraft() {
    const av = $('#setAv');
    av.innerHTML = draft.pic ? '<img alt="" src="' + draft.pic + '">' : esc(draft.avatar);
    av.style.background = colorOf(S.me.num);
    $('#btnDelPic').classList.toggle('hidden', !draft.pic);
    const box = $('#setAvatarPick'); box.innerHTML = '';
    AVATARS.forEach(a => {
      const b = document.createElement('button'); b.textContent = a; b.className = a === draft.avatar && !draft.pic ? 'on' : '';
      b.onclick = () => { draft.avatar = a; draft.pic = ''; SFX.tick(); renderSetDraft(); };
      box.appendChild(b);
    });
  }
  // תמונה מהמכשיר -> ריבוע קטן (96x96, JPEG) שנכנס בהודעה אחת
  function loadPicture(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const s = Math.min(img.naturalWidth, img.naturalHeight); if (!s) return rej(new Error('empty'));
        const cv = document.createElement('canvas'); cv.width = cv.height = 96;
        const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 96, 96);
        let q = 0.85, d = cv.toDataURL('image/jpeg', q);
        while (d.length > 3200 && q > 0.3) { q -= 0.08; d = cv.toDataURL('image/jpeg', q); }
        if (d.length > 3200) { cv.width = cv.height = 72; cv.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 72, 72); d = cv.toDataURL('image/jpeg', 0.5); }
        res(d);
      };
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
    const f = $('#inPic').files[0]; if (!f || !draft) return;
    try { draft.pic = await loadPicture(f); SFX.win(); renderSetDraft(); }
    catch (e) { $('#setErr').textContent = 'לא הצלחתי לפתוח את התמונה הזאת 😕'; }
  };
  $('#btnDelPic').onclick = () => { draft.pic = ''; SFX.pop(); renderSetDraft(); };
  $('#btnSetSave').onclick = () => {
    const name = $('#inSetName').value.trim();
    if (!name) { $('#setErr').textContent = 'כתבו שם 🙂'; $('#inSetName').focus(); return; }
    const changedPic = (draft.pic || '') !== (S.me.pic || '');
    S.me.name = clip(name, 20); S.me.avatar = draft.avatar; S.me.pic = draft.pic || '';
    if (changedPic) S.me.pv = S.me.pic ? Date.now().toString(36) : '';
    saveNow(); closeSettings(); renderMe(); SFX.win(); toast('💾 נשמר! החברים שלך יראו את השינוי');
    broadcastProfile();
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
    },
    state: () => S
  };

  /* ---------------- הדגמה (צילומי מסך לאתר) ---------------- */
  function seedDemo() {
    const now = Date.now(), m = 60000;
    S = blank();
    S.me = { num: '427', name: 'נועה', avatar: '🦊' };
    S.contacts = { '315': { name: 'מאיה' }, '862': { name: 'יואב' }, '540': { name: 'סבא' }, '193': { name: 'אורי' } };
    const mk = (num, av, msgs, unread) => { S.chats[num] = { name: S.contacts[num] ? S.contacts[num].name : 'דני', avatar: av, unread: unread || 0, msgs, last: msgs[msgs.length - 1].ts }; };
    mk('315', '🦄', [
      { id: 'd1', me: false, ts: now - 50 * m, k: 'text', text: 'היי נועה! מה קורה? 😄' },
      { id: 'd2', me: true, ts: now - 48 * m, k: 'text', text: 'היי מאיה! סיימתי שיעורי בית 🎉', st: 'sent' },
      { id: 'd3', me: false, ts: now - 46 * m, k: 'voice', dur: 12, ok: true },
      { id: 'd4', me: true, ts: now - 40 * m, k: 'call', dur: 263 },
      { id: 'd5', me: true, ts: now - 12 * m, k: 'voice', dur: 7, ok: true, st: 'sent' },
      { id: 'd6', me: false, ts: now - 3 * m, k: 'text', text: 'נפגשים מחר בפארק? 🌳⚽' }
    ], 1);
    mk('862', '🐯', [{ id: 'e1', me: false, ts: now - 90 * m, k: 'text', text: 'ראית את המשחק החדש באתר?' }, { id: 'e2', me: true, ts: now - 80 * m, k: 'text', text: 'כן! הוא מטורף 🐉', st: 'sent' },
      { id: 'e3', me: true, ts: now - 6 * m, k: 'text', text: 'תשלחו את זה ל-10 חברים או שיקרה משהו רע!!!', st: 'spam', why: 'נראה כמו פרסומת או הודעת שרשרת' },
      { id: 'e4', me: true, ts: now - 1 * m, k: 'text', text: 'בא לך לשחק אחרי בית הספר? ⚽', st: 'checking' }]);
    mk('540', '🦉', [{ id: 'f1', me: false, ts: now - 26 * 60 * m, k: 'voice', dur: 21, ok: true }], 0);
    mk('193', '🐸', [{ id: 'g1', me: false, ts: now - 30 * 60 * m, k: 'missed' }], 0);
    S.chats['708'] = { name: 'דני', avatar: '🐲', unread: 2, msgs: [{ id: 'h1', me: false, ts: now - 20 * m, k: 'text', text: 'היי, קיבלתי את המספר שלך מאורי!' }], last: now - 20 * m };
  }
  function demoScreen(sc) {
    if (sc === 'setup') {
      S.me = null; show('setup'); const bs = $('#slot').querySelectorAll('b'); '427'.split('').forEach((c, i) => bs[i].textContent = c);
      $('#slot').classList.remove('hidden'); $('#slot').classList.add('done'); $('#setupMsg').textContent = '🎉 זה המספר שלך! זכרו אותו ותנו אותו לחברים';
      $('#btnClaim').classList.add('hidden'); $('#profileForm').classList.remove('hidden'); pickedAvatar = '🦊'; renderAvatarPick(); $('#inName').value = 'נועה'; return;
    }
    show('home'); renderMe(); esOk.demo = true; setNet(); renderList();
    if (sc === 'contacts') document.querySelector('.tab[data-tab=contacts]').click();
    if (sc === 'add') { openAdd(); dial = '86'; renderDial(); $('#inContactName').value = 'יואב'; }
    if (sc === 'chat') openChat('315');
    if (sc === 'spam') openChat('862');
    if (sc === 'settings') openSettings();
    if (sc === 'call' || sc === 'incoming') {
      openChat('315'); call = { num: '315', dir: 'in', state: 'x' };
      callUI('315', sc === 'incoming' ? 'רוצה לדבר איתך בווידאו! 📹' : '🟢 2:14', sc === 'incoming');
      if (sc === 'call') {
        $('#call').classList.add('live');
        const cv = document.createElement('canvas'); cv.width = 480; cv.height = 640; const g = cv.getContext('2d');
        const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, '#7ec8ff'); gr.addColorStop(1, '#ffd9a8'); g.fillStyle = gr; g.fillRect(0, 0, 480, 640);
        g.font = '300px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🦄', 240, 330);
        $('#vRemote').poster = cv.toDataURL();
        const cl = document.createElement('canvas'); cl.width = 240; cl.height = 320; const h = cl.getContext('2d');
        h.fillStyle = '#ffb36b'; h.fillRect(0, 0, 240, 320); h.font = '150px serif'; h.textAlign = 'center'; h.textBaseline = 'middle'; h.fillText('🦊', 120, 170);
        $('#vLocal').poster = cl.toDataURL(); $('#vLocal').classList.remove('hidden');
      }
    }
  }

  /* ---------------- התחלה ---------------- */
  function startApp() {
    show('home'); renderMe(); renderList(); updateTitle(); setNet(false);
    listen(); initPeer();
    // הקלטות שלא ירדו עדיין
    Object.entries(S.chats).forEach(([n, c]) => c.msgs.forEach(m => { if (m.k === 'voice' && !m.me && !m.ok && !m.lost && m.url) fetchVoice(n, m); if (m.st === 'sending' || m.st === 'checking') m.st = 'fail'; }));
  }
  /* עדכון אוטומטי: הדפדפן שומר את הדף בזיכרון, אז בודקים בשרת אם יש גרסה חדשה וטוענים אותה */
  const APP_V = +(([...document.scripts].map(s => s.src).find(s => /app\.js\?v=\d+/.test(s)) || '').match(/v=(\d+)/) || [0, 0])[1];
  async function checkUpdate() {
    if (DEMO || LOCAL || location.protocol !== 'https:' || location.hostname.endsWith('.local')) return;
    try {
      const html = await (await fetch(location.pathname, { cache: 'reload' })).text();
      const v = +((html.match(/app\.js\?v=(\d+)/) || [0, 0])[1]);
      if (v > APP_V && sessionStorage.getItem('ac-upd') !== String(v)) {
        sessionStorage.setItem('ac-upd', String(v));
        saveNow(); location.reload();
      }
    } catch (e) { /* בלי אינטרנט - ננסה בפעם הבאה */ }
  }
  checkUpdate();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !call) checkUpdate(); });
  window.addEventListener('beforeunload', saveNow);
  window.addEventListener('pagehide', saveNow);

  if (DEMO) { seedDemo(); demoScreen(Q.get('screen') || 'home'); }
  else if (S.me) startApp();
  else show('setup');
})();
