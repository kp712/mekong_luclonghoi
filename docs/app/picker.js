/* picker.js: pick a commune: province then commune, a search that needs no accents, or the phone's location. The same outlines
   answer a tap on the map. Data: data/communes.json (names and outlines) and data/provinces.json, loaded on first use.
   Globals used: SiteData, Areas, App, Prefs, esc. */
const Picker = (() => {
  const T = {
    h: ["Pick your commune", "Chọn xã của bạn"], loc: ["Use my location", "Dùng vị trí của tôi"], find: ["Search by commune name", "Tìm theo tên xã, phường"],
    hint: ["Choose a province, or type a name.", "Chọn tỉnh, hoặc gõ tên."], none: ["No commune has that name.", "Không có xã nào tên như vậy."],
    wait: ["Loading…", "Đang tải…"], out: ["You are outside the Mekong Delta.", "Bạn đang ở ngoài Đồng bằng sông Cửu Long."],
    noloc: ["Could not read your location.", "Không đọc được vị trí của bạn."], fail: ["Could not load it. Check your connection and try again.", "Không tải được. Kiểm tra kết nối rồi thử lại."],
    close: ["Close", "Đóng"],
  };
  const t = (k) => T[k][Prefs.lang === "vi" ? 1 : 0];
  let data = null, dlg = null, prov = null, done = null;
  const fold = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
  const inside = (x, y, rings) => { let c = false; rings.forEach((r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } }); return c; };
  const load = () => data || (data = Promise.all([SiteData.get("data/communes.json"), SiteData.get("data/provinces.json")]).then(([C, P]) => {
    const arc = (i) => (i >= 0 ? C.arcs[i] : C.arcs[~i].slice().reverse());
    const ring = (r) => { const out = []; r.forEach((i) => { const a = arc(i); out.push(...(out.length ? a.slice(1) : a)); }); return out; };
    const list = Object.entries(C.communes).map(([id, c]) => ({ id, name: c.name, key: fold(c.name), province: c.province, rings: c.rings.map(ring) }))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    return { list, provinces: P.provinces.filter((p) => list.some((c) => c.province === p.id)) };
  }).catch((e) => { data = null; throw e; }));
  /* the commune a point is in, or null outside the Delta */
  const at = (lat, lon) => load().then((d) => (d.list.find((c) => inside(lon, lat, c.rings)) || {}).id || null);

  const msg = (s) => { dlg.querySelector(".pk-msg").textContent = s || ""; };
  function draw() {
    load().then((d) => {
      const name = Object.fromEntries(d.provinces.map((p) => [p.id, p.name[Prefs.lang] || p.name.vi]));
      const q = fold(dlg.querySelector("input").value);
      const hits = q ? d.list.filter((c) => c.key.includes(q)).sort((a, b) => b.key.startsWith(q) - a.key.startsWith(q)) : d.list.filter((c) => c.province === prov);
      dlg.querySelector(".pk-prov").innerHTML = d.provinces.map((p) => `<button type="button" data-prov="${p.id}" aria-pressed="${!q && p.id === prov}">${esc(name[p.id])}</button>`).join("");
      dlg.querySelector(".pk-list").innerHTML = hits.map((c) => `<li><button type="button" data-commune="${c.id}"><b>${esc(c.name)}</b><small>${esc(name[c.province])}</small></button></li>`).join("");
      msg(hits.length ? "" : t(q ? "none" : "hint"));
    }, () => msg(t("fail")));
  }
  const then = (id) => (done || App.choose)(id);
  function take(id) {
    msg(t("wait"));
    Areas.pick(id).then(() => { if (!dlg.open) return; dlg.close(); then(id); }, () => msg(t("fail")));
  }
  function locate() {
    if (!navigator.geolocation) { msg(t("noloc")); return; }
    msg(t("wait"));
    navigator.geolocation.getCurrentPosition((p) => at(p.coords.latitude, p.coords.longitude).then((id) => (!dlg.open ? null : id ? take(id) : msg(t("out"))), () => msg(t("fail"))),
      () => msg(t("noloc")), { timeout: 10000, maximumAge: 600000 });
  }
  function build() {
    dlg = document.createElement("dialog"); dlg.id = "picker"; dlg.setAttribute("aria-labelledby", "pkH");
    document.body.appendChild(dlg);
    dlg.addEventListener("input", draw);
    dlg.addEventListener("click", (e) => {
      e.stopPropagation();   /* the page's own click handler reads data- attributes */
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.prov) { prov = b.dataset.prov; dlg.querySelector("input").value = ""; draw(); }
      else if (b.dataset.commune) take(b.dataset.commune);
      else if (b.classList.contains("pk-loc")) locate();
      else if (b.classList.contains("pk-x")) dlg.close();
    });
  }
  /* cb(id) runs once the commune has loaded; without it the planner chooses it */
  function open(cb) {
    done = typeof cb === "function" ? cb : null;
    if (!dlg) build();
    const now = window.App && App.site && App.site();
    if (now && Areas.isCommune(now.id)) prov = now.former;
    dlg.innerHTML = `<div class="pk-box"><div class="pk-top"><h2 id="pkH">${esc(t("h"))}</h2><button type="button" class="pk-x" aria-label="${esc(t("close"))}">✕</button></div>
<button type="button" class="pk-loc go-btn">${esc(t("loc"))}</button>
<input type="search" autocomplete="off" aria-label="${esc(t("find"))}" placeholder="${esc(t("find"))}">
<div class="pk-prov" role="group"></div><p class="pk-msg" role="status">${esc(t("wait"))}</p><ul class="pk-list"></ul></div>`;
    dlg.showModal();
    draw();
  }
  return { open, at, button: () => `<button type="button" class="pick-btn" data-picker>${esc(t("h"))}</button>` };
})();
