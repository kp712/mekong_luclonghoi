/* saltmap.js: More > Mekong Delta map. The commune picker's map with one month's salt colours over it; a tap shows that commune's
   water and rain (Dash.mapInfo), and adding a field is its own button.
   Which station or rule speaks for each cell is data/salt_cells.json (cells.js); data/salt_model.json is the labelled model fill
   (pipeline/salt_model.py); the stations' readings are in data/provinces.json.
   Globals used: L, App, Picker, SiteData, SaltCells, RX, Dash, DATA, SITES_JSON, Prefs, esc. */
const SaltMap = (() => {
  const T = {
    h: ["Salt in the Delta", "Độ mặn Đồng bằng"], add: ["Add a field here", "Thêm ruộng ở đây"], more: ["Dated readings", "Số đo và ngày đo"],
    prev: ["Previous month", "Tháng trước"], next: ["Next month", "Tháng sau"], nino: ["El Niño year", "Năm El Niño"],
    fail: ["Could not load it. Check your connection and try again.", "Không tải được. Kiểm tra kết nối rồi thử lại."],
    how: ["What the colours mean", "Ý nghĩa màu"], lo: ["under 1‰", "dưới 1‰"], hi: ["15‰ and over", "từ 15‰"],
    note: ["Salt in the water, blended between river stations. An estimate from station reports, not satellite.", "Độ mặn của nước, hòa giữa các trạm trên sông. Ước tính từ báo cáo trạm đo, không phải vệ tinh."],
    light: ["Lighter: farther from a station with a reading this month, or modelled. Not a reading.", "Màu nhạt: xa trạm có số liệu tháng này, hoặc theo mô hình. Không phải số đo."],
    fresh: ["Pale blue: fresh by a rule (wet season, or beyond the farthest salt on record). Colour only.", "Xanh nhạt: ngọt theo quy tắc (mùa mưa, hoặc xa hơn ranh mặn xa nhất đã ghi). Chỉ là màu."],
    grey: ["Grey: no reading this month.", "Xám: tháng này chưa có số liệu."],
    near: ["No station on this commune's water. The colour is an estimate from stations nearby, not a reading.", "Chưa có trạm đo trên nguồn nước của xã. Màu trên bản đồ là ước tính từ trạm gần đó, không phải số đo."],
    rule: ["No station here. Fresh this month by a rule (under 4‰), not a reading.", "Ở đây chưa có trạm đo. Theo quy tắc, tháng này ngọt (dưới 4‰), không phải số đo."],
    model: ["No station here. Modelled, not a reading: {v}", "Ở đây chưa có trạm đo. Theo mô hình, không phải số đo: {v}"], err: ["can reach about {v}‰, give or take {e}‰", "có thể tới khoảng {v}‰, sai số ±{e}‰"],
    bf: ["fresh (under 1‰)", "ngọt (dưới 1‰)"], bb: ["brackish (1–4‰)", "lợ (1–4‰)"], bs: ["salty (4‰ and over)", "mặn (từ 4‰)"]
  };
  const t = (k) => T[k][Prefs.lang === "vi" ? 1 : 0];
  const month = (m) => (Prefs.lang === "vi" ? "Tháng " + (m + 1) : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m]);

  /* ---------- the colour layer: blended between the stations, clipped to the communes ---------- */
  const STOPS = [[0, [47, 127, 208]], [0.1, [47, 163, 107]], [0.2, [226, 179, 58]], [0.47, [229, 121, 58]], [1, [200, 55, 45]]];  // 0.5–15 ‰
  const FRESH = [176, 210, 238, 165], GREY = [120, 120, 120, 100], CLEAR = [0, 0, 0, 0], FULL = 150, LIGHT = 85;
  function ramp(f) {
    f = Math.max(0, Math.min(1, f));
    for (let i = 1; i < STOPS.length; i++) if (f <= STOPS[i][0]) {
      const [a0, c0] = STOPS[i - 1], [a1, c1] = STOPS[i], k = (f - a0) / (a1 - a0);
      return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
    }
    return STOPS[STOPS.length - 1][1];
  }
  const shade = (ppt, alpha) => [...ramp((ppt - 0.5) / 14.5), alpha];
  const idw = (pts, lat, lon) => { let w = 0, v = 0; for (const p of pts) { const d2 = (p.lat - lat) ** 2 + ((p.lon - lon) * 0.96) ** 2; if (d2 < 1e-10) return p.v; const q = 1 / (d2 * d2); w += q; v += q * p.v; } return v / w; };
  /* an image overlay is stretched in Web Mercator, so its rows follow Mercator y, not latitude */
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), unmerc = (y) => (Math.atan(Math.exp(y)) - Math.PI / 4) * 360 / Math.PI;

  let D = null, C = null, M = null, loading = null, map = null, layer = null, rings = null, mon = 0, yr = "typical", bar = null;

  function prepModel(x) {
    const idx = new Int32Array(x.mask.length), zc = [];
    for (let q = 0; q < x.mask.length; q++) idx[q] = x.mask[q] === "." ? -1 : zc.push(x.mask[q]) - 1;
    return Object.assign(x, { rows: x.mask.length / x.cols, idx, zc });
  }
  /* the model's cell at a point: the nearest masked cell within one step, else -1 */
  function cellAt(la, lo) {
    if (!M) return -1;
    const i = Math.round((la - M.s) / M.step), j = Math.round((lo - M.w) / M.step);
    let k = -1, bd = 9;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const q = a >= 0 && b >= 0 && a < M.rows && b < M.cols ? M.idx[a * M.cols + b] : -1, d = Math.abs(a - i) + Math.abs(b - j);
      if (q >= 0 && d < bd) { bd = d; k = q; }
    }
    return k;
  }
  const modelAt = (la, lo) => { const k = cellAt(la, lo); return k < 0 ? null : (M.val[yr][mon].charCodeAt(k) - 33) / 2; };
  /* why a commune with no station still has a colour: stations nearby, a fresh rule, or the model (a band in months no station reads, else ‰ and its error) */
  function colourNote(id) {
    const s = RX.DATA.sites.find((x) => x.id === id), state = s ? SaltCells.at(C, yr, mon, s.lat, s.lon) : 3;
    if (state !== 4) return state === 3 ? "" : t(state === 1 ? "rule" : "near");
    const k = cellAt(s.lat, s.lon);
    if (k < 0) return "";
    const x = modelAt(s.lat, s.lon), n = (v) => Math.round(v).toLocaleString(Prefs.lang === "vi" ? "vi-VN" : "en-US");
    const v = M.cls.includes(mon + 1) ? t(x < 1 ? "bf" : x < 4 ? "bb" : "bs") : t("err").replace("{v}", n(x)).replace("{e}", n(M.err[yr][M.zc[k]][mon]));
    return t("model").replace("{v}", v);
  }
  const load = () => loading || (loading = Promise.all([SiteData.get("data/provinces.json"), SiteData.get("data/salt_cells.json"), SiteData.get("data/salt_model.json").catch(() => null)])
    .then(([d, c, m]) => { D = d; C = c; M = m && m.mask ? prepModel(m) : null; }).catch((e) => { loading = null; throw e; }));

  function paint() {
    const B = SITES_JSON.bounds, by = Object.fromEntries(D.stations.map((s) => [s.name, s]));
    const pts = SaltCells.readers(C, yr, mon).map((n) => by[n]).filter(Boolean).map((s) => {
      const v = s[yr].monthly && s[yr].monthly[mon];
      return { lat: s.lat, lon: s.lon, v: v != null ? v : RX.Model.profile(s[yr].months, s[yr].max_ppt, false)[mon] };
    });
    /* a cell's state (pipeline/salt_cells.py): 0 a station with a reading within 25 km, 1 fresh rule, 2 within 50 km, 3 nothing, 4 model */
    const colour = (la, lo) => {
      const k = SaltCells.at(C, yr, mon, la, lo);
      if (k === 0 || k === 2) return shade(idw(pts, la, lo), k === 0 ? FULL : LIGHT);
      if (k === 1) return FRESH;
      const v = k === 4 ? modelAt(la, lo) : null;
      return v != null ? shade(v, LIGHT) : k === 3 ? GREY : CLEAR;
    };
    const yN = merc(B.n), yS = merc(B.s), W = Math.round(700 * Math.min(2, window.devicePixelRatio || 1)), H = Math.round(W * (yN - yS) / ((B.e - B.w) * Math.PI / 180)), gw = 110, gh = Math.round(gw * H / W);
    const small = document.createElement("canvas"); small.width = gw; small.height = gh;
    const sx = small.getContext("2d"), img = sx.createImageData(gw, gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) img.data.set(colour(unmerc(yN - (j + 0.5) / gh * (yN - yS)), B.w + (i + 0.5) / gw * (B.e - B.w)), (j * gw + i) * 4);
    sx.putImageData(img, 0, 0);
    const big = document.createElement("canvas"); big.width = W; big.height = H;
    const bx = big.getContext("2d");
    bx.beginPath();
    rings.forEach((r) => r.forEach(([lon, lat], q) => { const x = (lon - B.w) / (B.e - B.w) * W, y = (yN - merc(lat)) / (yN - yS) * H; q ? bx.lineTo(x, y) : bx.moveTo(x, y); }));
    bx.clip("evenodd");
    bx.imageSmoothingQuality = "high";
    bx.drawImage(small, 0, 0, W, H);
    const url = big.toDataURL("image/png");
    if (layer) layer.setUrl(url); else layer = L.imageOverlay(url, [[B.s, B.w], [B.n, B.e]], { pane: "sm", interactive: false }).addTo(map);
  }

  /* ---------- the month and the key, above the map ---------- */
  function drawBar() {
    const sw = (c) => `<i class="sm-sw" style="background:rgb(${c.slice(0, 3)})"></i>`;
    bar.querySelector("b").textContent = month(mon) + (yr === "elnino" ? " · " + t("nino") : "");
    bar.querySelector(".sm-key").innerHTML = `<summary>${esc(t("how"))}</summary><i class="sm-ramp" style="background:linear-gradient(90deg,${STOPS.map(([f, c]) => `rgb(${c}) ${f * 100}%`)})"></i>
      <p class="sm-ends"><span>${esc(t("lo"))}</span><span>${esc(t("hi"))}</span></p><p>${esc(t("note"))}</p><p>${esc(t("light"))}</p><p>${sw(FRESH)}${esc(t("fresh"))}</p><p>${sw(GREY)}${esc(t("grey"))}</p>`;
  }
  function ready(m, list, refresh) {
    map = m; layer = null; rings = list.flatMap((c) => c.rings);
    map.createPane("sm").style.zIndex = 350;   // over the imagery, under the borders and names
    bar = document.createElement("div"); bar.className = "sm-bar";
    const step = (d, label, face) => `<button type="button" class="pk-ic" data-sm="${d}" aria-label="${esc(label)}">${face}</button>`;
    bar.innerHTML = `<div class="sm-mon">${step(-1, t("prev"), "‹")}<b role="status"></b>${step(1, t("next"), "›")}</div><details class="sm-key"></details>`;
    bar.addEventListener("click", (e) => { const b = e.target.closest("[data-sm]"); if (!b) return; mon = (mon + +b.dataset.sm + 12) % 12; drawBar(); paint(); refresh(); });
    map.getContainer().before(bar);
    drawBar(); paint();
  }

  function open() {
    mon = new Date().getMonth(); yr = DATA.outlook && DATA.outlook.elnino ? "elnino" : "typical";
    load().then(() => Picker.open((id) => Dash.newField(id), null, {
      h: t("h"), yes: t("add"), more: t("more"), ready, info: (id) => Dash.mapInfo(id, mon, colourNote(id)), details: (id) => Dash.saltSheet(id)
    }), () => App.toast(t("fail")));
  }
  return { open };
})();
