/* vn.js: the Mekong Delta + Tây Ninh on the planner's own map (map.js), so there is one map: zoom out from the 5 Sóc Trăng
   areas to the provinces in sites.PROVINCES. Same look as the areas: white dashed outlines (the 34-province outlines since
   July 2025; the former provinces are points only), a see-through colour layer blended between the points and clipped to the
   outlines (rain, or rain minus crop water need; salt where data/salt_cells.json says a station reads or a rule covers it), gold pins with name plates, and a province panel. The colour, pins and key show when
   zoomed out past COUNTRY_Z (or with a province open); zoomed in, the planner looks as before.
   Data: data/provinces.json (pipeline/build.py), loaded after the app; outlines: VN_GEO (app/vn_geo.js, make_outlines.py).
   Globals used: L, VN_GEO, MapView (its Leaflet map), App, Dash, DISTRICTS. Exposes VnMap.country(). */
const VnMap = (() => {
  const $ = (s) => document.querySelector(s);
  let lang = Prefs.lang;
  const COUNTRY_Z = 9.25;  // the planner's own view starts at zoom 9 (map.js used to stop there)
  document.body.insertAdjacentHTML("beforeend", '<div class="vn-key vn-app" id="vnKey" hidden></div><aside class="vn-panel vn-app" id="vnPanel" hidden></aside><p class="sr" id="vnSay" role="status"></p>');
  const T = {
    title: ["Mekong Delta map", "Bản đồ Đồng bằng sông Cửu Long"], pick: ["Choose a province", "Chọn tỉnh"], back: ["My commune", "Xã của tôi"],
    load: ["Loading…", "Đang tải…"], fail: ["Could not load the data. Check your connection and reload.", "Không tải được dữ liệu. Kiểm tra kết nối rồi tải lại trang."],
    nomap: ["The map library did not load, so only the province list works.", "Không tải được thư viện bản đồ, chỉ dùng được danh sách tỉnh."],
    show: ["Map colour shows:", "Màu trên bản đồ là:"], rain: ["Rain", "Mưa"], bal: ["Rain minus water need", "Mưa trừ nhu cầu nước"],
    year: ["Whole year", "Cả năm"], typical: ["Typical year", "Năm thường"], elnino: ["El Niño years", "Năm El Niño"],
    rainH: ["Rain, CHIRPS (mm)", "Lượng mưa, CHIRPS (mm)"],
    balH: ["Rain minus crop water need (ET₀, ERA5 + FAO-56), mm", "Mưa trừ nhu cầu nước của cây (ET₀, ERA5 + FAO-56), mm"],
    dry: ["drier", "khô hơn"], wet: ["wetter", "ẩm hơn"], less: ["less", "ít"], more: ["more", "nhiều"],
    how: ["How to read the colours", "Cách đọc màu"], mine: ["Your field", "Ruộng của bạn"],
    keyPill: ["Map key", "Chú thích"], hide: ["Hide", "Thu gọn"], close: ["Close", "Đóng"],
    formed: ["Since 1 July 2025, joined from", "Từ 1/7/2025, sáp nhập từ"], kept: ["Since 1 July 2025: unchanged", "Từ 1/7/2025: giữ nguyên"],
    avg: ["Province average", "Trung bình tỉnh"], pt: ["Point", "Điểm"], former: ["former", "cũ"],
    avgNote: ["Average of the province's points, one per former province.", "Trung bình các điểm của tỉnh, mỗi tỉnh cũ một điểm."],
    ptNote: ["Data at this point: the former provincial capital (weather ~50 km grid, rain ~10 km grid).", "Số liệu tại điểm này: tỉnh lỵ cũ (thời tiết lưới ~50 km, mưa lưới ~10 km)."],
    rainY: ["Rain a year", "Mưa cả năm"], et0Y: ["Crop water need a year", "Nhu cầu nước cả năm"], hot: ["Days ≥ 35 °C a year", "Ngày ≥ 35 °C mỗi năm"],
    clay: ["Topsoil clay", "Sét tầng mặt"], crops: ["Crops a year seen by MODIS", "Số vụ/năm MODIS thấy"],
    ndviAt: ["NASA MODIS NDVI, the 250 m pixel at the pin", "NASA MODIS NDVI, ô 250 m tại điểm ghim"],
    ndviTown: ["The MODIS pixel at the pin is a town or water (never greener than 0.5), so it is not used", "Ô MODIS tại điểm ghim là đô thị hoặc mặt nước (độ xanh luôn dưới 0,5), nên không dùng"],
    nosoil: ["No soil data (town or water pixel)", "Chưa có số liệu đất (điểm ở đô thị hoặc mặt nước)"],
    soilKm: ["nearest farmland, {k} km from the pin", "vùng đất nông nghiệp gần nhất, cách điểm ghim {k} km"],
    soilAvg: ["average of {n} of {m} points", "trung bình {n}/{m} điểm"],
    salt: ["Salt", "Độ mặn"], chart: ["Rain and crop water need by month", "Mưa và nhu cầu nước theo tháng"],
    lgRain: ["Rain (CHIRPS)", "Mưa (CHIRPS)"], lgEt0: ["Water need ET₀", "Nhu cầu nước ET₀"],
    check: ["Rain check: CHIRPS gives {p} mm a year against NASA GPM IMERG's {g} mm ({d}%), month-by-month match r = {r}. IMERG is only a cross-check; the app uses CHIRPS.", "Kiểm tra mưa: CHIRPS cho {p} mm/năm so với {g} mm của NASA GPM IMERG ({d}%), tương quan theo tháng r = {r}. IMERG chỉ để đối chiếu; ứng dụng dùng CHIRPS."],
    cards: ["Rotation options (Mekong Delta only)", "Phương án luân canh (chỉ ĐBSCL)"], summary: ["What the data says", "Số liệu cho thấy"],
    sc: { water: ["Water", "Nước"], income: ["Income", "Thu nhập"], soil: ["Soil", "Đất"], pests: ["Pests", "Sâu bệnh"], salt: ["Weather & salt", "Thời tiết & mặn"] },
    conf: { low: ["Low confidence", "Độ tin cậy thấp"], medium: ["Medium confidence", "Độ tin cậy vừa"], high: ["High confidence", "Độ tin cậy cao"] },
    order: ["Listed in the project's fixed order, not ranked. Scores 1–5, higher is better; — = not scored.", "Xếp theo thứ tự cố định của dự án, không xếp hạng. Điểm 1–5, cao hơn là tốt hơn; — = chưa chấm."],
    why: ["Why these scores", "Vì sao có điểm này"], risks: ["Risks", "Rủi ro"], gaps: ["Check first", "Cần kiểm tra"],
    open: ["Zoom to the 5 Sóc Trăng areas to plan a field", "Phóng to 5 xã Sóc Trăng để lập kế hoạch ruộng"],
    sources: ["Sources", "Nguồn"],
    region: ["Region", "Vùng"],
    saltM: ["Salt", "Độ mặn"], saltH: ["Salt in the water (‰), at river stations", "Độ mặn của nước (‰), tại các trạm trên sông"],
    fresh: ["fresh", "ngọt"], shrimp: ["shrimp water", "nước nuôi tôm"],
    saltWin: ["Stations from KTTV Nam Bộ maps (Feb–May 2022 and Mar–May 2024, highest reading of 4–14 days) and from Cà Mau shrimp-water notices (May–Aug 2026, one sample per round) colour the map only in the months they cover; other months are left for the lighter or grey colours, never 0‰.", "Các trạm lấy từ bản đồ KTTV Nam Bộ (tháng 2–5/2022 và 3–5/2024, độ mặn cao nhất trong 4–14 ngày) và từ thông báo nước nuôi tôm Cà Mau (tháng 5–8/2026, một mẫu mỗi đợt) chỉ tô màu vào các tháng có số liệu; các tháng khác dùng màu nhạt hoặc màu xám, không phải 0‰."],
    saltEst: ["Lighter: an estimate from a station {a}–{b} km away that has a reading this month. Not a reading.", "Màu nhạt hơn: ước tính từ trạm cách {a}–{b} km có số liệu trong tháng này. Không phải số đo."],
    saltGrey: ["Grey: no reading for this month and no rule that covers it.", "Màu xám: tháng này chưa có số liệu và chưa có quy tắc nào áp dụng."],
    saltWet: ["Pale in {m}: fresh by the wet-season rule, beyond {k} km of the coast on the Mekong side (Eslami et al. 2021; July readings at Sơn Đốc 1999–2016 all under 4‰). Not near the brackish Cà Mau and Bạc Liêu rivers (7–25‰ in the 2025–26 notices). Colour only.", "Màu nhạt vào {m}: ngọt theo quy tắc mùa mưa, cách bờ biển trên {k} km phía sông Mê Kông (Eslami và cộng sự 2021; số đo tháng 7 tại Sơn Đốc 1999–2016 đều dưới 4‰). Không áp dụng gần các sông nước lợ Cà Mau, Bạc Liêu (7–25‰ trong thông báo 2025–26). Chỉ là màu."],
    saltFresh: ["Pale: beyond the farthest 4‰ reach in KTTV bulletins ({r} km from the river mouth, {y}). Under 4‰ there; colour only, not a reading.", "Màu nhạt: xa hơn ranh mặn 4‰ xa nhất trong bản tin KTTV ({r} km tính từ cửa sông, {y}). Dưới 4‰; chỉ là màu, không phải số đo."],
    saltModel: ["Lighter, dashed edge: modelled where there is no reading, rule or station within 50 km. Fitted to this month's readings (distance to the sea on the Mekong side, the nearest reading on the Gulf side and the islands). Not a reading; the place card gives the range.", "Màu nhạt, viền nét đứt: mô hình, dùng ở nơi chưa có số đo, quy tắc hay trạm trong 50 km. Khớp với số đo của tháng này (khoảng cách tới biển ở phía sông Mê Kông, số đo gần nhất ở phía vịnh và các đảo). Không phải số đo; thẻ địa điểm cho biết khoảng sai số."],
    saltBand: ["{m}: no station has a reading in this month of the year, so the model shows two bands only: fresh (< 1‰) and brackish (1–4‰). No station calls this a salt month.", "{m}: tháng này chưa trạm nào có số đo nên mô hình chỉ cho hai mức: ngọt (< 1‰) và lợ (1–4‰). Không trạm nào coi đây là tháng mặn."],
    modelV: ["≈ {v}‰ (model)", "≈ {v}‰ (mô hình)"], modelN: ["Modelled, not a reading: about ±{e}‰; {h}", "Mô hình, không phải số đo: sai số khoảng ±{e}‰; {h}"],
    howFit: ["fitted to {n} stations that read this month", "khớp với {n} trạm có số đo tháng này"], howFew: ["fitted to only {n} stations", "chỉ khớp với {n} trạm"],
    howNear: ["the nearest of {n} readings", "số đo gần nhất trong {n} số đo"], howNino: ["the typical-year value times the measured El Niño uplift", "giá trị năm thường nhân với mức tăng El Niño đã đo"],
    howInt: ["no reading this month: between the months that have one", "tháng này chưa có số đo: nội suy giữa các tháng có số đo"],
    howCap: ["no reading this month: between the months that have one, kept under 4‰ by the wet-season rule", "tháng này chưa có số đo: nội suy giữa các tháng có số đo, giữ dưới 4‰ theo quy tắc mùa mưa"],
    band: { f: ["Fresh (< 1‰)", "Ngọt (< 1‰)"], b: ["Brackish (1–4‰)", "Lợ (1–4‰)"], s: ["Salty (4‰ and over)", "Mặn (từ 4‰)"] },
    bandNote: ["Modelled band, not a reading: no station reads this month of the year", "Mức theo mô hình, không phải số đo: tháng này chưa trạm nào có số đo"],
    saltNote: ["Colour blends between stations and is an estimate. Full colour: within 25 km of a station that has a reading this month. From station reports, not satellite.", "Màu hòa giữa các trạm và là ước tính. Màu đậm: trong phạm vi 25 km quanh trạm có số liệu trong tháng này. Từ báo cáo trạm đo, không phải vệ tinh."],
    saltNino: ["El Niño year. The 5 Sóc Trăng areas show a typical year.", "Năm El Niño. 5 xã Sóc Trăng hiển thị năm thường."],
    lvlSalt: { low: ["Low salt", "Mặn thấp"], medium: ["Medium salt", "Mặn vừa"], high: ["High salt", "Mặn cao"] },
    rainNote: ["One scale all year. Colour between data points is an estimate, not a measurement.", "Một thang màu cả năm. Màu giữa các điểm số liệu là ước tính, không phải số đo."],
    find: ["Find your area", "Tìm xã của bạn"], findPh: ["Province, district or commune, new or old", "Tỉnh, huyện, xã (mới hoặc cũ)"],
    loc: ["Use my location", "Dùng vị trí của tôi"], kProv: ["Province", "Tỉnh"], kFormer: ["former province", "tỉnh cũ"], kArea: ["your commune", "xã của bạn"],
    loadFail: ["Could not load it. Check your connection and try again.", "Không tải được. Kiểm tra kết nối rồi thử lại."],
    search: ["Search the map for “{q}”", "Tìm “{q}” trên bản đồ"], searching: ["Searching…", "Đang tìm…"],
    notFound: ["No place found. Try a province or district name.", "Không tìm thấy. Thử tên tỉnh hoặc huyện."],
    near: ["Nearest data: {n}, {k} km from {q}.", "Số liệu gần nhất: {n}, cách {q} {k} km."], inArea: ["{q} is in {n}.", "{q} thuộc {n}."],
    you: ["your location", "vị trí của bạn"], locFail: ["Could not get your location.", "Không lấy được vị trí của bạn."],
    osm: ["Place search: OpenStreetMap Nominatim", "Tìm địa điểm: OpenStreetMap Nominatim"],
    chosen: ["Selected area", "Xã đã chọn"], details: ["Full details", "Xem đầy đủ"], hideD: ["Hide details", "Ẩn chi tiết"],
    rainM: ["Rain in {m}", "Mưa {m}"], saltMon: ["Salt in {m}", "Mặn {m}"], noData: ["No data", "Chưa có"], seeF: ["See each former province", "Xem từng tỉnh cũ"],
    stn: ["{n} station, {k} km", "Trạm {n}, {k} km"], ruleTxt: ["Wet-season rule or fresh bound, not a reading", "Theo quy tắc mùa mưa hoặc ranh ngọt, không phải số đo"], cropsY: ["Crops a year", "Số vụ mỗi năm"], pts: ["{n} points", "{n} điểm"],
    sAvg: ["Average {a} mm · wettest {n} {m} mm", "Trung bình {a} mm · mưa nhiều nhất {n} {m} mm"],
    sBal: ["{n} of {t} places get more rain than crops need", "{n}/{t} nơi có mưa nhiều hơn cây cần"],
    sSalt: ["{n} of {t} places are estimated to reach 4‰ (grams of salt per litre)", "{n}/{t} nơi ước tính mặn từ 4‰ (gam muối mỗi lít) trở lên"],
    srcRain: ["Rain: CHIRPS", "Mưa: CHIRPS"], srcBal: ["Rain: CHIRPS · water need: ERA5 (FAO-56)", "Mưa: CHIRPS · nhu cầu nước: ERA5 (FAO-56)"]
  };
  const t = (k, sub) => { let s = (sub ? T[k][sub] : T[k])[lang === "vi" ? 1 : 0]; return s; };
  const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
  const monName = () => (lang === "vi" ? MONL.vi[mon].toLowerCase() : MONL.en[mon]);   // the slider month by name, so a label never says "this month" for another month (critique 6 F8)
  const num = (v, d = 0) => v == null ? "—" : Number(v).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const nm = (o) => (o && (o[lang] || o.en)) || "";
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const MON = { en: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], vi: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] };
  const MONL = { en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], vi: Array.from({ length: 12 }, (_, i) => "Tháng " + (i + 1)) };
  const isPhone = () => window.innerWidth <= 760;
  const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let D = null, C = null, P = {}, PL = {}, map = null, polys = {}, pins = {}, gradLayer = null;
  // mode: the map colour this phone chose last time (salt the first time)
  let sel = null, view = "avg", yr = "typical", mode = ["salt", "rain", "bal"].includes(Prefs.get("vn-mode")) ? Prefs.get("vn-mode") : "salt", keyOpen = !isPhone(), hov = null, panelOpen = true;
  const curMon = () => (typeof D5 !== "undefined" && D5.mon ? D5.mon() : new Date().getMonth());  // the month slider (extra.js) drives every mode
  let mon = curMon();
  const desktop = () => !isPhone();

  /* ---------- geometry: arcs -> rings ---------- */
  let G = typeof VN_GEO !== "undefined" ? VN_GEO : null;
  const arcPts = (i) => (i >= 0 ? G.arcs[i] : G.arcs[~i].slice().reverse());
  const ringPts = (r) => { const out = []; r.forEach((i) => { const a = arcPts(i); out.push(...(out.length ? a.slice(1) : a)) }); return out };
  const ll = (p) => [p[1], p[0]];
  const MAIN = SITES_JSON.bounds;  // the area's box (build.py area_bounds): the colour layer and the home view

  /* ---------- the data a view shows ---------- */
  const climOf = (o) => (yr === "elnino" ? o.elnino.climate : o.climate);
  const salOf = (o) => (yr === "elnino" ? o.elnino && o.elnino.salinity : o.salinity);
  /* salt ‰ this month at a point (null = no estimate; 0 = no reading and not a salt month there: below 4‰) */
  /* a month's ‰ for one view of a station or point: the bulletins' own reading where there is one, else the salt-month profile */
  const monPpt = (s, m) => (s.monthly && s.monthly[m] != null ? s.monthly[m] : RX.Model.profile(s.months, s.max_ppt, false)[m]);
  /* a place's station has a reading for month m (0-based)? Not so in Jun-Dec: then the month is "no data", or 0 (< 4‰) where a fresh rule covers the place (rule: true) */
  const readAt = (o, m) => { const st = (D.stations || []).find((x) => x.name === (salOf(o) || {}).station); return !st || !st.read || st.read.includes(m); };
  const ruleAt = (o, m) => !readAt(o, m) && o.lat != null && stateAt(o.lat, o.lon, m) === 1;  // the map's own cell, so a place and the map agree
  const salMon = (o, m) => { const s = o && salOf(o); return s && s.level !== "unknown" && s.max_ppt != null ? (readAt(o, m) ? monPpt(s, m) : ruleAt(o, m) ? 0 : null) : null; };
  /* a month the profile gives 0 is not a salt month (under 4‰), not fresh water: it reads "< 4‰", never "0,0‰" */
  const salTxt = (sv) => (sv ? `${num(sv, 1)}‰` : "< 4‰");
  const kmText = (km) => num(km, km < 10 ? 1 : 0);  // as build.py km_text
  function value(o, m) {
    const c = climOf(o), r = m < 0 ? sum(c.rain_mm) : c.rain_mm[m];
    return mode === "bal" ? r - (m < 0 ? sum(c.et0_mm) : c.et0_mm[m]) : r;
  }
  /* the data points of the rain layers: the province points, plus the 5 Sóc Trăng areas in a typical year */
  const stSites = () => (typeof RX !== "undefined" && RX.Core && RX.Core.sites ? RX.Core.sites() : []);
  function points() {
    const pts = D.places.map((x) => ({ lat: x.lat, lon: x.lon, name: nm(x.name), rain: climOf(x).rain_mm, et0: climOf(x).et0_mm }));
    if (yr === "typical") stSites().forEach((s) => { if (s.rain && s.et0) pts.push({ lat: s.lat, lon: s.lon, name: RX.Core.short(s), rain: s.rain, et0: s.et0 }); });
    return pts;
  }
  const pv = (p, m) => (mode === "bal" ? p.rain[m] - p.et0[m] : p.rain[m]);
  /* one scale for the whole year (per mode and year type), so playing the 12 months shows the seasons */
  function yearRange() {
    const pts = points(), all = pts.flatMap((p) => p.rain.map((_, m) => pv(p, m)));
    if (mode === "rain") return [0, Math.max(...all)];
    const a = Math.max(...all.map(Math.abs)); return [-a, a];
  }

  /* ---------- colour layer: blended between the points, clipped to the outlines (as map.js paintCells) ---------- */
  const BLUE = [[0, [233, 241, 230]], [0.35, [143, 196, 214]], [0.7, [52, 131, 196]], [1, [23, 63, 140]]];
  const DIV = [[0, [196, 92, 38]], [0.35, [232, 170, 94]], [0.5, [240, 232, 205]], [0.65, [128, 190, 214]], [1, [30, 90, 170]]];
  function ramp(stops, f) {
    f = Math.max(0, Math.min(1, f));
    for (let i = 1; i < stops.length; i++) if (f <= stops[i][0]) {
      const [a0, c0] = stops[i - 1], [a1, c1] = stops[i], k = (f - a0) / (a1 - a0);
      return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
    }
    return stops[stops.length - 1][1];
  }
  /* An image overlay is stretched by Leaflet in Web Mercator, so its rows follow Mercator y, not latitude: over 15° of
     latitude a plain lat/lon image drifts ~20 km off the outlines (unnoticeable over Sóc Trăng's small box in map.js). */
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), unmerc = (y) => (Math.atan(Math.exp(y)) - Math.PI / 4) * 360 / Math.PI;
  /* a see-through colour image over box B: colour(lat, lon) -> [r, g, b] sampled on a gw-wide grid, smoothed, clipped to rings */
  function clipImage(B, rings, gw, alpha, colour, base = 700, circles = null) {
    const yN = merc(B.n), yS = merc(B.s), xr = (B.e - B.w) * Math.PI / 180;
    const W = Math.min(900, Math.round(base * Math.min(2, window.devicePixelRatio || 1))), H = Math.round(W * (yN - yS) / xr);
    const gh = Math.max(2, Math.round(gw * H / W));
    const small = document.createElement("canvas"); small.width = gw; small.height = gh;
    const sx = small.getContext("2d"), img = sx.createImageData(gw, gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const rgb = colour(unmerc(yN - (j + 0.5) / gh * (yN - yS)), B.w + (i + 0.5) / gw * (B.e - B.w)), k = (j * gw + i) * 4;
      img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = rgb.length > 3 ? rgb[3] : alpha;  // a colour may carry its own alpha: 0 leaves the cell clear
    }
    sx.putImageData(img, 0, 0);
    const big = document.createElement("canvas"); big.width = W; big.height = H;
    const bx = big.getContext("2d");
    bx.beginPath();
    rings.forEach((r) => r.forEach(([lon, lat], q) => { const x = (lon - B.w) / (B.e - B.w) * W, y = (yN - merc(lat)) / (yN - yS) * H; q ? bx.lineTo(x, y) : bx.moveTo(x, y); }));
    bx.clip("evenodd");
    if (circles) {  // and inside at least one circle ({lat, lon, km}): a second clip keeps only the overlap
      bx.beginPath();
      circles.forEach((c) => { const x = (c.lon - B.w) / (B.e - B.w) * W, y = (yN - merc(c.lat)) / (yN - yS) * H, r = c.km / (111.32 * Math.cos(c.lat * Math.PI / 180)) / (B.e - B.w) * W; bx.moveTo(x + r, y); bx.arc(x, y, r, 0, 2 * Math.PI); });
      bx.clip("nonzero");
    }
    bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = "high";
    bx.drawImage(small, 0, 0, W, H);
    return big.toDataURL("image/png");
  }
  const idw = (pts, lat, lon) => { let w = 0, v = 0; for (const p of pts) { const d2 = (p.lat - lat) ** 2 + ((p.lon - lon) * 0.96) ** 2; if (d2 < 1e-10) return p.v; const q = 1 / (d2 * d2); w += q; v += q * p.v; } return v / w; };
  let range = [0, 1];
  /* salt: the KTTV stations that read this month of this year view (SaltCells.readers), blended between them where cells.js gives state 0 or 2,
     clipped to the outlines (map.js draws the 5 Sóc Trăng areas on top).
     rain / rain minus need: every province and the 5 areas, one colour scale for the year. */
  function paint() {
    if (!map || !G || !D) return;  // the month slider can fire before drawMap has made the panes
    /* the 5 Sóc Trăng areas (map.js) shade only the months their station gives a salt shape for (D.pins salt months); in other months the rest of this layer covers them */
    const pinMonths = new Set(((D && D.pins) || []).flatMap((p) => ((p.salt && p.salt.months) || []).map((m) => m - 1)));
    const gp = map.getPane("grad"); if (gp) gp.style.display = mode === "salt" && (!D || !D.pins || pinMonths.has(mon)) ? "" : "none";
    document.body.classList.toggle("vn-rainlayer", mode !== "salt");
    let pts, stops, lo = 0, span = 1, colour = null;
    if (mode === "salt") {  // a station colours only the months it has a reading for (s.read; a window station, only its own months)
      const by = Object.fromEntries((D.stations || []).map((s) => [s.name, s]));
      pts = C ? SaltCells.readers(C, yr, mon).map((n) => by[n]).filter(Boolean).map((s) => ({ lat: s.lat, lon: s.lon, v: monPpt(s[yr], mon) })) : [];
      stops = SALT; lo = 0.5; span = 14.5;
      colour = (lat, lon) => { const k = stateAt(lat, lon), q = k === 4 && modelAt(lat, lon); return k === 0 || k === 2 ? [...ramp(stops, (idw(pts, lat, lon) - lo) / span), k === 0 ? 150 : EST_ALPHA] : q ? [...ramp(stops, (q.v - lo) / span), EST_ALPHA] : CLEAR; };
    } else { pts = points().map((p) => ({ lat: p.lat, lon: p.lon, v: pv(p, mon) })); range = yearRange(); stops = mode === "rain" ? BLUE : DIV; lo = range[0]; span = Math.max(1e-6, range[1] - range[0]); }
    const rings = Object.values(G.province).flatMap((rs) => rs.map(ringPts));
    colour = colour || ((lat, lon) => ramp(stops, (idw(pts, lat, lon) - lo) / span));
    const url = (mode === "salt" ? C : pts.length) ? clipImage(MAIN, rings, 110, 150, colour, 700) : "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
    if (gradLayer) gradLayer.setUrl(url); else gradLayer = L.imageOverlay(url, [[MAIN.s, MAIN.w], [MAIN.n, MAIN.e]], { pane: "vn-grad", interactive: false }).addTo(map);
    paintRest(mode === "salt" && C, rings);
  }
  /* What colours a cell in the salt layer this month: 0 a station with a reading within 25 km; 1 a fresh rule (colour only, never a reading);
     2 an estimate from a station within 50 km (lighter); 4 the model fill (as light as 2); 3 nothing (grey). Decided in pipeline/salt_cells.py,
     read from data/salt_cells.json (cells.js): the layer is blank until that file has loaded. */
  const FRESH_RGB = [176, 210, 238, 165], GREY_RGB = [120, 120, 120, 100], EST_ALPHA = 85, CLEAR = [0, 0, 0, 0];
  const stateAt = (la, lo, m = mon, v = yr) => (C ? SaltCells.at(C, v, m, la, lo) : null);
  /* the model fill (data/salt_model.json, pipeline/salt_model.py): a value for every land cell in every month and both views; null while it loads or
     if the file is missing, then the cells it would fill stay grey. Cells are a lattice of mask chars; a point takes the nearest masked cell within one step. */
  let M = null;
  function prepModel(x) {
    const idx = new Int32Array(x.mask.length), zc = [];
    for (let q = 0; q < x.mask.length; q++) idx[q] = x.mask[q] === "." ? -1 : zc.push(x.mask[q]) - 1;
    return Object.assign(x, { rows: x.mask.length / x.cols, idx, zc });
  }
  function modelAt(la, lo, m = mon, v = yr) {
    if (!M) return null;
    const i = Math.round((la - M.s) / M.step), j = Math.round((lo - M.w) / M.step);
    let k = -1, bd = 9;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const q = a >= 0 && b >= 0 && a < M.rows && b < M.cols ? M.idx[a * M.cols + b] : -1, d = Math.abs(a - i) + Math.abs(b - j);
      if (q >= 0 && d < bd) { bd = d; k = q; }
    }
    if (k < 0) return null;
    const z = M.zc[k], x = (M.val[v][m].charCodeAt(k) - 33) / 2;
    return { v: x, band: M.cls.includes(m + 1) ? (x < 1 ? "f" : x < 4 ? "b" : "s") : null, err: M.err[v][z][m], n: M.n[v][z][m], src: M.src[v][z][m] };
  }
  /* [headline, small print] of a place's modelled salt this month, or null (no model, or a province average) */
  function modelTxt(o) {
    const q = o && o.lat != null && modelAt(o.lat, o.lon);
    if (!q) return null;
    if (q.band) return [t("band", q.band), t("bandNote")];
    const how = { fit: "howFit", "fit, few anchors": "howFew", nearest: "howNear", derived: "howNino", interpolated: "howInt", "interpolated, capped": "howCap" }[q.src];
    return [fill(t("modelV"), { v: num(q.v, 0) }), fill(t("modelN"), { e: num(q.err, 0), h: fill(t(how), { n: q.n }) })];
  }
  let freshLayer = null;
  function paintRest(on, rings) {
    if (!on) { if (freshLayer) freshLayer.setOpacity(0); return; }
    const url = clipImage(MAIN, rings, 110, 150, (la, lo) => [CLEAR, FRESH_RGB, CLEAR, GREY_RGB, CLEAR][stateAt(la, lo)], 700);
    if (freshLayer) { freshLayer.setUrl(url); freshLayer.setOpacity(1); } else freshLayer = L.imageOverlay(url, [[MAIN.s, MAIN.w], [MAIN.n, MAIN.e]], { pane: "vn-grad", interactive: false }).addTo(map);
  }
  /* the month slider's salt line in the country view: the points on screen, not the 5 Sóc Trăng areas (null zoomed in) */
  function saltCount(m) {
    if (!D || !countryOn) return null;
    const vs = D.places.map((x) => salMon(x, m)).filter((v) => v != null);
    return vs.length ? fill(t("sSalt"), { n: vs.filter((v) => v >= 4).length, t: vs.length }) : "";   /* "0/0 places" says nothing; the key says what the colours are */
  }
  /* the month slider asks what to write under the month in the rain layers (null in salt: it keeps its own text) */
  function sliderInfo(m) {
    if (!D || mode === "salt") return null;
    const pts = points(), vs = pts.map((p) => pv(p, m));
    let count;
    if (mode === "rain") { const i = vs.indexOf(Math.max(...vs)); count = fill(t("sAvg"), { a: num(sum(vs) / vs.length), n: pts[i].name, m: num(vs[i]) }); }
    else count = fill(t("sBal"), { n: vs.filter((v) => v >= 0).length, t: vs.length });
    const wet = Array.from({ length: 12 }, (_, k) => { const r = sum(pts.map((p) => p.rain[k])), e = sum(pts.map((p) => p.et0[k])); return r >= e; });
    return { count, note: t(mode === "rain" ? "srcRain" : "srcBal"), wet };
  }

  /* ---------- the layer box: in the left panel (#sdLayer, side.js) on desktop, in the key pop-up on phones ---------- */
  const SALT = [[0, [47, 127, 208]], [0.1, [47, 163, 107]], [0.2, [226, 179, 58]], [0.47, [229, 121, 58]], [1, [200, 55, 45]]];  // map.js salt colours, 0.5–15 ‰
  const wetMonths = () => { const m = D.salt_wet.months, a = m[0], z = m[m.length - 1]; return lang === "vi" ? `tháng ${a}${z > a ? "–" + z : ""}` : z > a ? `${MONL.en[a - 1]}–${MONL.en[z - 1]}` : MONL.en[a - 1]; };
  function layerHTML() {
    const stops = mode === "salt" ? SALT : mode === "rain" ? BLUE : DIV;
    const grad = stops.map(([f, c]) => `rgb(${c}) ${Math.round(f * 100)}%`).join(",");
    const ends = mode === "salt" ? [`< 1‰ · ${t("fresh")}`, `${t("shrimp")} · 10‰ +`] : mode === "rain" ? [`${num(range[0])} · ${t("less")}`, `${t("more")} · ${num(range[1])} mm`] : [`${num(range[0])} · ${t("dry")}`, `${t("wet")} · ${num(range[1])}`];
    return `<p class="vn-lay-h">${esc(t("show"))}</p>
<div class="vn-three" role="group" aria-label="${esc(t("show"))}">${["salt", "rain", "bal"].map((m) => `<button type="button" data-mode="${m}" aria-pressed="${mode === m}">${esc(t(m === "salt" ? "saltM" : m))}</button>`).join("")}</div>
<div class="vn-two vn-yrs">${["typical", "elnino"].map((m) => `<button type="button" data-yr="${m}" aria-pressed="${yr === m}">${esc(t(m))}</button>`).join("")}</div>
<b class="vn-key-h">${esc(t(mode === "salt" ? "saltH" : mode === "rain" ? "rainH" : "balH"))}</b>
<i class="vn-ramp" style="background:linear-gradient(90deg,${grad})"></i>
<div class="vn-ends"><span>${esc(ends[0])}</span><span>${esc(ends[1])}</span></div>
<details class="vn-how"><summary>${esc(t("how"))}</summary><p class="vn-note">${esc(t(mode === "salt" ? "saltNote" : "rainNote"))}</p>${mode === "salt" && D && D.salt_fresh ? `<p class="vn-note vn-fresh"><i class="vn-ramp" style="background:rgba(${FRESH_RGB.slice(0, 3)},.9);height:10px;width:28px;display:inline-block;vertical-align:middle;margin-right:6px"></i>${esc(fill(t("saltFresh"), { r: D.salt_fresh.reach, y: D.salt_fresh.years }))}</p>` : ""}${mode === "salt" && D && D.salt_est_km > D.salt_km ? `<p class="vn-note"><i class="vn-ramp" style="background:linear-gradient(90deg,rgba(226,179,58,.35),rgba(229,121,58,.35));height:10px;width:28px;display:inline-block;vertical-align:middle;margin-right:6px"></i>${esc(fill(t("saltEst"), { a: D.salt_km, b: D.salt_est_km }))}</p>` : ""}${mode === "salt" && D && D.salt_wet ? `<p class="vn-note vn-fresh"><i class="vn-ramp" style="background:rgba(${FRESH_RGB.slice(0, 3)},.9);height:10px;width:28px;display:inline-block;vertical-align:middle;margin-right:6px"></i>${esc(fill(t("saltWet"), { m: wetMonths(), k: D.salt_wet.km }))}</p>` : ""}${mode === "salt" ? (M ? `<p class="vn-note"><i class="vn-ramp" style="background:linear-gradient(90deg,rgba(47,127,208,.35),rgba(226,179,58,.35),rgba(200,55,45,.35));height:10px;width:28px;display:inline-block;vertical-align:middle;margin-right:6px;outline:1px dashed #777"></i>${esc(t("saltModel"))}</p>${M.cls.includes(mon + 1) ? `<p class="vn-note">${esc(fill(t("saltBand"), { m: MONL[lang][mon] }))}</p>` : ""}` : `<p class="vn-note"><i class="vn-ramp" style="background:rgba(${GREY_RGB.slice(0, 3)},.55);height:10px;width:28px;display:inline-block;vertical-align:middle;margin-right:6px"></i>${esc(t("saltGrey"))}</p>`) : ""}${mode === "salt" && D && (D.stations || []).some((s) => s.window) ? `<p class="vn-note">${esc(t("saltWin"))}</p>` : ""}${mode === "salt" && yr === "elnino" ? `<p class="vn-note">${esc(t("saltNino"))}</p>` : ""}</details>`;
  }
  function findHTML() {
    return `<div class="vn-find"><label class="vn-find-l" for="vnFind">${esc(t("find"))}</label>
<div class="vn-find-in"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
<input id="vnFind" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t("findPh"))}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="vnFindList">
<button type="button" class="vn-loc" id="vnLoc" aria-label="${esc(t("loc"))}" title="${esc(t("loc"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"/></svg></button></div>
<ul class="vn-find-list" id="vnFindList" role="listbox" hidden></ul><p class="vn-find-msg" id="vnFindMsg" aria-live="polite"></p></div>`;
  }
  /* one copy of each part, placed where it belongs; the search field is built once so typing is never interrupted */
  let findEl = null, layEl = null;
  function drawKey() {
    if (!D) return;
    if (!findEl) { findEl = document.createElement("div"); findEl.className = "vn-findwrap"; findEl.innerHTML = findHTML(); wireFind(); }
    if (!layEl) { layEl = document.createElement("div"); layEl.className = "vn-lay"; layEl.addEventListener("click", onLayer); }
    layEl.innerHTML = layerHTML();
    const el = $("#vnKey"), sf = $("#sdFind"), sl = $("#sdLayer");
    if (desktop() && sf && sl) {
      if (findEl.parentNode !== sf) sf.appendChild(findEl);
      if (layEl.parentNode !== sl) sl.appendChild(layEl);
      el.innerHTML = "";
      return;
    }
    const stops = mode === "salt" ? SALT : mode === "rain" ? BLUE : DIV, grad = stops.map(([f, c]) => `rgb(${c}) ${Math.round(f * 100)}%`).join(",");
    if (!el.querySelector(".vn-pill")) el.innerHTML = `<div class="vn-key-pop" role="group"><div class="vn-key-top"><b>${esc(t("keyPill"))}</b><button type="button" class="vn-x" data-key="close" aria-label="${esc(t("close"))}">✕</button></div><div class="vn-kf"></div><div class="vn-kl"></div></div><button type="button" class="vn-pill" data-key="toggle"></button>`;
    const pop = el.querySelector(".vn-key-pop"); pop.hidden = !keyOpen;
    el.querySelector(".vn-kf").appendChild(findEl); el.querySelector(".vn-kl").appendChild(layEl);
    const pill = el.querySelector(".vn-pill"); pill.setAttribute("aria-expanded", keyOpen);
    pill.innerHTML = `<i class="vn-ramp vn-ramp-s" style="background:linear-gradient(90deg,${grad})"></i><span>${esc(t(mode === "salt" ? "saltM" : mode))}</span><em>${esc(keyOpen ? t("hide") : t("keyPill"))}</em>`;
  }
  function onLayer(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mode && b.dataset.mode !== mode) { mode = b.dataset.mode; Prefs.set("vn-mode", mode); paint(); drawKey(); slider(); }
    else if (b.dataset.yr && b.dataset.yr !== yr) { yr = b.dataset.yr; paint(); drawKey(); render(); labels(); slider(); }
  }
  const slider = () => { try { typeof D5 !== "undefined" && D5.month && D5.month(curMon()); } catch (er) {} };
  $("#vnKey").addEventListener("click", (e) => {
    const b = e.target.closest("[data-key]"); if (!b) return;
    keyOpen = b.dataset.key === "toggle" ? !keyOpen : false; drawKey();
  });
  document.addEventListener("mre:month", (e) => { mon = e.detail; paint(); if (M && mode === "salt") drawKey(); if (sel) render(); });  // the key names the two-band months

  /* ---------- "find your area": provinces, former provinces, the 5 Sóc Trăng areas; else a place search, then the nearest data ---------- */
  const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().replace(/^(tinh|thanh pho|tp\.?|huyen|thi xa|quan|province|city)\s+/, "").trim();
  let opts = [], act = -1, here = null;
  function entries() {
    const out = [];
    D.provinces.forEach((p) => out.push({ k: "prov", id: p.id, name: nm(p.name), sub: t("kProv") + " · " + nm(D.regions[p.region]), region: p.region, keys: [p.name.en, p.name.vi] }));
    D.places.filter((x) => !x.own).forEach((x) => out.push({ k: "place", id: x.id, prov: x.province, name: nm(x.name), sub: t("kFormer") + " → " + nm(P[x.province].name), region: x.region, keys: [x.name.en, x.name.vi] }));
    mySites().forEach((s) => out.push({ k: "site", id: s.id, name: RX.Core.short(s), sub: t("kArea"), region: "mekong_delta", keys: [s.name && s.name.en, s.name && s.name.vi, RX.Core.short(s)] }));
    return out;
  }
  function listFor(q) {
    const f = fold(q), all = entries();
    if (!f) return Object.keys(D.regions).flatMap((r) => [{ k: "head", name: nm(D.regions[r]) }].concat(all.filter((o) => o.k === "prov" && o.region === r)));
    const score = (o) => { const ks = o.keys.filter(Boolean).map(fold); return ks.some((k) => k === f) ? 0 : ks.some((k) => k.startsWith(f)) ? 1 : ks.some((k) => k.split(/\s+/).some((w) => w.startsWith(f))) ? 2 : ks.some((k) => k.includes(f)) ? 3 : 9; };
    const hits = all.map((o) => [score(o), o]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || (a[1].k === "prov" ? -1 : 1)).slice(0, 8).map(([, o]) => o);
    /* communes by their new or old name, and what an old district is part of now (picker.js); old provinces are the rows above */
    let head = null, n = 0;
    Picker.find(q).forEach((r) => {
      if (r.k === "head") head = r;
      else if (r.k === "commune" && n < 12 && !hits.some((o) => o.id === r.id)) {
        if (head) { hits.push({ k: "head", name: head.name }); head = null; }
        n++; hits.push({ k: "commune", id: r.id, name: r.name, region: "mekong_delta", sub: r.was ? `${r.prov} · ${lang === "vi" ? "trước đây là" : "formerly"} ${r.was}` : r.prov });
      }
    });
    if (f.length >= 3) hits.push({ k: "geo", name: fill(t("search"), { q: q.trim() }), q: q.trim() });
    return hits;
  }
  function showList(q) {
    const ul = $("#vnFindList"), inp = $("#vnFind");
    opts = listFor(q); act = -1;
    ul.innerHTML = opts.map((o, i) => o.k === "head" ? `<li class="vn-fh" role="presentation">${esc(o.name)}</li>`
      : `<li role="option" id="vnOpt${i}" data-i="${i}" aria-selected="false" class="vn-fo vn-fo-${o.k}">${o.k === "geo" ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>' : `<i class="sg-dot vn-dot-${esc(o.region)}" aria-hidden="true"></i>`}<span><b>${esc(o.name)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</span>${o.k === "prov" || o.k === "place" || o.k === "site" ? `<em>${num(railOf(o))} mm</em>` : ""}</li>`).join("");
    ul.hidden = !opts.length; inp.setAttribute("aria-expanded", !ul.hidden);
  }
  function railOf(o) {   // this month's rain, shown on the right of each row
    if (o.k === "site") { const s = stSites().find((x) => x.id === o.id); return s && s.rain ? s.rain[mon] : null; }
    const x = o.k === "prov" ? P[o.id] : PL[o.id]; return x ? climOf(x).rain_mm[mon] : null;
  }
  function hideList() { const ul = $("#vnFindList"); if (ul) { ul.hidden = true; $("#vnFind").setAttribute("aria-expanded", "false"); } }
  function move(d) {
    const idx = opts.map((o, i) => (o.k === "head" ? -1 : i)).filter((i) => i >= 0); if (!idx.length) return;
    const p = idx.indexOf(act); act = idx[(p + d + idx.length) % idx.length];
    $("#vnFindList").querySelectorAll("[role=option]").forEach((li) => li.setAttribute("aria-selected", +li.dataset.i === act));
    const li = $("#vnOpt" + act); li && li.scrollIntoView({ block: "nearest" });
    $("#vnFind").setAttribute("aria-activedescendant", "vnOpt" + act);
  }
  const msg = (s) => { const m = $("#vnFindMsg"); if (m) m.textContent = s || ""; };
  function pickOpt(o) {
    if (!o || o.k === "head") return;
    hideList(); msg("");
    const inp = $("#vnFind");
    if (o.k === "geo") { geocode(o.q); return; }
    inp.value = o.name; mark(null);
    if (o.k === "commune") { msg(t("searching")); Areas.pick(o.id).then((id) => { msg(""); picked(id); }, () => msg(t("loadFail"))); return; }
    goTo(o);
  }
  function goTo(o) {
    if (o.k === "prov") choose(o.id, "avg");
    else if (o.k === "place") choose(o.prov, o.id);
    else if (o.k === "site") picked(o.id);   // the planner's own area
  }
  function picked(id) {
    const onMap = document.body.classList.contains("vn-country");   // App.choose leaves the Delta view
    choose(null); App.choose(id); try { MapView.focus(id); } catch (er) {}
    if (onMap && matchMedia("(max-width: 760px)").matches) Dash.saltSheet(id);   /* the side panel is hidden on a phone */
  }
  const kmBetween = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  /* a place (searched or the phone's location) -> its commune, else (outside the Delta, or offline) the nearest data point */
  const mySites = () => { const ids = Areas.mine().map((m) => m.id); return stSites().filter((s) => ids.includes(s.id)); };
  function nearestTo(lat, lon, label) {
    mark([lat, lon]);
    Picker.at(lat, lon).then((id) => id && Areas.pick(id)).then((id) => {
      if (!id) { nearestPoint(lat, lon, label); return; }
      const s = stSites().find((x) => x.id === id); msg(fill(t("inArea"), { q: label, n: s ? RX.Core.short(s) : id }));
      picked(id);
    }, () => nearestPoint(lat, lon, label));
  }
  function nearestPoint(lat, lon, label) {
    const cand = D.places.map((x) => ({ o: { k: x.own ? "prov" : "place", id: x.own ? x.province : x.id, prov: x.province }, n: nm(x.name), km: kmBetween(lat, lon, x.lat, x.lon) }))
      .concat(mySites().map((s) => ({ o: { k: "site", id: s.id }, n: RX.Core.short(s), km: kmBetween(lat, lon, s.lat, s.lon) })));
    const best = cand.sort((a, b) => a.km - b.km)[0];
    msg(fill(t("near"), { n: best.n, k: num(best.km), q: label }));
    goTo(best.o);
  }
  function mark(ll0) {
    if (here) { here.remove(); here = null; }
    if (ll0 && map) here = L.circleMarker(ll0, { radius: 7, weight: 3, color: "#fff", fillColor: "#E2B33A", fillOpacity: 1, pane: "markerPane", interactive: false }).addTo(map);
  }
  function geocode(q) {
    msg(t("searching"));
    fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&accept-language=" + lang + "&q=" + encodeURIComponent(q))
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((a) => { if (!a.length) { msg(t("notFound")); return; } nearestTo(+a[0].lat, +a[0].lon, a[0].display_name.split(",")[0]); const m = $("#vnFindMsg"); if (m) m.textContent += " " + t("osm") + "."; })
      .catch(() => msg(t("notFound")));
  }
  function wireFind() {
    const inp = findEl.querySelector("#vnFind"), ul = findEl.querySelector("#vnFindList");
    inp.addEventListener("focus", () => { showList(inp.value); Picker.load().then(() => { if (document.activeElement === inp) showList(inp.value); }, () => {}); });
    inp.addEventListener("input", () => { msg(""); showList(inp.value); });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (ul.hidden) showList(inp.value); move(e.key === "ArrowDown" ? 1 : -1); }
      else if (e.key === "Enter") { e.preventDefault(); const first = opts.find((o) => o.k !== "head"); pickOpt(act >= 0 ? opts[act] : inp.value.trim() ? first : null); }
      else if (e.key === "Escape") { if (!ul.hidden) { e.stopPropagation(); hideList(); } }
    });
    ul.addEventListener("pointerdown", (e) => e.preventDefault());   // keep focus in the field while picking
    ul.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) pickOpt(opts[+li.dataset.i]); });
    inp.addEventListener("blur", () => setTimeout(hideList, 120));
    findEl.querySelector("#vnLoc").addEventListener("click", () => {
      if (!navigator.geolocation) { msg(t("locFail")); return; }
      msg(t("searching"));
      navigator.geolocation.getCurrentPosition((p) => nearestTo(p.coords.latitude, p.coords.longitude, t("you")), () => msg(t("locFail")), { timeout: 10000, maximumAge: 600000 });
    });
  }

  /* ---------- the selected-province card at the top of the left panel (side.js shows it in place of the area card) ---------- */
  function card() {
    if (!sel || !D) return "";
    const p = P[sel], fm = p.former.length > 1, avg = view === "avg" && fm, o = avg ? p : PL[view === "avg" ? p.id : view];
    const rain = climOf(o).rain_mm[mon], sv = avg ? null : salMon(o, mon);
    let crops = null;
    if (avg) { const v = p.former.map((f) => PL[f.id] && PL[f.id].ndvi).filter((n) => n && n.farmland).map((n) => n.crops_per_year); if (v.length) crops = sum(v) / v.length; }
    else if (o.ndvi && o.ndvi.farmland) crops = o.ndvi.crops_per_year;
    return `<div class="sd-hudh"><p class="sd-eyebrow">${esc(t("chosen"))}</p><button type="button" class="sd-hudbtn" data-vncard="toggle" aria-expanded="${panelOpen}">${esc(t(panelOpen ? "hideD" : "details"))}</button></div>
<div class="sd-title"><h2 class="sd-h">${esc(nm(view !== "avg" && view !== p.id ? PL[view].name : p.name))}</h2><span class="sd-chip vn-chip"><i class="sg-dot vn-dot-${esc(p.region)}" aria-hidden="true"></i>${esc(nm(D.regions[p.region]).split(" và ")[0].split(" and ")[0])}</span></div>
<dl class="sd-stats vn-cstats">
<div class="sd-stat"><dt>${esc(fill(t("rainM"), { m: monName() }))}</dt><dd><b>${num(rain)} mm</b></dd></div>
<div class="sd-stat"><dt>${esc(fill(t("saltMon"), { m: monName() }))}</dt>${sv == null && !avg && modelTxt(o) ? `<dd class="vn-model"><b>${esc(modelTxt(o)[0])}</b><small>${esc(modelTxt(o)[1])}</small></dd>` : sv == null ? `<dd class="vn-nodata"><b>${esc(t("noData"))}</b>${avg ? `<small>${esc(t("seeF"))}</small>` : ""}</dd>` : `<dd><b>${esc((sv ? "" : t("lvlSalt", salOf(o).level) + " · ") + salTxt(sv))}</b><small>${esc(ruleAt(o, mon) ? t("ruleTxt") : fill(t("stn"), { n: salOf(o).station, k: kmText(salOf(o).km) }))}</small></dd>`}</div>
<div class="sd-stat"><dt>${esc(t("cropsY"))}</dt><dd><b>${crops == null ? "–" : num(crops, 1)}</b></dd></div></dl>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-vncard]"); if (!b) return;
    panelOpen = !panelOpen; render(); sideRender();
  });
  const sideRender = () => { try { typeof Side !== "undefined" && Side.render && Side.render(); } catch (er) {} };

  /* ---------- hover card (same box as the Sóc Trăng areas' #hoverCard): a year at a glance ----------
     Bars = rain each month (blue when above the crops' water need, muted when below), gold tick = water need (ET₀),
     thin whisker = driest to wettest year, outlined column = the slider's month. Under it: field greenness (MODIS,
     where there is a farmland pixel) and hot days (≥ 35 °C), then this month in words. */
  const canHover = () => window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const HC = {
    green: ["Greenness of the fields (NASA MODIS)", "Độ xanh của ruộng (NASA MODIS)"], heat: ["Hot days ≥ 35 °C (ERA5-Land)", "Ngày nóng ≥ 35 °C (ERA5-Land)"],
    wet: ["Rain above crop water use", "Mưa nhiều hơn cây cần"], dry: ["Drier than crops need", "Khô hơn cây cần"], range: ["Driest–wettest year", "Năm khô nhất–ẩm nhất"],
    salt: ["Salt", "Mặn"], lvl: { low: ["low", "thấp"], medium: ["medium", "vừa"], high: ["high", "cao"] }, noSalt: ["no estimate here yet", "chưa có ước tính ở đây"], seeF: ["See each former province", "Xem từng tỉnh cũ"], tip: ["Click for full details", "Bấm để xem đầy đủ"],
    now: ["{m}: {r} mm rain, crops need {e} mm", "{m}: mưa {r} mm, cây cần {e} mm"], surplus: ["{v} mm to spare", "dư {v} mm"], deficit: ["short by {v} mm", "thiếu {v} mm"],
    hotN: ["{n} hot days", "{n} ngày nóng"], avgOf: ["Average of {n} former provinces", "Trung bình {n} tỉnh cũ"]
  };
  const ht = (k) => HC[k][lang === "vi" ? 1 : 0];
  function cardHTML(p, o) {
    const x = o || p, c = climOf(x), m = mon, top = Math.max(...c.rain_mm, ...c.et0_mm, 1) * 1.25;  // the wettest-year whisker may run off the top
    const pc = (v) => (Math.min(1, v / top) * 100).toFixed(1);
    const bars = c.rain_mm.map((r, i) => `<span class="hb ${r >= c.et0_mm[i] ? "wet" : "dry"}${i === m ? " now" : ""}"><i class="w" style="bottom:${pc(c.rain_min_mm[i])}%;height:${(pc(c.rain_max_mm[i]) - pc(c.rain_min_mm[i])).toFixed(1)}%"></i><i class="r" style="height:${Math.max(3, pc(r))}%"></i><i class="e" style="bottom:${pc(c.et0_mm[i])}%"></i></span>`).join("");
    const nd = (o || PL[p.id] || {}).ndvi, hmax = Math.max(...c.hot_days, 1);
    const green = nd && nd.farmland && nd.monthly ? `<div class="hc-green" aria-hidden="true">${nd.monthly.map((g) => `<i style="opacity:${Math.max(.15, Math.min(1, (g - .2) / .5)).toFixed(2)}"></i>`).join("")}</div><div class="hc-gl">${esc(ht("green"))}</div>` : "";
    const heat = sum(c.hot_days) >= 1 ? `<div class="hc-green vn-heat" aria-hidden="true">${c.hot_days.map((h) => `<i style="opacity:${h < .5 ? .08 : Math.max(.3, h / hmax).toFixed(2)}"></i>`).join("")}</div><div class="hc-gl">${esc(ht("heat"))}</div>` : "";
    const sv = salMon(x, m), r = c.rain_mm[m], e = c.et0_mm[m], d = r - e, hot = c.hot_days[m];
    const title = o && !o.own ? `${nm(o.name)} <small>${esc(t("former"))} → ${esc(nm(p.name))}</small>` : esc(nm(p.name));
    return `<div class="hc-ey"><i class="sg-dot vn-dot-${esc(p.region)}"></i>${esc(t(yr))} · ${esc(nm(D.regions[p.region]).split(" và ")[0].split(" and ")[0])}</div>
<b class="hc-name">${title}</b>
${!o && p.former.length > 1 ? `<p class="vn-hc-sub">${esc(fill(ht("avgOf"), { n: p.former.length }))}</p>` : ""}
<div class="hc-bars vn-hc-bars" role="img" aria-label="${esc(c.rain_mm.map((v, i) => `${MONL[lang][i]} ${num(v)} mm`).join(", "))}">${bars}</div>
<div class="hc-m" aria-hidden="true">${MON[lang].map((x0, i) => `<span${i === m ? ' class="on"' : ""}>${x0}</span>`).join("")}</div>
${green}${heat}
<p class="vn-hc-now"><b>${esc(fill(ht("now"), { m: MONL[lang][m], r: num(r), e: num(e) }))}</b><span class="${d >= 0 ? "up" : "down"}">${esc(fill(ht(d >= 0 ? "surplus" : "deficit"), { v: num(Math.abs(d)) }))}</span>${hot >= .5 ? `<span class="hot">${esc(fill(ht("hotN"), { n: num(hot) }))}</span>` : ""}</p>
<p class="hc-salt"><span class="k-salt vn-k-none"></span>${esc(ht("salt"))}: <b>${sv == null ? esc(modelTxt(o) ? modelTxt(o)[0] : ht(!o && p.former.length > 1 ? "seeF" : "noSalt")) : `${esc(HC.lvl[salOf(x).level][lang === "vi" ? 1 : 0])} · ${esc(salTxt(sv))}`}</b></p>
<p class="hc-key"><span><i class="k-wet"></i>${esc(ht("wet"))}</span><span><i class="k-dry"></i>${esc(ht("dry"))}</span><span><i class="k-e"></i>ET₀ ERA5</span><span><i class="vn-k-w"></i>${esc(ht("range"))}</span></p>
<small class="hc-tip">${esc(ht("tip"))}</small>`;
  }
  let hcOn = false;
  let hcTimer = 0;
  function card2(p, o, ev) {
    const hc = $("#hoverCard"); if (!hc) return;
    clearTimeout(hcTimer);
    if (!p || !canHover() || !D || !countryOn) { if (hcOn) { hc.classList.remove("show", "vn-hc"); hc.setAttribute("aria-hidden", "true"); hcOn = false; } return; }
    // a short pause: sweeping the pointer across the pins no longer covers their name plates one after another (critique 6 F20)
    const x = ev && { clientX: ev.clientX, clientY: ev.clientY };
    hcTimer = setTimeout(() => {
      hc.innerHTML = cardHTML(p, o); hc.classList.add("show", "vn-hc"); hc.removeAttribute("aria-hidden"); hc.hidden = false; hc.style.margin = "0"; hcOn = true;
      placeCard(x);
    }, hcOn ? 0 : 300);
  }
  function placeCard(ev) {
    const hc = $("#hoverCard"); if (!hcOn || !hc || !ev) return;
    const bw = hc.offsetWidth || 280, bh = hc.offsetHeight || 300;
    let x = ev.clientX + 22, y = ev.clientY - bh / 2;
    const sd = $("#side"), sr = sd && sd.offsetWidth ? sd.getBoundingClientRect().right + 10 : 10;
    if (x + bw > innerWidth - 10) x = ev.clientX - bw - 22;
    x = Math.max(sr, Math.min(innerWidth - bw - 10, x)); y = Math.max(70, Math.min(innerHeight - bh - 10, y));
    hc.style.left = x + "px"; hc.style.top = y + "px";
  }

  /* ---------- outlines and pins ---------- */
  function nearest(e, own) {
    if (!e.clientX) return own();   // keyboard
    let best = null, d = Infinity;
    Object.values(pins).forEach((p) => { const r = p.btn.getBoundingClientRect(), q = r.width ? Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY) : Infinity; if (q < d) { d = q; best = p; } });
    return best ? best.go() : own();
  }
  function drawMap() {
    // under the planner's own panes (grad 404, cells 410, labels 610): its Sóc Trăng areas stay on top and keep their taps
    map.createPane("vn-grad").style.zIndex = 401; map.getPane("vn-grad").style.pointerEvents = "none";
    map.createPane("vn-cells").style.zIndex = 403;
    map.createPane("vn-labels").style.zIndex = 605;
    const R = L.svg({ pane: "vn-cells", padding: 0.6 });
    D.provinces.forEach((p) => {
      const poly = L.polygon(G.province[p.id].map((r) => ringPts(r).map(ll)), { pane: "vn-cells", renderer: R, className: "vn-prov", smoothFactor: 0, noClip: true, bubblingMouseEvents: false, weight: 1.5 }).addTo(map);
      poly.on("mouseover", (e) => { hover(p.id); card2(p, null, e.originalEvent); });
      poly.on("mousemove", (e) => placeCard(e.originalEvent));
      poly.on("mouseout", () => { hover(null); card2(null); });
      poly.on("click", () => choose(p.id, "avg"));
      polys[p.id] = poly;
    });
    const add = (o, kind, onClick) => {
      const size = kind === "own" ? 44 : kind === "former" ? 32 : 24;
      const label = nm(o.name);
      const m = L.marker([o.lat, o.lon], { icon: L.divIcon({ className: "sg-pin vn-pin-" + kind, html: `<button type="button" class="sg-pin-btn" aria-label="${esc(label)}"><i class="sg-p-pulse"></i><i class="sg-p-ring"></i><i class="sg-p-core"></i><i class="sg-p-tick sg-t-n"></i><i class="sg-p-tick sg-t-e"></i><i class="sg-p-tick sg-t-s"></i><i class="sg-p-tick sg-t-w"></i></button>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }), keyboard: false, zIndexOffset: kind === "own" ? 300 : kind === "former" ? 200 : 100 }).addTo(map);
      const lm = L.marker([o.lat, o.lon], { pane: "vn-labels", interactive: false, keyboard: false, icon: L.divIcon({ className: "sg-label-wrap vn-lw", html: '<span class="sg-label sg-hide vn-label-' + kind + '"></span>', iconSize: [0, 0] }) }).addTo(map);
      const btn = m.getElement().querySelector("button"), lab = lm.getElement().querySelector(".sg-label");
      [btn, lab].forEach((x) => L.DomEvent.disableClickPropagation(x));
      lab.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
      btn.addEventListener("click", (e) => { e.stopPropagation(); nearest(e, onClick); });
      btn.addEventListener("mouseenter", (e) => { hover(o.province); card2(P[o.province], o, e); });
      btn.addEventListener("mouseleave", () => { hover(null); card2(null); });
      pins[o.id + ":" + kind] = { o, kind, btn, lab, m, lm, go: onClick };
    };
    D.places.forEach((x) => add(x, x.own ? "own" : "former", () => choose(x.province, x.id)));
    labels();
    map.on("zoomend", country);
    map.on("zoomend moveend", placeLabels);
    map.on("click", () => { if (sel) choose(null); });
    country();
  }
  function labels() {
    Object.values(pins).forEach((p) => {
      const o = p.o, pr = P[o.province];
      let small = "";
      // what the satellites saw there, as on the Sóc Trăng plates: MODIS crops a year on farmland, else CHIRPS rain a year
      if (o.ndvi && o.ndvi.farmland) small = `${lang === "vi" ? "Vệ tinh MODIS" : "MODIS satellite"} · ${num(o.ndvi.crops_per_year, 1)} ${lang === "vi" ? "vụ/năm" : "crops/yr"}`;
      else small = `CHIRPS · ${num(sum(climOf(o).rain_mm))} ${lang === "vi" ? "mm mưa/năm" : "mm rain/yr"}`;
      const name = nm(o.name);
      p.lab.innerHTML = `<i class="sg-dot vn-dot-${esc(pr.region)}" aria-hidden="true"></i><b>${esc(name)}</b>${small ? `<small>${esc(small)}</small>` : ""}`;
      p.btn.setAttribute("aria-label", name);
    });
    placeLabels();
  }
  /* what covers the map, in map pixels: the page's bars and boxes, and the Sóc Trăng plates (map.js places them first) */
  const seen = (e) => { const s = getComputedStyle(e); return s.visibility !== "hidden" && +s.opacity > 0.05; };
  function covers() {
    const mr = map.getContainer().getBoundingClientRect();
    const els = [...document.querySelectorAll("#topbar, #dvBack, #side, #d5Month, #vnKey > *, .leaflet-control")]
      .concat([...map.getContainer().querySelectorAll(".sg-label:not(.sg-hide)")].filter((e) => !e.closest(".leaflet-vn-labels-pane")));
    return els.filter(seen).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)
      .map((r) => ({ x0: r.left - mr.left - 4, x1: r.right - mr.left + 4, y0: r.top - mr.top - 4, y1: r.bottom - mr.top + 4 }));
  }
  /* the free part of the screen for fitting a view: under the top bars, above the phone's month box, right of the left panel */
  function freePad() {
    // the month box may still be fading in when this runs, so only the side panel (hidden by visibility) is checked for it
    const r = (s, chk) => { const e = $(s); return e && (!chk || seen(e)) ? e.getBoundingClientRect() : null; };
    const bars = [r("#topbar"), r("#dvBack")].filter((x) => x && x.height), side = r("#side", true), mb = r("#d5Month");
    return {
      top: Math.max(64, ...bars.map((x) => x.bottom)),
      left: !isPhone() && side && side.width ? side.right : 0,
      // phones: the month box (extra.js; the credits button now sits top right); the box may not be built yet on the first view (about 150 px)
      bottom: !isPhone() ? 0 : (mb && mb.height ? innerHeight - mb.top : 150) + 12
    };
  }
  /* name plates: right of the pin, else left; hidden when both sides are taken (shown on hover/selection).
     Zoomed out, only the provinces' own pins get plates; former provinces from zoom 7.5. */
  function placeLabels() {
    if (!map) return;
    if (!countryOn) return;
    const z = map.getZoom(), taken = covers(), size = map.getSize();
    const show = (k) => k === "own" || (k === "former" && z >= 7.5);
    const list = Object.values(pins);
    list.forEach((p) => { const c = map.latLngToContainerPoint([p.o.lat, p.o.lon]); p.c = c; taken.push({ x0: c.x - 8, x1: c.x + 8, y0: c.y - 8, y1: c.y + 8 }); });
    const isSel = (p) => sel && (p.o.id === view || (view === "avg" && p.kind === "own" && p.o.province === sel));
    const rank = { own: 0, former: 1 };
    const order = list.slice().sort((a, b) => isSel(b) - isSel(a) || rank[a.kind] - rank[b.kind]);
    order.forEach((p) => {
      const lab = p.lab, on = isSel(p);
      lab.classList.toggle("is-sel", !!on); p.btn.classList.toggle("is-sel", !!on);
      if (!(show(p.kind) || on) || p.c.x < -50 || p.c.y < -50 || p.c.x > size.x + 50 || p.c.y > size.y + 50) { lab.classList.add("sg-hide"); return; }
      const w = lab.offsetWidth || 120, h = lab.offsetHeight || 30, ph = isPhone();
      // desktop: right of the pin, else left; phones (map.css): under the pin, else above
      const right = ph ? { x0: p.c.x - w / 2, x1: p.c.x + w / 2, y0: p.c.y + 18, y1: p.c.y + 24 + h } : { x0: p.c.x + 14, x1: p.c.x + 20 + w, y0: p.c.y - h / 2, y1: p.c.y + h / 2 };
      const left = ph ? { x0: p.c.x - w / 2, x1: p.c.x + w / 2, y0: p.c.y - 24 - h, y1: p.c.y - 18 } : { x0: p.c.x - 20 - w, x1: p.c.x - 14, y0: p.c.y - h / 2, y1: p.c.y + h / 2 };
      const free = (r) => !taken.some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0 && !(q.x0 > p.c.x - 9 && q.x1 < p.c.x + 9 && q.y0 > p.c.y - 9 && q.y1 < p.c.y + 9));
      const spot = free(right) ? right : free(left) ? left : on ? right : null;
      lab.classList.toggle("sg-left", !ph && spot === left);
      lab.classList.toggle("sg-above", ph && spot === left);
      lab.classList.toggle("sg-hide", !spot);
      if (spot) taken.push(spot);
    });
  }
  /* zoomed out (or a province open): colour, pins, plates and key; zoomed in on the planner: only the outlines */
  let countryOn = null;
  let mineM = null;
  function markMine(on) {
    const f = Farm.st.fields.find((x) => x.id === Farm.st.sel) || Farm.st.fields[0], s = on && f && DATA.sites.find((x) => x.id === f.site);
    if (mineM) { mineM.remove(); mineM = null; }
    if (s && s.lat) mineM = L.marker([s.lat, s.lon], { pane: "vn-labels", interactive: false, keyboard: false, zIndexOffset: 1000, icon: L.divIcon({ className: "vn-mine", html: `<span>${esc(t("mine"))}</span>`, iconSize: [0, 0] }) }).addTo(map);
  }
  function country() {
    const on = map.getZoom() < COUNTRY_Z || !!sel;
    document.body.classList.toggle("vn-far", map.getZoom() < COUNTRY_Z);  // the 5 Sóc Trăng plates only when zoomed in (vn.css)
    $("#vnKey").hidden = !on || desktop();
    if (on === countryOn) return;
    countryOn = on;
    markMine(on);
    map.getPane("vn-labels").style.display = on ? "" : "none";  // the colour layer follows the mode (paint), at every zoom
    Object.values(pins).forEach((p) => { p.m.getElement().style.display = on ? "" : "none"; });
    document.body.classList.toggle("vn-country", on);
    try { if (typeof D5 !== "undefined") D5.month(D5.mon()); } catch (e) {}  // the month line switches between the country and Sóc Trăng counts
    if (on) placeLabels();
  }
  function hover(id) {
    hov = id;
    Object.entries(polys).forEach(([k, p]) => { const e = p.getElement(); if (e) e.classList.toggle("is-hover", k === id); });
  }

  /* ---------- selection and the side panel ---------- */
  function choose(id, v) {
    card2(null);
    sel = id || null; view = v || "avg";
    if (sel && keyOpen && isPhone()) { keyOpen = false; drawKey(); }  // room for the province on phones
    if (sel) panelOpen = true;
    Object.entries(polys).forEach(([k, p]) => { const e = p.getElement(); if (e) e.classList.toggle("is-sel", k === sel); });
    const ps = $("#vnPick"); if (ps) ps.value = sel || "";
    document.body.classList.toggle("vn-open", !!sel);
    if (sel && window.App && App.closePanel) try { App.closePanel(); } catch (e) {}  // one panel on the right at a time
    render();
    country();
    placeLabels();
    if (sel && map) {
      const top = freePad().top, b = polys[sel].getBounds(),
        pad = isPhone() ? { tl: [16, top + 16], br: [16, Math.round(innerHeight * 0.58) + 12] } : { tl: [380, top + 20], br: [panelOpen ? 480 : 40, 40] };
      const o = view !== "avg" ? PL[view] : null;
      if (o) map.fitBounds(L.latLngBounds([[o.lat - 0.25, o.lon - 0.25], [o.lat + 0.25, o.lon + 0.25]]).extend(b.getCenter()).pad(0.1), { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, maxZoom: 9, animate: !reduced() });
      else map.fitBounds(b, { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, maxZoom: 9, animate: !reduced() });
    }
  }
  let cited = [];
  const cite = (src) => (src || []).filter((i) => D.sources[i]).map((i) => { if (!cited.includes(i)) cited.push(i); return `<a class="vn-cite" href="#vn-src-${i}">${cited.indexOf(i) + 1}</a>`; }).join("");
  const lineHTML = (x) => `<li>${esc(nm(x))}${cite(x.src)}</li>`;
  function chart(c) {
    const W = 360, H = 120, top = Math.max(...c.rain_mm, ...c.et0_mm) || 1, bw = W / 12;
    const y = (v) => H - 18 - (v / top) * (H - 26);
    const bars = c.rain_mm.map((v, i) => `<rect x="${i * bw + 4}" y="${y(v)}" width="${bw - 8}" height="${H - 18 - y(v)}" rx="2" class="vn-bar"><title>${esc(MONL[lang][i])}: ${num(v)} mm</title></rect>`).join("");
    const line = c.et0_mm.map((v, i) => `${i * bw + bw / 2},${y(v)}`).join(" ");
    const lab = MON[lang].map((m, i) => `<text x="${i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${m}</text>`).join("");
    return `<figure class="vn-chart"><figcaption>${esc(t("chart"))}${cite(D.chart_src)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("chart"))}">${bars}<polyline points="${line}" class="vn-et0"/>${lab}</svg>
<div class="vn-lg"><span><i class="vn-sw-rain"></i>${esc(t("lgRain"))}</span><span><i class="vn-sw-et0"></i>${esc(t("lgEt0"))}</span></div></figure>`;
  }
  function render() {
    const el = $("#vnPanel");
    sideRender();
    if (!sel || !panelOpen) { el.hidden = true; el.innerHTML = ""; $("#vnSay").textContent = ""; return; }
    cited = [];
    const p = P[sel], fm = p.former.length > 1;
    const avg = view === "avg" && fm;  // an unmerged province is its one point: show the point (soil distance, MODIS)
    const o = avg ? p : PL[view === "avg" ? p.id : view], c = climOf(o);
    const tabs = `<div class="vn-tabs" role="group">${fm ? `<button type="button" data-view="avg" aria-pressed="${avg}">${esc(t("avg"))}</button>` : ""}${p.former.map((f) => `<button type="button" data-view="${esc(f.id)}" aria-pressed="${view === f.id || (!fm && view === "avg")}">${esc(nm(f.name))}${f.id !== p.id ? ` <small>${esc(t("former"))}</small>` : ""}</button>`).join("")}</div>`;
    const soil = o.soil;
    const soilSub = !soil ? "" : avg ? fill(t("soilAvg"), { n: p.points.soil.length, m: p.former.length }) : soil.km ? fill(t("soilKm"), { k: num(soil.km) }) : "";
    const tiles = [
      [t("rainY"), num(sum(c.rain_mm)) + " mm", "CHIRPS", D.chart_src.slice(1, 2)],
      [t("et0Y"), num(sum(c.et0_mm)) + " mm", "ERA5 · FAO-56", D.chart_src.slice(0, 1).concat(D.chart_src.slice(2))],
      [t("hot"), num(sum(c.hot_days), 0), "ERA5-Land", D.chart_src.slice(0, 1)],
      soil ? [t("clay"), num(soil.clay_pct, 1) + "%", soilSub || "SoilGrids", D.soil_src] : [t("clay"), "—", t("nosoil"), D.soil_src],
      !avg && o.ndvi ? (o.ndvi.farmland ? [t("crops"), num(o.ndvi.crops_per_year, 1), t("ndviAt"), D.ndvi_src] : [t("crops"), "—", t("ndviTown"), D.ndvi_src]) : null
    ].filter(Boolean).map(([k, v, s, src]) => `<div class="vn-tile"><span>${esc(k)}</span><b>${esc(v)}</b><small>${esc(s)}${cite(src)}</small></div>`).join("");
    const sm = (yr === "elnino" ? o.elnino.summary : o.summary) || [];
    const cards = (yr === "elnino" ? o.elnino.cards : o.cards) || [];
    const chkAt = view === "avg" ? p.id : view, chk = PL[chkAt].rain_check;
    const cardHTML = (c0) => {
      const cd = c0.variants ? c0.variants[c0.crop_default] || Object.values(c0.variants)[0] : c0;  // upland: the default crop, as the main app shows
      const s = cd.scores;
      const bars = Object.keys(T.sc).map((k) => `<li><span>${esc(t("sc", k))}</span><i style="--v:${s[k] == null ? 0 : (s[k] - 1) / 4}"></i><b>${s[k] == null ? "—" : num(s[k], 1)}</b></li>`).join("");
      const sec = (k) => (cd[k] && cd[k].length ? `<h4>${esc(t(k))}</h4><ul>${cd[k].map(lineHTML).join("")}</ul>` : "");
      return `<li class="vn-card"><div class="vn-card-h"><b>${esc(nm(cd.name))}</b><span class="vn-conf vn-conf-${esc(cd.confidence)}">${esc(t("conf", cd.confidence))}</span></div><ul class="vn-scores">${bars}</ul>
<details><summary>${esc(t("why"))}</summary>${sec("why")}${sec("risks")}${sec("gaps")}</details></li>`;
    };
    el.innerHTML = `<div class="vn-grab" aria-hidden="true"></div>
<header class="vn-ph"><p class="vn-eye">${esc(t("region"))}: ${esc(nm(p.region_name))}${cite(D.region_src)}</p>
<h2>${esc(nm(p.name))}</h2><button type="button" class="vn-x" data-close aria-label="${esc(t("close"))}">✕</button>
<p class="vn-sub">${fm ? `${esc(t("formed"))} ${p.former.map((f) => esc(nm(f.name))).join(", ")}` : esc(t("kept"))}</p></header>
<p class="vn-salt">${esc(nm(sm.find((x) => x.salt) || { en: "", vi: "" }))}</p>
${tabs}
<div class="vn-two vn-yr">${["typical", "elnino"].map((m) => `<button type="button" data-yr="${m}" aria-pressed="${yr === m}">${esc(t(m))}</button>`).join("")}</div>
<p class="vn-note">${esc(avg && fm ? t("avgNote") : t("ptNote"))}</p>
<div class="vn-tiles">${tiles}</div>
${chart(c)}
${chk && chk.chirps_mm_yr ? `<p class="vn-note">${esc(fill(t("check"), { p: num(chk.chirps_mm_yr), g: num(chk.imerg_mm_yr), d: (chk.diff_pct > 0 ? "+" : "") + num(chk.diff_pct), r: num(chk.monthly_r, 2) }))} (${esc(t("pt"))}: ${esc(nm(PL[chkAt].name))})${cite([...D.chart_src.slice(1, 2), ...D.rain_check_src])}</p>` : ""}
<h3>${esc(t("summary"))}</h3><ul class="vn-lines">${sm.filter((x) => !x.salt).map(lineHTML).join("")}</ul>
${o.scored ? `<h3>${esc(t("cards"))}</h3><p class="vn-note">${esc(t("order"))}</p><ul class="vn-cards">${cards.map(cardHTML).join("")}</ul>` : `<p class="vn-notscored">${esc(nm(o.not_scored))}</p>`}
${(p.areas || []).length ? `<button type="button" class="vn-golink" data-home>${esc(t("open"))} →</button>` : ""}
<h3>${esc(t("sources"))}</h3><ol class="vn-src">${cited.map((i) => { const s = D.sources[i]; return `<li id="vn-src-${i}">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}</li>`; }).join("")}</ol>`;
    el.hidden = false;
    if ($("#vnSay").textContent !== nm(p.name)) $("#vnSay").textContent = nm(p.name);
  }
  $("#vnPanel").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-close")) { panelOpen = false; render(); }
    else if (b.hasAttribute("data-home")) { choose(null); try { MapView.home(); } catch (er) {} }
    else if (b.dataset.view) choose(sel, b.dataset.view === sel && P[sel].former.length === 1 ? "avg" : b.dataset.view);
    else if (b.dataset.yr) { yr = b.dataset.yr; render(); paint(); labels(); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sel) { e.preventDefault(); choose(null); } });

  /* ---------- language follows the app; the planner's drawer and this panel never show together ---------- */
  function applyLang() { if (D) { if (findEl) { findEl.innerHTML = findHTML(); wireFind(); } labels(); drawKey(); render(); slider(); } }
  function sync() {
    start();  // the map has come on screen (the dashboard stepped aside): load the data now if it has not been
    const l = Prefs.lang; if (l !== lang) { lang = l; applyLang(); }
    if (sel && document.body.classList.contains("drawer-open")) choose(null);
  }
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  Prefs.onLang(() => setTimeout(sync, 0));

  /* the whole area on this map; from the dashboard, step out to the map first */
  function showCountry(find) {
    if (find && isPhone() && !keyOpen) { keyOpen = true; if (D) drawKey(); }   // "Other provinces": the key holds the search box
    if (!map || !D) { want = true; start(); return; }  // before the data: once it is drawn
    try { if (typeof Dash !== "undefined" && Dash.showMap) Dash.showMap(); } catch (e) {}
    try { if (window.App && App.closePanel) App.closePanel(); } catch (e) {}
    // measured after the dashboard has stepped aside, so the whole area sits clear of the bars and the month box
    setTimeout(() => { const f = freePad(); map.fitBounds([[MAIN.s, MAIN.w], [MAIN.n, MAIN.e]], { paddingTopLeft: [f.left + 20, f.top + 10], paddingBottomRight: [20, (f.bottom || 18) + 12], animate: !reduced() }); }, 80);
  }
  let want = location.hash === "#vietnam", geoAsked = false, dataAsked = false;

  /* ---------- start, once the planner map exists ---------- */
  function start() {
    map = typeof MapView !== "undefined" && MapView.leaflet;
    if (!map || D) return;
    if (!want && document.body.classList.contains("dv-on")) return;  // Today and the welcome screen never show this map: its ~400 KB of data waits for the first visit
    if (!G) {  // vn_geo.js (~90 KB gzipped) loads after the planner is up
      if (geoAsked) return; geoAsked = true;
      const s = document.createElement("script");
      s.src = "app/vn_geo.js";
      s.onload = () => { G = typeof VN_GEO !== "undefined" ? VN_GEO : null; if (G) start(); };
      document.head.appendChild(s);
      return;
    }
    if (dataAsked) return; dataAsked = true;
    fetch("data/provinces.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
      D = d;
      d.provinces.forEach((p) => { P[p.id] = p; });
      d.places.forEach((x) => { PL[x.id] = x; });
      fetch("data/salt_cells.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((x) => { if (x && x.states) { C = x; paint(); drawKey(); render(); slider(); } });
      fetch("data/salt_model.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((x) => { if (x && x.mask) { M = prepModel(x); paint(); drawKey(); } });
      map.attributionControl.addAttribution('<a href="https://data.humdata.org/dataset/cod-ab-vnm" target="_blank" rel="noopener">Provinces: OCHA COD-AB v02, CC BY-IGO</a> · <a href="https://www.geoboundaries.org" target="_blank" rel="noopener">Districts: geoBoundaries, CC BY 3.0 IGO</a>');
      drawMap();
      paint();
      drawKey();
      slider();
      addEventListener("resize", () => { drawKey(); country(); });
      // the address index.html#vietnam: after the planner's own first view (home/dashboard may re-centre on Sóc Trăng once)
      if (want) {
        want = false; showCountry();
        // the app's start-up may re-centre on Sóc Trăng once more: for a few seconds, until the user touches the map, keep the country view
        let touched = false; const until = Date.now() + 5000;
        const mark = () => { touched = true; };
        map.getContainer().addEventListener("pointerdown", mark, { once: true }); map.getContainer().addEventListener("wheel", mark, { once: true });
        const keep = () => { if (touched || Date.now() > until) { map.off("moveend", keep); return; } if (map.getZoom() >= COUNTRY_Z) showCountry(); };
        map.on("moveend", keep);
      }
      addEventListener("resize", placeLabels);
    }).catch((e) => console.warn("vn.js", e));
  }
  if (typeof MapView !== "undefined" && MapView.leaflet) start(); else document.addEventListener("mapview:ready", start, { once: true });
  return { country: (f) => showCountry(f === true), card, sliderInfo, saltCount, mount: drawKey, picked, selected: () => sel };
})();
