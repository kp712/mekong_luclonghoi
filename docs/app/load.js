/* load.js: the site's data comes only from docs/data/sites.json (built by pipeline/build.py).
   It is fetched once without blocking the page; the app scripts (index.html, type="text/x-after-data") start, in order,
   only after it has arrived, so every script still finds DATA ready. It is reshaped into the two forms the app code uses:
   DATA (map, cards, plan) and RX.DATA (salt model, dashboard). No numbers are added here.
   costs.json (published costs) and research.json (rice varieties, live-data feeds) sit next to this file. */
const SiteData = (() => {
  const get = (url) => fetch(url, { credentials: "same-origin" }).then((r) => { if (!r.ok) throw new Error("Could not load " + url + " (" + r.status + ")"); return r.json() });
  const pick = (o, ks) => { const r = {}; ks.forEach((k) => { if (o[k] !== undefined) r[k] = o[k] }); return r };
  const map = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v, k)]));
  const tx = (x) => (x && typeof x === "object" ? { en: x.en || "", vi: x.vi || "" } : x);

  /* DATA: same shape the explorer (app.js) and the dashboard read */
  const CARD_KEYS = ["id", "kind", "name", "calendar", "months", "scores", "confidence", "not_here", "plan", "upland", "needs_brackish", "official", "crop", "src", "benefits", "risks", "gaps", "why", "profit_range"];
  const card = (c) => (c.variants ? { id: c.id, kind: c.kind, variants: map(c.variants, card), crop_default: c.crop_default } : pick(c, CARD_KEYS));
  const line = (x) => ({ en: x.plain ? x.plain.en : x.en, vi: x.plain ? x.plain.vi : x.vi, full: { en: x.en, vi: x.vi }, salt: !!x.salt, src: x.src });
  const view = (v, base) => ({ rain: v.climate.rain_mm, climate: pick(v.climate, ["rain_min_mm", "rain_max_mm"]), et0: v.climate.et0_mm, ndvi: v.ndvi && v.ndvi.monthly,
    crops: (v.ndvi && v.ndvi.crops_per_year) ?? (base && base.ndvi && base.ndvi.crops_per_year),   /* El Niño view: the satellite crop count of the area */ salt: v.salinity.months, level: v.salinity.level, inland: v.salinity.inland, borrowed: v.salinity.borrowed, saltNote: v.salinity.note, summary: (v.summary || []).map(line), cards: (v.cards || []).map(card) });
  function app(J) {
    return {
      sites: J.sites.map((s) => Object.assign({ id: s.id, riceLand: !!s.ndvi?.rice_land, lat: s.lat, lon: s.lon, name: s.name, former: s.former, former_name: s.former_name, stn: s.salinity.station ? { name: s.salinity.station, km: s.salinity.km, far: !!s.salinity.far_km, borrowed: !!s.salinity.borrowed } : null, flood: s.flood_months, outline: s.outline }, view(s), s.elnino ? { el: view(s.elnino, s) } : {})),
      resources: map(J.resources, (r) => pick(r, ["name", "seed", "fertiliser", "steps"])),
      sources: J.sources, outlook: J.outlook, chart_src: J.chart_src, rice_chart_src: J.rice_chart_src, hlsvi: J.hlsvi, salt_src: J.salt_src, elnino_src: J.elnino_src
    };
  }

  /* RX.DATA: the compact form of the prediction model */
  const one = (c) => (c.variants ? c.variants.watermelon || Object.values(c.variants)[0] : c);
  function rx(J) {
    const nino = (s) => {
      const e = s.elnino; if (!e) return null;
      const sc = {}; (e.cards || []).map(one).forEach((c) => { if (c.scores) sc[c.id] = c.scores });
      const sal = e.salinity || {};
      return { peak: sal.station_ppt, rain: e.climate.rain_mm, et0: e.climate.et0_mm, salt: sal.months, level: sal.level, scores: sc };
    };
    return {
      outlook: tx(J.outlook.text),
      sites: J.sites.map((s) => {
        const sal = s.salinity;
        return { id: s.id, lat: s.lat, lon: s.lon, name: tx(s.name), salt: sal.months, level: sal.level, inland: sal.inland, borrowed: sal.borrowed, saltNote: tx(sal.note || {}),
          rain: s.climate.rain_mm, et0: s.climate.et0_mm, crops: s.ndvi && s.ndvi.crops_per_year, nocal: !!s.ndvi?.rice_land, clay: s.soil && s.soil.clay_pct,
          cards: s.cards.map(one).filter((c) => c.scores).map((c) => ({ id: c.id, kind: c.kind, name: tx(c.name), cal: tx(c.calendar || {}), months: c.months, scores: c.scores,
            conf: c.confidence, pros: (c.benefits || []).slice(0, 2).map(tx), cons: (c.risks || []).slice(0, 2).map(tx), water: c.water_mm })),
          nino: nino(s), peak: sal.station_ppt, lastYear: sal.last_year };
      }),
      res: map(J.resources, (r) => ({ name: tx(r.name), seed: tx(r.seed || {}), fert: "fertiliser" in r ? tx(r.fertiliser) : { en: "", vi: "" }, days: r.duration_days ?? null, steps: (r.steps || []).slice(0, 3).map(tx) }))
    };
  }
  return { get, app, rx };
})();
/* a card's rice or upland months that fall in the site's usual flood months (1-12); none for a dyked field */
const floodHit = (s, c, dyked) => (dyked || !s || !s.flood ? [] : s.flood.filter((m) => /^[RTU]/.test(c.months[m - 1]) && !floodSown(s, c).includes(m)));
/* winter–spring months an official calendar sows into water the maps show: noted, not marked */
const floodSown = (s, c, dyked) => (dyked || !s || !s.flood || !c.official ? [] : s.flood.filter((m) => c.months[m - 1] === "R1"));
let SITES_JSON, DATA, COSTS, RESEARCH, SALT_NOW, SALT_READY;
/* esc: the one HTML escape for every script (they all load after this file); a missing value gives "" */
const esc = (x) => String(x == null ? "" : x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/* Farm: the one saved list of fields, shared by the planner (app.js) and the dashboard (dash.js), in "mre-farm".
   Both change the same field objects: {id, name, site, size (ha), seasons, cur, rot, ...the dashboard's plan}. */
const Farm = (() => {
  const st = Prefs.getJson("mre-farm", null) || { fields: [], sel: null };
  st.fields = Array.isArray(st.fields) ? st.fields.filter((f) => f && typeof f.site === "string") : [];   // a broken entry must not stop the app
  const held = [];   // fields whose commune did not load: kept on the phone, not shown
  let lost = false;
  const save = () => { lost = Prefs.setJson("mre-farm", held.length ? { ...st, fields: [...st.fields, ...held] } : st) === null };
  /* msg, or a warning when the last save did not reach the phone */
  const said = (msg) => !lost ? msg : Prefs.lang === "en" ? "Not saved: this browser is blocking storage, or the phone is full. Closing the page loses the field."
    : "Chưa lưu được: trình duyệt đang chặn lưu, hoặc máy đã đầy. Đóng trang là mất ruộng.";
  const hold = (gone) => { const out = st.fields.filter(gone); if (out.length) { held.push(...out); st.fields = st.fields.filter((f) => !gone(f)); if (!st.fields.some((f) => f.id === st.sel)) st.sel = st.fields[0] ? st.fields[0].id : null } return out.length };
  /* iOS gives a Home Screen app its own, empty storage. With no manifest on iOS the icon opens the address it was added from, so the
     address carries the fields (after "#keep=", which never reaches a server) and the icon's first launch takes them over. */
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent);
  /* so index.html has no manifest link: Safari must never see one (its start_url wins over the address); everyone else gets it here */
  if (!ios && typeof document !== "undefined") document.head.appendChild(Object.assign(document.createElement("link"), { rel: "manifest", href: "manifest.webmanifest" }));
  /* only what the app itself writes: ids and codes are plain words; the name is the one free text, escaped wherever it is shown */
  const plain = (v, k) => typeof v === "string" ? k === "name" || /^[\w.-]{0,40}$/.test(v) : !v || typeof v !== "object" || Object.entries(v).every(([k, x]) => plain(x, k));
  const mine = (f) => !!f && !f.demo && typeof f.site === "string" && typeof f.id === "string" && plain(f);
  const address = () => { const fields = st.fields.concat(held).filter(mine); return fields.length ? "#keep=" + encodeURIComponent(JSON.stringify({ lang: Prefs.lang, sel: st.sel, fields })) : "" };
  const carried = navigator.standalone && !st.fields.length && !Prefs.get("mre-kept") && /^#keep=(.+)/.exec(location.hash);
  if (carried) try {
    const j = JSON.parse(decodeURIComponent(carried[1])), fields = j.fields.filter(mine);
    if (fields.length) { st.fields = fields; st.sel = j.sel; Prefs.setLang(j.lang); save(); Prefs.set("mre-kept", "1") }   // once: a field deleted here stays deleted
  } catch (e) {}
  return { st, save, said, hold, ios, address };
})();
/* a pull down on a sheet's grab handle closes it, as its X does */
let pull = null;
document.addEventListener("pointerdown", (e) => { const g = e.target.closest && e.target.closest("#grab, .dv-grab"); pull = g && { g, y: e.clientY }; });
document.addEventListener("pointerup", (e) => {
  if (pull && e.clientY - pull.y > 60) (pull.g.id === "grab" ? document.querySelector("#dClose") : pull.g.parentElement.querySelector(".dv-shx"))?.click();
  pull = null;
});
/* Folds: every <details class="fold" data-fold="TYPE"> remembers open/closed per TYPE in "mre-folds" ({type: bool}).
   Dynamic HTML adds Folds.attrs(type); static folds are set by Folds.apply(). Storage may throw: folds then start closed. */
