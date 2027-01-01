// מצייר דיוקן לכל עובד לפי המראה שלו ב-employees.json
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const HAIR_BACK = {
  long: "M27 50c-3-26 10-38 33-38s36 12 33 38c-1 14 3 26 5 34H22c2-8 6-20 5-34z",
  bun: "M60 -2a13 13 0 1 1-.1 0z",
  ponytail: "M88 26c22 2 22 34 12 56-4-6-10-10-14-12 6-14 6-30 2-44z",
  curly: "M21 42a9 9 0 1 0 18 0a9 9 0 1 0-18 0zM23 28a10 10 0 1 0 20 0a10 10 0 1 0-20 0zM32 17a11 11 0 1 0 22 0a11 11 0 1 0-22 0zM48 13a12 12 0 1 0 24 0a12 12 0 1 0-24 0zM66 17a11 11 0 1 0 22 0a11 11 0 1 0-22 0zM77 28a10 10 0 1 0 20 0a10 10 0 1 0-20 0zM81 42a9 9 0 1 0 18 0a9 9 0 1 0-18 0z",
};
const HAIR_FRONT = {
  short: "M33 47c-4-22 8-33 27-33s31 11 27 33c-3-3-4-9-5-13-12 3-30 3-41-2-3 4-6 8-8 15z",
  wave: "M32 48c-6-24 8-37 29-36 20 0 32 12 27 36-3-4-5-8-6-13-8 1-16-2-21-8-5 7-16 10-24 10-2 3-4 6-5 11z",
  messy: "M31 49c-3-9-3-17 1-23l-4-4 9-1c2-5 6-8 11-9l1-6 7 5 8-4 3 5c8 1 13 5 15 10l8 1-4 5c4 6 4 13 2 21-3-4-5-8-6-13l-7 3-2-6-8 5-4-6-7 6-5-5c-6 4-14 6-18 16z",
  long: "M31 50c-4-24 8-36 29-36s33 12 29 36c-5-4-8-11-9-18-10 0-20-3-26-9-4 9-14 14-23 27z",
  bun: "M32 48c-4-24 9-35 28-35s32 11 28 35c-3-9-10-19-28-19S35 39 32 48z",
  ponytail: "M32 48c-4-24 9-35 28-35s32 11 28 35c-4-6-6-11-7-15-14 1-26-2-32-7-4 7-13 12-17 22z",
  curly: "M29 38a6 6 0 1 0 12 0a6 6 0 1 0-12 0zM31 29a7 7 0 1 0 14 0a7 7 0 1 0-14 0zM39 23a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM50 21a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM61 22a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM72 27a7 7 0 1 0 14 0a7 7 0 1 0-14 0zM79 37a6 6 0 1 0 12 0a6 6 0 1 0-12 0z",
  bald: "M31 52c-3-7-2-13 1-17 2 4 3 9 3 14zM89 52c3-7 2-13-1-17-2 4-3 9-3 14z",
  cap: "M31 40c-1-18 11-28 29-28s30 10 29 28z",
};

// מי שנח ישן, אלא אם עוד מסיימים חלק של משימה
const napping = (id) => !!S?.rest?.includes(id) && !S.run.people[id];

