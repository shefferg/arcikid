// מוח גדול - more lab simulations and demos: aviation, coding and space.
// Aviation: wing, plane, balloon, drone, fly. Space: lander, orbit, phase, stars. Coding: turtle, pixel, binary, cipher, swap, guess. Any: order.
"use strict";
(function () {
  const { later, anim, canvas, rrect, sky, ground, arrow, label, emoji, slider, bindSlider, say, win, fail, T, V } = BB.lab.H;
  const { SIMS, DEMOS } = BB.lab;
  BB.lab.LAB.push("aviation", "coding", "space");
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const TAU = Math.PI * 2, play = (n, o) => BB.audio.play(n, o);
  const starField = (n) => [...Array(n)].map((_, i) => [(Math.abs(Math.sin(i * 12.99) * 4375.85) % 1) * 360, (Math.abs(Math.sin(i * 78.23 + 2) * 9631.4) % 1) * 230, 0.8 + (i % 3) * 0.6]);
  const STARS = starField(70);
  function space(c, t) { c.fillStyle = "#0d0833"; c.fillRect(0, 0, c.W, c.H); c.fillStyle = "#fff"; STARS.forEach((s) => { c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin((t || 0) + s[0])); c.fillRect(s[0], s[1], s[2], s[2]); }); c.globalAlpha = 1; }
  function cloud(c, x, y, s) { c.fillStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.arc(x, y, 12 * s, 0, TAU); c.arc(x + 14 * s, y - 6 * s, 15 * s, 0, TAU); c.arc(x + 30 * s, y, 12 * s, 0, TAU); c.fill(); }
  function plane(c, x, y, ang, s) { // side view, nose to the right
    c.save(); c.translate(x, y); c.rotate(ang || 0); c.scale(s || 1, s || 1);
    c.fillStyle = "#e8384f"; c.beginPath(); c.moveTo(-30, -4); c.lineTo(-40, -22); c.lineTo(-28, -22); c.lineTo(-14, -5); c.fill();
    const g = c.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, "#fff"); g.addColorStop(1, "#b9cbe8"); c.fillStyle = g; c.strokeStyle = "#45608f"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-36, -5); c.quadraticCurveTo(0, -12, 28, -7); c.quadraticCurveTo(42, -1, 30, 6); c.quadraticCurveTo(0, 11, -36, -1); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#38a8ff"; c.beginPath(); c.moveTo(22, -7); c.quadraticCurveTo(34, -5, 35, -2); c.lineTo(24, -2); c.fill();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-18 + i * 9, -3, 2, 0, TAU); c.fill(); }
    c.fillStyle = "#e8384f"; c.beginPath(); c.moveTo(8, 2); c.lineTo(-16, 17); c.lineTo(-24, 17); c.lineTo(-8, 2); c.fill(); c.restore();
  }
  function foil(c, x, y, ang, s) { // wing cross-section, leading edge to the left
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
    const g = c.createLinearGradient(0, -20, 0, 12); g.addColorStop(0, "#fff"); g.addColorStop(1, "#8fa6d0"); c.fillStyle = g; c.strokeStyle = "#45608f"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-60, 2); c.bezierCurveTo(-62, -22, -10, -24, 62, 6); c.bezierCurveTo(10, 8, -50, 14, -60, 2); c.fill(); c.stroke(); c.restore();
  }
  function wind(c, t, speed, y0, ang, stall) { // streamlines bending around the wing
    c.lineWidth = 2;
    for (let k = -4; k <= 4; k++) {
      c.strokeStyle = "rgba(58,123,213,.5)"; c.setLineDash([16, 12]); c.lineDashOffset = -t * speed * 22; c.beginPath();
      for (let x = 0; x <= 360; x += 6) {
        const d = (x - 180) / 70, near = Math.exp(-d * d), side = k > 0 ? 1 : -1;
        let y = y0 + k * 17 + side * (k ? 14 : 0) * near * (1 / (Math.abs(k) * 0.5 + 0.5)) + (x > 180 ? (x - 180) * Math.sin(ang) * 0.45 : 0);
        if (stall && x > 170 && k <= 0) y += Math.sin(x / 9 + t * 9 + k * 2) * 9;
        x ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke(); c.setLineDash([]);
    }
  }
  function holdBtn(id, fn) { // press and hold, with a finger or the mouse
    const b = $(id), set = (v) => (e) => { if (v) e.preventDefault(); b.classList.toggle("held", v); fn(v); };
    b.addEventListener("pointerdown", set(true)); ["pointerup", "pointerleave", "pointercancel"].forEach((n) => b.addEventListener(n, set(false)));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ================================================================ demos
  Object.assign(DEMOS, {
    lift(c) { anim((dt, t) => { sky(c); const a = 0.12 + Math.sin(t) * 0.08; wind(c, t, 5, 125, a); foil(c, 180, 120, a, 1); arrow(c, 180, 92, 180, 36, "#17b866", 7); label(c, "עילוי", 226, 50, "#17a05a", 16); arrow(c, 290, 150, 300, 196, "#3a7bd5", 4); label(c, "אוויר נדחף למטה", 296, 212, "#3a7bd5", 13); }); },
    forces(c) { anim((dt, t) => { sky(c); cloud(c, 380 - (t * 40) % 460, 50, 1); cloud(c, 380 - (t * 40 + 230) % 460, 190, 0.8); const y = 118 + Math.sin(t * 2) * 3; plane(c, 180, y, 0, 1.5);
      arrow(c, 180, y - 24, 180, 38, "#17b866", 6); arrow(c, 180, y + 30, 180, 200, "#e8384f", 6); arrow(c, 244, y, 308, y, "#ff9a00", 6); arrow(c, 112, y, 52, y, "#7a5bd6", 6);
      label(c, "עילוי", 218, 46, "#17a05a", 15); label(c, "משקל", 220, 196, "#e8384f", 15); label(c, "דחף", 290, y - 18, "#d97a00", 15); label(c, "גרר", 66, y - 18, "#7a5bd6", 15); }); },
    jet(c) { anim((dt, t) => { sky(c, "#9adcff", "#eefaff"); c.fillStyle = "#8795b5"; rrect(c, 90, 75, 180, 80, 34); c.fill(); c.fillStyle = "#33405f"; c.beginPath(); c.ellipse(262, 115, 14, 36, 0, 0, TAU); c.fill();
      c.save(); c.translate(262, 115); c.scale(0.4, 1); c.rotate(t * 12); c.fillStyle = "#dfe7f7"; for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.ellipse(0, -18, 5, 16, 0, 0, TAU); c.fill(); } c.restore();
      const g = c.createRadialGradient(170, 115, 4, 170, 115, 34); g.addColorStop(0, "#fff3a0"); g.addColorStop(1, "rgba(255,90,20,0)"); c.fillStyle = g; c.beginPath(); c.arc(170, 115, 34 + Math.sin(t * 20) * 3, 0, TAU); c.fill();
      for (let i = 0; i < 14; i++) { const k = (t * 1.6 + i / 14) % 1; c.fillStyle = `rgba(255,${Math.round(190 - k * 120)},60,${1 - k})`; c.beginPath(); c.arc(90 - k * 84, 115 + Math.sin(i * 2.4) * 20 * (0.5 + k), 6 + k * 6, 0, TAU); c.fill(); }
      arrow(c, 340, 115, 296, 115, "#3a7bd5", 5); label(c, "אוויר נכנס", 310, 92, "#3a7bd5", 13); arrow(c, 130, 190, 230, 190, "#17b866", 7); label(c, "המטוס נדחף קדימה", 180, 212, "#17a05a", 14); label(c, "גז חם יוצא", 50, 70, "#e8384f", 13); }); },
    rotor(c) { anim((dt, t) => { sky(c); const y = 125 + Math.sin(t * 1.6) * 10; for (let i = 0; i < 6; i++) { const k = (t * 1.4 + i / 6) % 1; arrow(c, 120 + i * 24, y - 30 + k * 80, 120 + i * 24, y - 14 + k * 80, `rgba(58,123,213,${0.6 - k * 0.5})`, 3); }
      c.fillStyle = "#ff9a3c"; c.beginPath(); c.ellipse(180, y, 42, 24, 0, 0, TAU); c.fill(); c.fillRect(90, y - 6, 60, 9); c.fillStyle = "#bfeaff"; c.beginPath(); c.ellipse(198, y - 3, 20, 14, 0, 0, TAU); c.fill();
      c.fillStyle = "#555"; c.fillRect(178, y - 38, 5, 16); const w = Math.abs(Math.cos(t * 16)) * 74 + 8; rrect(c, 180 - w, y - 41, w * 2, 5, 2); c.fill(); c.save(); c.translate(92, y - 4); c.rotate(t * 18); c.fillRect(-14, -2, 28, 4); c.restore();
      arrow(c, 250, y, 250, y - 60, "#17b866", 6); label(c, "הלהבים דוחפים אוויר למטה", 180, 18, "#24124a", 15); }); },
    solar(c) { const P = [[38, 4, "#c9b8a0", 4.1], [54, 6, "#ffcf7a", 1.6], [72, 7, "#4aa8ff", 1], [90, 5, "#ff6a3c", 0.53], [118, 13, "#e0a878", 0.28], [148, 11, "#f0d58a", 0.2], [168, 8, "#9ae8ea", 0.14], [184, 8, "#4a6bff", 0.11]];
      anim((dt, t) => { space(c, t); const g = c.createRadialGradient(180, 115, 6, 180, 115, 46); g.addColorStop(0, "#fff6b0"); g.addColorStop(0.45, "#ffb52e"); g.addColorStop(1, "rgba(255,140,20,0)"); c.fillStyle = g; c.beginPath(); c.arc(180, 115, 46, 0, TAU); c.fill();
        P.forEach(([r, s, col, sp], i) => { c.strokeStyle = "rgba(255,255,255,.16)"; c.lineWidth = 1; c.beginPath(); c.ellipse(180, 115, r, r * 0.55, 0, 0, TAU); c.stroke(); const a = -t * sp * 0.8 + i * 1.9, x = 180 + Math.cos(a) * r, y = 115 + Math.sin(a) * r * 0.55; c.fillStyle = col; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); if (i === 5) { c.strokeStyle = "#ffe9b0"; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 18, 5, -0.3, 0, TAU); c.stroke(); } }); }); },
    daynight(c) { anim((dt, t) => { space(c, t); emoji(c, "☀️", 36, 115, 60); c.fillStyle = "rgba(255,230,120,.14)"; c.beginPath(); c.moveTo(60, 100); c.lineTo(220, 55); c.lineTo(220, 175); c.lineTo(60, 130); c.fill();
      const cx = 220, cy = 115, R = 60; c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip(); c.fillStyle = "#2f8fe8"; c.fillRect(cx - R, cy - R, R * 2, R * 2); c.fillStyle = "#5fc46a";
      for (let i = 0; i < 4; i++) { const a = t * 0.8 + i * 1.57; if (Math.cos(a) > -0.3) { c.beginPath(); c.ellipse(cx + Math.sin(a) * R, cy - 14 + (i % 2) * 34, 20 * Math.max(0.1, Math.cos(a)), 16, 0, 0, TAU); c.fill(); } }
      c.fillStyle = "rgba(5,0,40,.72)"; c.fillRect(cx, cy - R, R, R * 2); c.restore();
      const a = t * 0.8, kx = cx + Math.sin(a) * R; if (Math.cos(a) > -0.1) { c.fillStyle = "#ff3b6b"; c.beginPath(); c.arc(kx, cy, 6, 0, TAU); c.fill(); label(c, kx < cx ? "אצלנו יום!" : "אצלנו לילה", kx, cy - 76, "#ffd84d", 14); } label(c, "כדור הארץ מסתובב סביב עצמו ב-24 שעות", 180, 214, "#ffd84d", 13); }); },
    rocket(c) { anim((dt, t) => { const k = (t % 6) / 6; c.fillStyle = `rgb(${120 - k * 110},${200 - k * 190},${255 - k * 200})`; c.fillRect(0, 0, 360, 230); if (k > 0.45) { c.globalAlpha = Math.min(1, (k - 0.45) * 3); STARS.forEach((s) => { c.fillStyle = "#fff"; c.fillRect(s[0], s[1], s[2], s[2]); }); c.globalAlpha = 1; }
      const y = 130 - Math.min(40, k * 90); const drop = Math.max(0, k - 0.5) * 300; // the empty first stage falls away
      c.save(); c.translate(180, y); c.fillStyle = "#f4f6ff"; c.beginPath(); c.moveTo(0, -58); c.quadraticCurveTo(15, -36, 13, 0); c.lineTo(-13, 0); c.quadraticCurveTo(-15, -36, 0, -58); c.fill(); c.fillStyle = "#38a8ff"; c.beginPath(); c.arc(0, -26, 6, 0, TAU); c.fill();
      c.save(); c.translate(drop * 0.35, drop); c.rotate(drop / 90); c.fillStyle = "#e8384f"; rrect(c, -13, 2, 26, 44, 3); c.fill(); c.fillStyle = "#a41c30"; c.beginPath(); c.moveTo(-13, 30); c.lineTo(-25, 50); c.lineTo(-13, 46); c.moveTo(13, 30); c.lineTo(25, 50); c.lineTo(13, 46); c.fill(); c.restore();
      const fy = k < 0.5 ? 48 : 2; c.fillStyle = "#ffb52e"; c.beginPath(); c.moveTo(-9, fy); c.lineTo(0, fy + 34 + Math.sin(t * 40) * 8); c.lineTo(9, fy); c.fill(); c.restore();
      label(c, k < 0.5 ? "האש דוחפת למטה - הרקטה עולה למעלה" : "השלב הריק מתנתק, והרקטה קלה יותר", 180, 20, k < 0.35 ? "#24124a" : "#ffd84d", 14); }); },
    bits(c) { anim((dt, t) => { c.fillStyle = "#101437"; c.fillRect(0, 0, 360, 230); const n = Math.floor(t * 1.2) % 16; [8, 4, 2, 1].forEach((v, i) => { const on = n & v, x = 50 + i * 86; c.fillStyle = on ? "#ffd84d" : "#2b315f"; c.beginPath(); c.arc(x, 100, 30, 0, TAU); c.fill(); label(c, on ? "1" : "0", x, 101, on ? "#6b3a00" : "#fff", 28); label(c, String(v), x, 150, "#fff", 18); }); label(c, "המספר: " + n, 180, 200, "#ffd84d", 24); label(c, "ארבע נורות סופרות עד 15", 180, 28, "#fff", 15); }); },
    loop(c) { anim((dt, t) => { c.fillStyle = "#f3efff"; c.fillRect(0, 0, 360, 230); const k = (t * 0.8) % 4.6, P = [[120, 175], [240, 175], [240, 55], [120, 55], [120, 175]]; c.strokeStyle = "#5a35d6"; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(...P[0]); const m = Math.min(4, k), i = Math.floor(m), f = m - i; for (let j = 1; j <= i; j++) c.lineTo(...P[j]); let x = P[i][0], y = P[i][1]; if (i < 4) { x += (P[i + 1][0] - x) * f; y += (P[i + 1][1] - y) * f; c.lineTo(x, y); } c.stroke(); emoji(c, "🐢", x, y, 34); label(c, `סיבוב ${Math.min(4, i + 1)} מתוך 4`, 180, 115, "#5a35d6", 16); label(c, "חזור 4 פעמים: קדימה, פנה 90°", 180, 22, "#24124a", 15); }); },
  });

  // ================================================================ aviation
  // ---------- wind tunnel: angle + speed -> lift must match the weight; too steep = stall
  const wingLift = (v, a) => v * v * (a > 15 ? 0.22 : 0.25 + 0.08 * a);
  SIMS.wing = function (stage, ctrl, s) {
    const c = canvas(stage);
    ctrl.innerHTML = slider("wg-v", "💨 מהירות", 1, 10, 1, 3, "") + slider("wg-a", "📐 זווית הכנף", 0, 24, 2, 0, "°") + `<div class="lab-row"><button class="btn go" id="wg-go">🛫 לבדוק!</button></div>`;
    const gv = bindSlider("wg-v", ""), ga = bindSlider("wg-a", "°"); let off = 0, vy = 0, test = 0;
    anim((dt, t) => {
      const v = gv(), a = ga(), L = wingLift(v, a), stall = a > 15;
      if (test > 0) { test -= dt; off = Math.max(-34, Math.min(34, off + vy * dt)); } else off += (0 - off) * Math.min(1, dt * 3);
      sky(c); wind(c, t, v, 125, a * Math.PI / 180, stall); foil(c, 180, 122 + off, a * Math.PI / 180, 0.9);
      arrow(c, 180, 100 + off, 180, 100 + off - Math.min(74, 8 + L * 1.6), "#17b866", 7); arrow(c, 206, 136 + off, 206, 136 + off + Math.min(74, 8 + s.w * 1.6), "#e8384f", 7);
      label(c, "עילוי " + Math.round(L), 128, 44, "#17a05a", 15); label(c, "משקל " + s.w, 262, 200, "#e8384f", 15); if (stall) label(c, "⚠️ הזדקרות!", 286, 30, "#e8384f", 16);
    });
    $("#wg-go").addEventListener("click", () => {
      if (test > 0 || V.done) return;
      const L = wingLift(gv(), ga()), d = (L - s.w) / s.w; test = 1.4; const stall = ga() > 15, ok = !stall && Math.abs(d) <= 0.12; vy = ok ? 0 : d > 0 && !stall ? -30 : 30; play("whoosh");
      later(1100, () => {
        if (ok) win(s.win);
        else if (stall) fail("הזדקרות! 😮 הזווית תלולה מדי, האוויר נפרד מהכנף והעילוי נעלם. {הורד|הורידי} את הזווית.");
        else fail(d < 0 ? "העילוי קטן מהמשקל, והמטוס יורד. צריך עוד מהירות או עוד זווית." : "העילוי גדול מדי, והמטוס ממשיך לטפס. קצת פחות!");
      });
    });
  };
  // ---------- paper plane: change one thing at a time
  const paperRange = (nose, wing, ang) => 32 * [0.35, 0.7, 1, 0.75, 0.45][nose] * [0.65, 1, 0.85][wing - 1] * ({ 0: 0.75, 10: 1, 20: 0.85, 30: 0.6, 40: 0.4 })[ang];
  SIMS.plane = function (stage, ctrl, s) {
    const c = canvas(stage), X0 = 30, PX = 9.6; let k = -1, R = 0, last = [], nose = 0;
    ctrl.innerHTML = slider("pp-n", "📎 אטבים באף", 0, 4, 1, 0, "") + slider("pp-w", "📏 רוחב כנפיים", 1, 3, 1, 1, "") + slider("pp-a", "📐 זווית זריקה", 0, 40, 10, 30, "°") + `<div class="lab-row"><button class="btn go" id="pp-go">✈️ לזרוק!</button></div>`;
    const gn = bindSlider("pp-n", ""), gw = bindSlider("pp-w", ""), ga = bindSlider("pp-a", "°");
    const at = (u) => { const y = 78 * (1 - u) + Math.sin(u * Math.PI) * ga() * 0.9 + (nose < 2 ? Math.sin(u * 15) * (2 - nose) * 7 * (1 - u) : 0) - (nose > 2 ? Math.sin(u * Math.PI) * (nose - 2) * 13 : 0); return [X0 + u * R * PX, 196 - Math.max(0, y)]; };
    anim((dt) => {
      sky(c); cloud(c, 250, 50, 1); ground(c, 200); emoji(c, "🧒", 14, 178, 38);
      for (let m = 5; m <= 30; m += 5) label(c, m + "m", X0 + m * PX, 213, "#fff", 10);
      const gx = X0 + s.min * PX; c.fillStyle = "rgba(255,216,77,.55)"; c.fillRect(gx, 196, 360 - gx, 6); emoji(c, "🚩", gx + 6, 184, 24);
      last.forEach((r, i) => { emoji(c, "📄", X0 + r * PX, 194, 13); label(c, String(i + 1), X0 + r * PX, 180, "#24124a", 11); });
      let x = X0 + 6, y = 118, a = -ga() * Math.PI / 180;
      if (k >= 0) { k = Math.min(1, k + dt / 1.9); [x, y] = at(k); const [x2, y2] = at(Math.min(1, k + 0.02)); a = k < 0.97 ? Math.atan2(y2 - y, x2 - x) : 0; }
      const w = gw(); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "#fff"; c.strokeStyle = "#45608f"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(18, 0); c.lineTo(-14, -4 - w * 4); c.lineTo(-8, 0); c.lineTo(-14, 7); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#e8384f"; for (let i = 0; i < gn(); i++) c.fillRect(10 - i * 4, -2, 2.5, 5); c.restore();
      if (k === 1) {
        k = -1; last.push(R); if (last.length > 5) last.shift();
        if (R >= s.min) { play("star"); win(s.win); }
        else fail(`${R.toFixed(1)} מטר. ` + (nose < 2 ? "האף קל מדי והמטוס מתנדנד." : nose > 2 ? "האף כבד מדי והמטוס צולל." : "האף מאוזן! {נסה|נסי} לשנות כנפיים או זווית.") + " טיפ: לשנות רק דבר אחד בכל פעם!");
      }
    });
    $("#pp-go").addEventListener("click", () => { if (k >= 0 || V.done) return; nose = gn(); R = paperRange(nose, gw(), ga()); k = 0; play("whoosh"); });
  };
  // ---------- hot-air balloon: hotter air -> higher
  SIMS.balloon = function (stage, ctrl, s) {
    const c = canvas(stage); let h = 0, held = 0, won = false;
    ctrl.innerHTML = slider("bl-t", "🔥 חום האוויר", 20, 120, 5, 20, "°"); const gt = bindSlider("bl-t", "°");
    const alt = (T0) => Math.max(0, Math.min(1, (T0 - 40) / 80)), Y = (a) => 172 - a * 130;
    anim((dt, t) => {
      const goal = alt(gt()); h += (goal - h) * Math.min(1, dt * 0.9);
      sky(c, "#5fb8ff", "#e8f7ff"); cloud(c, (t * 9) % 420 - 50, 60, 1.1); cloud(c, 300 - (t * 6) % 380, 120, 0.8); ground(c, 200);
      c.fillStyle = "rgba(79,240,143,.4)"; c.fillRect(0, Y(s.band[1]) - 6, 360, Y(s.band[0]) - Y(s.band[1]) + 12); label(c, "לכאן!", 320, (Y(s.band[0]) + Y(s.band[1])) / 2, "#0d8247", 15);
      const x = 170 + Math.sin(t * 0.8) * 8 * h, y = Y(h); c.fillStyle = "#8d5a2b"; rrect(c, x - 9, y + 12, 18, 13, 3); c.fill(); c.strokeStyle = "#6b4a2a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 8, y + 12); c.lineTo(x - 16, y - 6); c.moveTo(x + 8, y + 12); c.lineTo(x + 16, y - 6); c.stroke();
      ["#ff4f81", "#ffd84d", "#38c6ff", "#ffd84d", "#ff4f81"].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y - 24, 27 * (1 - i * 0.22), 29, 0, 0, TAU); c.fill(); }); const f = (gt() - 20) / 100 * 13; if (f > 1) { c.fillStyle = "#ff8a00"; c.beginPath(); c.moveTo(x - 4, y + 9); c.lineTo(x, y + 7 - f); c.lineTo(x + 4, y + 9); c.fill(); }
      const inside = h >= s.band[0] && h <= s.band[1]; held = inside ? held + dt : 0; if (held > 1.2 && !won) { won = true; win(s.win); }
    });
  };
  // ---------- hover a drone inside the green band
  SIMS.drone = function (stage, ctrl, s) {
    const c = canvas(stage); let y = 190, vy = 0, on = false, held = 0, won = false; const need = s.hold || 2.5;
    ctrl.innerHTML = `<div class="lab-row"><button class="btn go hold" id="dr-up">⬆️ ${T("{לחץ והחזק|לחצי והחזיקי}")}</button></div>`; holdBtn("#dr-up", (v) => { on = v; });
    anim((dt, t) => {
      if (won) { y += ((s.band[0] + s.band[1]) / 2 - y) * dt * 3; } else { vy += (on ? -95 : 85) * dt; vy *= 1 - 0.9 * dt; y += vy * dt; if (y > 190) { y = 190; vy = Math.min(0, vy); } if (y < 20) { y = 20; vy = Math.max(0, vy); } }
      sky(c); cloud(c, 60, 50, 0.9); ground(c, 206); c.fillStyle = "rgba(79,240,143,.4)"; c.fillRect(0, s.band[0], 360, s.band[1] - s.band[0]);
      c.fillStyle = "#33405f"; rrect(c, 158, y - 7, 44, 14, 6); c.fill(); c.fillRect(138, y - 9, 84, 4); c.fillStyle = "#5ff2ff"; c.beginPath(); c.arc(180, y + 2, 4, 0, TAU); c.fill();
      [140, 220].forEach((x) => { const w = (on || won ? 24 : 14) * Math.abs(Math.cos(t * 25)) + 3; c.fillStyle = "#e8384f"; rrect(c, x - w, y - 15, w * 2, 4, 2); c.fill(); if (on) for (let i = 0; i < 3; i++) { const k = (t * 3 + i / 3) % 1; c.fillStyle = `rgba(58,123,213,${0.5 - k * 0.5})`; c.fillRect(x - 6 + i * 5, y + k * 30, 2, 9); } });
      const ins = y > s.band[0] && y < s.band[1]; held = ins ? held + dt : Math.max(0, held - dt * 2); c.fillStyle = "rgba(0,0,0,.2)"; rrect(c, 100, 10, 160, 12, 6); c.fill(); c.fillStyle = "#17b866"; rrect(c, 100, 10, 160 * Math.min(1, won ? 1 : held / need), 12, 6); c.fill();
      if (held >= need && !won) { won = true; win(s.win); }
    });
  };
  // ---------- fly through the rings with the elevator
  SIMS.fly = function (stage, ctrl, s) {
    const c = canvas(stage), GAP = 150; let x, y, vy, dir = 0, got, run = false;
    const reset = () => { x = 0; y = 115; vy = 0; got = []; }; reset();
    ctrl.innerHTML = `<div class="lab-row"><button class="btn go" id="fl-go">🛫 ממריאים!</button></div><div class="lab-row"><button class="btn hold" id="fl-d">⬇️ לרדת</button><button class="btn hold" id="fl-u">⬆️ לעלות</button></div>`;
    holdBtn("#fl-u", (v) => { dir = v ? -1 : 0; }); holdBtn("#fl-d", (v) => { dir = v ? 1 : 0; });
    $("#fl-go").addEventListener("click", () => { if (run || V.done) return; reset(); run = true; play("whoosh"); });
    anim((dt, t) => {
      if (run) {
        x += 72 * dt; vy += (dir * 95 - vy) * Math.min(1, dt * 5); y = Math.max(20, Math.min(195, y + vy * dt));
        s.rings.forEach((ry, i) => { const rx = (i + 1) * GAP; if (got[i] === undefined && x >= rx) { got[i] = Math.abs(y - ry) < 27; play(got[i] ? "star" : "boing"); } });
        if (x > s.rings.length * GAP + 70) { run = false; const n = got.filter(Boolean).length; if (n >= s.need) win(s.win); else fail(`עברת ב-${n} טבעות מתוך ${s.rings.length}. צריך ${s.need}. {התחל|התחילי} לעלות או לרדת קצת לפני הטבעת!`); }
      } else vy *= 0.9;
      sky(c); for (let i = 0; i < 9; i++) cloud(c, ((i * 137 - x * 0.5) % 480 + 480) % 480 - 50, 30 + (i * 53) % 150, 0.5 + (i % 3) * 0.25); ground(c, 212);
      const ring = (i, front) => { const sx = 90 + (i + 1) * GAP - x; if (sx < -30 || sx > 390) return; c.strokeStyle = got[i] ? "#17b866" : got[i] === false ? "#b9c0cf" : "#ff9a00"; c.lineWidth = 6; c.beginPath(); c.ellipse(sx, s.rings[i], 11, 30, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : Math.PI * 1.5); c.stroke(); };
      s.rings.forEach((_, i) => ring(i, false)); plane(c, 90, y, vy / 220, 0.85); s.rings.forEach((_, i) => ring(i, true));
      label(c, `⭕ ${got.filter(Boolean).length}/${s.need}`, 320, 20, "#24124a", 16);
    });
  };

  // ================================================================ space
  // ---------- land softly
  SIMS.lander = function (stage, ctrl, s) {
    const c = canvas(stage), g = s.g || 20, LIM = 24; let y, vy, fuel, on = false, run = false, crash = 0, landed = false;
    const reset = () => { y = 40; vy = 0; fuel = s.fuel || 5; }; reset();
    ctrl.innerHTML = `<div class="lab-row"><button class="btn go" id="ln-go">▶ להתחיל</button><button class="btn home hold" id="ln-up">🔥 ${T("{החזק|החזיקי}")} מנוע</button></div>`;
    holdBtn("#ln-up", (v) => { on = v; });
    $("#ln-go").addEventListener("click", () => { if (run || V.done) return; reset(); run = true; play("whoosh"); });
    anim((dt, t) => {
      const burn = run && on && fuel > 0;
      if (run) { if (burn) fuel -= dt; vy += (burn ? -g * 1.6 : g) * dt; y = Math.max(20, y + vy * dt);
        if (y >= 178) { y = 178; run = false; if (vy <= LIM) { landed = true; play("star"); win(s.win); } else { crash = 1; play("capture"); fail("בום! 💥 נחיתה מהירה מדי. {החזק|החזיקי} את המנוע קרוב לקרקע, עד שהמהירות ירוקה."); } vy = 0; } }
      crash = Math.max(0, crash - dt * 0.7); space(c, t); emoji(c, s.mars ? "🌞" : "🌍", 312, 46, s.mars ? 20 : 34); ground(c, 200, s.mars ? "#d9703c" : "#c9c5d6", s.mars ? "#8a3a1c" : "#77728c");
      c.fillStyle = "rgba(0,0,0,.15)"; [[50, 214, 20], [130, 222, 14], [290, 212, 24]].forEach(([x, yy, r]) => { c.beginPath(); c.ellipse(x, yy, r, r * 0.28, 0, 0, TAU); c.fill(); }); c.fillStyle = "#4ff08f"; c.fillRect(146, 199, 68, 4);
      if (crash > 0) emoji(c, "💥", 180, 176, 40 + crash * 30); else {
        if (burn) { c.fillStyle = "#ffb52e"; c.beginPath(); c.moveTo(172, y + 12); c.lineTo(180, y + 32 + Math.sin(t * 50) * 7); c.lineTo(188, y + 12); c.fill(); }
        c.strokeStyle = "#dfe3f2"; c.lineWidth = 3; c.beginPath(); c.moveTo(170, y + 6); c.lineTo(160, y + 22); c.moveTo(190, y + 6); c.lineTo(200, y + 22); c.stroke(); c.fillStyle = "#ffd84d"; rrect(c, 164, y - 3, 32, 15, 4); c.fill(); c.fillStyle = "#dfe3f2"; c.beginPath(); c.arc(180, y - 6, 14, Math.PI, 0); c.fill(); c.fillStyle = "#38a8ff"; c.beginPath(); c.arc(180, y - 9, 5, 0, TAU); c.fill(); if (landed) emoji(c, "🚩", 212, 184, 24); }
      c.fillStyle = vy <= LIM ? "#4ff08f" : "#ff5a6e"; c.fillRect(16, 20, Math.min(100, Math.abs(vy) * 1.5), 10); c.fillStyle = "#fff"; c.fillRect(16 + LIM * 1.5, 16, 2, 18); label(c, "מהירות", 46, 44, "#fff", 12);
      c.fillStyle = "#ffd84d"; c.fillRect(16, 60, Math.max(0, fuel / (s.fuel || 5)) * 100, 10); label(c, "דלק", 34, 84, "#fff", 12);
    });
  };
  // ---------- put a satellite into orbit
  const GM = 252000;
  function orbitRun(r0, v, cb) { // -> "ok" | "crash" | "away"
    let x = 0, y = -r0, vx = v * 12, vy = 0, turn = 0, a0 = Math.atan2(y, x); const h = 1 / 240;
    for (let i = 0; i < 240 * 30; i++) { const r = Math.hypot(x, y), k = -GM / (r * r * r); vx += k * x * h; vy += k * y * h; x += vx * h; y += vy * h; const a = Math.atan2(y, x); let d = a - a0; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; turn += d; a0 = a; if (cb && i % 4 === 0) cb(x, y); const q = Math.hypot(x, y); if (q < 36) return "crash"; if (q > r0 * 1.5) return "away"; if (Math.abs(turn) >= TAU) return "ok"; }
    return "away";
  }
  SIMS.orbit = function (stage, ctrl, s) {
    const c = canvas(stage); let path = [], i = -1, res = "", ok = false;
    ctrl.innerHTML = slider("or-v", "🚀 מהירות", 1, 9, 1, 2, "") + `<div class="lab-row"><button class="btn go" id="or-go">🛰️ ${T("{שגר|שגרי}")}!</button></div>`; const gv = bindSlider("or-v", "");
    $("#or-go").addEventListener("click", () => { if (i >= 0 && !ok && i < path.length || V.done) return; path = []; res = orbitRun(s.r0, gv(), (x, y) => path.push([180 + x, 115 + y])); i = 0; play("whoosh"); });
    anim((dt, t) => {
      space(c, t); c.strokeStyle = "rgba(79,240,143,.35)"; c.setLineDash([4, 6]); c.lineWidth = 2; c.beginPath(); c.arc(180, 115, s.r0, 0, TAU); c.stroke(); c.setLineDash([]); emoji(c, "🌍", 180, 115, 66);
      if (i < 0 || !path.length) { emoji(c, "🛰️", 180, 115 - s.r0, 24); arrow(c, 196, 115 - s.r0, 200 + gv() * 9, 115 - s.r0, "#ffd84d", 4); return; }
      c.strokeStyle = "#ffd84d"; c.lineWidth = 2; c.beginPath(); path.slice(0, i + 1).forEach((p, k) => (k ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); const p = path[Math.min(path.length - 1, Math.floor(i))]; emoji(c, res === "crash" && i >= path.length - 1 ? "💥" : "🛰️", p[0], p[1], 24);
      const was = i; i += dt * 110; if (ok) { if (i >= path.length) i = 0; return; }
      if (i >= path.length && was < path.length) { if (res === "ok") { ok = true; play("star"); win(s.win); } else { fail(res === "crash" ? "הלוויין נפל חזרה לכדור הארץ 💥 צריך לטוס מהר יותר." : "הלוויין ברח לחלל! 👋 קצת יותר לאט."); later(1500, () => { i = -1; path = []; }); } }
    });
  };
  // ---------- moon phases
  const PHASES = ["מולד (ירח חדש)", "סהר דק", "חצי ירח", "כמעט מלא", "ירח מלא", "כמעט מלא", "חצי ירח", "סהר דק"];
  function moonFace(c, x, y, R, p) { // p = 0..7, lit side as seen from Israel
    c.fillStyle = "#2b2750"; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); const a = p * Math.PI / 4; if (!p) return; const wax = p <= 4, k = Math.cos(a); // k: 1 new .. -1 full
    c.save(); c.translate(x, y); if (!wax) c.scale(-1, 1); c.fillStyle = "#fff3c4"; c.beginPath(); c.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore();
  }
  SIMS.phase = function (stage, ctrl, s) {
    const c = canvas(stage); ctrl.innerHTML = slider("ph-p", "🌙 הירח מסתובב", 0, 7, 1, s.from == null ? (s.p === 0 ? 3 : 0) : s.from, "") + `<div class="lab-row"><button class="btn go" id="ph-go">✅ זה הירח!</button></div>`; const gp = bindSlider("ph-p", ""); let a = gp();
    $("#ph-go").addEventListener("click", () => { if (V.done) return; if (gp() === s.p) win(s.win); else fail(`עכשיו רואים: ${PHASES[gp()]}. ${gp() > 0 && PHASES[gp()] === PHASES[s.p] ? "כמעט! אבל הצד המואר הפוך." : "{המשך|המשיכי} להזיז."}`); });
    anim((dt, t) => { const d = gp() - a; a += d * Math.min(1, dt * 8); space(c, t); emoji(c, "☀️", 22, 115, 44); for (let i = -2; i <= 2; i++) arrow(c, 48, 115 + i * 34, 72, 115 + i * 34, "#ffd84d", 2);
      const cx = 150, R = 62, an = Math.PI + a * Math.PI / 4, x = cx + Math.cos(an) * R, y = 115 - Math.sin(an) * R; c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, 115, R, 0, TAU); c.stroke(); emoji(c, "🌍", cx, 115, 36);
      c.fillStyle = "#2b2750"; c.beginPath(); c.arc(x, y, 12, 0, TAU); c.fill(); c.fillStyle = "#fff3c4"; c.beginPath(); c.arc(x, y, 12, Math.PI / 2, -Math.PI / 2); c.fill();
      label(c, "מה שרואים:", 292, 20, "#fff", 13); moonFace(c, 292, 72, 36, gp()); label(c, PHASES[gp()], 292, 122, "#ffd84d", 13); label(c, "צריך למצוא:", 292, 150, "#fff", 13); moonFace(c, 292, 192, 26, s.p); });
  };
  // ---------- join the stars of a constellation
  SIMS.stars = function (stage, ctrl, s) {
    const c = canvas(stage); let n = 0, done = 0; ctrl.innerHTML = `<div class="lab-hint">⭐ ${T("{לחץ|לחצי}")} על הכוכבים לפי הסדר: 1, 2, 3...</div>`;
    c.cv.addEventListener("click", (e) => { if (V.done || n >= s.pts.length) return; const r = c.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 360, y = (e.clientY - r.top) / r.height * 230; let b = -1, bd = 26; s.pts.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; b = i; } }); if (b < 0) return; if (b === n) { n++; play("star", { rate: 0.8 + n * 0.07 }); if (n === s.pts.length) later(700, () => win(s.win)); } else if (b > n) play("boing"); });
    anim((dt, t) => { space(c, t); if (n === s.pts.length) { done = Math.min(1, done + dt); c.globalAlpha = done; label(c, s.name, 180, 212, "#ffd84d", 20); c.globalAlpha = 1; } c.strokeStyle = "#8fd8ff"; c.lineWidth = 3; c.beginPath(); s.pts.slice(0, n).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke();
      s.pts.forEach(([x, y], i) => { const on = i < n, R = (on ? 8 : 6) + (i === n ? Math.sin(t * 6) * 2.5 : 0), g = c.createRadialGradient(x, y, 1, x, y, R * 2.4); g.addColorStop(0, on ? "#fff6b0" : "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, R * 2.4, 0, TAU); c.fill(); if (!on) label(c, String(i + 1), x + 15, y - 12, "#fff", 13); }); });
  };

  // ================================================================ any subject: put things in order
  SIMS.order = function (stage, ctrl, s) {
    let n = 0; stage.innerHTML = `<div class="or-slots">${s.items.map((_, i) => `<div class="or-slot"><i>${i + 1}</i><span></span></div>`).join("")}</div>`;
    let sh; do sh = BB.play.shuffle(Math.random, s.items.map((t, i) => ({ t, i }))); while (sh.every((o, i) => o.i === i));
    ctrl.innerHTML = `<div class="lab-row">${sh.map((o) => `<button class="chipbtn" data-n="${o.i}">${BB.play.esc(o.t)}</button>`).join("")}</div>`;
    $$("[data-n]", ctrl).forEach((b) => b.addEventListener("click", () => {
      if (V.done) return; if (+b.dataset.n !== n) { fail("עוד לא! משהו אחר בא לפני זה. 🤔"); b.classList.add("shake"); setTimeout(() => b.classList.remove("shake"), 500); return; }
      const sl = $$(".or-slot", stage)[n]; sl.classList.add("on"); $("span", sl).textContent = b.textContent; b.style.visibility = "hidden"; n++; play("star", { rate: 0.9 + n * 0.06 }); if (n === s.items.length) later(400, () => win(s.win)); }));
  };

  // ================================================================ coding
  // ---------- turtle drawing with a loop
  function turtlePts(n, a, L, up) { let x = 0, y = 0, h = 0; const p = [[0, 0]]; for (let i = 0; i < n; i++) { x += Math.cos(h) * L; y += Math.sin(h) * L; p.push([x, y]); h += (up ? 1 : -1) * a * Math.PI / 180; } return p; }
  SIMS.turtle = function (stage, ctrl, s) {
    const c = canvas(stage), ANG = s.angles || [45, 60, 72, 90, 120, 144]; let a = ANG[0], k = -1, path = [], R = 1;
    const box = (p) => { const X = p.map((q) => q[0]), Y = p.map((q) => q[1]); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; };
    const t0 = turtlePts(s.n, s.a, 1, s.a === 144), b = box(t0), L = Math.min(150 / (b[1] - b[0]), 150 / (b[3] - b[2])), ox = 180 - (b[0] + b[1]) / 2 * L, oy = 122 - (b[2] + b[3]) / 2 * L, map = (p) => p.map(([x, y]) => [ox + x * L, oy + y * L]), tgt = map(t0);
    ctrl.innerHTML = slider("tu-n", "🔁 כמה פעמים", 1, 10, 1, 2, "") + `<div class="lab-row"><b>↪️ פנייה:</b>${ANG.map((v) => `<button class="chipbtn sm${v === a ? " on" : ""}" data-a="${v}">${v}°</button>`).join("")}</div><div class="lab-row"><button class="btn go" id="tu-go">🐢 ${T("{צייר|ציירי}")}!</button></div><div class="lab-code" id="tu-code"></div>`;
    const gn = bindSlider("tu-n", "", () => code()); const code = () => { $("#tu-code").innerHTML = `<div>חזור <b>${gn()}</b> פעמים:</div><div class="in">לך קדימה</div><div class="in">פנה <b>${a}°</b></div>`; }; code();
    $$("[data-a]", ctrl).forEach((e) => e.addEventListener("click", () => { a = +e.dataset.a; play("click"); $$("[data-a]", ctrl).forEach((x) => x.classList.toggle("on", x === e)); code(); }));
    $("#tu-go").addEventListener("click", () => { if (k >= 0 || V.done) return; R = gn(); path = map(turtlePts(R, a, 1, s.a === 144)); k = 0; play("whoosh"); });
    anim((dt) => {
      c.fillStyle = "#f3efff"; c.fillRect(0, 0, 360, 230); c.strokeStyle = "rgba(90,53,214,.3)"; c.lineWidth = 9; c.lineJoin = c.lineCap = "round"; c.beginPath(); tgt.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); let [x, y] = tgt[0];
      if (path.length) { const was = k; if (k >= 0) k = Math.min(R, k + dt * Math.max(2, R / 2.2)); const m = k < 0 ? R : k, i = Math.floor(m); c.strokeStyle = "#17b866"; c.lineWidth = 5; c.beginPath(); c.moveTo(...path[0]); for (let j = 1; j <= i; j++) c.lineTo(...path[j]); [x, y] = path[i]; if (i < R) { x += (path[i + 1][0] - x) * (m - i); y += (path[i + 1][1] - y) * (m - i); c.lineTo(x, y); } c.stroke();
        if (k === R && was >= 0) { k = -1; if (a === s.a && R === s.n) { play("star"); win(s.win); } else fail(a !== s.a ? "הפנייה לא מתאימה לציור. {נסה|נסי} זווית אחרת." : R < s.n ? "הזווית מצוינת! אבל חסרות עוד חזרות." : "הציור יצא, אבל הצב עבד יותר מהנדרש. פחות חזרות!"); } }
      emoji(c, "🐢", x, y, 28);
    });
  };
  // ---------- pictures made of 0 and 1
  SIMS.pixel = function (stage, ctrl, s) {
    const W = s.rows[0].length; stage.innerHTML = `<div class="px" dir="ltr" style="--c:${W};--px:${s.col || "#5a35d6"}">${s.rows.map((r, y) => `<code>${r}</code>${[...r].map((_, x) => `<button data-x="${x}" data-y="${y}" aria-label="פיקסל"></button>`).join("")}`).join("")}</div>`;
    const g = s.rows.map((r) => [...r].map(() => 0)); let won = false;
    $(".px", stage).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || won) return; const x = +b.dataset.x, y = +b.dataset.y; g[y][x] ^= 1; b.classList.toggle("on", !!g[y][x]); play("click", { rate: g[y][x] ? 1.3 : 0.8 }); $$("code", stage).forEach((q, i) => q.classList.toggle("ok", g[i].join("") === s.rows[i])); if (g.every((r, i) => r.join("") === s.rows[i])) { won = true; later(300, () => win(s.win)); } });
    ctrl.innerHTML = `<div class="lab-hint">1 = צובעים · 0 = משאירים ריק</div>`;
  };
  // ---------- binary lamps
  SIMS.binary = function (stage, ctrl, s) {
    const n = s.bits || 4, val = [...Array(n)].map((_, i) => 2 ** (n - 1 - i)); let on = val.map(() => 0), won = false;
    stage.innerHTML = `<div class="bn"><div class="bn-t">🎯 ${s.n}</div><div class="bn-row" dir="ltr">${val.map((v, i) => `<button data-i="${i}"><span>0</span><small>${v}</small></button>`).join("")}</div><div class="bn-sum"></div></div>`;
    const sum = () => on.reduce((a, b, i) => a + b * val[i], 0), draw = () => { $(".bn-sum", stage).innerHTML = `<bdi dir="ltr">${on.join("")}</bdi> = <b>${sum()}</b>`; }; draw();
    $$("[data-i]", stage).forEach((b) => b.addEventListener("click", () => { if (won) return; const i = +b.dataset.i; on[i] ^= 1; b.classList.toggle("on", !!on[i]); $("span", b).textContent = on[i]; play("click", { rate: on[i] ? 1.3 : 0.8 }); draw(); if (sum() === s.n) { won = true; later(450, () => win(s.win)); } }));
  };
  // ---------- secret code (shift the alphabet)
  const AB = "אבגדהוזחטיכלמנסעפצקרשת", shift = (w, k) => [...w].map((ch) => { const i = AB.indexOf(ch); return i < 0 ? ch : AB[(i + k + 220) % 22]; }).join("");
  SIMS.cipher = function (stage, ctrl, s) {
    const enc = shift(s.word, s.key); stage.innerHTML = `<div class="ci"><small>ההודעה הסודית</small><div class="ci-w">${[...enc].map((x) => `<i>${x}</i>`).join("")}</div><div class="ci-a">⬇️ <span></span></div><div class="ci-w dec"></div></div>`;
    ctrl.innerHTML = slider("ci-k", "🔑 המפתח", 0, 8, 1, 0, "") + `<div class="lab-row"><button class="btn go" id="ci-go">🔓 פיצחתי!</button></div>`;
    const draw = (k) => { $(".ci-a span", stage).textContent = k ? `כל אות זזה ${k} אחורה` : "בלי להזיז"; $(".dec", stage).innerHTML = [...shift(enc, -k)].map((x) => `<i>${x}</i>`).join(""); }, gk = bindSlider("ci-k", "", draw); draw(0);
    $("#ci-go").addEventListener("click", () => { if (V.done) return; if (gk() === s.key) win(s.win); else fail("זאת עוד לא מילה אמיתית... {נסה|נסי} מפתח אחר 🔑"); });
  };
  // ---------- bubble sort
  SIMS.swap = function (stage, ctrl, s) {
    const a = s.nums.slice(); let count = 0, won = false; ctrl.innerHTML = `<div class="lab-hint">${T("{לחץ|לחצי}")} על ⇄ כדי להחליף שני שכנים. מסדרים מהקטן (משמאל) לגדול.</div>`;
    const draw = (hot) => { const m = Math.max(...a); stage.innerHTML = `<div class="srt" dir="ltr">${a.map((v, i) => `<div class="srt-c${i === hot || i === hot + 1 ? " hot" : ""}"><div style="height:${26 + v / m * 104}px">${v}</div></div>${i < a.length - 1 ? `<button data-i="${i}" aria-label="החלפה">⇄</button>` : ""}`).join("")}</div><div class="lab-read">החלפות: ${count}</div>`;
      $$("button", stage).forEach((b) => b.addEventListener("click", () => { if (won) return; const i = +b.dataset.i; if (a[i] <= a[i + 1]) { fail(`${a[i]} כבר לפני ${a[i + 1]} - אין צורך להחליף.`); return; } [a[i], a[i + 1]] = [a[i + 1], a[i]]; count++; play("move"); draw(i); if (a.every((v, k) => !k || a[k - 1] <= v)) { won = true; later(450, () => win(s.win)); } })); }; draw(-9);
  };
  // ---------- guess the number (binary search)
  SIMS.guess = function (stage, ctrl, s) {
    const max = s.max, tries = s.tries; let lo, hi, secret, left; stage.innerHTML = `<div class="gs"><div class="gs-n">?</div><div class="gs-bar" dir="ltr"><i></i></div><div class="gs-r"></div></div>`;
    ctrl.innerHTML = `<div class="lab-row"><button class="btn mini" id="gs-m">−</button><b class="lab-big" id="gs-v"></b><button class="btn mini" id="gs-p">+</button></div>` + slider("gs-s", "🔢 הניחוש", 1, max, 1, 1, "") + `<div class="lab-row"><button class="btn go" id="gs-go">🎯 לנחש!</button></div>`;
    const sl = $("#gs-s"), g = bindSlider("gs-s", "", (v) => { $("#gs-v").textContent = v; }), set = (v) => { sl.value = v; $("#gs-s-v").textContent = $("#gs-v").textContent = sl.value; };
    const draw = () => { $(".gs-r", stage).innerHTML = `המספר בין <b>${lo}</b> ל-<b>${hi}</b> · נשארו <b>${left}</b> ניחושים`; const b = $(".gs-bar i", stage); b.style.left = (lo - 1) / max * 100 + "%"; b.style.width = (hi - lo + 1) / max * 100 + "%"; };
    const reset = () => { lo = 1; hi = max; left = tries; secret = 1 + Math.floor(Math.random() * max); $(".gs-n", stage).textContent = "?"; set(1); draw(); }; reset();
    $("#gs-m").addEventListener("click", () => set(g() - 1)); $("#gs-p").addEventListener("click", () => set(g() + 1));
    $("#gs-go").addEventListener("click", () => { if (V.done) return; const v = g(); left--; if (v === secret) { $(".gs-n", stage).textContent = secret; play("star"); win(s.win); return; } if (v < secret) lo = Math.max(lo, v + 1); else hi = Math.min(hi, v - 1); $(".gs-n", stage).textContent = v < secret ? "⬆️" : "⬇️"; play("tick"); draw(); if (left <= 0) { fail(`נגמרו הניחושים! זה היה ${secret}. בחרתי מספר חדש. טיפ: {נחש|נחשי} תמיד באמצע!`); later(1200, reset); } else say(v < secret ? `המספר שלי גדול מ-${v} ⬆️` : `המספר שלי קטן מ-${v} ⬇️`, "", true); });
  };
  BB.lab.T2 = { wingLift, paperRange, orbitRun, shift };
})();
