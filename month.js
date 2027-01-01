// משחק החודש. הבחירה עצמה נמצאת ב-month.json, ואותה מחליפים מהמשרד של ארקי-קיד.
(async () => {
  let m;
  try {
    const r = await fetch("month.json", { cache: "no-cache" });
    if (!r.ok) return;
    m = await r.json();
  } catch { return; }
  const has = list => (window[list] || []).find(g => g.id === m.id);
  const web = has("ARCIKID_WEB_GAMES"), down = has("ARCIKID_GAMES"), g = web || down;
  const box = document.getElementById("month");
  if (!g || !box || !/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month)) return;
  const [y, n] = m.month.split("-").map(Number);
  const name = new Date(y, n - 1, 15).toLocaleDateString("he-IL", { month: "long" });
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const link = (cls, href, text) => { const a = el("a", cls, text); a.href = href; return a; };

  const page = (web ? "web/" : "games/") + g.id + "/";
  const pic = link("month-pic", page);
  const img = el("img");
  img.src = g.cover;
  img.alt = g.name;
  pic.append(img);

  const txt = el("div", "month-txt");
  const title = el("h2");
  title.append(el("span", "month-kicker", "🏆 משחק החודש של ArciKid - " + name), el("bdi", "month-name", g.name));
  txt.append(title, el("p", "", m.why || g.blurb));
  const go = el("div", "month-go");
  if (web) go.append(link("btn btn-play", "web/" + g.id + "/", "▶ שחקו עכשיו"));
  if (down) go.append(link("btn btn-ghost", "games/" + g.id + "/", "⬇ להורדה למחשב"));
  txt.append(go);

  const card = el("div", "month-card");
  card.append(pic, txt);
  box.append(card);
  box.hidden = false;

  document.querySelectorAll("a.game-card").forEach(a => {
    if (a.getAttribute("href").split("/")[1] === g.id) a.prepend(el("span", "badge month-badge", "🏆 משחק החודש"));
  });
})();