const Folds = (() => {
  const read = () => Prefs.getJson("mre-folds", {}) || {};
  document.addEventListener("toggle", (e) => {
    const d = e.target; if (!d.matches || !d.matches("details[data-fold]")) return;
    const s = read(); s[d.dataset.fold] = d.open;
    Prefs.setJson("mre-folds", s);
  }, true);
  return {
    attrs: (type) => ` data-fold="${type}"${read()[type] ? " open" : ""}`,
    apply: (root = document) => { const s = read(); root.querySelectorAll("details[data-fold]").forEach((d) => { d.open = !!s[d.dataset.fold] }) },
  };
})();
/* AppReady: the app scripts start "when the page is ready". They now arrive after the data, when the page is already
   parsed, so their start functions are queued here and run, in the order they asked, once the last script has loaded:
   the same order DOMContentLoaded gave them before. */
const AppReady = (() => {
  let q = [], open = false;
  const on = (fn) => { if (open) { fn(); return } if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => q ? q.push(fn) : fn()); else q.push(fn) };
  const flush = () => { open = true; const fs = q; q = null; fs.forEach((fn) => { try { fn() } catch (e) { console.error(e) } }) };
  return { on, flush, waiting: () => !open };
})();
AppReady.on(() => Folds.apply());
/* Areas: the new communes. Each has its own file (data/communes/<id>.json); a loaded one joins the same lists as the areas in
   sites.json (SITES_JSON, DATA, RX.DATA, the Plan Lab's BUILDER), so every screen reads it like any area. */
