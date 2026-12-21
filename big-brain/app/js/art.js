// מוח גדול - vector characters (Professor Kaki, ArciMind, brains), drawn as SVG with lighting.
"use strict";
window.BB = window.BB || {};

BB.art = (function () {
  let uid = 0;
  const id = (p) => p + (++uid);

  // ------------------------------------------------------------ Professor Kaki 💩🎓
  function professor() {
    const g = id("pk"), hi = id("pkh"), sh = id("pks"), gl = id("pkg"), cap = id("pkc"), cl = id("pkcl");
    return `
<svg class="prof-svg" viewBox="0 0 300 330" xmlns="http://www.w3.org/2000/svg" aria-label="פרופסור קקי">
  <defs>
    <radialGradient id="${g}" cx="38%" cy="30%" r="75%">
      <stop offset="0" stop-color="#c98a52"/><stop offset=".45" stop-color="#8f5426"/>
      <stop offset="1" stop-color="#4a2510"/>
    </radialGradient>
    <linearGradient id="${hi}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="${sh}" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${gl}" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e9f6ff"/><stop offset="1" stop-color="#b9dcf5"/>
    </radialGradient>
    <linearGradient id="${cap}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3b3f63"/><stop offset="1" stop-color="#151729"/>
    </linearGradient>
    <linearGradient id="${cl}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd8ee"/>
    </linearGradient>
  </defs>
  <ellipse cx="150" cy="316" rx="105" ry="13" fill="url(#${sh})"/>
  <g class="prof-body">
    <!-- lab coat collar behind -->
    <path d="M58 300 Q60 240 150 236 Q240 240 242 300 Z" fill="url(#${cl})" stroke="#9aa6c9" stroke-width="3"/>
    <!-- poop swirl tiers -->
    <path d="M40 286 Q30 246 72 232 Q60 200 100 186 Q96 160 128 150 Q120 128 150 112 Q148 132 176 142
             Q206 152 200 182 Q240 194 228 230 Q272 244 260 286 Q150 312 40 286 Z" fill="url(#${g})"/>
    <path d="M72 232 Q150 252 228 230" fill="none" stroke="#3b1c0b" stroke-width="5" stroke-linecap="round" opacity=".55"/>
    <path d="M100 186 Q150 200 200 182" fill="none" stroke="#3b1c0b" stroke-width="5" stroke-linecap="round" opacity=".55"/>
    <path d="M128 150 Q152 160 176 142" fill="none" stroke="#3b1c0b" stroke-width="4" stroke-linecap="round" opacity=".5"/>
    <path d="M60 250 Q70 238 92 238" stroke="url(#${hi})" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M104 196 Q114 188 132 188" stroke="url(#${hi})" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M136 134 Q142 124 152 122" stroke="url(#${hi})" stroke-width="6" stroke-linecap="round" fill="none"/>
    <!-- bow tie -->
    <g transform="translate(150 300) scale(.85)">
      <path d="M0 0 L-26 -14 Q-32 0 -26 14 Z" fill="#ff3d6e"/><path d="M0 0 L26 -14 Q32 0 26 14 Z" fill="#ff3d6e"/>
      <circle r="8" fill="#ff6b8f"/><circle cx="-16" cy="-3" r="2.5" fill="#fff" opacity=".8"/>
    </g>
    <!-- arm + pointer -->
    <g class="prof-arm">
      <path d="M232 250 Q262 236 270 206" stroke="#7a431c" stroke-width="13" stroke-linecap="round" fill="none"/>
      <line x1="262" y1="214" x2="292" y2="128" stroke="#d9a25a" stroke-width="6" stroke-linecap="round"/>
      <circle cx="292" cy="128" r="6" fill="#ff3d6e"/>
      <circle cx="268" cy="210" r="11" fill="#fff" stroke="#c8d2ec" stroke-width="2"/>
    </g>
    <path d="M68 252 Q40 250 36 226" stroke="#7a431c" stroke-width="13" stroke-linecap="round" fill="none"/>
    <circle cx="38" cy="224" r="11" fill="#fff" stroke="#c8d2ec" stroke-width="2"/>
    <!-- face -->
    <g class="prof-face">
      <g class="prof-eyes">
        <circle cx="116" cy="214" r="27" fill="url(#${gl})" stroke="#1d1d2b" stroke-width="5"/>
        <circle cx="186" cy="214" r="27" fill="url(#${gl})" stroke="#1d1d2b" stroke-width="5"/>
        <path d="M143 212 Q151 205 159 212" stroke="#1d1d2b" stroke-width="5" fill="none"/>
        <g class="pupils"><circle cx="121" cy="218" r="10" fill="#1d1d2b"/><circle cx="181" cy="218" r="10" fill="#1d1d2b"/>
          <circle cx="125" cy="213" r="3.5" fill="#fff"/><circle cx="185" cy="213" r="3.5" fill="#fff"/></g>
        <g class="lids"><rect x="88" y="186" width="56" height="0" fill="#8f5426"/><rect x="158" y="186" width="56" height="0" fill="#8f5426"/></g>
        <path d="M98 220 Q100 196 120 192" stroke="#fff" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>
      </g>
      <path class="brow" d="M92 180 Q114 166 138 178" stroke="#f4f4f4" stroke-width="9" stroke-linecap="round" fill="none"/>
      <path class="brow" d="M164 178 Q188 166 210 180" stroke="#f4f4f4" stroke-width="9" stroke-linecap="round" fill="none"/>
      <path class="mouth" d="M128 262 Q150 298 172 262 Z" fill="#5a1410"/>
      <path class="tongue" d="M138 278 Q150 293 162 278 Z" fill="#ff7a8a"/>
      <path class="stache" d="M150 248 Q128 238 112 250 Q104 262 92 256 Q104 272 128 262 Q142 256 150 252
            Q158 256 172 262 Q196 272 208 256 Q196 262 188 250 Q172 238 150 248 Z" fill="#f7f7f7" stroke="#c9c9c9" stroke-width="2"/>
    </g>
    <!-- graduation cap -->
    <g class="prof-cap">
      <path d="M118 112 Q150 98 182 112 L180 128 Q150 118 120 128 Z" fill="url(#${cap})"/>
      <path d="M90 104 L150 80 L210 104 L150 128 Z" fill="url(#${cap})" stroke="#0c0d18" stroke-width="2"/>
      <path d="M150 104 Q196 106 204 120" stroke="#ffd34d" stroke-width="3" fill="none"/>
      <path d="M200 118 l-5 20 l10 0 z" fill="#ffd34d"/>
      <circle cx="150" cy="104" r="4" fill="#ffd34d"/>
      <path d="M104 100 L150 84" stroke="#fff" stroke-opacity=".25" stroke-width="4"/>
    </g>
  </g>
</svg>`;
  }

  // ------------------------------------------------------------ ArciMind 🧠 (cute AI brain)
  function brainPath() {
    return "M60 22 C72 8 96 10 102 24 C118 16 138 28 134 46 C150 52 152 76 138 84 C146 102 128 118 112 112 " +
      "C104 128 80 130 72 118 C58 128 34 122 34 104 C16 102 10 80 22 70 C10 56 20 34 38 36 C40 24 50 20 60 22 Z";
  }

  function arcimind(mood) {
    const g = id("am"), gl = id("amg"), fl = id("amf");
    return `
<svg class="am-svg ${mood || ""}" viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-label="ArciMind">
  <defs>
    <radialGradient id="${g}" cx="40%" cy="32%" r="78%">
      <stop offset="0" stop-color="#ffd6fb"/><stop offset=".45" stop-color="#ff8ee6"/><stop offset="1" stop-color="#9b3df2"/>
    </radialGradient>
    <radialGradient id="${gl}" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ff9cf0" stop-opacity=".75"/><stop offset="1" stop-color="#7a3dff" stop-opacity="0"/>
    </radialGradient>
    <filter id="${fl}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
  </defs>
  <circle cx="80" cy="84" r="78" fill="url(#${gl})" class="am-glow"/>
  <g class="am-antenna">
    <path d="M80 26 Q76 12 84 4" stroke="#b46bff" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M84 -6 l3.5 7 7.5 1 -5.5 5 1.5 7.5 -7 -3.6 -7 3.6 1.5 -7.5 -5.5 -5 7.5 -1z" fill="#ffe14d" class="am-star"/>
  </g>
  <g transform="translate(0 18)">
    <path d="${brainPath()}" fill="url(#${g})" stroke="#7b2fd0" stroke-width="3.5"/>
    <g stroke="#b04be0" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75">
      <path d="M78 26 Q74 44 84 54 Q92 64 82 78"/><path d="M48 46 Q60 50 58 64"/><path d="M110 40 Q104 54 116 62"/>
      <path d="M40 86 Q54 82 60 94"/><path d="M118 84 Q108 92 112 104"/>
    </g>
    <path d="M44 40 Q54 28 70 30" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".6" filter="url(#${fl})"/>
    <g class="am-face">
      <g class="am-eyes">
        <ellipse cx="62" cy="72" rx="11" ry="13" fill="#24124a"/><ellipse cx="100" cy="72" rx="11" ry="13" fill="#24124a"/>
        <circle cx="66" cy="66" r="4.5" fill="#fff"/><circle cx="104" cy="66" r="4.5" fill="#fff"/>
        <circle cx="59" cy="77" r="2" fill="#fff" opacity=".8"/><circle cx="97" cy="77" r="2" fill="#fff" opacity=".8"/>
      </g>
      <ellipse cx="46" cy="90" rx="8" ry="5" fill="#ff4fa8" opacity=".45"/><ellipse cx="116" cy="90" rx="8" ry="5" fill="#ff4fa8" opacity=".45"/>
      <path class="am-mouth" d="M70 92 Q81 104 92 92" stroke="#24124a" stroke-width="4" fill="#ff6fa0" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
  }

  // ------------------------------------------------------------ rank brain badge
  function rankBrain(rank) {
    const r = BB.RANKS[rank] || BB.RANKS[0];
    const g = id("rb");
    const glasses = rank === 2 || rank === 3 ? `<g stroke="#24124a" stroke-width="3" fill="#ffffff55"><circle cx="62" cy="90" r="12"/><circle cx="100" cy="90" r="12"/><path d="M74 90 h14"/></g>` : "";
    const star = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10 L3 -3.4 L10 -2.6 L4.7 2.2 L6.2 9.3 L0 5.7 L-6.2 9.3 L-4.7 2.2 L-10 -2.6 L-3 -3.4Z" fill="#ffd84d" stroke="#b8860b" stroke-width="1.5"/>`;
    const bolt = (x, f) => `<path transform="translate(${x} 62) scale(${f} 1)" d="M4 -34 L-14 4 L-3 4 L-9 34 L15 -8 L3 -8 L12 -34Z" fill="#ffe14d" stroke="#d08a00" stroke-width="2.5" stroke-linejoin="round"/>`;
    const arm = (f) => `<g transform="translate(${f > 0 ? 136 : 24} 92) scale(${f} 1)"><path d="M-6 6 Q14 18 24 4 Q34 -10 22 -26" fill="none" stroke="#3a1a80" stroke-width="19" stroke-linecap="round"/><path d="M-6 6 Q14 18 24 4 Q34 -10 22 -26" fill="none" stroke="${r.color}" stroke-width="13" stroke-linecap="round"/><circle cx="21" cy="-29" r="10" fill="${r.color}" stroke="#3a1a80" stroke-width="3"/></g>`;
    const wing = (f) => `<g transform="translate(${f > 0 ? 130 : 30} 84) scale(${f} 1)"><path d="M0 14 Q4 -34 44 -50 Q46 -34 38 -24 Q50 -26 48 -12 Q44 -2 34 0 Q42 4 34 14 Q20 26 0 14Z" fill="#fff" stroke="#b9c6ee" stroke-width="3" stroke-linejoin="round"/><path d="M10 6 Q18 -16 36 -26 M14 12 Q24 0 36 -6" fill="none" stroke="#cfd9f7" stroke-width="3" stroke-linecap="round"/></g>`;
    const cape = (c1, c2) => `<path d="M40 60 Q2 96 -4 152 Q22 140 40 152 Q60 140 80 152 Q100 140 120 152 Q138 140 164 152 Q158 96 120 60Z" fill="${c1}" stroke="${c2}" stroke-width="3.5" stroke-linejoin="round"/>`;
    const back = [, , , "", arm(-1) + arm(1), bolt(4, -1) + bolt(156, 1), cape("#ff3b5c", "#9c1230"), wing(-1) + wing(1), cape("#d3263f", "#ffd84d")][rank] || "";
    const front = [, , , star(80, 14, 1.5),
      `<path d="M30 62 Q80 44 132 60 L133 70 Q80 54 29 73Z" fill="#ff3b3b" stroke="#8d1414" stroke-width="2.5"/>` + star(81, 57, .8),
      `<path d="M40 80 Q81 70 122 80 L119 100 Q100 106 87 98 L75 98 Q62 106 43 100Z" fill="#1b2a6b" fill-opacity=".55" stroke="#aef4ff" stroke-width="3"/><path d="M50 84 L62 82" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
      `<path d="M38 80 Q81 66 124 80 Q122 104 100 104 Q88 104 81 95 Q74 104 62 104 Q40 104 38 80Z" fill="#2a4bff" stroke="#14207a" stroke-width="3"/><circle cx="62" cy="90" r="8" fill="#fff"/><circle cx="100" cy="90" r="8" fill="#fff"/><circle cx="63" cy="90" r="4.5" fill="#24124a"/><circle cx="99" cy="90" r="4.5" fill="#24124a"/>` + star(81, 60, 1.3),
      `<ellipse cx="80" cy="10" rx="34" ry="9" fill="none" stroke="#ffd84d" stroke-width="7"/><ellipse cx="80" cy="8" rx="34" ry="9" fill="none" stroke="#fff7c9" stroke-width="2.5"/>`,
      `<path d="M38 40 L30 -6 L56 14 L80 -14 L104 14 L130 -6 L122 40 Q80 28 38 40Z" fill="#ffd23d" stroke="#a86b00" stroke-width="3.5" stroke-linejoin="round"/><path d="M39 40 Q80 28 121 40 L120 48 Q80 36 40 48Z" fill="#fff" stroke="#a86b00" stroke-width="2.5"/><circle cx="30" cy="-6" r="5" fill="#ff4f81"/><circle cx="80" cy="-14" r="6" fill="#38c6ff"/><circle cx="130" cy="-6" r="5" fill="#ff4f81"/><circle cx="80" cy="18" r="6" fill="#ff3b5c" stroke="#a86b00" stroke-width="2"/><circle cx="56" cy="24" r="4" fill="#3ee08f"/><circle cx="104" cy="24" r="4" fill="#3ee08f"/>`][rank] || "";
    return `
<svg viewBox="-22 -22 204 182" class="rank-brain" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="${g}" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#fff"/>
    <stop offset=".35" stop-color="${r.color}"/><stop offset="1" stop-color="${rank === 7 ? "#e0a63a" : rank === 6 ? "#8d1140" : rank === 4 ? "#a3262f" : "#5b2bb5"}"/></radialGradient></defs>
  ${back}
  <g transform="translate(0 16)"><path d="${brainPath()}" fill="url(#${g})" stroke="#3a1a80" stroke-width="3.5"/>
  <g stroke="#3a1a80" stroke-width="2.5" fill="none" opacity=".45"><path d="M78 26 Q74 44 84 54 Q92 64 82 78"/><path d="M48 46 Q60 50 58 64"/><path d="M110 40 Q104 54 116 62"/></g></g>
  <circle cx="62" cy="90" r="5" fill="#24124a"/><circle cx="100" cy="90" r="5" fill="#24124a"/>
  ${glasses}${rank >= 4 ? `<path d="M68 108 Q81 126 94 108Z" stroke="#24124a" stroke-width="3" fill="#ff6fa0" stroke-linejoin="round"/>` : `<path d="M70 108 Q81 118 92 108" stroke="#24124a" stroke-width="3.5" fill="none" stroke-linecap="round"/>`}
  ${front}
</svg>`;
  }

  return { professor, arcimind, rankBrain };
})();