// bare: בלי הרקע, בשביל החדר בבניין
function avatar(e, bare) {
  const nap = napping(e.id), l = e.look, id = "av" + e.id, dark = shade(l.skin, 0.82), brow = l.style === "cap" ? l.hair : shade(l.hair, 0.8);
  let s = `<svg class="av" viewBox="0 0 120 120" role="img" aria-label="${e.name}"><defs>
  <clipPath id="${id}c"><rect width="120" height="120" rx="26"/></clipPath>
  <radialGradient id="${id}b" cx=".35" cy=".2" r="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.shirt}"/><stop offset="1" stop-color="${shade(l.shirt, 0.72)}"/></linearGradient>
  </defs><g clip-path="url(#${id}c)">${bare === true ? "" : `<rect width="120" height="120" fill="${l.bg}"/><rect width="120" height="120" fill="url(#${id}b)"/>`}<g transform="translate(0 10)">`;
  if (HAIR_BACK[l.style]) s += `<path d="${HAIR_BACK[l.style]}" fill="${shade(l.hair, 0.78)}"/>`;
  // גוף וצוואר
  s += `<path d="M14 116c0-24 18-32 34-34h24c16 2 34 10 34 34z" fill="url(#${id}s)"/><path d="M49 66h22v18c0 8-22 8-22 0z" fill="${dark}"/>`;
  if (l.extra === "collar") s += `<path d="M48 80l12 11-12 9-6-15zM72 80L60 91l12 9 6-15z" fill="#fff"/>`;
  if (l.extra === "vest") s += `<path d="M47 81l13 14 13-14 5 4-18 31-18-31z" fill="#f4ead6"/><circle cx="60" cy="104" r="1.8" fill="${shade(l.shirt, 0.6)}"/>`;
  if (l.extra === "bowtie") s += `<path d="M48 82l12 9 12-9 4 5-16 12-16-12z" fill="#fff"/><path d="M60 93l-13-6v13zM60 93l13-6v13z" fill="#e23d3d"/><circle cx="60" cy="93" r="3.4" fill="#b52a2a"/>`;
  if (l.extra === "scarf") s += `<path d="M42 80c8 9 28 9 36 0l4 8c-12 11-32 11-44 0z" fill="#ffd05a"/><path d="M68 91l11-3 5 24H72z" fill="#f2b632"/>`;
  if (l.extra === "badge") s += `<path d="M48 80l12 10 12-10 5 5-17 14-17-14z" fill="#41566b"/><path d="M80 92l7 2v6c0 5-4 8-7 9-3-1-7-4-7-9v-6z" fill="#ffc94d"/>`;
  // ראש
  s += `<ellipse cx="32.5" cy="51" rx="5" ry="7" fill="${dark}"/><ellipse cx="87.5" cy="51" rx="5" ry="7" fill="${dark}"/>
  <path d="M33 44c0-19 11-28 27-28s27 9 27 28c0 20-11 33-27 33S33 64 33 44z" fill="${l.skin}"/>
  <ellipse cx="43" cy="59" rx="5.5" ry="3.4" fill="#ff6b5a" opacity=".24"/><ellipse cx="77" cy="59" rx="5.5" ry="3.4" fill="#ff6b5a" opacity=".24"/>`;
  if (l.beard === 1) s += `<path d="M34 50c1 20 12 28 26 28s25-8 26-28c-4 8-8 11-13 11-8-3-18-3-26 0-5 0-9-3-13-11z" fill="${l.hair}" opacity=".9"/>`;
  if (l.beard === 2) s += `<path d="M46 62c5-6 11-5 14-2 3-3 9-4 14 2-5 3-10 3-14 1-4 2-9 2-14-1z" fill="${l.hair}"/>`;
  s += `<path d="M42 40q6-4 12-1M66 39q6-3 12 1" stroke="${brow === l.hair && l.style === "bald" ? "#9a9aa2" : brow}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
  ${nap ? `<path d="M43 48q5.500 5 11 0M66 48q5.500 5 11 0" stroke="#2a1d1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : `<ellipse cx="48.5" cy="48.5" rx="4.6" ry="5.4" fill="#fff"/><ellipse cx="71.5" cy="48.5" rx="4.6" ry="5.4" fill="#fff"/>
  <circle cx="49" cy="49" r="3.1" fill="#2a1d1a"/><circle cx="71" cy="49" r="3.1" fill="#2a1d1a"/><circle cx="50.2" cy="47.6" r="1.1" fill="#fff"/><circle cx="72.2" cy="47.6" r="1.1" fill="#fff"/>`}
  <path d="M60 51q-3 6 1 7" stroke="${shade(l.skin, 0.68)}" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M51 65q9 8 18 0z" fill="#fff" stroke="#8c3b32" stroke-width="1.8" stroke-linejoin="round"/>`;
  if (e.g === "f" && !nap) s += `<path d="M43 45l-3-2.6M77 45l3-2.6" stroke="#2a1d1a" stroke-width="1.8" stroke-linecap="round"/>`;
  s += `<path d="${HAIR_FRONT[l.style]}" fill="${l.hair}"/>`;
  if (l.style === "bun") s += `<circle cx="60" cy="7" r="10" fill="${l.hair}"/>`;
  if (l.style === "cap") s += `<path d="M29 40c12-6 50-6 62 0 7 3 8 7 5 8-16-7-56-7-72 0-3-1-2-5 5-8z" fill="${shade(l.hair, 1.7)}"/><path d="M60 20l7 2.4v5c0 4-4 7-7 8-3-1-7-4-7-8v-5z" fill="#ffc94d"/>`;
  if (l.extra === "beret") s += `<path d="M27 33c-3-17 13-27 36-26 22 1 35 10 32 21-2 7-14 5-24 5-16 0-32 1-44 0z" fill="#e0453f"/><path d="M29 33c14-4 44-5 60-1 3 1 2 5-1 5-16-3-44-3-58 1-3 0-4-4-1-5z" fill="#b2302b"/><path d="M64 7q1-6 5-7" stroke="#b2302b" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  if (l.glasses) {
    const r = l.glasses === 1 ? `rx="4"` : `rx="8"`;
    s += `<g fill="#fff" fill-opacity=".18" stroke="${l.glasses === 1 ? "#26262b" : "#a8752c"}" stroke-width="2.3"><rect x="40" y="41" width="17" height="15" ${r}/><rect x="63" y="41" width="17" height="15" ${r}/><path d="M57 47q3-2 6 0" fill="none"/></g>`;
  }
  if (l.extra === "headphones" || l.extra === "headset") {
    s += `<path d="M30 48C28 22 42 8 60 8s32 14 30 40" fill="none" stroke="#26262e" stroke-width="5"/><rect x="24" y="42" width="11" height="19" rx="5" fill="#ff7a3d"/><rect x="85" y="42" width="11" height="19" rx="5" fill="#ff7a3d"/>`;
    if (l.extra === "headset") s += `<path d="M30 60q3 13 20 13" fill="none" stroke="#26262e" stroke-width="2.4"/><circle cx="51" cy="73" r="3" fill="#26262e"/>`;
  }
  if (l.extra === "earrings") s += `<circle cx="31" cy="62" r="3.4" fill="#ffc94d"/><circle cx="89" cy="62" r="3.4" fill="#ffc94d"/>`;
  return s + "</g></g></svg>";
}
