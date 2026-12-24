/* sw.js: the app works with no signal in the field.
   - On the first visit it saves the app and its data (PRECACHE, about 0.9 MB compressed).
   - A commune's file (data/communes/) is saved when the farmer first picks it, the picker map's (data/basemap.json) when the map is
     first opened; both are kept across app versions.
   - App files and data are served from that saved copy at once and refreshed in the background, so a new version
     shows the next time the app is opened, with no prompt. The salt readings (data/salt_now.json) ask the network first.
   - Map tiles (the saved Sóc Trăng tiles and the online imagery) are kept as the farmer views them, up to TILE_MAX.
   - Anything else (place search, live weather) goes to the network as before.
   pipeline/test_build.py checks that PRECACHE lists every local file index.html loads, and that each one exists. */
const CACHE = "mre-app-66", TILES = "mre-tiles-1", COMMUNES = "mre-communes-1", TILE_MAX = 1500;
const PRECACHE = [
  "./",
  "app/app.js",
  "app/builder.js",
  "app/score.js",
  "app/ahead.js",
  "app/prefs.js",
  "app/qr.js",
  "app/sheet.js",
  "app/money.js",
  "app/cells.js",
  "app/cost.js",
  "app/costs.json",
  "app/dash.css",
  "app/fonts/bricolage.woff2",
  "app/dash.js",
  "app/districts.js",
  "app/extra.js",
  "app/icons/icon-180.png",
  "app/icons/icon-192.png",
  "app/icons/icon-512.png",
  "app/lab.js",
  "app/leaflet.css",
  "app/learn.js",
  "app/load.js",
  "app/map.js",
  "app/mentor.js",
  "app/nitrogen.js",
  "app/onboard.js",
  "app/picker.js",
  "app/research.json",
  "app/rx.js",
  "app/season.js",
  "app/side.js",
  "app/srcextra.js",
  "app/strings.js",
  "app/style.css",
  "app/tiles.js",
  "app/vn.css",
  "app/vn.js",
  "app/vn_geo.js",
  "app/vnbtn.js",
  "data/communes.json",
  "data/oldnames.json",
  "data/provinces.json",
  "data/salt_model.json",
  "data/salt_cells.json",
  "data/salt_now.json",
  "data/sites.json",
  "index.html",
  "manifest.webmanifest",
  "app/leaflet.min.js"
];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== TILES && k !== COMMUNES).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const isTile = (u) => u.pathname.includes("/app/tiles/") || /arcgisonline\.com$/.test(u.hostname);
const isApp = (u) => u.origin === self.location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);

self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (isTile(u)) {  // tiles never change: the saved one if there is one, else fetch and keep it
    e.respondWith(caches.open(TILES).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => {
      if (res.ok || res.type === "opaque") c.put(r, res.clone()).then(() => c.keys()).then((ks) => { if (ks.length > TILE_MAX) c.delete(ks[0]); });
      return res;
    }))));
    return;
  }
  if (!isApp(u)) return;
  if (u.origin === self.location.origin && u.pathname.endsWith("/data/salt_now.json")) {  // salt readings: the network first, the saved copy after 4 s or offline
    const net = fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.match(r).then((hit) => (hit ? Promise.race([net.then((res) => (res.ok ? res : hit), () => hit), new Promise((ok) => setTimeout(ok, 4000, hit))]) : net)));
    return;
  }
  // the saved copy at once (a page address opens the saved app), refreshed in the background for the next open
  const root = new URL("./", self.location).pathname;  // only the app page shares the "./" key; other pages keep their own
  const key = r.mode === "navigate" && (u.pathname === root || u.pathname === root + "index.html") ? "./" : r;
  // a commune's file stays across app versions (an update must not strand a saved field offline), as does the picker map's
  const store = /\/data\/(communes\/|basemap\.json)/.test(u.pathname) ? COMMUNES : CACHE;
  e.respondWith(caches.open(store).then((c) => c.match(key, { ignoreSearch: key === "./" }).then((hit) => {
    const net = fetch(r).then((res) => { if (res.ok || res.type === "opaque") c.put(key, res.clone()); return res; });  // opaque: the Google Fonts stylesheet is a no-cors request
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })));
});
