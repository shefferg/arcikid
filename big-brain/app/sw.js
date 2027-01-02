// מוח גדול - offline cache (web version). Bump CACHE when files change.
const CACHE = "bigbrain-1.3.0";
const FILES = [
  "./", "index.html", "style.css?v=1.3.0", "manifest.webmanifest",
  "js/data.js?v=1.3.0", "js/art.js?v=1.3.0", "js/audio.js?v=1.3.0", "js/play.js?v=1.3.0", "js/chess.js?v=1.3.0", "js/labdata.js?v=1.3.0", "js/lab.js?v=1.3.0", "js/labdata2.js?v=1.3.0", "js/lab2.js?v=1.3.0", "js/app.js?v=1.3.0",
  "img/icon-192.png", "img/icon-512.png",
  ...["click", "correct", "wrong", "star", "coin", "levelup", "win", "timeup", "tick", "whoosh", "boing", "fart",
    "laugh", "unlock", "move", "capture", "music_home", "music_game"].map((n) => "sfx/" + n + ".mp3"),
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // network first for the page itself (so updates arrive), cache first for everything else
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put("./", cp)); return r; })
      .catch(() => caches.match("./")));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request)));
});
