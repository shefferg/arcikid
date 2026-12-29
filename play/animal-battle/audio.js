/* צלילים ומוזיקה: הכול נוצר כאן, בלי קבצים */
(function () {
  'use strict';
  var AB = window.AB, C = null, master, musicBus, noiseBuf, timer = null, next = 0, step = 0, map = null;
  var A = AB.audio = { started: false };

  A.unlock = function () {
    if (!C) {
      var K = window.AudioContext || window.webkitAudioContext; if (!K) return;
      try { C = new K(); } catch (e) { return; }
      master = C.createGain(); master.gain.value = AB.save.muted ? 0 : 0.6;
      var comp = C.createDynamicsCompressor(); master.connect(comp); comp.connect(C.destination);
      musicBus = C.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
      noiseBuf = C.createBuffer(1, C.sampleRate, C.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.started = true;
    }
    if (C.state === 'suspended' && !document.hidden) C.resume().catch(function () {});
  };
  A.sleep = function () { if (C && C.state === 'running') C.suspend().catch(function () {}); };
  A.setMuted = function (m) { if (C) master.gain.setTargetAtTime(m ? 0 : 0.6, C.currentTime, 0.02); };

  function tone(type, f0, f1, len, vol, at, bus) {
    var t = at || C.currentTime, o = C.createOscillator(), g = C.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(bus || master); o.start(t); o.stop(t + len + 0.02);
  }
  function noise(f0, f1, len, vol, at, bus, type) {
    var t = at || C.currentTime, s = C.createBufferSource(), g = C.createGain(), f = C.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; f.type = type || 'bandpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(bus || master); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }
  var S = {
    click: function () { tone('triangle', 620, 880, 0.08, 0.2); },
    swing: function () { noise(900, 2600, 0.13, 0.22); },
    hit: function () { tone('square', 190, 60, 0.14, 0.24); noise(1600, 300, 0.1, 0.35); },
    big: function () { tone('sawtooth', 160, 38, 0.32, 0.36); noise(900, 120, 0.28, 0.5); },
    block: function () { tone('triangle', 900, 620, 0.16, 0.26); tone('sine', 1500, 1300, 0.1, 0.12); },
    break: function () { noise(4000, 700, 0.35, 0.35); tone('square', 420, 110, 0.3, 0.15); },
    jump: function () { tone('sine', 260, 560, 0.16, 0.2); },
    land: function () { tone('sine', 120, 55, 0.1, 0.25); },
    charge: function () { tone('sawtooth', 160, 760, 0.38, 0.16); },
    phoenix: function () { noise(500, 3000, 0.7, 0.3); [0, 4, 7, 12].forEach(function (n, i) { tone('triangle', 523 * Math.pow(2, n / 12), 523 * Math.pow(2, n / 12), 0.4, 0.16, C.currentTime + i * 0.08); }); },
    fox: function () { noise(5000, 1200, 0.9, 0.35); tone('sine', 1800, 900, 0.6, 0.12); },
    lion: function () { tone('sawtooth', 150, 75, 0.8, 0.38); tone('sawtooth', 157, 70, 0.8, 0.25); noise(500, 250, 0.7, 0.35); },
    dragon: function () { noise(300, 1500, 0.8, 0.6, 0, null, 'lowpass'); tone('sawtooth', 90, 50, 0.7, 0.25); },
    trex: function () { tone('sawtooth', 110, 40, 0.5, 0.42); noise(2500, 200, 0.25, 0.5); },
    win: function () { [0, 4, 7, 12, 16, 19].forEach(function (n, i) { tone('triangle', 392 * Math.pow(2, n / 12), 392 * Math.pow(2, n / 12), 0.35, 0.24, C.currentTime + i * 0.11); }); },
    lose: function () { [7, 3, 0].forEach(function (n, i) { tone('triangle', 262 * Math.pow(2, n / 12), 262 * Math.pow(2, n / 12), 0.4, 0.2, C.currentTime + i * 0.2); }); },
    go: function () { tone('square', 440, 440, 0.12, 0.14); tone('square', 660, 660, 0.3, 0.14, C.currentTime + 0.13); }
  };
  A.play = function (n) { if (C && !AB.save.muted && C.state === 'running' && S[n]) S[n](); };

  // A short loop: 4 bars of 8, chords from the map's root note, drums and an arpeggio.
  var CH = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], ARP = [0, 2, 1, 2, 0, 1, 2, 1];
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function sched() {
    if (!C || C.state !== 'running') return;
    if (next < C.currentTime) next = C.currentTime + 0.05;
    while (next < C.currentTime + 0.3) {
      var s = step % 32, bar = CH[s >> 3], k = s % 8, root = AB.MAPS[map].root, sl = 60 / 132 / 2;
      if (k % 4 === 0) tone('sine', 130, 42, 0.16, 0.8, next, musicBus);
      if (k % 4 === 2) noise(1800, 900, 0.1, 0.35, next, musicBus);
      if (k % 2 === 1) noise(7000, 6000, 0.03, 0.14, next, musicBus);
      if (k !== 3 && k !== 6) tone('sawtooth', hz(root + bar[0] - 12), hz(root + bar[0] - 12), sl * 0.9, 0.3, next, musicBus);
      tone('triangle', hz(root + 12 + bar[ARP[(k + (step >> 5)) % 8]] + (k === 7 ? 12 : 0)), hz(root + 12 + bar[ARP[(k + (step >> 5)) % 8]]), sl * 1.3, 0.28, next, musicBus);
      next += sl; step++;
    }
  }
  A.music = function (m) {
    if (timer) { clearInterval(timer); timer = null; }
    if (!m) return;
    if (m !== map) step = 0;
    map = m; next = 0; timer = setInterval(sched, 90);
  };
  A.state = function () { return { ctx: C ? C.state : 'none', music: !!timer, gain: C ? master.gain.value : null }; };
})();
