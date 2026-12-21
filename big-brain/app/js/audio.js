// מוח גדול - sound effects, music loops and speech (browser TTS or the Android app's TTS).
"use strict";
window.BB = window.BB || {};

BB.audio = (function () {
  const NAMES = ["click", "correct", "wrong", "star", "coin", "levelup", "win", "timeup", "tick", "whoosh",
    "boing", "fart", "laugh", "unlock", "move", "capture", "music_home", "music_game"];
  let ctx = null, master, sfxBus, musicBus;
  const buffers = {};
  let musicSrc = null, musicName = null, wantMusic = null;
  let loading = null;

  function settings() { return BB.state ? BB.state.settings : { sound: true, music: true, voice: true }; }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    loading = Promise.all(NAMES.map((n) =>
      fetch("sfx/" + n + ".mp3").then((r) => r.arrayBuffer())
        .then((a) => new Promise((ok, bad) => ctx.decodeAudioData(a, ok, bad)))
        .then((b) => { buffers[n] = b; if (n === wantMusic) music(n); })
        .catch(() => {})));
  }

  // must be called from a user gesture at least once (mobile autoplay rules)
  function unlock() {
    init();
    if (ctx && ctx.state === "suspended") ctx.resume();
  }

  function play(name, opts) {
    opts = opts || {};
    if (!settings().sound || !ctx || !buffers[name]) return;
    const s = ctx.createBufferSource();
    s.buffer = buffers[name];
    s.playbackRate.value = (opts.rate || 1) * (1 + (opts.jitter ? (Math.random() - 0.5) * opts.jitter : 0));
    const g = ctx.createGain(); g.gain.value = opts.vol == null ? 1 : opts.vol;
    s.connect(g); g.connect(sfxBus);
    s.start();
  }

  function music(name) {
    wantMusic = name;
    if (!ctx) return;
    if (!settings().music) name = null;
    if (musicName === name && musicSrc) return;
    const now = ctx.currentTime;
    if (musicSrc) {
      const old = musicSrc, og = old._g;
      og.gain.setTargetAtTime(0, now, 0.25);
      setTimeout(() => { try { old.stop(); } catch (e) { /* ignore */ } }, 1500);
      musicSrc = null; musicName = null;
    }
    if (!name || !buffers[name]) return;
    const s = ctx.createBufferSource();
    s.buffer = buffers[name]; s.loop = true;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, now, 0.4);
    s.connect(g); g.connect(musicBus); s._g = g;
    s.start();
    musicSrc = s; musicName = name;
  }

  function refreshMusic() { music(wantMusic); }

  // ------------------------------------------------------------ speech
  let voices = [];
  function loadVoices() { if (window.speechSynthesis) voices = speechSynthesis.getVoices() || []; }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

  function pickVoice(lang) {
    const l = lang.toLowerCase();
    const pref = voices.filter((v) => v.lang && v.lang.toLowerCase().replace("_", "-").startsWith(l.slice(0, 2)) ||
      (l.startsWith("he") && v.lang && v.lang.toLowerCase().startsWith("iw")));
    return pref.find((v) => /google|natural|online/i.test(v.name)) || pref[0] || null;
  }

  function canSpeak(lang) {
    if (window.AndroidBridge && AndroidBridge.speak) return true;
    if (!window.speechSynthesis) return false;
    return !!pickVoice(lang);
  }

  function say(text, lang, opts) {
    opts = opts || {};
    lang = lang || "he-IL";
    if (!opts.force && !settings().voice) return;
    const clean = String(text).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\{[a-z]\}/g, "");
    if (window.AndroidBridge && AndroidBridge.speak) {
      try { AndroidBridge.speak(clean, lang, opts.rate || 1); } catch (e) { /* ignore */ }
      return;
    }
    if (!window.speechSynthesis) return;
    const v = pickVoice(lang);
    if (!v && lang.startsWith("he")) return; // no Hebrew voice: stay quiet rather than mispronounce
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang; if (v) u.voice = v;
    u.rate = opts.rate || (lang.startsWith("en") ? 0.85 : 1.02);
    u.pitch = opts.pitch || 1.1;
    speechSynthesis.speak(u);
  }

  function hush() {
    if (window.AndroidBridge && AndroidBridge.stopSpeak) { try { AndroidBridge.stopSpeak(); } catch (e) { /* */ } }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  function suspend() { hush(); if (ctx && ctx.state === "running") ctx.suspend(); }
  function resume() { if (ctx && ctx.state === "suspended") ctx.resume(); }

  return { unlock, play, music, refreshMusic, say, hush, suspend, resume, canSpeak, ready: () => loading };
})();
