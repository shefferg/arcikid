/* ארקי-צ'אט: זהות, מספר והצפנה. בלי מסך ובלי רשת.
 * הזהות היא זוג מפתחות ECDH P-256. המפתח הפרטי לא ניתן לייצוא ונשמר רק ב-IndexedDB של המכשיר.
 * המספר (20 ספרות) נגזר מהמפתח הציבורי, ולכן מי שמציג מפתח אחר לא יכול לקבל את אותו מספר.
 * מספר הוא תמיד מחרוזת (20 ספרות לא נכנסות ל-Number). */
const ACX = (() => {
  'use strict';
  const sub = globalThis.crypto && crypto.subtle;
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
  const EC = { name: 'ECDH', namedCurve: 'P-256' };
  const RE_PUB = /^[A-Za-z0-9_-]{87}$/, RE_NUM = /^\d{20}$/;

  /* --- קידודים --- */
  const hex = u8 => Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
  function b64(u8) {
    let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64(s) {
    if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('b64');
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const u8 = Uint8Array.from(bin, c => c.charCodeAt(0));
    if (b64(u8) !== s) throw new Error('b64');   // רק הכתיבה היחידה הנכונה
    return u8;
  }
  const rand = n => crypto.getRandomValues(new Uint8Array(n));
  const randHex = n => hex(rand(n));
  const sha = async s => new Uint8Array(await sub.digest('SHA-256', enc.encode(s)));

  /* --- מספר --- */
  function luhn(d19) { // ספרת ביקורת: תופסת טעות הקלדה
    let sum = 0;
    for (let i = 0; i < d19.length; i++) {
      let d = d19.charCodeAt(d19.length - 1 - i) - 48;
      if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
    }
    return String((10 - sum % 10) % 10);
  }
  const validNum = s => typeof s === 'string' && RE_NUM.test(s) && luhn(s.slice(0, 19)) === s[19];
  async function numberOf(pubRaw) {
    const k = await sub.importKey('raw', pubRaw, 'PBKDF2', false, ['deriveBits']);
    const bits = await sub.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('arcichat-num-v2'), iterations: 200000 }, k, 128);
    const d = (BigInt('0x' + hex(new Uint8Array(bits))) % (10n ** 19n)).toString().padStart(19, '0');
    return d + luhn(d);
  }

  /* --- מפתחות --- */
  async function importPub(s) { // זורק אם זה לא מפתח תקין
    if (typeof s !== 'string' || !RE_PUB.test(s)) throw new Error('pub');
    const raw = unb64(s);
    if (raw.length !== 65 || raw[0] !== 4) throw new Error('pub');
    return { raw, key: await sub.importKey('raw', raw, EC, true, []) };   // הדפדפן בודק שהנקודה על העקום
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function loadIdentity(slot) {
    const o = indexedDB.open('arcichat-keys-v2' + (slot ? '-' + slot : ''), 1);
    o.onupgradeneeded = () => o.result.createObjectStore('id');
    const db = await req(o);
    try {
      let rec = await req(db.transaction('id').objectStore('id').get('me')), fresh = false;
      if (!rec) {
        const kp = await sub.generateKey(EC, false, ['deriveBits']);   // הפרטי: extractable=false
        rec = { priv: kp.privateKey, pub: b64(new Uint8Array(await sub.exportKey('raw', kp.publicKey))) };
        await new Promise((res, rej) => {
          const t = db.transaction('id', 'readwrite'); t.objectStore('id').put(rec, 'me');
          t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error);
        });
        fresh = true;
      }
      const p = await importPub(rec.pub);
      return { priv: rec.priv, pub: rec.pub, num: await numberOf(p.raw), fresh };
    } finally { db.close(); }
  }

  /* --- כתובות ותגים --- */
  const inboxTopic = async (prefix, num) => prefix + hex((await sha('ac2-topic|' + num)).subarray(0, 16));
  const helloTag = async (from, to) => hex((await sha('ac2-hello|' + from + '|' + to)).subarray(0, 16));

  /* --- זוג חברים: מפתח ותג נפרדים לכל כיוון --- */
  async function pair(me, num, pubStr) {
    const p = await importPub(pubStr);
    const secret = await sub.deriveBits({ name: 'ECDH', public: p.key }, me.priv, 256);
    const base = await sub.importKey('raw', secret, 'HKDF', false, ['deriveBits', 'deriveKey']);
    const hk = info => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('arcichat-v2'), info: enc.encode(info) });
    const aes = (a, b, use) => sub.deriveKey(hk('ac2-msg|' + a + '|' + b), base, { name: 'AES-GCM', length: 256 }, false, [use]);
    const tag = async (a, b) => hex(new Uint8Array(await sub.deriveBits(hk('ac2-tag|' + a + '|' + b), base, 64)));
    return {
      num, kOut: await aes(me.num, num, 'encrypt'), kIn: await aes(num, me.num, 'decrypt'),
      tagOut: await tag(me.num, num), tagIn: await tag(num, me.num),
      aadOut: enc.encode('ac2|' + me.num + '|' + num), aadIn: enc.encode('ac2|' + num + '|' + me.num)
    };
  }
  async function seal(p, obj) {
    const iv = rand(12);
    const c = await sub.encrypt({ name: 'AES-GCM', iv, additionalData: p.aadOut }, p.kOut, enc.encode(JSON.stringify(obj)));
    return { v: 2, t: p.tagOut, i: b64(iv), c: b64(new Uint8Array(c)) };
  }
  async function open(p, env) { // null אם לא מהחבר הזה או אם שינו משהו בדרך
    try {
      const iv = unb64(env.i); if (iv.length !== 12) return null;
      const d = await sub.decrypt({ name: 'AES-GCM', iv, additionalData: p.aadIn }, p.kIn, unb64(env.c));
      return JSON.parse(dec.decode(d));
    } catch (e) { return null; }
  }

  /* --- קבצים: מפתח חדש לכל קובץ, והוא נשלח רק בתוך המעטפה --- */
  const fileAad = enc.encode('ac2-file');
  async function sealBlob(bytes) {
    const raw = rand(32), iv = rand(12);
    const k = await sub.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
    const c = new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv, additionalData: fileAad }, k, bytes));
    const data = new Uint8Array(12 + c.length); data.set(iv); data.set(c, 12);
    return { key: b64(raw), data };
  }
  async function openBlob(key, data) {
    const raw = unb64(key); if (raw.length !== 32 || data.length < 28) throw new Error('blob');
    const k = await sub.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    return new Uint8Array(await sub.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: fileAad }, k, data.subarray(12)));
  }

  return Object.freeze({ available: !!sub, loadIdentity, numberOf, luhn, validNum, importPub, inboxTopic, helloTag, pair, seal, open, sealBlob, openBlob, randHex, b64, unb64, utf8: s => enc.encode(s), text: u8 => dec.decode(u8) });
})();
