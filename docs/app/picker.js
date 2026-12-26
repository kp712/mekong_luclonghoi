/* picker.js: pick a commune, three ways: the phone's location, a name (new or old, no accents needed) or a map of commune
   borders and rivers. Every way ends on the same screen: the commune, and one button to take it.
   Data, loaded on first use: data/communes.json (names and outlines), data/provinces.json and data/oldnames.json (names from
   before July 2025). The map lies over satellite imagery when there is a connection. The Delta map's search (vn.js) uses find() too.
   The salt map (saltmap.js) opens the same map with its colours and a commune's figures.
   Globals used: SiteData, Areas, App, Prefs, esc, L (Leaflet; without it the map stays hidden). */
const Picker = (() => {
  const T = {
    h: ["Pick your commune", "Chọn xã của bạn"], loc: ["Use my location", "Dùng vị trí của tôi"], find: ["Commune name, new or old", "Tên xã, phường (mới hoặc cũ)"],
    map: ["Find on map", "Tìm trên bản đồ"], yes: ["Yes, pick this commune", "Đúng, chọn xã này"], back: ["Back", "Quay lại"], close: ["Close", "Đóng"],
    none: ["No commune, district or province has that name.", "Không có xã, huyện hay tỉnh nào tên như vậy."],
    wait: ["Loading…", "Đang tải…"], seek: ["Searching for your location…", "Đang tìm vị trí của bạn…"],
    out: ["You are outside the Mekong Delta.", "Bạn đang ở ngoài Đồng bằng sông Cửu Long."], noloc: ["Could not read your location. Type your commune's name, or find it on the map.", "Không đọc được vị trí của bạn. Gõ tên xã, hoặc tìm trên bản đồ."],
    fail: ["Could not load it. Check your connection and try again.", "Không tải được. Kiểm tra kết nối rồi thử lại."],
    tap: ["Tap your commune", "Chạm vào xã của bạn"], mapL: ["Map of communes. Searching by name reaches every commune.", "Bản đồ các xã. Tìm theo tên sẽ tới được mọi xã."],
    was: ["formerly {x}", "trước đây là {x}"], old: ["{x} (old)", "{x} (cũ)"], oldProv: ["{x} (old province)", "Tỉnh {x} (cũ)"], seeMap: ["See it on the map", "Xem trên bản đồ"],
  };
  const t = (k, x) => T[k][Prefs.lang === "vi" ? 1 : 0].replace("{x}", x);
  const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
  const KIND = /^(xa|phuong|thi tran|thi xa|thanh pho|tp\.?|huyen|quan|tinh)\s+/;
  const inside = (x, y, rings) => { let c = false; rings.forEach((r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } }); return c; };
  const flip = (line) => line.map(([x, y]) => [y, x]);   // the files hold [lon, lat], Leaflet takes [lat, lon]

  let D = null, loading = null, dlg = null, map = null, layers = null, done = null, sel = null, here = null, from = "start", mode = null;

  const load = () => loading || (loading = Promise.all(["communes", "provinces", "oldnames"].map((f) => SiteData.get(`data/${f}.json`))).then(([C, P, O]) => {
    const arc = (i) => (i >= 0 ? C.arcs[i] : C.arcs[~i].slice().reverse());
    const ring = (r) => { const out = []; r.forEach((i) => { const a = arc(i); out.push(...(out.length ? a.slice(1) : a)); }); return out; };
    /* "Thị trấn Trần Đề" is searched as "Trần Đề"; a numbered ward keeps its "Phường 5" */
    const bare = (name) => { const f = fold(name), b = f.replace(KIND, ""); return /^\d+$/.test(b) ? f : b; };
    const list = Object.entries(C.communes).map(([id, c]) => {
      const o = O.communes[id] || {}, rings = c.rings.map(ring), xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
      return { id, name: c.name, key: fold(c.name), province: c.province, lat: c.lat, lon: c.lon, rings, box: [[Math.min(...ys), Math.min(...xs)], [Math.max(...ys), Math.max(...xs)]],
        old: (o.old || []).map((n) => ({ name: n, key: bare(n) })), in: o.in || [] };
    }).sort((a, b) => a.name.localeCompare(b.name, "vi"));
    const provinces = P.provinces.filter((p) => list.some((c) => c.province === p.id));
    const districts = Object.entries(O.districts).map(([name, former]) => ({ name, former, key: bare(name), list: list.filter((c) => c.in.includes(name)) }));
    const former = provinces.flatMap((p) => p.former).map((f) => ({ id: f.id, name: f.name.vi, key: fold(f.name.vi), list: list.filter((c) => c.in.some((n) => O.districts[n] === f.id)) })).filter((f) => f.list.length);
    const sides = C.arcs.map(() => []);
    Object.values(C.communes).forEach((c) => c.rings.forEach((r) => r.forEach((i) => sides[i >= 0 ? i : ~i].push(c.province))));
    D = { arcs: C.arcs, edges: C.arcs.filter((_, i) => sides[i].length === 1 || new Set(sides[i]).size > 1), main: list.filter((c) => c.lon > 104.4).flatMap((c) => c.box), list, provinces, districts, former, byId: Object.fromEntries(list.map((c) => [c.id, c])) };
    return D;
  }).catch((e) => { loading = null; throw e; }));

  /* the commune a point is in, or null outside the Delta */
  const at = (lat, lon) => load().then((d) => (d.list.find((c) => inside(lon, lat, c.rings)) || {}).id || null);
  const provName = (id) => { const p = D.provinces.find((x) => x.id === id); return p ? p.name[Prefs.lang] || p.name.vi : ""; };

  /* rows for a typed name: communes by their name now, then old provinces, old districts with what they are part of, and old
     commune names. A leading "xã", "huyện", "tỉnh" … narrows it to that kind. Empty until load() has run. */
  function find(q) {
    const f = fold(q), kind = (f.match(KIND) || [])[1] || "";
    let n = f.replace(KIND, ""); if (/^\d+$/.test(n)) n = f;
    if (!D || !n) return [];
    const score = (key) => (key === n ? 0 : key.startsWith(n) ? 1 : (" " + key).includes(" " + n) ? 2 : key.includes(n) ? 3 : 9);
    const communeKind = /^(xa|phuong|thi tran)$/.test(kind), wideKind = /^(huyen|quan|tinh)$/.test(kind);
    const row = (c, was) => ({ k: "commune", id: c.id, name: c.name, prov: provName(c.province), was });
    const now = wideKind ? [] : D.list.map((c) => [score(c.key), c]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]);
    const out = now.filter(([s]) => s < 2).map(([, c]) => row(c)), seen = new Set(now.map(([, c]) => c.id));
    if (!communeKind && kind !== "huyen" && kind !== "quan") D.former.filter((p) => score(p.key) < 2).forEach((p) => out.push({ k: "province", id: p.id, name: p.name }));
    if (!communeKind && kind !== "tinh") D.districts.filter((d) => score(d.key) < 2).forEach((d) => {
      out.push({ k: "head", name: t("old", d.name) });
      d.list.forEach((c) => { seen.add(c.id); out.push(row(c)); });
    });
    out.push(...now.filter(([s]) => s >= 2).map(([, c]) => row(c)));
    if (!wideKind) D.list.filter((c) => !seen.has(c.id))
      .map((c) => { const hit = c.old.map((o) => [score(o.key), o.name]).sort((a, b) => a[0] - b[0])[0]; return hit && hit[0] < 3 ? [hit[0], c, hit[1]] : null; })
      .filter(Boolean).sort((a, b) => a[0] - b[0]).forEach(([, c, was]) => out.push(row(c, was)));
    return out.slice(0, 60);
  }

  const el = (s) => dlg.querySelector(s);
  const msg = (s) => { dlg.querySelectorAll(".pk-msg").forEach((p) => { p.textContent = s || ""; }); };
  const view = (v) => { dlg.dataset.view = v; msg(""); };

  function results() {
    const q = el("input").value;
    load().then(() => {
      if (!dlg) return;
      const rows = find(q);
      el(".pk-list").innerHTML = rows.map((r) => (r.k === "head" ? `<li class="pk-head">${esc(r.name)}</li>`
        : r.k === "province" ? `<li><button type="button" data-former="${esc(r.id)}"><b>${esc(t("oldProv", r.name))}</b><small>${esc(t("seeMap"))}</small></button></li>`
          : `<li><button type="button" data-commune="${esc(r.id)}"><b>${esc(r.name)}</b><small>${esc(r.was ? `${r.prov} · ${t("was", r.was)}` : r.prov)}</small></button></li>`)).join("");
      msg(rows.length || !q.trim() ? "" : t("none"));
    }, () => msg(t("fail")));
  }

  /* ---------- the map ---------- */
  const SAT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  const PROV_ZOOM = 9.5;   // below this a tap zooms in; from here commune names show and a tap picks
  function ensureMap() {
    if (map || !window.L) return !!map;
    const css = getComputedStyle(dlg), v = (name) => css.getPropertyValue(name).trim();
    map = L.map(el(".pk-map"), { preferCanvas: true, minZoom: 7.5, maxZoom: 14, zoomSnap: .5, maxBounds: [[7.9, 102.4], [11.8, 107.9]] });
    map.attributionControl.setPrefix(false);
    L.tileLayer(SAT, { attribution: "Imagery © Esri, Maxar, Earthstar Geographics", maxNativeZoom: 17 }).addTo(map);   // no connection: the dark background shows instead
    layers = { pick: v("--gold"), area: L.layerGroup().addTo(map), labels: L.layerGroup().addTo(map), sel: null, me: null, near: L.layerGroup() };
    /* white borders on a dark edge read over fields, water and the plain background alike */
    const border = (lines, weight, to) => [["#000", weight + 2, .45], ["#fff", weight, .95]].forEach(([color, w, opacity]) => L.polyline(lines.map(flip), { color, weight: w, opacity, interactive: false }).addTo(to));
    /* zoomed out: province borders; close enough to pick: commune borders too */
    border(D.arcs, 1, layers.near);
    border(D.edges, 2, map);
    map.fitBounds(D.main);
    const depth = () => { if (map.getZoom() >= PROV_ZOOM) layers.near.addTo(map); else layers.near.remove(); };
    depth();
    map.on("zoomend", depth);
    map.on("moveend", labels);
    map.on("click", (e) => {
      if (map.getZoom() < PROV_ZOOM) { map.setView(e.latlng, 11); return; }
      const c = D.list.find((x) => inside(e.latlng.lng, e.latlng.lat, x.rings));
      if (c) { from = "map"; confirm(c, false); }
    });
    if (mode) mode.ready(map, D.list, () => { if (sel) figures(sel); });
    return true;
  }
  /* names that fit without covering each other: the picked commune first, then the larger ones */
  const pen = document.createElement("canvas").getContext("2d");
  function labels() {
    if (!map) return;
    layers.labels.clearLayers();
    const z = map.getZoom(), size = map.getSize();
    const taken = [{ x: 28, y: 48, w: 56, h: 96 }, { x: size.x - 95, y: size.y - 9, w: 190, h: 18 }];   // the zoom buttons and the credit
    const font = getComputedStyle(dlg).fontFamily;
    const put = (spot, text, cls, px) => {
      pen.font = `600 ${px}px ${font}`;
      const p = map.latLngToContainerPoint(spot), w = pen.measureText(text).width + 6, h = px * 1.3;
      if (p.x - w / 2 < 0 || p.x + w / 2 > size.x || p.y - h / 2 < 0 || p.y + h / 2 > size.y) return;
      if (taken.some((q) => Math.abs(q.x - p.x) < (q.w + w) / 2 && Math.abs(q.y - p.y) < (q.h + h) / 2)) return;
      taken.push({ x: p.x, y: p.y, w, h });
      L.marker(spot, { interactive: false, keyboard: false, icon: L.divIcon({ className: "pk-lbl " + cls, html: esc(text), iconSize: [w, h] }) }).addTo(layers.labels);
    };
    const area = (c) => (c.box[1][0] - c.box[0][0]) * (c.box[1][1] - c.box[0][1]);
    if (z < PROV_ZOOM) {
      D.provinces.forEach((p) => {
        const mine = D.list.filter((c) => c.province === p.id);
        put([mine.reduce((s, c) => s + c.lat, 0) / mine.length, mine.reduce((s, c) => s + c.lon, 0) / mine.length], p.name[Prefs.lang] || p.name.vi, "pk-lbl-prov", 16);
      });
      return;
    }
    if (sel) put([sel.lat, sel.lon], sel.name, "pk-lbl-sel", 16);
    D.list.filter((c) => c !== sel).sort((a, b) => area(b) - area(a)).forEach((c) => put([c.lat, c.lon], c.name, "pk-lbl-commune", 14));
  }
  function mark(c) {
    if (layers.sel) { layers.sel.remove(); layers.sel = null; }
    if (c) layers.sel = L.polygon(c.rings.map(flip), { color: layers.pick, weight: 4, fillColor: layers.pick, fillOpacity: .3, interactive: false }).addTo(map);
  }
  function showMe() {
    if (layers.me) layers.me.remove();
    if (here) layers.me = L.circleMarker(here, { radius: 8, weight: 3, color: "#fff", fillColor: "#1A73E8", fillOpacity: 1, interactive: false }).addTo(map);
  }
  /* the salt map: the picked commune's figures under its name, once its file is here */
  function figures(c) {
    Areas.pick(c.id).then(() => {
      if (sel !== c || !dlg) return;
      el(".pk-name").innerHTML = `<b>${esc(c.name)}</b> · ${esc(provName(c.province))}${mode.info(c.id)}`;
      const yes = el(".pk-yes"), more = el(".pk-more"); yes.hidden = more.hidden = false; yes.dataset.take = more.dataset.more = c.id;
      if (map) map.invalidateSize();
    }, () => msg(t("fail")));
  }
  /* the map screen; `former` shades one old province and zooms to it */
  function showMap(former) {
    sel = null; from = "start"; view("map");
    clearPick();
    if (!ensureMap()) return;
    map.invalidateSize(); mark(null); showMe(); layers.area.clearLayers();
    const last = D.byId[Prefs.getJson("mre-communes", [])[0]];
    if (former) {
      const list = D.former.find((p) => p.id === former).list, box = L.latLngBounds(list.flatMap((c) => c.box));
      list.forEach((c) => L.polygon(c.rings.map(flip), { stroke: false, fillColor: layers.pick, fillOpacity: .22, interactive: false }).addTo(layers.area));
      map.setView(box.getCenter(), Math.max(PROV_ZOOM, map.getBoundsZoom(box)), { animate: false });
    } else if (here) map.setView(here, 11, { animate: false });
    else if (last) map.fitBounds(last.box, { maxZoom: 11, animate: false });
    else map.fitBounds(D.main, { animate: false });
    labels();
  }
  /* the one screen every way ends on; `fit` moves the map to the commune (a tap on the map leaves it where it is) */
  function confirm(c, fit) {
    sel = c; view("confirm");
    el(".pk-name").innerHTML = `<b>${esc(c.name)}</b> · ${esc(provName(c.province))}`;
    if (mode) figures(c); else { const yes = el(".pk-yes"); yes.hidden = false; yes.dataset.take = c.id; }
    if (ensureMap()) {
      map.invalidateSize(); mark(c); showMe(); layers.area.clearLayers();
      if (fit) map.fitBounds(c.box, { maxZoom: 12.5, padding: [24, 24], animate: false });
      labels();
    }
    if (!mode) el(".pk-yes").focus({ preventScroll: true });
  }
  function clearPick() { el(".pk-name").textContent = t("tap"); el(".pk-yes").hidden = true; const more = el(".pk-more"); if (more) more.hidden = true; }
  function back() {
    sel = null;
    if (dlg.dataset.view === "confirm" && from === "map" && map) {
      view("map"); mark(null); clearPick(); labels();
    } else view("start");
  }

  function take(id) {
    const d = dlg; msg(t("wait"));
    Areas.pick(id).then(() => { if (dlg !== d) return; d.close(); (done || App.choose)(id); }, () => { if (dlg === d) msg(t("fail")); });
  }
  function locate() {
    if (!navigator.geolocation) { msg(t("noloc")); return; }
    const d = dlg; msg(t("seek"));
    navigator.geolocation.getCurrentPosition((p) => {
      const lat = p.coords.latitude, lon = p.coords.longitude;
      at(lat, lon).then((id) => {
        if (dlg !== d) return;
        if (!id) { msg(t("out")); return; }
        here = [lat, lon]; from = "start"; confirm(D.byId[id], true);
      }, () => msg(t("fail")));
    }, () => { if (dlg === d) msg(t("noloc")); }, { timeout: 10000, maximumAge: 60000 });
  }
  const icon = (path) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  function build() {
    const d = document.createElement("dialog"); d.id = "picker"; d.setAttribute("aria-labelledby", "pkH"); d.dataset.view = "start";
    if (mode) d.classList.add("pk-salt");
    d.innerHTML = `<div class="pk-box"><div class="pk-top"><button type="button" class="pk-ic pk-back" aria-label="${esc(t("back"))}">${icon("M15 5l-7 7 7 7")}</button><h2 id="pkH">${esc(mode ? mode.h : t("h"))}</h2><button type="button" class="pk-ic pk-x" aria-label="${esc(t("close"))}">${icon("M6 6l12 12M18 6L6 18")}</button></div>
<div class="pk-start"><button type="button" class="pk-loc go-btn" autofocus>${esc(t("loc"))}</button>
<input type="search" autocomplete="off" spellcheck="false" aria-label="${esc(t("find"))}" placeholder="${esc(t("find"))}">
<p class="pk-msg" role="status"></p><ul class="pk-list"></ul><button type="button" class="pk-tomap"${window.L ? "" : " hidden"}>${esc(t("map"))}</button></div>
<div class="pk-mapwrap"><div class="pk-map" role="application" aria-label="${esc(t("mapL"))}"></div>
<div class="pk-bar"><p class="pk-name" role="status"></p><p class="pk-msg" role="status"></p><button type="button" class="pk-yes go-btn" hidden>${esc(mode ? mode.yes : t("yes"))}</button>${mode ? `<button type="button" class="pk-tomap pk-more" hidden>${esc(mode.more)}</button>` : ""}</div></div></div>`;
    document.body.appendChild(d);
    d.addEventListener("input", results);
    d.addEventListener("click", (e) => {
      e.stopPropagation();   /* the page's own click handler reads data- attributes */
      if (e.target === d) { d.close(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.take) take(b.dataset.take);
      else if (b.dataset.more) { const m = mode, id = b.dataset.more; Areas.pick(id).then(() => { d.close(); m.details(id); }, () => msg(t("fail"))); }
      else if (b.dataset.commune) load().then(() => { from = "start"; confirm(D.byId[b.dataset.commune], true); });
      else if (b.dataset.former) showMap(b.dataset.former);
      else if (b.classList.contains("pk-tomap")) { msg(t("wait")); load().then(() => { if (dlg === d) showMap(); }, () => msg(t("fail"))); }
      else if (b.classList.contains("pk-loc")) locate();
      else if (b.classList.contains("pk-back")) back();
      else if (b.classList.contains("pk-x")) d.close();
    });
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") e.stopPropagation(); });   // Escape closes the picker only, not the form under it
    d.addEventListener("close", () => { if (dlg === d) { if (map) { map.remove(); map = null; } dlg = null; } d.remove(); });
    return d;
  }
  /* cb(id) runs once the commune has loaded; without it the planner chooses it. `id` opens straight on that commune (a tap on
     another map), and Back then shows the map around it. `m` (saltmap.js) starts on the map: {h, yes, more, ready(map, communes,
     refresh), info(id) -> html, details(id)}. */
  function open(cb, id, m) {
    mode = m || null;
    if (dlg) { const old = dlg; if (map) { map.remove(); map = null; } dlg = null; old.close(); old.remove(); }
    done = typeof cb === "function" ? cb : null; sel = null; here = null; from = "start";
    const d = (dlg = build());
    d.showModal();
    load().then(() => { if (dlg !== d) return; if (mode) { showMap(); return; } if (id && D.byId[id]) { from = "map"; confirm(D.byId[id], true); } else if (el("input").value) results(); }, () => msg(t("fail")));
  }
  return { open, at, load, find, button: () => `<button type="button" class="pick-btn" data-picker>${esc(t("h"))}</button>` };
})();
