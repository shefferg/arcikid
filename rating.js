// Game ratings 1-3 stars. Every element with data-rate-game="<id>" becomes a rating box.
// The rating is kept in this browser (localStorage), so each visitor sees their own stars.
(function () {
  const KEY = "arcikid-ratings";
  const LABELS = ["", "ככה ככה", "טוב!", "מעולה!"];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = r => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) {} };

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
        if (r[id] === n) delete r[id]; else r[id] = n;   // tapping the same star again clears it
        save(r);
        document.querySelectorAll('[data-rate-game="' + id + '"]').forEach(paint);
        if (r[id]) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
      });
      b.addEventListener("mouseenter", () => show(n, true));
      b.addEventListener("mouseleave", () => paint(el));
      btns.push(b);
    }
    stars.append(...btns);
    el.append(stars, note);
    function show(n, hover) {
      btns.forEach((b, i) => {
        b.classList.toggle("on", i < n);
        b.setAttribute("aria-checked", String(!hover && i === n - 1));
      });
      note.textContent = n ? LABELS[n] : "לחצו על כוכב";
    }
    el._show = show;
    paint(el);
  }

  function paint(el) {
    el._show(load()[el.dataset.rateGame] || 0, false);
  }

  window.ArciKidRating = { build, mine: id => load()[id] || 0 };
  document.querySelectorAll("[data-rate-game]").forEach(build);
})();
