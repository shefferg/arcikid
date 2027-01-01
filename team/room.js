/* הציור של המשרד: קיר, חלון, תמונות, שולחן, והכניסה לבניין */
const Room = (() => {
  const h = new Date().getHours(), night = h >= 19 || h < 6;
  document.body.classList.toggle("night", night);
  const defs = `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#131a4d" : "#58b4f5"}"/><stop offset="1" stop-color="${night ? "#5b3a8f" : "#d9f2ff"}"/></linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d96ad"/><stop offset=".45" stop-color="#eef2fb"/><stop offset="1" stop-color="#7b849c"/></linearGradient>
    <linearGradient id="pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9ad6"/><stop offset="1" stop-color="#d93f97"/></linearGradient>
    <linearGradient id="pot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b4fd6"/><stop offset=".4" stop-color="#b98af0"/><stop offset="1" stop-color="#6a35ad"/></linearGradient>
    <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe0a0"/><stop offset="1" stop-color="#1c8a50"/></linearGradient>
    <linearGradient id="door" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe6ff" stop-opacity=".85"/><stop offset=".5" stop-color="#7fb8ff" stop-opacity=".45"/><stop offset="1" stop-color="#d9c2ff" stop-opacity=".7"/></linearGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient></defs>`;
  const svg = (cls, w, hh, body, more = "") => `<svg class="${cls}" viewBox="0 0 ${w} ${hh}" ${more}>${defs}${body}</svg>`;
  const lights = (x, y, n, m, seed) => Array.from({ length: n * m }, (_, i) => ((i * 7 + seed) % 5 < (night ? 3 : 1) ? `<rect x="${x + (i % n) * 16}" y="${y + Math.floor(i / n) * 20}" width="8" height="11" rx="1.5" fill="${night ? "#ffe08a" : "#fff"}" opacity=".85"/>` : "")).join("");
  const tower = (x, w, top, c, seed) => `<rect x="${x}" y="${top}" width="${w}" height="${420 - top}" rx="4" fill="${c}"/>${lights(x + 9, top + 14, Math.floor((w - 8) / 16), Math.floor((400 - top) / 20), seed)}`;
  const city = night ? ["#2c2a68", "#3a3380", "#241f57"] : ["#8fb4e6", "#a9c8f2", "#7c9fd8"];
  const view = `<rect width="360" height="420" fill="url(#sky)"/>${night
    ? [[40, 50], [90, 30], [150, 70], [210, 36], [320, 110], [60, 120], [185, 130], [260, 90]].map(([x, y], i) => `<circle class="st" cx="${x}" cy="${y}" r="${1.6 + (i % 3) * .6}" fill="#fff"/>`).join("") + `<circle cx="290" cy="62" r="26" fill="#fdf3c7"/><circle cx="279" cy="55" r="23" fill="#232463"/>`
    : `<circle cx="290" cy="66" r="30" fill="#ffe27a"/><circle cx="290" cy="66" r="44" fill="#ffe27a" opacity=".3"/><g class="cloud" fill="#fff" opacity=".95"><path d="M40 110a20 20 0 0 1 36-12 24 24 0 0 1 45 7 16 16 0 0 1 2 31H44a15 15 0 0 1-4-26z"/></g>`}
    ${tower(0, 62, 250, city[1], 2)}${tower(56, 70, 190, city[0], 1)}${tower(120, 52, 270, city[2], 3)}${tower(166, 78, 215, city[1], 4)}${tower(238, 58, 285, city[0], 0)}${tower(290, 74, 235, city[2], 2)}`;
  const windowArt = svg("window", 400, 470, `<clipPath id="pane"><rect width="360" height="420"/></clipPath><rect width="400" height="452" rx="16" fill="#fff"/><g transform="translate(20 16)" clip-path="url(#pane)">${view}</g>
    <path d="M200 16v420M20 226h360" stroke="#fff" stroke-width="12"/><path d="M60 16h70L20 190v-90z" fill="#fff" opacity=".16"/><rect x="-6" y="444" width="412" height="24" rx="8" fill="#f1e4ff"/>`);
  const clock = svg("clock", 120, 120, `<circle cx="60" cy="60" r="56" fill="#4b237f"/><circle cx="60" cy="60" r="47" fill="#fff"/>${Array.from({ length: 12 }, (_, i) => `<rect x="58" y="17" width="4" height="${i % 3 ? 5 : 10}" rx="2" fill="#8b4fd6" transform="rotate(${i * 30} 60 60)"/>`).join("")}<path id="hh" d="M60 62V37" stroke="#2d1a4a" stroke-width="6" stroke-linecap="round"/><path id="mm" d="M60 64V25" stroke="#e0459f" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="60" r="5" fill="#ffcf4a"/>`);
  const book = (x, w, hh, c) => `<rect x="${x}" y="${112 - hh}" width="${w}" height="${hh}" rx="3" fill="${c}"/><rect x="${x}" y="${120 - hh}" width="${w}" height="5" fill="#fff" opacity=".5"/>`;
  const shelf = svg("shelf", 300, 150, `${book(18, 20, 74, "#ff7cc8")}${book(40, 16, 64, "#7fb8ff")}${book(58, 24, 80, "#8b4fd6")}${book(84, 15, 60, "#ffcf4a")}
    <path d="M150 62h34v10c0 18-6 28-17 30-11-2-17-12-17-30z" fill="#ffcf4a"/><path d="M150 67h-10c0 12 4 18 13 19M184 67h10c0 12-4 18-13 19" fill="none" stroke="#e0a100" stroke-width="4"/><rect x="163" y="100" width="8" height="6" fill="#e0a100"/><rect x="153" y="104" width="28" height="8" rx="2" fill="#744524"/>
    <rect x="215" y="74" width="62" height="38" rx="17" fill="#4b237f"/><path d="M231 86v14M224 93h14" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="257" cy="88" r="4" fill="#ff7cc8"/><circle cx="265" cy="97" r="4" fill="#ffcf4a"/>
    <rect y="112" width="300" height="15" rx="5" fill="#a5683c"/><rect y="112" width="300" height="5" rx="2.5" fill="#c98a58"/><path d="M34 127v16M266 127v16" stroke="#7b849c" stroke-width="7" stroke-linecap="round"/>`);
  const lamp = `<button class="lamp" type="button" aria-label="להדליק או לכבות את המנורה">${svg("", 210, 330, `<ellipse cx="62" cy="318" rx="52" ry="10" fill="#4b237f"/><path d="M12 314c0-16 20-22 50-22s50 6 50 22z" fill="#8b4fd6"/><path d="M62 296L28 176 104 62" fill="none" stroke="url(#metal)" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><circle cx="28" cy="176" r="10" fill="#ffcf4a"/><path class="beam" d="M68 84l72 30 46 196H10z" fill="url(#ray)"/><g transform="rotate(24 112 64)"><path d="M84 40h50l34 56H66z" fill="url(#pink)"/><rect x="92" y="26" width="34" height="18" rx="7" fill="#a3226d"/><ellipse class="bulb" cx="117" cy="97" rx="40" ry="8" fill="#fff6c9"/></g>`)}</button>`;
  const plant = svg("plant", 150, 230, `<g class="sway"><path d="M75 150C70 90 40 70 14 66c4 40 24 72 61 84z" fill="url(#leaf)"/><path d="M76 150c0-62 22-90 58-104 4 46-14 88-58 104z" fill="url(#leaf)"/><path d="M75 152C60 96 62 46 82 6c22 44 20 98-7 146z" fill="#3fc07a"/><path d="M76 150C80 100 82 60 82 20" stroke="#1c8a50" stroke-width="3" fill="none"/></g><path d="M34 146h84l-10 74c-1 6-6 8-12 8H56c-6 0-11-2-12-8z" fill="url(#pot)"/><rect x="28" y="140" width="96" height="18" rx="7" fill="#c9a4ff"/>`);
  const mug = svg("mug", 120, 140, `<g class="steam" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"><path d="M38 42c-8-10 8-16 0-28"/><path d="M60 42c-8-10 8-16 0-28"/></g><path d="M82 72h12a17 17 0 0 1 0 36H80" fill="none" stroke="#d93f97" stroke-width="10"/><path d="M12 56h76v60c0 12-8 20-20 20H32c-12 0-20-8-20-20z" fill="url(#pink)"/><ellipse cx="50" cy="56" rx="38" ry="8" fill="#6a3a1c"/><path d="M50 82l6 12 13 2-10 9 3 13-12-6-12 6 3-13-10-9 13-2z" fill="#ffcf4a"/>`);
  const key = (x, y, w = 21) => `<rect x="${x}" y="${y}" width="${w}" height="17" rx="4" fill="#fff"/><rect x="${x}" y="${y + 14}" width="${w}" height="4" rx="2" fill="#cbb8e6"/>`;
  const keyboard = svg("keyboard", 420, 110, `<path d="M26 8h368l22 92H4z" fill="#3a1d66"/><path d="M28 6h364l20 84H8z" fill="#5c35a0"/>${[0, 1, 2].map((r) => Array.from({ length: 14 }, (_, i) => key(36 - r * 4 + i * (25 + r * .5), 13 + r * 20, 20 + r * .5)).join("")).join("")}${key(26, 73, 50)}${key(82, 73, 226)}${key(314, 73, 78)}`);
  const mouse = svg("mouse", 80, 110, `<rect x="8" y="6" width="62" height="98" rx="31" fill="#3a1d66"/><rect x="8" y="2" width="62" height="97" rx="31" fill="#fff"/><path d="M39 2v38M8 42h62" stroke="#d6c3ee" stroke-width="3"/><rect x="34" y="14" width="10" height="20" rx="5" fill="#ff7cc8"/>`);

  const poster = (n, g) => (g ? `<figure class="poster p${n}"><img src="../${g.cover}" alt=""></figure>` : "");
  return {
    lobby() {
      document.body.className = `lobby ${night ? "night" : ""}`;
      document.getElementById("room").innerHTML = `<div class="skyline">${svg("", 360, 420, view, 'preserveAspectRatio="xMidYMax slice"')}</div><div class="house"><div class="sign" dir="ltr">ArciKid</div><div class="doors"><i></i><i></i></div></div><div class="street"></div>`;
      document.getElementById("front").innerHTML = "";
    },
    desk(name, games) {
      document.body.className = `desk lit ${night ? "night" : ""}`;
      document.getElementById("room").innerHTML = `${windowArt}${clock}${shelf}${poster(1, games[0])}${poster(2, games[1])}<div class="glow"></div><div class="table"></div>${plant}`;
      document.getElementById("front").innerHTML = `${lamp}${mug}${keyboard}${mouse}<div class="plate"><b></b><span>צוות ArciKid</span></div>`;
      document.querySelector(".plate b").textContent = name;
      document.querySelector(".lamp").onclick = () => { document.body.classList.toggle("lit"); Sound("pop"); };
      this.time();
    },
    time() {
      const d = new Date(), a = document.getElementById("hh"), b = document.getElementById("mm");
      if (!a) return;
      a.setAttribute("transform", `rotate(${(d.getHours() % 12) * 30 + d.getMinutes() / 2} 60 60)`);
      b.setAttribute("transform", `rotate(${d.getMinutes() * 6} 60 60)`);
    },
  };
})();

/* צלילים קטנים של משרד */
const Sound = (() => {
  let ac = null;
  const T = { pop: [[520, 0, .06]], open: [[440, 0, .07], [660, .07, .1]], beep: [[1250, 0, .09], [1660, .11, .16]], boot: [[392, 0, .2], [523, .14, .2], [659, .28, .22], [1047, .44, .6]], send: [[660, 0, .07], [990, .07, .12]], msg: [[880, 0, .08], [1175, .09, .16]], no: [[220, 0, .14], [175, .14, .2]] };
  const play = (k) => {
    if (play.off) return;
    try {
      ac ||= new AudioContext();
      for (const [f, at, len] of T[k]) {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
        o.type = k === "no" ? "square" : "triangle";
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(k === "no" ? .04 : .11, t + .012);
        g.gain.exponentialRampToValueAtTime(.001, t + len + .15);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + len + .2);
      }
    } catch { /* בלי צליל */ }
  };
  play.off = localStorage.getItem("arcikid-team-mute") === "1";
  return play;
})();
