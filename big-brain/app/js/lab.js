// מוח גדול - the lab: lessons for physics, robotics and electronics.
// Each lesson is a list of steps (like the chess lessons): info (with a live demo), ask (first option is right),
// and interactive simulations: circuit, robot, push, ramp, balance, launch, float, coaster, wave, drive, arm.
"use strict";
window.BB = window.BB || {};

BB.lab = (function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const T = (s) => BB.app.gtext(s);
  const esc = (s) => BB.play.esc(s);
  const LAB = ["physics", "robotics", "electronics"];
  const V = { token: 0, subj: "", n: 1, i: 0, miss: 0, tries: 0, done: false, steps: null, raf: 0 };

  // ------------------------------------------------------------ helpers
  function later(ms, fn) { const t = V.token; setTimeout(() => { if (t === V.token) fn(); }, ms); }
  function anim(fn) { // rAF loop that dies when the step changes; fn(dt, t) returns false to stop
    const tok = V.token; let last = performance.now(), t0 = last;
    function f(now) {
      if (tok !== V.token) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; // a stale first frame must not run time backwards
      if (fn(dt, (now - t0) / 1000) === false) return;
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }
  function canvas(stage, h) {
    const W = 360, H = h || 230;
    const cv = document.createElement("canvas");
    cv.width = W * 2; cv.height = H * 2; cv.className = "lab-cv"; cv.style.aspectRatio = W + " / " + H;
    stage.appendChild(cv);
    const c = cv.getContext("2d"); c.scale(2, 2);
    c.W = W; c.H = H; c.cv = cv;
    return c;
  }
  function canvasPoint(c, e) {
    const r = c.cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * c.W, y: (e.clientY - r.top) / r.height * c.H };
  }
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  function sky(c, top, bot) {
    const g = c.createLinearGradient(0, 0, 0, c.H); g.addColorStop(0, top || "#7fd3ff"); g.addColorStop(1, bot || "#dff5ff");
    c.fillStyle = g; c.fillRect(0, 0, c.W, c.H);
  }
  function ground(c, y, col1, col2) {
    const g = c.createLinearGradient(0, y, 0, c.H); g.addColorStop(0, col1 || "#6fd36b"); g.addColorStop(1, col2 || "#2f9a4a");
    c.fillStyle = g; c.fillRect(0, y, c.W, c.H - y);
  }
  function arrow(c, x1, y1, x2, y2, col, w) {
    const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) return;
    c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w || 5; c.lineCap = "round";
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * 8, y2 - Math.sin(a) * 8); c.stroke();
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - Math.cos(a - 0.5) * 14, y2 - Math.sin(a - 0.5) * 14);
    c.lineTo(x2 - Math.cos(a + 0.5) * 14, y2 - Math.sin(a + 0.5) * 14); c.closePath(); c.fill(); c.restore();
  }
  function label(c, txt, x, y, col, size, align) {
    c.save(); c.font = `800 ${size || 13}px Rubik, "Segoe UI", Arial, sans-serif`; c.textAlign = align || "center"; c.textBaseline = "middle";
    const dark = !["#fff", "#ffd84d"].includes(col || "#fff"); c.lineJoin = "round"; c.lineWidth = 3; c.strokeStyle = dark ? "rgba(255,255,255,.75)" : "rgba(0,0,0,.35)"; c.strokeText(txt, x, y); c.fillStyle = col || "#fff"; c.fillText(txt, x, y); c.restore();
  }
  function emoji(c, e, x, y, size) { c.save(); c.fillStyle = "#000"; c.font = `${size}px "Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(e, x, y); c.restore(); }
  function slider(id, lab, min, max, stepv, val, unit) {
    return `<label class="lab-sl"><span>${lab}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${stepv}" value="${val}"><b id="${id}-v" dir="auto">${val}${unit || ""}</b></label>`;
  }
  function bindSlider(id, unit, fn) {
    const el = $("#" + id), out = $("#" + id + "-v");
    el.addEventListener("input", () => { out.textContent = el.value + (unit || ""); BB.audio.play("tick", { rate: 1.6, jitter: 0.1 }); if (fn) fn(+el.value); });
    return () => +el.value;
  }
  // a tiny synth for the sound & buzzer steps
  let actx = null;
  function tone(freq, dur, vol, type) {
    if (!BB.state.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.15, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.3));
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + (dur || 0.3) + 0.05);
    } catch (e) { /* no audio */ }
  }

  // ------------------------------------------------------------ the robot (svg)
  function robotSvg(col) {
    col = col || "#38c6ff";
    return `<svg viewBox="0 0 100 100" class="bot-svg"><defs><linearGradient id="botg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${col}"/></linearGradient></defs>
      <line x1="50" y1="16" x2="50" y2="4" stroke="#444" stroke-width="4"/><circle cx="50" cy="5" r="5" fill="#ff4f81"/>
      <rect x="18" y="16" width="64" height="50" rx="16" fill="url(#botg)" stroke="#1d4f8f" stroke-width="4"/>
      <rect x="27" y="27" width="46" height="24" rx="10" fill="#1d1d4a"/>
      <circle cx="40" cy="39" r="6" fill="#5ff2ff"/><circle cx="60" cy="39" r="6" fill="#5ff2ff"/>
      <path d="M42 58 Q50 63 58 58" stroke="#1d4f8f" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="24" y="66" width="52" height="18" rx="6" fill="${col}" stroke="#1d4f8f" stroke-width="4"/>
      <circle cx="30" cy="88" r="9" fill="#333" stroke="#111" stroke-width="3"/><circle cx="70" cy="88" r="9" fill="#333" stroke="#111" stroke-width="3"/></svg>`;
  }
  function drawBot(c, x, y, ang, s) { // top-down two-wheel robot on canvas, ang = heading (radians)
    s = s || 1; c.save(); c.translate(x, y); c.rotate(ang + Math.PI / 2); c.scale(s, s);
    c.fillStyle = "#222"; rrect(c, -19, -12, 7, 22, 3); c.fill(); rrect(c, 12, -12, 7, 22, 3); c.fill();
    const g = c.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, "#9ff0ff"); g.addColorStop(1, "#1f8fe0");
    c.fillStyle = g; c.strokeStyle = "#134a8a"; c.lineWidth = 2.5; rrect(c, -13, -16, 26, 30, 9); c.fill(); c.stroke();
    c.fillStyle = "#1d1d4a"; rrect(c, -9, -12, 18, 9, 4); c.fill();
    c.fillStyle = "#5ff2ff"; c.beginPath(); c.arc(-4, -7.5, 2.4, 0, 7); c.arc(4, -7.5, 2.4, 0, 7); c.fill();
    c.fillStyle = "#ffd84d"; c.beginPath(); c.moveTo(0, -22); c.lineTo(-5, -16); c.lineTo(5, -16); c.fill();
    c.restore();
  }

  // ================================================================ demos (living pictures for info steps)
  const DEMOS = {
    push(c) { // a kid pushes a box: force arrow, box moves; stronger push -> faster
      anim((dt, t) => {
        sky(c); ground(c, 170, "#c9a27a", "#8d6a48");
        const ph = t % 4, push = ph < 2.4, x = 70 + (ph < 2.4 ? ph * ph * 18 : 2.4 * 2.4 * 18);
        emoji(c, "🧒", x - 38, 146, 40);
        c.fillStyle = "#e89a3c"; c.strokeStyle = "#8a4d10"; c.lineWidth = 3; rrect(c, x - 10, 120, 56, 50, 6); c.fill(); c.stroke();
        c.strokeStyle = "#b86a1c"; c.beginPath(); c.moveTo(x - 10, 120); c.lineTo(x + 46, 170); c.moveTo(x + 46, 120); c.lineTo(x - 10, 170); c.stroke();
        if (push) { arrow(c, x + 52, 100, x + 52 + 40 + Math.sin(t * 10) * 3, 100, "#ff3b6b", 6); label(c, "כוח!", x + 80, 84, "#ff3b6b", 15); }
        label(c, "דחיפה = כוח שמזיז דברים", 180, 24, "#24124a", 15);
      });
    },
    pull(c) { // magnet pulls a paperclip / tug of war
      anim((dt, t) => {
        sky(c, "#ffe6f4", "#fff"); ground(c, 180, "#9ad88f", "#4aa85a");
        const k = Math.sin(t * 1.6) * 30;
        c.strokeStyle = "#a0662a"; c.lineWidth = 5; c.beginPath(); c.moveTo(70 + k, 150); c.lineTo(290 + k, 150); c.stroke();
        emoji(c, "🧒", 50 + k, 160, 42); emoji(c, "👧", 310 + k, 160, 42);
        c.fillStyle = "#ff3b6b"; c.fillRect(176 + k, 140, 8, 20);
        arrow(c, 120 + k, 118, 70 + k, 118, "#3a7bd5", 6); arrow(c, 240 + k, 118, 290 + k, 118, "#ff5e3a", 6);
        label(c, "משיכה", 95 + k, 100, "#3a7bd5", 14); label(c, "משיכה", 265 + k, 100, "#ff5e3a", 14);
        label(c, "החזק יותר מושך את החבל אליו", 180, 24, "#24124a", 15);
      });
    },
    drop(c) { // ball and feather: air vs vacuum
      anim((dt, t) => {
        c.fillStyle = "#eaf6ff"; c.fillRect(0, 0, c.W, c.H);
        const ph = t % 3.2, drawTube = (x, title, vac) => {
          c.fillStyle = vac ? "#1d1d4a" : "#bfe8ff"; rrect(c, x, 36, 120, 180, 16); c.fill();
          label(c, title, x + 60, 22, "#24124a", 14);
          const yb = Math.min(196, 56 + 0.5 * 160 * ph * ph), yf = vac ? yb : Math.min(196, 56 + 26 * ph + Math.sin(ph * 5) * 4);
          emoji(c, "⚽", x + 35, yb, 28); emoji(c, "🪶", x + 85 + (vac ? 0 : Math.sin(ph * 4) * 8), yf, 28);
        };
        drawTube(30, "עם אוויר", false); drawTube(210, "בלי אוויר (ואקום)", true);
      });
    },
    orbit(c) { // the moon circles the earth, gravity keeps it
      const stars = [...Array(40)].map(() => [Math.random() * 360, Math.random() * 230, Math.random() * 1.6]);
      anim((dt, t) => {
        c.fillStyle = "#0c0630"; c.fillRect(0, 0, c.W, c.H);
        c.fillStyle = "#fff"; stars.forEach((s) => { c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + s[0])); c.fillRect(s[0], s[1], s[2], s[2]); }); c.globalAlpha = 1;
        const cx = 180, cy = 118, a = t * 0.9, mx = cx + Math.cos(a) * 120, my = cy + Math.sin(a) * 70;
        c.strokeStyle = "rgba(255,255,255,.25)"; c.setLineDash([4, 6]); c.beginPath(); c.ellipse(cx, cy, 120, 70, 0, 0, 7); c.stroke(); c.setLineDash([]);
        emoji(c, "🌍", cx, cy, 64); emoji(c, "🌕", mx, my, 30);
        arrow(c, mx, my, mx + (cx - mx) * 0.35, my + (cy - my) * 0.35, "#ffd84d", 4);
        label(c, "כוח המשיכה מושך את הירח", 180, 18, "#ffd84d", 14);
      });
    },
    float(c) { // a boat floats, a stone sinks
      anim((dt, t) => {
        sky(c, "#bfe9ff", "#e9f8ff");
        const wy = 110 + Math.sin(t * 2) * 2;
        const g = c.createLinearGradient(0, wy, 0, c.H); g.addColorStop(0, "#3fb8ff"); g.addColorStop(1, "#0b5fa8");
        c.fillStyle = g; c.beginPath(); c.moveTo(0, wy);
        for (let x = 0; x <= 360; x += 10) c.lineTo(x, wy + Math.sin(x / 20 + t * 3) * 3);
        c.lineTo(360, 230); c.lineTo(0, 230); c.fill();
        emoji(c, "⛵", 100, wy - 14 + Math.sin(t * 2.2) * 3, 50);
        const sy = Math.min(212, 40 + ((t % 3.5) * 60) ** 1.1);
        emoji(c, "🪨", 260, sy, 32);
        if (sy > wy) for (let i = 0; i < 3; i++) { c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(256 + i * 6, sy - 20 - ((t * 40 + i * 13) % 40), 3, 0, 7); c.fill(); }
        label(c, "צף", 100, 200, "#fff", 18); label(c, "שוקע", 300, 200, "#fff", 18);
      });
    },
    pendulum(c) { // energy: height <-> speed
      anim((dt, t) => {
        sky(c, "#fff3d6", "#ffe0b0");
        const a = Math.sin(t * 2.2) * 0.9, px = 180, py = 24, L = 140, bx = px + Math.sin(a) * L, by = py + Math.cos(a) * L;
        c.strokeStyle = "#5a3d1c"; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py); c.lineTo(bx, by); c.stroke();
        c.fillStyle = "#ff5e3a"; c.beginPath(); c.arc(bx, by, 16, 0, 7); c.fill();
        const h = 1 - Math.cos(a), hmax = 1 - Math.cos(0.9), pe = h / hmax, ke = 1 - pe;
        c.fillStyle = "#3a7bd5"; c.fillRect(20, 200 - pe * 120, 26, pe * 120); c.fillStyle = "#ff3b6b"; c.fillRect(314, 200 - ke * 120, 26, ke * 120);
        c.strokeStyle = "#24124a"; c.lineWidth = 2; c.strokeRect(20, 80, 26, 120); c.strokeRect(314, 80, 26, 120);
        label(c, "גובה", 33, 214, "#3a7bd5", 13); label(c, "מהירות", 327, 214, "#ff3b6b", 13);
      });
    },
    wave(c) { // a speaker sends sound waves
      anim((dt, t) => {
        c.fillStyle = "#1b0f4a"; c.fillRect(0, 0, c.W, c.H);
        emoji(c, "🔊", 40, 115, 46);
        for (let i = 0; i < 6; i++) {
          const r = ((t * 60 + i * 50) % 300); c.strokeStyle = `rgba(95,242,255,${1 - r / 300})`; c.lineWidth = 4;
          c.beginPath(); c.arc(50, 115, r, -0.6, 0.6); c.stroke();
        }
        emoji(c, "👂", 320, 115, 40);
        label(c, "הקול עובר באוויר כמו גלים", 180, 20, "#ffd84d", 14);
      });
    },
    light(c) { // light: straight lines and a shadow
      anim((dt, t) => {
        c.fillStyle = "#15123a"; c.fillRect(0, 0, c.W, c.H);
        const by = 115 + Math.sin(t) * 40;
        emoji(c, "🔦", 30, 115, 40);
        c.fillStyle = "rgba(255,240,150,.25)"; c.beginPath(); c.moveTo(50, 105); c.lineTo(340, 20); c.lineTo(340, 210); c.lineTo(50, 125); c.fill();
        c.fillStyle = "#ff8a3c"; c.beginPath(); c.arc(180, by, 18, 0, 7); c.fill();
        const k = 290 / 130, sy = 115 + (by - 115) * k;
        c.fillStyle = "#000"; c.beginPath(); c.ellipse(340, sy, 6, 18 * k, 0, 0, 7); c.fill();
        c.fillStyle = "#ddd"; c.fillRect(344, 0, 16, 230);
        label(c, "אור נע בקו ישר - ומה שחוסם אותו יוצר צל", 180, 220, "#ffd84d", 12);
      });
    },
    electrons(c) { // electrons flow around a loop, the bulb glows
      anim((dt, t) => {
        c.fillStyle = "#1b0f4a"; c.fillRect(0, 0, c.W, c.H);
        const P = [[60, 50], [300, 50], [300, 190], [60, 190]], L = 2 * 240 + 2 * 140;
        c.strokeStyle = "#ffb347"; c.lineWidth = 8; c.lineJoin = "round"; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.stroke();
        const at = (d) => { d = ((d % L) + L) % L; const seg = [240, 140, 240, 140]; for (let i = 0; i < 4; i++) { if (d <= seg[i]) { const a = P[i], b = P[(i + 1) % 4]; return [a[0] + (b[0] - a[0]) * d / seg[i], a[1] + (b[1] - a[1]) * d / seg[i]]; } d -= seg[i]; } return P[0]; };
        for (let k = 0; k < 24; k++) { const [x, y] = at(k * L / 24 + t * 70); c.fillStyle = "#5ff2ff"; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
        c.fillStyle = "#333"; rrect(c, 40, 95, 40, 50, 6); c.fill(); c.fillStyle = "#ffd84d"; c.fillRect(48, 88, 24, 8);
        label(c, "🔋", 60, 120, "#fff", 22);
        const gl = c.createRadialGradient(300, 120, 4, 300, 120, 60); gl.addColorStop(0, "rgba(255,240,120,1)"); gl.addColorStop(1, "rgba(255,240,120,0)");
        c.fillStyle = gl; c.beginPath(); c.arc(300, 120, 60, 0, 7); c.fill(); emoji(c, "💡", 300, 120, 40);
        label(c, "אלקטרונים זורמים במעגל סגור", 180, 24, "#ffd84d", 14);
      });
    },
    atom(c) {
      anim((dt, t) => {
        c.fillStyle = "#120a38"; c.fillRect(0, 0, c.W, c.H);
        const cx = 180, cy = 118;
        for (let k = 0; k < 3; k++) {
          c.save(); c.translate(cx, cy); c.rotate(k * Math.PI / 3);
          c.strokeStyle = "rgba(95,242,255,.45)"; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 120, 38, 0, 0, 7); c.stroke();
          const a = t * (2 + k * 0.5) + k; c.fillStyle = "#5ff2ff"; c.beginPath(); c.arc(Math.cos(a) * 120, Math.sin(a) * 38, 7, 0, 7); c.fill();
          c.restore();
        }
        [[0, 0, "#ff4f81"], [9, 5, "#ffd84d"], [-8, 6, "#ff4f81"], [2, -9, "#ffd84d"]].forEach(([x, y, col]) => { c.fillStyle = col; c.beginPath(); c.arc(cx + x, cy + y, 9, 0, 7); c.fill(); });
        label(c, "אלקטרונים (כחול) מסתובבים סביב הגרעין", 180, 14, "#ffd84d", 13);
      });
    },
    motor(c) { // a magnet and a coil make a spinning motor
      anim((dt, t) => {
        c.fillStyle = "#1b0f4a"; c.fillRect(0, 0, c.W, c.H);
        c.fillStyle = "#ff3b6b"; rrect(c, 40, 60, 60, 110, 10); c.fill(); c.fillStyle = "#3a7bd5"; rrect(c, 260, 60, 60, 110, 10); c.fill();
        label(c, "N", 70, 115, "#fff", 30); label(c, "S", 290, 115, "#fff", 30);
        c.save(); c.translate(180, 115); c.rotate(t * 6);
        c.strokeStyle = "#ffb347"; c.lineWidth = 7; rrect(c, -60, -14, 120, 28, 8); c.stroke(); c.restore();
        c.save(); c.translate(180, 115); c.rotate(t * 6); c.fillStyle = "#ddd";
        for (let k = 0; k < 3; k++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.ellipse(0, -28, 8, 20, 0, 0, 7); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1; }
        c.restore();
        label(c, "מגנט + חשמל = תנועה! ככה עובד מנוע", 180, 24, "#ffd84d", 14);
      });
    },
    sense(c) { // sense -> think -> act
      anim((dt, t) => {
        c.fillStyle = "#eef6ff"; c.fillRect(0, 0, c.W, c.H);
        const ph = t % 4.5, x = ph < 2 ? 40 + ph * 80 : 200, turn = ph < 2 ? 0 : Math.min(1, (ph - 2.6) / 0.6);
        c.fillStyle = "#c97b4a"; c.fillRect(300, 60, 40, 130);
        for (let i = 0; i < 5; i++) { c.strokeStyle = "#8d4f22"; c.beginPath(); c.moveTo(300, 60 + i * 26); c.lineTo(340, 60 + i * 26); c.stroke(); }
        drawBot(c, x, 125, -turn * Math.PI / 2 * (ph > 2.6 ? 1 : 0), 1.6);
        if (ph > 1.2 && ph < 2.8) { c.fillStyle = "rgba(255,60,100,.25)"; c.beginPath(); c.moveTo(x + 26, 125); c.lineTo(300, 100); c.lineTo(300, 150); c.fill(); }
        const steps = [["👁️ חיישן", ph > 1.2], ["🧠 חושב", ph > 2.0], ["⚙️ פועל", ph > 2.6]];
        steps.forEach(([s, on], i) => { c.fillStyle = on ? "#ffd84d" : "#d8d2f0"; rrect(c, 20 + i * 96, 14, 88, 30, 12); c.fill(); label(c, s, 64 + i * 96, 29, on ? "#6b3a00" : "#7a71a8", 14); });
      });
    },
    wheels(c) { // differential drive: two motors
      anim((dt, t) => {
        c.fillStyle = "#eef6ff"; c.fillRect(0, 0, c.W, c.H);
        const ph = Math.floor(t / 2.5) % 3, k = (t % 2.5) / 2.5, txt = ["שני גלגלים שווים = ישר", "שמאלי מהר = פונה ימינה", "ימני מהר = פונה שמאלה"][ph];
        let x = 180, y = 190, a = -Math.PI / 2;
        if (ph === 0) y = 190 - k * 140; else { const d = ph === 1 ? 1 : -1, R = 70; a = -Math.PI / 2 + d * k * 1.6; x = 180 + d * R * (1 - Math.cos(k * 1.6)); y = 190 - R * Math.sin(k * 1.6); }
        drawBot(c, x, y, a, 1.8);
        label(c, txt, 180, 22, "#24124a", 15);
      });
    },
    gears(c) {
      anim((dt, t) => {
        c.fillStyle = "#fff5e0"; c.fillRect(0, 0, c.W, c.H);
        const gear = (x, y, r, n, a, col) => {
          c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath();
          for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r : r + 10, aa = i * Math.PI / n; c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
          c.fill(); c.fillStyle = "#fff5e0"; c.beginPath(); c.arc(0, 0, r * 0.3, 0, 7); c.fill(); c.restore();
        };
        gear(120, 120, 60, 16, t, "#ff9a3c"); gear(226, 120, 30, 8, -t * 2 + 0.2, "#3a7bd5");
        label(c, "גלגל קטן מסתובב מהר יותר", 180, 22, "#24124a", 15);
      });
    },
  };

  // ================================================================ circuits
  const MATS = { coin: ["🪙", "מטבע", 1], key: ["🔑", "מפתח", 1], clip: ["📎", "אטב מתכת", 1], spoon: ["🥄", "כפית מתכת", 1], pencil: ["✏️", "גרפיט של עיפרון", 1],
    wood: ["🪵", "עץ", 0], eraser: ["🧽", "ספוג", 0], sock: ["🧦", "גרב", 0], plastic: ["🥤", "כוס פלסטיק", 0], glass: ["🥛", "זכוכית", 0] };
  const RES = [10, 47, 100, 220, 470, 1000, 10000];

  function circuitState(C) {
    const V = C.v || 1.5 * C.batt;
    const ok = (p) => p.t === "switch" ? p.on : p.t === "gap" ? !!(p.mat && MATS[p.mat][2]) : p.t === "led" ? !p.flip && !p.burnt : true;
    const isLoad = (p) => ["bulb", "motor", "buzzer", "led"].includes(p.t);
    const mainOK = C.main.every(ok), rungOK = C.rungs.map((r) => r.every(ok));
    const live = mainOK && rungOK.some(Boolean);
    const st = { V, live, rungOK, mainOK, parts: {} };
    const mainLoads = C.main.filter(isLoad).length;
    const power = (p, loads, resist) => {
      if (p.t === "led") { const R = resist || 0; const mA = R ? 1000 * (V - 2) / R : 999; return { on: mA >= 2, mA, b: Math.min(1, mA / 20) }; }
      const b = Math.min(1.4, V / (3 * Math.max(1, loads)));
      return { on: true, b };
    };
    const resistOf = (arr) => arr.filter((p) => p.t === "res").reduce((a, p) => a + p.val, 0);
    C.rungs.forEach((r, ri) => {
      const on = live && rungOK[ri], loads = mainLoads + r.filter(isLoad).length, R = resistOf(C.main) + resistOf(r);
      r.forEach((p) => { st.parts[p.id] = on ? power(p, loads, R) : { on: false, b: 0 }; });
    });
    const liveRungs = C.rungs.map((r, ri) => (rungOK[ri] ? r : null)).filter(Boolean);
    const loadsMain = liveRungs.length ? mainLoads + Math.min(...liveRungs.map((r) => r.filter(isLoad).length)) : 1;
    const Rm = resistOf(C.main) + (liveRungs.length ? Math.min(...liveRungs.map(resistOf)) : 0);
    C.main.forEach((p) => { st.parts[p.id] = live ? power(p, loadsMain, Rm) : { on: false, b: 0 }; });
    return st;
  }
  function partSvg(p, s) {
    const on = s && s.on, b = s ? s.b : 0;
    const box = (inner, click) => `<g class="cp-part${click ? " tap" : ""}" data-p="${p.id}"><rect x="-25" y="-25" width="50" height="50" rx="12" class="cp-bg"/>${inner}</g>`;
    if (p.t === "bulb") return box(`${on ? `<circle r="${22 + b * 14}" fill="url(#glow)" opacity="${Math.min(1, b)}"/>` : ""}
      <circle cy="-4" r="13" fill="${on ? `rgb(255,${235},${Math.round(120 - b * 60)})` : "#e8eef5"}" stroke="#7a8aa0" stroke-width="2"/>
      <path d="M-5 -2 L-2 4 L2 -2 L5 4" stroke="${on ? "#ff8a00" : "#8a94a6"}" stroke-width="2" fill="none"/><rect x="-7" y="9" width="14" height="9" rx="2" fill="#9aa3b5"/>
      <text y="-18" class="cp-id">${p.name || ""}</text>`);
    if (p.t === "switch") return box(`<circle cx="-14" cy="6" r="4" fill="#444"/><circle cx="14" cy="6" r="4" fill="#444"/>
      <line x1="-14" y1="6" x2="${p.on ? 14 : 6}" y2="${p.on ? 6 : -14}" stroke="${p.on ? "#17b866" : "#e8384f"}" stroke-width="5" stroke-linecap="round"/>
      <text y="22" class="cp-id">${p.name || ""}</text>`, true);
    if (p.t === "gap") return box(p.mat ? `<text y="8" font-size="26" text-anchor="middle">${MATS[p.mat][0]}</text>` : `<line x1="-16" y1="0" x2="16" y2="0" stroke="#aaa" stroke-width="3" stroke-dasharray="4 4"/><text y="18" class="cp-id">?</text>`, true);
    if (p.t === "led") {
      return box(`${on && !p.burnt ? `<circle r="${20 + b * 12}" fill="url(#glowr)" opacity="${Math.min(1, b + 0.2)}"/>` : ""}
        <g transform="${p.flip ? "rotate(180)" : ""}"><path d="M-10 10 L-10 -3 A10 10 0 0 1 10 -3 L10 10 Z" fill="${on && !p.burnt ? "#ff5570" : p.burnt ? "#555" : "#d98a97"}" stroke="#8a1a2a" stroke-width="2"/><rect x="-13" y="9" width="26" height="5" rx="2" fill="#8a1a2a"/><path d="M-5 -3 A6 6 0 0 1 0 -8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/>
        <path d="M-20 -15 h8 M-16 -19 v8" stroke="#e8384f" stroke-width="3"/><path d="M-20 19 h8" stroke="#1d4f8f" stroke-width="3"/></g>
        ${p.burnt ? `<text y="8" font-size="26" text-anchor="middle">💥</text>` : ""}`, !!p.flipable);
    }
    if (p.t === "motor") return box(`<circle r="16" fill="#cfd6e4" stroke="#556" stroke-width="2"/>
      <g class="${on ? "spin" : ""}" style="animation-duration:${on ? (0.9 / Math.max(0.2, b)).toFixed(2) : 1}s">${[0, 120, 240].map((a) => `<ellipse rx="4" ry="13" cy="-7" fill="#3a7bd5" transform="rotate(${a})"/>`).join("")}</g><circle r="3" fill="#333"/>`);
    if (p.t === "buzzer") return box(`<rect x="-14" y="-10" width="12" height="20" rx="3" fill="#333"/><path d="M-2 -10 L12 -18 L12 18 L-2 10 Z" fill="#555"/>
      ${on ? `<path class="buzz" d="M16 -8 Q22 0 16 8 M19 -13 Q28 0 19 13" stroke="#ffd84d" stroke-width="3" fill="none"/>` : ""}`);
    if (p.t === "res") return box(`<path d="M-20 0 L-14 0 L-11 -8 L-5 8 L1 -8 L7 8 L11 0 L20 0" stroke="#8a4d10" stroke-width="3" fill="none"/>
      <text y="22" class="cp-id">${p.val >= 1000 ? p.val / 1000 + "k" : p.val}Ω</text>`);
    return "";
  }
  function renderCircuit(host, C, onChange) {
    const st = circuitState(C);
    const W = 360, H = 250, top = 40, bot = 210, bx = 44;
    const nR = C.rungs.length, rx = [[], [312], [224, 312], [176, 244, 312]][nR];
    const flow = (d, on) => `<path d="${d}" class="wire"/>${on ? `<path d="${d}" class="flow"/>` : ""}`;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="circ" dir="ltr"><defs>
      <radialGradient id="glow"><stop offset="0" stop-color="#fff6a0"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient>
      <radialGradient id="glowr"><stop offset="0" stop-color="#ffb3c0"/><stop offset="1" stop-color="#ff3b5c" stop-opacity="0"/></radialGradient></defs>`;
    const lastX = rx[rx.length - 1];
    // wires: battery up, top rail right, rungs down, bottom rail left
    s += flow(`M${bx} ${bot} L${bx} ${top}`, st.live);
    s += flow(`M${bx} ${top} L${rx[0]} ${top}`, st.live);
    for (let i = 1; i < nR; i++) { const on = st.live && st.rungOK.slice(i).some(Boolean); s += flow(`M${rx[i - 1]} ${top} L${rx[i]} ${top}`, on); s += flow(`M${rx[i]} ${bot} L${rx[i - 1]} ${bot}`, on); }
    rx.forEach((x, i) => { s += flow(`M${x} ${top} L${x} ${bot}`, st.live && st.rungOK[i]); });
    s += flow(`M${rx[0]} ${bot} L${bx} ${bot}`, st.live);
    void lastX;
    // battery
    const volts = (C.v || 1.5 * C.batt);
    s += `<g transform="translate(${bx} ${(top + bot) / 2})"><rect x="-22" y="-42" width="44" height="84" rx="10" fill="#2b2b3a" stroke="#111" stroke-width="3"/>
      <rect x="-22" y="-42" width="44" height="30" rx="10" fill="#ff9a3c"/><rect x="-8" y="-50" width="16" height="9" rx="2" fill="#aaa"/>
      <text y="-21" text-anchor="middle" font-size="18" font-weight="900" fill="#fff">+</text><text y="34" text-anchor="middle" font-size="18" font-weight="900" fill="#fff">−</text>
      <text y="9" text-anchor="middle" font-size="13" font-weight="900" fill="#ffd84d">${volts}V</text></g>`;
    // main parts on the top rail (then bottom rail)
    const mainTop = C.main.slice(0, 2), mainBot = C.main.slice(2);
    const place = (arr, y, x1, x2) => arr.map((p, i) => `<g transform="translate(${x1 + (x2 - x1) * (i + 1) / (arr.length + 1)} ${y})">${partSvg(p, st.parts[p.id])}</g>`).join("");
    s += place(mainTop, top, bx + 10, rx[0] - 10);
    s += place(mainBot, bot, bx + 10, rx[0] - 10);
    C.rungs.forEach((r, i) => { r.forEach((p, k) => { s += `<g transform="translate(${rx[i]} ${top + (bot - top) * (k + 1) / (r.length + 1)})">${partSvg(p, st.parts[p.id])}</g>`; }); });
    s += `</svg>`;
    host.innerHTML = s;
    host.querySelectorAll(".cp-part.tap").forEach((g) => g.addEventListener("click", () => {
      const p = C.main.concat(...C.rungs).find((q) => q.id === g.dataset.p);
      if (p.t === "switch") { p.on = !p.on; BB.audio.play("click", { rate: p.on ? 1.2 : 0.8 }); }
      else if (p.t === "led" && p.flipable) { p.flip = !p.flip; p.burnt = false; BB.audio.play("move"); }
      else if (p.t === "gap") { C.selGap = p.id; BB.audio.play("boing", { rate: 1.4 }); if (onChange) onChange("gap", p); return; }
      if (onChange) onChange("tap", p);
    }));
    return st;
  }

  // ================================================================ lesson screen
  function open(subj, n) {
    V.token++; BB.audio.hush();
    BB.app.show("lab");
    const sub = BB.SUBJECTS[subj];
    const el = $("#lab"); el.style.setProperty("--g1", sub.grad[0]); el.style.setProperty("--g2", sub.grad[1]);
    $("#lab-title").textContent = `${sub.icon} שיעור ${n}: ${sub.levels[n - 1]}`;
    Object.assign(V, { subj, n, i: 0, miss: 0, steps: BB.LESSONS[subj][n - 1] });
    BB.audio.music("music_home");
  }
  function start(subj, n, at) { open(subj, n); V.i = Math.min(at || 0, V.steps.length - 1); step(); }
  function say(text, mood, quietly) {
    const s = T(text);
    $("#lab-text").innerHTML = esc(s).replace(/\*([^*]+)\*/g, "<b>$1</b>");
    $("#lab-face").innerHTML = BB.art.arcimind(mood || "");
    V.spoken = s.replace(/\*/g, "");
    if (!quietly) BB.audio.say(V.spoken, "he-IL");
  }
  function step() {
    V.token++;
    const s = V.steps[V.i];
    V.tries = 0; V.done = s.k === "info";
    const stage = $("#lab-stage"), ctrl = $("#lab-ctrl");
    stage.innerHTML = ""; ctrl.innerHTML = ""; stage.className = "lab-stage k-" + s.k;
    $("#lab-dots").innerHTML = V.steps.map((_, i) => `<i class="${i < V.i ? "on" : i === V.i ? "now" : ""}"></i>`).join("");
    say(s.t, "");
    if (s.k === "info" || s.k === "ask") {
      if (s.demo) DEMOS[s.demo](canvas(stage));
      else if (s.circ) { const C = JSON.parse(JSON.stringify(s.circ)); const host = document.createElement("div"); host.className = "circ-host"; stage.appendChild(host); const re = () => renderCircuit(host, C, re); re(); }
      else if (s.code) stage.innerHTML = `<div class="lab-code big">${s.code.map((l) => `<div${l[0] === ">" ? ` class="in"` : ""}>${esc(l.replace(/^>/, ""))}</div>`).join("")}</div>`;
      else if (s.pic) stage.innerHTML = `<div class="lab-pic">${s.pic}</div>`;
      else stage.classList.add("empty");
    } else SIMS[s.k](stage, ctrl, s);
    if (s.k === "ask") {
      $("#lab-acts").innerHTML = BB.play.shuffle(Math.random, s.o.map((t, i) => ({ t, i })))
        .map((o) => `<button class="btn c-opt lab-opt" data-o="${o.i}">${esc(T(o.t))}</button>`).join("");
    } else buttons();
  }
  function buttons() {
    $("#lab-acts").innerHTML = (V.i ? `<button class="btn lab-prev">הקודם</button>` : "") +
      (V.done ? `<button class="btn go lab-next">${V.i === V.steps.length - 1 ? "סיימתי! 🎉" : "הבא ⬅"}</button>` : `<span class="c-turn">👆 ${T("{תורך|תורך}!")}</span>`);
  }
  function win(text) {
    if (V.done) return;
    V.done = true; BB.audio.play("correct"); BB.app.confetti(40);
    say(text || V.steps[V.i].win || "כל הכבוד! 🎉", "happy"); buttons();
  }
  function fail(text) { // trial and error is fine: only the third try and on costs a star-point
    V.tries++; if (V.tries > 2) V.miss++;
    BB.audio.play("wrong"); say(text, "oops");
  }
  function answer(o, btn) {
    const s = V.steps[V.i];
    if (V.done) return;
    if (o === 0) win("נכון! " + s.ok);
    else { V.miss++; btn.disabled = true; btn.classList.add("danger"); BB.audio.play("wrong"); say("לא בדיוק... {נסה|נסי} עוד פעם! " + s.t, "oops"); }
  }
  const $$ = (s) => [...document.querySelectorAll(s)];
  function next() {
    if (!V.done) return;
    BB.audio.play("click");
    if (V.i < V.steps.length - 1) { V.i++; step(); return; }
    const stars = V.miss === 0 ? 3 : V.miss <= 3 ? 2 : 1;
    leave();
    BB.app.lessonDone(V.subj, { level: V.n, stars, miss: V.miss });
  }
  function prev() { if (V.i) { BB.audio.play("click"); V.i--; step(); } }
  function leave() { V.token++; BB.audio.hush(); }

  // ================================================================ simulations
  const SIMS = {};

  // ---------- electric circuit
  SIMS.circuit = function (stage, ctrl, s) {
    const C = JSON.parse(JSON.stringify(s.c));
    const host = document.createElement("div"); host.className = "circ-host"; stage.appendChild(host);
    const info = document.createElement("div"); info.className = "lab-read"; stage.appendChild(info);
    let wasWin = false;
    const gap = C.main.concat(...C.rungs).find((p) => p.t === "gap");
    if (gap && s.mats) {
      ctrl.innerHTML = `<div class="lab-row mats">${s.mats.map((m) => `<button class="chipbtn" data-m="${m}">${MATS[m][0]} ${MATS[m][1]}</button>`).join("")}</div>`;
      ctrl.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => {
        gap.mat = b.dataset.m; BB.audio.play("move");
        ctrl.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === b));
        const m = MATS[gap.mat]; say(m[2] ? `${m[0]} ${m[1]} - מוליך חשמל! ⚡` : `${m[0]} ${m[1]} - מבודד, החשמל לא עובר בו.`, m[2] ? "happy" : "", true);
        update();
      }));
    }
    if (s.resChoose) {
      ctrl.innerHTML = `<div class="lab-row">${RES.map((r) => `<button class="chipbtn" data-r="${r}">${r >= 1000 ? r / 1000 + "k" : r}Ω</button>`).join("")}</div>`;
      ctrl.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => {
        const res = C.main.concat(...C.rungs).find((p) => p.t === "res"); res.val = +b.dataset.r;
        const led = C.main.concat(...C.rungs).find((p) => p.t === "led"); if (led) led.burnt = false;
        ctrl.querySelectorAll("[data-r]").forEach((x) => x.classList.toggle("on", x === b)); BB.audio.play("click"); update();
      }));
    }
    if (s.battChoose) {
      ctrl.innerHTML = `<div class="lab-row"><button class="btn mini" id="bt-m">−</button><b class="lab-big" id="bt-n"></b><button class="btn mini" id="bt-p">+</button></div>`;
      const setN = (d) => { C.batt = Math.max(1, Math.min(6, C.batt + d)); $("#bt-n").textContent = `🔋×${C.batt} = ${1.5 * C.batt}V`; BB.audio.play("click"); update(); };
      $("#bt-m").addEventListener("click", () => setN(-1)); $("#bt-p").addEventListener("click", () => setN(1));
      $("#bt-n").textContent = `🔋×${C.batt} = ${1.5 * C.batt}V`;
    }
    function update() {
      const st = renderCircuit(host, C, (why) => { if (why !== "gap") update(); });
      const g = s.goal || {}, P = st.parts;
      // LEDs: too much current burns them
      const leds = C.main.concat(...C.rungs).filter((p) => p.t === "led");
      let burnt = false, readout = "";
      leds.forEach((l) => { const q = P[l.id]; if (q && q.on && q.mA > 40 && !l.burnt) { l.burnt = true; burnt = true; } if (q && q.on && q.mA < 900) readout = `זרם: ${q.mA.toFixed(1)} mA`; });
      if (burnt) { renderCircuit(host, C, (why) => { if (why !== "gap") update(); }); BB.audio.play("capture"); fail("💥 פוף! הנורה נשרפה - עבר בה יותר מדי זרם. {נסה|נסי} נגד גדול יותר."); return; }
      if (s.battChoose) { const m = C.main.concat(...C.rungs).find((p) => p.t === "motor"); if (m) readout = P[m.id].on ? `מהירות המנוע: ${"⚡".repeat(Math.round(Math.min(1.4, P[m.id].b) * 3))}` : ""; }
      info.textContent = readout;
      if (C.main.concat(...C.rungs).some((p) => p.t === "buzzer" && P[p.id] && P[p.id].on)) tone(880, 0.15, 0.08, "square");
      let okk = (g.on || []).every((id) => P[id] && P[id].on) && (g.off || []).every((id) => !P[id] || !P[id].on);
      if (g.volts) okk = okk && st.V === g.volts;
      if (g.mA) { const q = P[g.mA[0]]; okk = okk && q && q.on && q.mA >= g.mA[1] && q.mA <= g.mA[2]; if (q && q.on && !burnt) { if (q.mA > g.mA[2]) say("⚠️ חזק מדי - הנורה מתחממת! צריך נגד קצת יותר גדול.", "oops", true); else if (q.mA < g.mA[1]) say("חלש מדי... הנורה כמעט לא דולקת. צריך נגד קטן יותר.", "", true); } }
      if (g.volts && st.live && st.V !== g.volts) say(st.V > g.volts ? "המנוע מסתובב מהר מדי! 🔥 פחות סוללות." : "המנוע איטי... צריך עוד מתח.", "", true);
      if (okk && !wasWin) { wasWin = true; later(500, () => win(s.win)); }
    }
    update();
  };

  // ---------- robot on a grid, programmed with blocks
  const BLK = { F: ["⬆️", "קדימה"], L: ["↩️", "שמאלה"], R: ["↪️", "ימינה"], S: ["🧱❓", "אם קיר - ימינה, אחרת קדימה"] };
  const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }, ORDER = ["N", "E", "S", "W"];
  SIMS.robot = function (stage, ctrl, s) {
    const rows = s.g, H = rows.length, W = rows[0].length;
    let prog = (s.pre || "").split("").filter(Boolean), rep = 1, running = false, bot, stars;
    const grid = document.createElement("div"); grid.className = "rb-grid"; grid.style.setProperty("--cols", W); grid.style.setProperty("--rows", H);
    stage.appendChild(grid);
    function reset() {
      stars = new Set(); let html = "";
      rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch === "R") bot = { x, y, d: s.dir || "E", ang: ORDER.indexOf(s.dir || "E") * 90 };
        if (ch === "*") stars.add(x + "," + y);
        html += `<div class="rb-cell ${ch === "#" ? "wall" : ""}" data-c="${x},${y}">${ch === "*" ? `<span class="rb-star">⭐</span>` : ""}</div>`;
      }));
      html += `<div class="rb-bot" id="rb-bot"><div class="rb-dir"><span>➤</span></div>${robotSvg()}</div>`;
      grid.innerHTML = html; place(false);
    }
    function place(smooth) {
      const b = $("#rb-bot", grid), d = $(".rb-dir", b); b.style.transition = d.style.transition = smooth ? "" : "none";
      b.style.transform = `translate(${bot.x * 100}%, ${bot.y * 100}%)`; d.style.transform = `rotate(${bot.ang - 90}deg)`;
    }
    function wall(x, y) { return y < 0 || y >= H || x < 0 || x >= W || rows[y][x] === "#"; }
    function drawProg() {
      const p = $("#rb-prog");
      p.innerHTML = prog.length ? prog.map((b, i) => `<button class="rb-blk b-${b}" data-i="${i}" title="${BLK[b][1]}">${BLK[b][0]}</button>`).join("") : `<span class="rb-empty">${T("{לחץ|לחצי}")} על הבלוקים כדי לבנות תוכנית 👇</span>`;
      $("#rb-count").textContent = s.max ? `${prog.length}/${s.max}` : prog.length;
    }
    ctrl.innerHTML = `<div class="rb-prog-wrap"><div class="rb-prog" id="rb-prog"></div><span class="rb-count" id="rb-count"></span></div>
      ${s.loop ? `<div class="lab-row rb-loop">🔁 ${T("לחזור על התוכנית")} <button class="btn mini" id="rp-m">−</button><b id="rp-n">1</b><button class="btn mini" id="rp-p">+</button> ${T("פעמים")}</div>` : ""}
      <div class="lab-row rb-pal">${(s.blocks || "FLR").split("").map((b) => `<button class="rb-blk big b-${b}" data-b="${b}">${BLK[b][0]}<small>${BLK[b][1]}</small></button>`).join("")}</div>
      <div class="lab-row"><button class="btn go" id="rb-run">▶ הפעל</button><button class="btn" id="rb-clr">🗑️ נקה</button></div>`;
    ctrl.querySelectorAll("[data-b]").forEach((b) => b.addEventListener("click", () => {
      if (running) return;
      if (s.max && prog.length >= s.max) { say(`אפשר להשתמש רק ב-${s.max} בלוקים! ${s.loop ? "{נסה|נסי} את הלולאה 🔁" : ""}`, "oops", true); BB.audio.play("wrong"); return; }
      if (prog.length >= 24) return;
      prog.push(b.dataset.b); BB.audio.play("click", { jitter: 0.2 }); drawProg();
    }));
    $("#rb-prog").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b || running) return; prog.splice(+b.dataset.i, 1); BB.audio.play("click", { rate: 0.7 }); drawProg(); });
    $("#rb-clr").addEventListener("click", () => { if (running) return; prog = []; drawProg(); reset(); });
    if (s.loop) {
      const setR = (d) => { rep = Math.max(1, Math.min(20, rep + d)); $("#rp-n").textContent = rep; BB.audio.play("click"); };
      $("#rp-m").addEventListener("click", () => setR(-1)); $("#rp-p").addEventListener("click", () => setR(1));
    }
    $("#rb-run").addEventListener("click", () => {
      if (running || V.done) return;
      if (!prog.length) { say("התוכנית ריקה! {הוסף|הוסיפי} בלוקים.", "oops", true); return; }
      reset(); running = true; BB.audio.play("whoosh");
      const full = []; for (let k = 0; k < rep; k++) full.push(...prog);
      let i = 0; const tok = V.token;
      const tick = () => {
        if (tok !== V.token) return;
        $$("#rb-prog .rb-blk").forEach((el, j) => el.classList.toggle("now", j === i % prog.length));
        if (!stars.size) { running = false; win(s.win); return; }
        if (i >= full.length) { running = false; fail(`התוכנית נגמרה ונשארו ${stars.size === 1 ? "כוכב אחד" : stars.size + " כוכבים"}. {תקן|תקני} {ונסה|ונסי} שוב!`); return; }
        let b = full[i++];
        const [dx, dy] = DIRS[bot.d];
        if (b === "S") b = wall(bot.x + dx, bot.y + dy) ? "R" : "F";
        if (b === "L" || b === "R") { bot.d = ORDER[(ORDER.indexOf(bot.d) + (b === "R" ? 1 : 3)) % 4]; bot.ang += b === "R" ? 90 : -90; BB.audio.play("move", { rate: 1.3 }); place(true); }
        else {
          if (wall(bot.x + dx, bot.y + dy)) {
            const el = $("#rb-bot", grid); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
            running = false; BB.audio.play("boing"); fail("בום! 🧱 הרובוט נתקע בקיר. {בדוק|בדקי} את הפקודות."); return;
          }
          bot.x += dx; bot.y += dy; place(true); BB.audio.play("move");
          const k = bot.x + "," + bot.y;
          if (stars.has(k)) { stars.delete(k); const c = $(`[data-c="${k}"] .rb-star`, grid); if (c) c.classList.add("got"); later(150, () => BB.audio.play("star")); }
        }
        later(430, tick);
      };
      later(200, tick);
    });
    reset(); drawProg();
  };

  // ---------- push a box (force, mass, friction)
  SIMS.push = function (stage, ctrl, s) {
    const c = canvas(stage), PX = 25, X0 = 68, mu = s.mu || 0.3, m = s.m, zone = s.zone;
    let x = 0, v = 0, t = -1, F = 10, msg = "";
    ctrl.innerHTML = slider("f-F", "💪 כוח", 10, 100, 10, 10, " N") + `<div class="lab-row"><button class="btn go" id="f-go">👐 דחוף!</button></div>`;
    const getF = bindSlider("f-F", " N", (f) => { F = f; });
    function draw() {
      sky(c); ground(c, 170, "#d7b48a", "#9c7650");
      for (let k = 0; k <= 11; k++) { const px = X0 + k * PX; c.fillStyle = "#6b4a2a"; c.fillRect(px, 170, 2, 8); if (k % 2 === 0) label(c, k + "m", px, 188, "#fff", 10); }
      c.fillStyle = "rgba(79,240,143,.55)"; c.fillRect(X0 + zone[0] * PX, 164, (zone[1] - zone[0]) * PX, 8); emoji(c, "🚩", X0 + zone[1] * PX + 4, 150, 22);
      const bx = X0 + x * PX, sz = 26 + m * 2.2;
      emoji(c, "🧒", bx - 30 - (t >= 0 && t < 0.6 ? 0 : 14), 152, 34);
      c.fillStyle = "#e89a3c"; c.strokeStyle = "#8a4d10"; c.lineWidth = 3; rrect(c, bx - 6, 170 - sz, sz, sz, 5); c.fill(); c.stroke();
      label(c, m + " ק\"ג", bx - 6 + sz / 2, 170 - sz / 2, "#fff", 12);
      const fl = F * 0.9; if (t < 0.6) arrow(c, bx - 6, 170 - sz - 14, bx - 6 + fl, 170 - sz - 14, "#ff3b6b", 4 + F / 25);
      label(c, msg || `כוח: ${getF()} ניוטון`, 180, 24, "#24124a", 14);
    }
    draw();
    const redraw = () => { if (t < 0) draw(); };
    $("#f-F").addEventListener("input", redraw);
    $("#f-go").addEventListener("click", () => {
      if (t >= 0 || V.done) return;
      F = getF(); x = 0; v = 0; t = 0; msg = ""; BB.audio.play("whoosh");
      const fr = mu * m * 10;
      if (F <= fr) { t = -1; draw(); fail(`הקופסה לא זזה! החיכוך מחזיק אותה. צריך יותר מ-${fr} ניוטון.`); return; }
      anim((dt) => {
        dt *= 1.6;
        for (let k = 0, h = dt / 20; k < 20; k++) { // small steps, so the result never depends on the frame rate
          v += (t < 0.6 ? (F - fr) / m : -mu * 10) * h; t += h; if (v <= 0 && t > 0.6) v = 0; x += v * h;
        }
        draw();
        if (x > 11.5) { t = -1; x = 0; v = 0; draw(); fail("ווש! הקופסה עפה מהמסלול. פחות כוח!"); return false; }
        if (v === 0 && t > 0.6) {
          t = -1; draw();
          if (x >= zone[0] && x <= zone[1]) win(s.win || `בדיוק! ${F} ניוטון הזיזו ${m} ק"ג עד הדגל 🎯`);
          else fail(x < zone[0] ? `הקופסה עצרה ב-${x.toFixed(1)} מטר - קצר מדי. יותר כוח!` : `הקופסה עצרה ב-${x.toFixed(1)} מטר - רחוק מדי. פחות כוח!`);
          later(1400, () => { x = 0; draw(); });
          return false;
        }
      });
    });
  };

  // ---------- ramp + surfaces (friction)
  SIMS.ramp = function (stage, ctrl, s) {
    const c = canvas(stage), SURF = { ice: ["🧊 קרח", 0.05, "#bfefff"], wood: ["🪵 עץ", 0.2, "#d89b5a"], carpet: ["🟥 שטיח", 0.5, "#d9435a"], sand: ["🏖️ חול", 1.0, "#f1d48a"] };
    const h = 1.5, X0 = 92, PX = 26, zone = s.zone;
    let surf = null, d = 0, rampK = 0, busy = false;
    ctrl.innerHTML = `<div class="lab-row">${Object.keys(SURF).map((k) => `<button class="chipbtn" data-s="${k}">${SURF[k][0]}</button>`).join("")}</div>
      <div class="lab-row"><button class="btn go" id="rp-go">🚗 שחרר!</button></div>`;
    ctrl.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => {
      if (busy) return; surf = b.dataset.s; BB.audio.play("click"); ctrl.querySelectorAll("[data-s]").forEach((x) => x.classList.toggle("on", x === b)); d = 0; rampK = 0; draw();
    }));
    function draw() {
      sky(c);
      c.fillStyle = surf ? SURF[surf][2] : "#ccc"; c.fillRect(X0, 170, c.W - X0, 60);
      c.fillStyle = "#8d6a48"; c.beginPath(); c.moveTo(10, 70); c.lineTo(X0, 170); c.lineTo(10, 170); c.fill();
      c.fillStyle = "#6b4a2a"; c.fillRect(0, 170, X0, 60);
      for (let k = 0; k <= 10; k += 2) label(c, k + "m", X0 + k * PX, 188, "#24124a", 10);
      c.fillStyle = "rgba(79,240,143,.7)"; c.fillRect(X0 + zone[0] * PX, 166, (zone[1] - zone[0]) * PX, 6); emoji(c, "🏁", X0 + zone[1] * PX + 6, 150, 20);
      let cx, cy, ang;
      if (rampK < 1) { cx = 10 + (X0 - 10) * rampK + 8; cy = 70 + 100 * rampK - 10; ang = Math.atan2(100, X0 - 10); }
      else { cx = X0 + d * PX + 10; cy = 160; ang = 0; }
      c.save(); c.translate(cx, cy); c.rotate(ang); c.scale(-1, 1); emoji(c, "🚗", 0, 0, 28); c.restore();
      label(c, surf ? `משטח: ${SURF[surf][0]}` : T("{בחר|בחרי} משטח"), 230, 24, "#24124a", 14);
    }
    draw();
    $("#rp-go").addEventListener("click", () => {
      if (busy || V.done) return;
      if (!surf) { say("קודם {בחר|בחרי} משטח!", "oops", true); return; }
      busy = true; d = 0; rampK = 0; BB.audio.play("whoosh");
      const mu = SURF[surf][1], v0 = Math.sqrt(2 * 10 * h); let v = v0, tr = 0;
      anim((dt) => {
        if (rampK < 1) { tr += dt; rampK = Math.min(1, (tr / 0.7) ** 2); draw(); return; }
        v -= mu * 10 * dt * 1.2; if (v < 0) v = 0; d += v * dt * 1.2; draw();
        if (d > 10.5) { busy = false; fail("החלקה! 🧊 על קרח כמעט אין חיכוך - המכונית עברה את הדגל. {בחר|בחרי} משטח אחר."); later(1200, () => { d = 0; rampK = 0; draw(); }); return false; }
        if (v === 0) {
          busy = false;
          if (d >= zone[0] && d <= zone[1]) win(s.win);
          else fail(d < zone[0] ? `המכונית עצרה מוקדם (${d.toFixed(1)} מ'). יותר מדי חיכוך - {נסה|נסי} משטח חלק יותר.` : `המכונית עברה את האזור (${d.toFixed(1)} מ'). צריך יותר חיכוך.`);
          return false;
        }
      });
    });
  };

  // ---------- seesaw balance (levers)
  SIMS.balance = function (stage, ctrl, s) {
    const c = canvas(stage), pos = [-4, -3, -2, -1, 1, 2, 3, 4], GAP = 38, CX = 180, CY = 150;
    const w = {}; (s.fixed || []).forEach(([p, kg]) => { w[p] = { kg, fixed: true }; });
    let sel = s.w[0], ang = 0, won = false;
    ctrl.innerHTML = `<div class="lab-row">${s.w.map((k) => `<button class="chipbtn${k === sel ? " on" : ""}" data-w="${k}">⚖️ ${k} ק"ג</button>`).join("")}</div>
      <div class="lab-hint">${T("{בחר|בחרי} משקולת {ולחץ|ולחצי} על מקום בנדנדה. לחיצה על משקולת מורידה אותה.")}</div>`;
    ctrl.querySelectorAll("[data-w]").forEach((b) => b.addEventListener("click", () => { sel = +b.dataset.w; BB.audio.play("click"); ctrl.querySelectorAll("[data-w]").forEach((x) => x.classList.toggle("on", x === b)); }));
    const torque = () => pos.reduce((a, p) => a + (w[p] ? w[p].kg * p : 0), 0);
    c.cv.addEventListener("click", (e) => {
      if (won) return;
      const pt = canvasPoint(c, e);
      let best = null, bd = 30;
      pos.forEach((p) => { const x = CX + p * GAP * Math.cos(ang), y = CY + p * GAP * Math.sin(ang); const dd = Math.hypot(pt.x - x, pt.y - (y - 18)); if (dd < bd) { bd = dd; best = p; } });
      if (best == null) return;
      if (w[best] && w[best].fixed) { say("את המשקולת הזאת אי אפשר להזיז 😉", "", true); return; }
      if (w[best]) delete w[best]; else w[best] = { kg: sel };
      BB.audio.play("move");
      const placed = pos.some((p) => w[p] && !w[p].fixed);
      if (torque() === 0 && placed) { won = true; later(900, () => win(s.win)); }
    });
    anim((dt) => {
      const target = Math.max(-0.28, Math.min(0.28, torque() * 0.025));
      ang += (target - ang) * Math.min(1, dt * 5);
      sky(c, "#fff1d0", "#ffe3b3"); ground(c, 200, "#9ad88f", "#4aa85a");
      c.fillStyle = "#7a4a2a"; c.beginPath(); c.moveTo(CX, CY); c.lineTo(CX - 22, 200); c.lineTo(CX + 22, 200); c.fill();
      c.save(); c.translate(CX, CY); c.rotate(ang);
      c.fillStyle = "#c98a4a"; c.strokeStyle = "#7a4a2a"; c.lineWidth = 3; rrect(c, -170, -6, 340, 12, 5); c.fill(); c.stroke();
      pos.forEach((p) => {
        c.fillStyle = "#7a4a2a"; c.fillRect(p * GAP - 1, -10, 2, 6); label(c, String(Math.abs(p)), p * GAP, 18, "#7a4a2a", 10);
        if (w[p]) { const sz = 16 + w[p].kg * 5; c.fillStyle = w[p].fixed ? "#5a35d6" : "#ff5e3a"; rrect(c, p * GAP - sz / 2, -6 - sz, sz, sz, 5); c.fill(); label(c, w[p].kg + "", p * GAP, -6 - sz / 2, "#fff", 12); }
        else { c.strokeStyle = "rgba(122,74,42,.5)"; c.setLineDash([3, 3]); c.strokeRect(p * GAP - 11, -30, 22, 22); c.setLineDash([]); }
      });
      c.restore();
      const tq = torque();
      label(c, tq === 0 ? "⚖️ מאוזן!" : tq > 0 ? "צד ימין כבד יותר" : "צד שמאל כבד יותר", 180, 22, tq === 0 ? "#17b866" : "#24124a", 15);
    });
  };

  // ---------- launch (angle + power)
  SIMS.launch = function (stage, ctrl, s) {
    const c = canvas(stage), PX = 11, X0 = 24, Y0 = 190, g = s.g || 10;
    const trails = []; let ball = null, busy = false;
    ctrl.innerHTML = slider("l-a", "📐 זווית", 15, 75, 5, 45, "°") + slider("l-p", "💥 כוח", 5, 20, 1, 10, "") + `<div class="lab-row"><button class="btn go" id="l-go">🚀 שגר!</button></div>`;
    const getA = bindSlider("l-a", "°", () => draw()), getP = bindSlider("l-p", "", () => draw());
    const space = g < 5;
    function draw() {
      if (space) { c.fillStyle = "#15123a"; c.fillRect(0, 0, c.W, c.H); ground(c, Y0, "#b9b5c9", "#6d6884"); emoji(c, "🌍", 320, 40, 30); }
      else { sky(c); ground(c, Y0); }
      for (let k = 5; k <= 30; k += 5) label(c, k + "m", X0 + k * PX, Y0 + 12, "#fff", 10);
      const tx = X0 + s.tx * PX;
      c.fillStyle = "#ff5e3a"; c.fillRect(tx - PX * 1.1, Y0 - 16, PX * 2.2, 16); c.fillStyle = "#ffd84d"; c.fillRect(tx - PX * 1.1, Y0 - 16, PX * 2.2, 4);
      emoji(c, "🎯", tx, Y0 - 30, 22);
      if (s.wall) { c.fillStyle = "#8d4f22"; c.fillRect(X0 + s.wall[0] * PX - 5, Y0 - s.wall[1] * PX, 10, s.wall[1] * PX); }
      trails.forEach((tr, i) => { c.strokeStyle = i === trails.length - 1 ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.35)"; c.setLineDash([3, 4]); c.lineWidth = 2; c.beginPath(); tr.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]); });
      const a = getA() * Math.PI / 180;
      c.save(); c.translate(X0, Y0 - 6); c.rotate(-a); c.fillStyle = "#3a3a5a"; rrect(c, -6, -7, 34, 14, 5); c.fill(); c.restore();
      c.fillStyle = "#3a3a5a"; c.beginPath(); c.arc(X0, Y0 - 4, 10, Math.PI, 0); c.fill();
      if (ball) { c.fillStyle = "#ff3b6b"; c.beginPath(); c.arc(ball.px, ball.py, 6, 0, 7); c.fill(); }
      label(c, space ? "על הירח - כוח משיכה חלש!" : `זווית ${getA()}° · כוח ${getP()}`, 180, 20, space ? "#ffd84d" : "#24124a", 14);
    }
    draw();
    $("#l-go").addEventListener("click", () => {
      if (busy || V.done) return;
      busy = true; BB.audio.play("whoosh");
      const a = getA() * Math.PI / 180, v = getP() * (space ? 0.55 : 1);
      let x = 0, y = 0, vx = v * Math.cos(a), vy = v * Math.sin(a), tr = [];
      trails.push(tr); if (trails.length > 4) trails.shift();
      anim((dt) => {
        for (let k = 0; k < 2; k++) {
          const h = dt * (space ? 0.8 : 1.1); vy -= g * h; x += vx * h; y += vy * h;
          ball = { px: X0 + x * PX, py: Y0 - 6 - y * PX }; tr.push([ball.px, ball.py]);
          if (s.wall && Math.abs(x - s.wall[0]) < 0.5 && y < s.wall[1]) { busy = false; ball = null; draw(); BB.audio.play("boing"); fail("הכדור פגע בקיר! {נסה|נסי} זווית גבוהה יותר."); return false; }
          if (y < 0 && vy < 0) {
            busy = false; const hit = Math.abs(x - s.tx) <= 1.2; ball = null; draw();
            if (hit) { BB.audio.play("star"); win(s.win); }
            else fail(x < s.tx ? `נפל ב-${x.toFixed(1)} מטר - קצר מדי!` : x > 31 ? "עף רחוק מדי!" : `נפל ב-${x.toFixed(1)} מטר - רחוק מדי!`);
            return false;
          }
        }
        draw();
      });
    });
  };

  // ---------- float or sink (predict, then watch)
  SIMS.float = function (stage, ctrl, s) {
    const c = canvas(stage); let k = 0, y = 30, vy = 0, state = "ask", floats = false, wet = false, bubbles = [];
    function draw(t) {
      sky(c, "#d7f1ff", "#f2fbff");
      const wy = 100;
      const g = c.createLinearGradient(0, wy, 0, c.H); g.addColorStop(0, "#4cc3ff"); g.addColorStop(1, "#0b5fa8");
      c.fillStyle = g; c.beginPath(); c.moveTo(0, wy); for (let x = 0; x <= 360; x += 10) c.lineTo(x, wy + Math.sin(x / 18 + t * 3) * 2.5); c.lineTo(360, 230); c.lineTo(0, 230); c.fill();
      const o = s.o[k]; if (!o) return;
      emoji(c, o[0], 180, y, 44);
      label(c, `${k + 1}/${s.o.length}: ${o[1]}`, 180, 18, "#24124a", 15);
    }
    function ask() {
      state = "ask"; y = 40; vy = 0; wet = false; bubbles = [];
      ctrl.innerHTML = `<div class="lab-row"><button class="btn share" data-f="1">🛟 ${T("יצוף")}</button><button class="btn danger" data-f="0">⚓ ${T("ישקע")}</button></div>`;
      ctrl.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => {
        if (state !== "ask") return; state = "drop"; floats = !!s.o[k][2];
        const right = (+b.dataset.f === 1) === floats; ctrl.innerHTML = ""; BB.audio.play("whoosh");
        later(1500, () => {
          if (right) { BB.audio.play("star"); say(`נכון! ${s.o[k][3]}`, "happy"); } else { V.miss++; BB.audio.play("wrong"); say(`אופס! ${s.o[k][3]}`, "oops"); }
          later(2600, () => { k++; if (k < s.o.length) { ask(); say(s.t, "", true); } else { state = "end"; win(s.win); } });
        });
      }));
    }
    anim((dt, t) => {
      if (state === "drop" || state === "end") {
        if (!wet) { vy += 600 * dt; y += vy * dt; if (y >= 100) { wet = true; BB.audio.play("whoosh", { rate: 0.7 }); } } // falling through the air
        else if (floats) { vy = 0; y += (92 + Math.sin(t * 3) * 3 - y) * Math.min(1, dt * 5); }
        else { vy = 0; y = Math.min(205, y + 70 * dt); if (Math.random() < 0.3) bubbles.push([180 + (Math.random() - 0.5) * 20, y - 10]); }
      }
      draw(t);
      bubbles.forEach((b) => { b[1] -= 50 * dt; c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(b[0], b[1], 3, 0, 7); c.fill(); });
      bubbles = bubbles.filter((b) => b[1] > 102);
    });
    ask();
  };

  // ---------- roller coaster (energy: height -> speed)
  SIMS.coaster = function (stage, ctrl, s) {
    const c = canvas(stage), PXH = 13, G0 = 205, hills = s.hills;
    let H = 3, pos = 16, dir = 1, dist = 0, busy = false, spd = 0;
    const centers = hills.map((_, i) => 130 + i * (200 / Math.max(1, hills.length)) + (hills.length === 1 ? 60 : 0));
    const yAt = (x) => { // height in meters
      if (x < 30) return H;
      let h = x < 100 ? H * (1 + Math.cos(Math.PI * (x - 30) / 70)) / 2 : 0; hills.forEach((hh, i) => { const d = Math.abs(x - centers[i]); if (d < 45) h = Math.max(h, hh * (1 + Math.cos(Math.PI * d / 45)) / 2); });
      return h;
    };
    ctrl.innerHTML = slider("c-h", "⛰️ גובה ההתחלה", 2, 10, 1, 3, " מ'") + `<div class="lab-row"><button class="btn go" id="c-go">🎢 יוצאים!</button></div>`;
    const getH = bindSlider("c-h", " מ'", (v) => { if (!busy) { H = v; pos = 16; draw(); } });
    function draw() {
      sky(c, "#ffd6e8", "#fff3f8");
      c.fillStyle = "#5a35d6"; c.beginPath(); c.moveTo(0, G0);
      for (let x = 0; x <= 360; x += 3) c.lineTo(x, G0 - yAt(x) * PXH); c.lineTo(360, 230); c.lineTo(0, 230); c.fill();
      c.strokeStyle = "#ffd84d"; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= 360; x += 3) (x ? c.lineTo(x, G0 - yAt(x) * PXH) : c.moveTo(x, G0 - yAt(x) * PXH)); c.stroke();
      hills.forEach((hh, i) => label(c, hh + " מ'", centers[i], G0 - hh * PXH - 14, "#5a35d6", 12));
      emoji(c, "🏁", 340, G0 - 16, 22);
      const y = G0 - yAt(pos) * PXH, sl = (yAt(pos + 1) - yAt(pos - 1)) / 2 * PXH;
      c.save(); c.translate(pos, y - 9); c.rotate(-Math.atan(sl)); c.fillStyle = "#ff3b6b"; rrect(c, -12, -8, 24, 14, 4); c.fill();
      c.fillStyle = "#222"; c.beginPath(); c.arc(-7, 7, 4, 0, 7); c.arc(7, 7, 4, 0, 7); c.fill(); emoji(c, "😃", 0, -12, 14); c.restore();
      label(c, busy ? `מהירות: ${spd.toFixed(1)}` : `גובה ההתחלה: ${H} מטר`, 250, 22, "#24124a", 14);
    }
    draw();
    $("#c-go").addEventListener("click", () => {
      if (busy || V.done) return;
      busy = true; pos = 30; dir = 1; dist = 0; BB.audio.play("whoosh");
      let turns = 0, back = 0;
      anim((dt) => {
        for (let k = 0; k < 10; k++) { // a little push at the start, then only gravity and friction
          const E = 2 * 10 * (H + 0.15 - yAt(pos) - dist * 0.004);
          spd = Math.sqrt(Math.max(0, E));
          if (E <= 0) { dir = -dir; turns++; }
          const sl = (yAt(pos + 0.5) - yAt(pos - 0.5)) * PXH;
          const step = Math.max(0.8, spd) * 16 * dt / 10 / Math.sqrt(1 + sl * sl);
          pos += dir * step; dist += step;
          if (pos < 30) { pos = 30; dir = 1; }
        }
        draw();
        if (pos > 335) { busy = false; BB.audio.play("star"); win(s.win); return false; }
        if (turns) back += dt; // it rolled back: show it for a moment, then explain
        if (back > 1.8) { busy = false; pos = 16; draw(); fail(`הקרונית לא הצליחה לעבור את הגבעה ונתקעה למטה. צריך להתחיל גבוה יותר!`); return false; }
      });
    });
  };

  // ---------- sound wave (pitch + loudness)
  SIMS.wave = function (stage, ctrl, s) {
    const c = canvas(stage); let won = false;
    ctrl.innerHTML = slider("w-f", "🎵 גובה הצליל (תדר)", 1, 6, 1, 1, "") + slider("w-a", "🔊 עוצמה", 1, 4, 1, 1, "") +
      `<div class="lab-row"><button class="btn share" id="w-t">🎯 ${T("{שמע|שמעי}")} את המטרה</button><button class="btn" id="w-m">🔉 הצליל שלי</button></div>`;
    const play = (f, a) => tone(220 * Math.pow(2, (f - 1) / 3), 0.5, 0.05 * a, "sine");
    const check = () => { if (!won && getF() === s.f && getA() === s.a) { won = true; later(500, () => win(s.win)); } };
    const getF = bindSlider("w-f", "", (f) => { play(f, getA()); check(); }), getA = bindSlider("w-a", "", (a) => { play(getF(), a); check(); });
    $("#w-t").addEventListener("click", () => play(s.f, s.a)); $("#w-m").addEventListener("click", () => play(getF(), getA()));
    anim((dt, t) => {
      c.fillStyle = "#1b0f4a"; c.fillRect(0, 0, c.W, c.H);
      c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 115); c.lineTo(360, 115); c.stroke();
      const wave = (f, a, col, dash) => { c.strokeStyle = col; c.lineWidth = dash ? 3 : 4; c.setLineDash(dash ? [6, 6] : []); c.beginPath();
        for (let x = 0; x <= 360; x += 2) { const y = 115 - Math.sin(x / 360 * Math.PI * 2 * f - t * 4) * a * 20; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]); };
      wave(s.f, s.a, "rgba(255,255,255,.7)", true); wave(getF(), getA(), won ? "#4ff08f" : "#ffd84d", false);
      label(c, "- - - המטרה", 300, 16, "#fff", 12); label(c, "—— הגל שלי", 64, 16, "#ffd84d", 12);
    });
  };

  // ---------- drive a two-wheel robot (left/right motor speeds)
  function driveSim(l, r, steps, cb) { let x = 60, y = 195, a = -Math.PI / 2; const dt = 0.02; for (let i = 0; i < steps; i++) { const v = (l + r) / 2 * 16, w = (r - l) / 2 * 16 / 22; a -= w * dt; x += Math.cos(a) * v * dt; y += Math.sin(a) * v * dt; if (cb) cb(x, y, a); } return { x, y, a }; }
  SIMS.drive = function (stage, ctrl, s) {
    const c = canvas(stage), N = 125, tgt = driveSim(s.sol[0], s.sol[1], N); let trail = [], bot = { x: 60, y: 195, a: -Math.PI / 2 }, busy = false;
    ctrl.innerHTML = slider("d-l", "⚙️ גלגל שמאל", 0, 5, 1, 3, "") + slider("d-r", "⚙️ גלגל ימין", 0, 5, 1, 3, "") + `<div class="lab-row"><button class="btn go" id="d-go">▶ סע!</button></div>`;
    const getL = bindSlider("d-l", ""), getR = bindSlider("d-r", "");
    function draw() {
      c.fillStyle = "#eef3ff"; c.fillRect(0, 0, c.W, c.H);
      c.strokeStyle = "rgba(90,53,214,.08)"; c.lineWidth = 1; for (let x = 0; x < 360; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 230); c.stroke(); } for (let y = 0; y < 230; y += 20) { c.beginPath(); c.moveTo(0, y); c.lineTo(360, y); c.stroke(); }
      c.fillStyle = "rgba(79,240,143,.35)"; c.beginPath(); c.arc(tgt.x, tgt.y, 24, 0, 7); c.fill(); emoji(c, "🔋", tgt.x, tgt.y, 24);
      c.strokeStyle = "#ff5e3a"; c.lineWidth = 3; c.beginPath(); trail.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
      drawBot(c, bot.x, bot.y, bot.a, 1.1);
    }
    draw();
    $("#d-go").addEventListener("click", () => {
      if (busy || V.done) return;
      busy = true; trail = []; const path = []; driveSim(getL(), getR(), N, (x, y, a) => path.push({ x, y, a })); BB.audio.play("whoosh");
      let i = 0;
      anim(() => {
        i = Math.min(path.length - 1, i + 2); bot = path[i]; trail.push([bot.x, bot.y]); draw();
        if (i >= path.length - 1) {
          busy = false;
          if (Math.hypot(bot.x - tgt.x, bot.y - tgt.y) < 26) { BB.audio.play("star"); win(s.win); }
          else { fail(s.sol[0] === s.sol[1] ? (getL() === getR() ? (getL() < s.sol[0] ? "ישר - מצוין! אבל קצר מדי. קצת יותר מהר." : "ישר - אבל רחוק מדי. קצת יותר לאט.") : "הרובוט פנה הצידה. כדי לנסוע ישר צריך מהירות שווה בשני הגלגלים.") : getL() === getR() ? "הרובוט נסע ישר. כדי לפנות, גלגל אחד צריך להסתובב מהר יותר מהשני!" : "לא הגעת לסוללה. {שנה|שני} את המהירויות {ונסה|ונסי} שוב."); later(1300, () => { bot = { x: 60, y: 195, a: -Math.PI / 2 }; trail = []; draw(); }); }
          return false;
        }
      });
    });
  };

  // ---------- robot arm (two joints)
  SIMS.arm = function (stage, ctrl, s) {
    const c = canvas(stage), BX = 180, BY = 205, L1 = 95, L2 = 80;
    const fk = (a1, a2) => { const r1 = a1 * Math.PI / 180, r2 = (a1 + a2) * Math.PI / 180; const ex = BX - Math.cos(r1) * L1, ey = BY - Math.sin(r1) * L1; return { ex, ey, hx: ex - Math.cos(r2) * L2, hy: ey - Math.sin(r2) * L2 }; };
    const tgt = fk(s.sol[0], s.sol[1]); let held = false, lift = 0;
    ctrl.innerHTML = slider("a-1", "💪 כתף", 0, 180, 10, 90, "°") + slider("a-2", "🦾 מרפק", -150, 150, 10, 0, "°") + `<div class="lab-row"><button class="btn go" id="a-go">🤏 תפוס!</button></div>`;
    const get1 = bindSlider("a-1", "°"), get2 = bindSlider("a-2", "°");
    anim(() => {
      const p = fk(get1(), get2());
      c.fillStyle = "#f3efff"; c.fillRect(0, 0, c.W, c.H); c.fillStyle = "#cfc6ef"; c.fillRect(0, BY + 6, 360, 30);
      if (!held) { emoji(c, s.obj || "🧸", tgt.hx, tgt.hy, 30); c.strokeStyle = "rgba(255,94,58,.5)"; c.setLineDash([3, 3]); c.beginPath(); c.arc(tgt.hx, tgt.hy, 20, 0, 7); c.stroke(); c.setLineDash([]); }
      c.lineCap = "round"; c.strokeStyle = "#5a35d6"; c.lineWidth = 14; c.beginPath(); c.moveTo(BX, BY); c.lineTo(p.ex, p.ey); c.stroke();
      c.strokeStyle = "#8f6bff"; c.lineWidth = 11; c.beginPath(); c.moveTo(p.ex, p.ey); c.lineTo(p.hx, p.hy); c.stroke();
      c.fillStyle = "#ffd84d"; [[BX, BY, 11], [p.ex, p.ey, 8]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
      c.strokeStyle = "#333"; c.lineWidth = 4; c.beginPath(); c.arc(p.hx, p.hy, 9, 0.5, 5.8); c.stroke();
      if (held) { lift = Math.min(1, lift + 0.02); emoji(c, s.obj || "🧸", p.hx, p.hy, 30); }
      c.fillStyle = "#3a3a5a"; rrect(c, BX - 30, BY, 60, 14, 6); c.fill();
    });
    $("#a-go").addEventListener("click", () => {
      if (V.done) return;
      const p = fk(get1(), get2()), d = Math.hypot(p.hx - tgt.hx, p.hy - tgt.hy);
      if (d < 18) { held = true; BB.audio.play("star"); win(s.win); }
      else fail(`היד רחוקה מהחפץ (${Math.round(d)} פיקסלים). {הזז|הזיזי} את הכתף והמרפק.`);
    });
  };

  const H = { later, anim, canvas, rrect, sky, ground, arrow, label, emoji, slider, bindSlider, say, win, fail, T, V }; // for lab2.js
  return { H, start, leave, driveSim, next, prev, answer, LAB, DEMOS, SIMS, circuitState, V, isLab: (s) => LAB.includes(s) };
})();
