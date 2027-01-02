// Game ratings 1-3 stars. Every element with data-rate-game="<id>" becomes a rating box.
// My own stars are kept in this browser (localStorage). Everyone's ratings are counted on
// Abacus (a free public counter service) with 3 counters per game:
//   <id>_c = number of voters, <id>_p = points added, <id>_m = points taken back (vote changed down).
// Average = (p - m) / c.
(function () {
  const KEY = "arcikid-ratings2";   // the votes this browser already sent
  const API = "https://abacus.jasoncameron.dev";
  const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const NS = DEV ? "arcikid-ratings-dev" : "arcikid-ratings";   // testing never touches the real counts
  const SHOW_COUNT_FROM = 10;   // with fewer voters than this, only the average is shown, not how many voted
  const LABELS = ["", "ככה ככה", "טוב!", "מעולה!"];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = r => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) {} };

  const totals = {};   // id -> {c, p, m} or null when the service could not be reached
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function counter(op, key, tries = 3) {
    const res = await fetch(API + "/" + op + "/" + NS + "/" + key);
    if (res.status === 404) return 0;              // nobody rated yet
    if (res.status === 429 && tries > 1) {         // too many requests: the service allows 30 per 10 seconds
      await wait(4000 + Math.random() * 3000);
      return counter(op, key, tries - 1);
    }
    if (!res.ok) throw new Error(res.status);
    return (await res.json()).value || 0;
  }
  // the averages are kept for 2 minutes, so moving between pages does not ask the service again
  const CACHE = "arcikid-rating-totals";
  const cache = () => { try { return JSON.parse(sessionStorage.getItem(CACHE)) || {}; } catch (e) { return {}; } };
  function remember(id) {
    const all = cache();
    all[id] = { t: Date.now(), v: totals[id] };
    try { sessionStorage.setItem(CACHE, JSON.stringify(all)); } catch (e) {}
  }
  async function fetchTotals(id) {
    const hit = cache()[id];
    if (hit && hit.v && Date.now() - hit.t < 120000) { totals[id] = hit.v; refresh(id); return; }
    try {
      const [c, p, m] = await Promise.all(["c", "p", "m"].map(k => counter("get", id + "_" + k)));
      totals[id] = { c, p, m };
      remember(id);
    } catch (e) { totals[id] = null; }
    refresh(id);
  }
  async function hits(key, times) {
    for (let i = 0; i < times; i++) await counter("hit", key);
  }
  // What the counters already know from this browser. If sending failed (no internet, too many
  // requests), the difference is sent again on the next visit.
  const SENT = "arcikid-ratings-sent";
  const loadSent = () => { try { return JSON.parse(localStorage.getItem(SENT)) || {}; } catch (e) { return {}; } };
  const busy = {};
  async function sync(id) {
    if (busy[id]) return;
    busy[id] = true;
    try {
      for (;;) {
        const n = load()[id] || 0, old = loadSent()[id] || 0;
        if (!n || n === old) break;
        if (!old) await Promise.all([hits(id + "_c", 1), hits(id + "_p", n)]);
        else if (n > old) await hits(id + "_p", n - old);
        else await hits(id + "_m", old - n);
        const s = loadSent(); s[id] = n;
        try { localStorage.setItem(SENT, JSON.stringify(s)); } catch (e) {}
      }
    } catch (e) {}
    busy[id] = false;
  }
  function send(id, old, n) {
    const t = totals[id];
    if (t) {   // show the new average right away
      if (!old) { t.c += 1; t.p += n; }
      else if (n > old) t.p += n - old;
      else t.m += old - n;
      refresh(id);
      remember(id);
    }
    sync(id);
  }

  function averageText(id) {
    const t = totals[id];
    if (t === undefined) return "טוען דירוגים...";
    if (t === null) return "";
    if (t.c <= 0) return "מה דעתכם? דרגו את המשחק!";
    const avg = Math.max(1, Math.min(3, (t.p - t.m) / t.c));
    return "ממוצע: ★ " + avg.toFixed(1) + " מתוך 3" + (t.c >= SHOW_COUNT_FROM ? " (" + t.c + " דירוגים)" : "");
  }

  function build(el) {
    const id = el.dataset.rateGame;
    el.classList.add("rate");
    el.innerHTML = "";
    const stars = document.createElement("div");
    stars.className = "rate-stars";
    stars.setAttribute("role", "radiogroup");
    stars.setAttribute("aria-label", "דירוג");
    const note = document.createElement("div");
    note.className = "rate-note";
    const avg = document.createElement("div");
    avg.className = "rate-avg";
    const btns = [];
    for (let n = 1; n <= 3; n++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rate-star";
      b.textContent = "★";
      b.title = n + " - " + LABELS[n];
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", n + " כוכבים - " + LABELS[n]);
      b.addEventListener("click", () => {
        const r = load();
        const old = r[id] || 0;
        if (old === n) return;
        r[id] = n;
        save(r);
        refresh(id);
        el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
        send(id, old, n);
      });
      b.addEventListener("mouseenter", () => show(n, true));
      b.addEventListener("mouseleave", () => paint(el));
      btns.push(b);
    }
    stars.append(...btns);
    el.append(stars, note, avg);
    function show(n, hover) {
      btns.forEach((b, i) => {
        b.classList.toggle("on", i < n);
        b.setAttribute("aria-checked", String(!hover && i === n - 1));
      });
      note.textContent = n ? LABELS[n] : "לחצו על כוכב";
    }
    el._show = show;
    el._avg = avg;
    paint(el);
  }

  function paint(el) {
    el._show(load()[el.dataset.rateGame] || 0, false);
    el._avg.textContent = averageText(el.dataset.rateGame);
  }
  function refresh(id) {
    document.querySelectorAll('[data-rate-game="' + id + '"]').forEach(paint);
  }

  const boxes = [...document.querySelectorAll("[data-rate-game]")];
  boxes.forEach(build);
  [...new Set(boxes.map(b => b.dataset.rateGame))].forEach(id => fetchTotals(id).then(() => {
    const mine = load()[id] || 0, sent = loadSent()[id] || 0;
    if (mine && mine !== sent) send(id, sent, mine);   // finish a vote that did not get through
  }));
})();