const Areas = (() => {
  const isCommune = (id) => String(id).startsWith("VNM.");
  /* also keep the file ourselves: a fetch made before sw.js took control is in no cache, and boot() needs it offline */
  const keep = (url, j) => { if (window.caches) caches.open("mre-communes-1").then((c) => c.match(url).then((hit) => hit || c.put(url, new Response(JSON.stringify(j), { headers: { "Content-Type": "application/json" } })))).catch(() => {}) };
  const get = (id) => { const url = "data/communes/" + encodeURIComponent(id) + ".json"; return SiteData.get(url).then((j) => { keep(url, j); return j.place }) };
  const picked = () => { const v = Prefs.getJson("mre-communes", []); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [] };
  /* a commune's rain outlook is kept in sites.json (it changes monthly; the commune files do not) */
  const rain = (J, p) => { const m = J.seasonal, o = m?.cells?.[m.communes[p.id]]; if (o) p.outlook3 = o; return p };   // ?. : sw.js can serve an older sites.json than the script
  const forLab = (s) => { if (typeof BUILDER === "undefined") return;
    const view = (c, sal) => ({ rain: c.rain_mm, et0: c.et0_mm, hot: c.hot_days, salt: sal.months, ppt: sal.station_ppt, max_ppt: sal.max_ppt, level: sal.level, borrowed: sal.borrowed });
    BUILDER.sites[s.id] = { typical: view(s.climate, s.salinity), elnino: view(s.elnino.climate, s.elnino.salinity) };
  };
  function add(place) {
    if (SITES_JSON.sites.some((s) => s.id === place.id)) return;
    SITES_JSON.sites.push(rain(SITES_JSON, place));
    const one = Object.assign({}, SITES_JSON, { sites: [place] });
    DATA.sites.push(SiteData.app(one).sites[0]);
    if (typeof RX !== "undefined") RX.DATA.sites.push(SiteData.rx(one).sites[0]);
    forLab(place);
  }
  /* load one without remembering it (the example) */
  const show = (id) => get(id).then((place) => { add(place); return id });
  /* a link or a saved field may name an old area: its commune if that loads, else the area as it is */
  const resolve = (id) => { const to = (SITES_JSON.moved || {})[id] || id; return isCommune(to) ? show(to).catch(() => id) : Promise.resolve(id) };
  /* load one, remember it (the six newest), and hand back its id */
  const pick = (id) => get(id).then((place) => { add(place); Prefs.setJson("mre-communes", [id, ...picked().filter((x) => x !== id)].slice(0, 6)); return id });
  /* at start: the communes of the saved fields and the picked ones. A field saved on an old area moves to the commune its pin sits in,
     but only once that commune has loaded: offline, it keeps the old area, which sites.json still has. A field whose place does not
     load (or no longer exists) is held back, never shown as another place; sw.js keeps every commune it has fetched. */
  function boot(J) {
    const moved = J.moved || {}, mine = Farm.st.fields.map((f) => f.site);
    const want = [...new Set([...mine.filter(isCommune), ...mine.map((id) => moved[id]).filter(Boolean), ...picked()])];
    return Promise.all(want.map((id) => get(id).catch(() => null))).then((places) => {
      const got = places.filter(Boolean), ids = new Set(got.map((p) => p.id));
      let changed = false;
      Farm.st.fields.forEach((f) => { if (ids.has(moved[f.site])) { f.site = moved[f.site]; changed = true } });
      if (changed) Farm.save();
      J.sites.push(...got.map((p) => rain(J, p)));
      const n = Farm.hold((f) => !J.sites.some((s) => s.id === f.site));
      if (n) AppReady.on(() => App.toast(Prefs.lang === "en" ? `Could not load the commune of ${n} saved field(s). Nothing is deleted: open the app again when you have signal.`
        : `Chưa tải được xã của ${n} ruộng đã lưu. Không mất gì: mở lại ứng dụng khi có mạng.`));
    });
  }
  /* the communes the farmer has: saved fields first, then picked ones. Lists show these, not every area in the data. */
  const mine = () => [...new Set([...Farm.st.fields.filter((f) => !f.demo).map((f) => f.site), ...picked()])].map((id) => DATA.sites.find((s) => s.id === id)).filter(Boolean);
  return { isCommune, add, show, resolve, pick, boot, mine, forLab };
})();
AppReady.on(() => SITES_JSON.sites.filter((s) => Areas.isCommune(s.id)).forEach(Areas.forLab));
(function boot() {
  /* a calm loading line while the data travels (slow phone connections), replaced by the app */
  const wait = document.createElement("p");
  wait.className = "boot-wait"; wait.setAttribute("role", "status");
  wait.innerHTML = '<span lang="vi">Đang tải dữ liệu…</span> <span lang="en">Loading data…</span>';
  if ("serviceWorker" in navigator && !navigator.serviceWorker.controller && location.protocol !== "file:") wait.innerHTML += '<br><small><span lang="vi">Lần đầu mở khá nặng, khoảng 0,9 MB. Lần sau ứng dụng mở ngay, kể cả khi không có mạng.</span> <span lang="en">The first visit is about 0.9 MB. After that the app opens at once, even with no signal.</span></small>';
  document.body.appendChild(wait);
  /* the app scripts only run after the data, so they used to start downloading after it; start them beside it. Added once the page is parsed (their tags come after this file), so the first paint is not slowed. */
  const preload = () => document.querySelectorAll('script[type="text/x-after-data"]').forEach((t) => { const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = t.dataset.src; document.head.appendChild(l) });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", preload); else preload();
  let failed = false;
  const fail = (e) => {
    console.error(e);
    if (failed) return;
    failed = true;
    wait.remove();
    /* no data, no app: cover the page with a two-language message instead of a half-drawn, broken screen */
    const box = document.createElement("div");
    box.setAttribute("role", "alert");
    box.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:24px;background:#F9EDB8;color:#241A11;font:18px/1.5 system-ui,sans-serif";
    box.innerHTML = '<p lang="vi" style="margin:0">Không tải được dữ liệu. Hãy kiểm tra kết nối mạng và tải lại trang.</p>'
      + '<p lang="en" style="margin:0">Couldn\'t load the data. Check your connection and reload the page.</p>'
      + '<button type="button" style="align-self:flex-start;min-height:44px;padding:8px 18px;font:inherit">Tải lại / Reload</button>';
    box.querySelector("button").addEventListener("click", () => location.reload());
    document.body.appendChild(box);
  };
  /* the app scripts, in page order; async = false keeps their order while they download in parallel */
  const start = () => {
    const tags = [...document.querySelectorAll('script[type="text/x-after-data"]')];
    let left = tags.length;
    const done = () => { if (--left <= 0) { wait.remove(); AppReady.flush() } };
    tags.forEach((t) => { const s = document.createElement("script"); s.src = t.dataset.src; s.async = false; s.onload = done; s.onerror = () => fail(new Error("could not load " + s.src)); t.replaceWith(s) });
    if (!left) { wait.remove(); AppReady.flush() }
  };
  /* the salt card: never waited for (sw.js asks the network first, seconds on a weak signal); dash.js redraws when it lands */
  SALT_READY = SiteData.get("data/salt_now.json").catch(() => null).then((n) => { SALT_NOW = n });
  Promise.all([SiteData.get("data/sites.json"), SiteData.get("app/costs.json"), SiteData.get("app/research.json")])
    .then(([j, c, r]) => Areas.boot(j).then(() => { SITES_JSON = j; DATA = SiteData.app(j); COSTS = c; RESEARCH = r; start() }))
    .catch(fail);
})();
/* offline copy and home-screen install (sw.js); not available when the page is opened from disk (file://). Registered only once the app is up: saving
   the offline copy (about 0.9 MB) would otherwise share a slow link with the first screen. */
if ("serviceWorker" in navigator && location.protocol !== "file:") AppReady.on(() => setTimeout(() => navigator.serviceWorker.register("sw.js").catch(() => {}), 1000));
