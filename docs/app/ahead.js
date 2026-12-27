/* ahead.js: "the season ahead" lines shared by the planner (app.js, #outlook) and the dashboard (dash.js, tile "ahead").
   Ahead.salt(siteId, today) -> {en, vi, risk} for the KTTV 10-day salt forecast at a site, or null when there is none or its
   period ended more than 14 days before `today` (the forecast is then old news and is hidden, not shown as current).
   Reads SITES_JSON (load.js): salt_forecast (issue date, period, risk) and the site's salt_forecast (station, ppt), both from build.py.
   test_build.py (test_forecast_stale) runs this file in Node. Ahead.saltNone(today): a plain "no current forecast" line when the KTTV one is hidden (Nov-May). Ahead.advice(region, today): dated official advice for the season, hidden after each item's own date. Ahead.planting(today): the official planting windows, hidden after finish_by. Ahead.outlook(siteId, today): the 3-month SEAS5 rain outlook, hidden when its months are past or its issue date is over 45 days old. Ahead.price(today): the rice price line, hidden when its month is over 3 months old. Ahead.now(siteId, today): the salt card. */
const Ahead = (() => {
  const STALE_DAYS = 14;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const ymd = (iso) => iso.split("-").map(Number);
  const num = (x, vi) => { const s = (+x).toFixed(1); return vi ? s.replace(".", ",") : s };
  /* "1–10 Jun" / "28 May–3 Jun"; Vietnamese "1–10/6" / "28/5–3/6" */
  const span = (a, b, vi) => {
    const [, m1, d1] = ymd(a), [, m2, d2] = ymd(b);
    if (a === b) return vi ? `${d1}/${m1}` : `${d1} ${MON[m1 - 1]}`;
    if (vi) return m1 === m2 ? `${d1}–${d2}/${m2}` : `${d1}/${m1}–${d2}/${m2}`;
    return m1 === m2 ? `${d1}–${d2} ${MON[m2 - 1]}` : `${d1} ${MON[m1 - 1]}–${d2} ${MON[m2 - 1]}`;
  };
  const staleFc = (m, today) => { const [y, mo, d] = ymd(m.to); return Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(y, mo - 1, d) > STALE_DAYS * 864e5 };
  const LENT = { en: "This station is borrowed from nearby: it is not on the water known to reach here.", vi: "Trạm này mượn từ nơi gần nhất, không nằm trên nguồn nước được biết là chảy đến đây." };
  function salt(siteId, today = new Date()) {
    const J = typeof SITES_JSON !== "undefined" && SITES_JSON, m = J && J.salt_forecast;
    const s = m && J.sites.find((x) => x.id === siteId), f = s && s.salt_forecast;
    if (!f) return null;
    const [y, mo, d] = ymd(m.to), [iy, im, id] = ymd(m.issued);
    if (staleFc(m, today)) return null;
    const lent = s.water && s.water.borrowed;
    return {
      en: `KTTV forecast, ${span(m.from, m.to)}: up to ${num(f.ppt)}‰ at ${f.station} station (issued ${id} ${MON[im - 1]} ${iy}).${lent ? " " + LENT.en : ""}`,
      vi: `Dự báo KTTV, ${span(m.from, m.to, true)}: tối đa ${num(f.ppt, true)}‰ tại trạm ${f.station} (bản tin ngày ${id}/${im}/${iy}).${lent ? " " + LENT.vi : ""}`,
      risk: m.risk ? { en: `KTTV salt disaster-risk level: ${m.risk}.`, vi: `Cấp độ rủi ro thiên tai do xâm nhập mặn (KTTV): cấp ${m.risk}.` } : null
    };
  }
  /* Said plainly when the KTTV forecast is hidden as old, so a missing line is not read as "no salt risk". Only in the dry-season months (Nov-May), when KTTV bulletins matter. */
  function saltNone(today = new Date()) {
    const J = typeof SITES_JSON !== "undefined" && SITES_JSON, m = J && J.salt_forecast;
    if (!m || ![11, 12, 1, 2, 3, 4, 5].includes(today.getMonth() + 1) || !staleFc(m, today)) return null;
    const [iy, im, id] = ymd(m.issued);
    return {
      en: `No current KTTV 10-day salt forecast: the latest was issued ${id} ${MON[im - 1]} ${iy} for ${span(m.from, m.to)}. Follow your province's salt bulletin on Zalo, radio and the commune speakers.`,
      vi: `Chưa có dự báo mặn 10 ngày của KTTV còn hiệu lực: bản mới nhất ban hành ngày ${id}/${im}/${iy} cho ${span(m.from, m.to, true)}. Theo dõi bản tin độ mặn của tỉnh trên Zalo, đài và loa xã.`
    };
  }
  /* Dated official advice for the season (pipeline/season_advice.json, hand-kept): [{en, vi, src}], each item gone after its own `until`. The text says when an item is a press report. */
  function advice(region = "mekong_delta", today = new Date()) {
    const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return (typeof SITES_JSON !== "undefined" && SITES_JSON.advice || []).filter((x) => x.region === region && t <= Date.UTC(...ymd(x.until).map((v, i) => (i === 1 ? v - 1 : v))));
  }
  /* Official planting windows (pipeline/planting_windows.json, hand-kept): the first entry for `region` whose finish_by has not passed, else null; its windows whose end date (`to`) has passed are left out (finish_by line only when none is left).
     Pins carry no region and are all in the Delta, hence the default. */
  function planting(region = "mekong_delta", today = new Date()) {
    const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const w = (typeof SITES_JSON !== "undefined" && SITES_JSON.planting || []).find((x) => x.region === region && t <= Date.UTC(...ymd(x.finish_by).map((v, i) => (i === 1 ? v - 1 : v))));
    if (!w) return null;
    const [iy, im, id] = ymd(w.issued), [fy, fm, fd] = ymd(w.finish_by);
    const src = w.source.title.split(":")[0], each = (vi) => w.windows.filter((x) => t <= Date.UTC(...ymd(x.to).map((v, i) => (i === 1 ? v - 1 : v)))).map((x) => `${span(x.from, x.to, vi)}, ${vi ? x.vi : x.en}; `).join("");  // windows already over are dropped, like past months in outlook
    return {
      en: `Official planting windows, ${w.season_en} (${src}, issued ${id} ${MON[im - 1]} ${iy}): ${each()}${w.finish_en} ${fd} ${MON[fm - 1]} ${fy}. ${w.note_en}`,
      vi: `Lịch thời vụ chính thức, ${w.season_vi} (${src}, ban hành ngày ${id}/${im}/${iy}): ${each(true)}${w.finish_vi} ngày ${fd}/${fm}/${fy}. ${w.note_vi}`
    };
  }
  /* 3-month rain outlook at a pin (build.py outlook3 + seasonal meta, from pipeline/fetch_seasonal.py): wetter / drier / normal per month, never mm.
     Months already over or unlabelled (near-zero climatology) are dropped; null when none are left, when the issue date is over 45 days old, or when the site has none (province points). */
  const OUT_DAYS = 45, OUT_EN = { wetter: "wetter", drier: "drier", normal: "near normal" }, OUT_VI = { wetter: "mưa nhiều hơn thường lệ", drier: "mưa ít hơn thường lệ", normal: "gần mức thường lệ" };
  function outlook(siteId, today = new Date()) {
    const J = typeof SITES_JSON !== "undefined" && SITES_JSON, m = J && J.seasonal, s = m && J.sites.find((x) => x.id === siteId), o = s && s.outlook3;
    if (!o) return null;
    const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()), [iy, im, id] = ymd(m.issued);
    if (t - Date.UTC(iy, im - 1, id) > OUT_DAYS * 864e5) return null;
    const left = o.filter((x) => { const [y, mo] = ymd(x.month); return x.label && t < Date.UTC(y, mo, 1) });  // month ends before today: past
    if (!left.length) return null;
    const each = (vi) => left.map((x) => `${vi ? "tháng " + ymd(x.month)[1] : MON[ymd(x.month)[1] - 1]} ${(vi ? OUT_VI : OUT_EN)[x.label]}`).join("; ");
    return {
      en: `Rain outlook, ${each()}. ECMWF SEAS5 via Open-Meteo, not bias-corrected, run of ${id} ${MON[im - 1]} ${iy}, the start of the first forecast month. A forecast, not a measurement: wetter or drier means more than 20% above or below the model's own normal for that month (our choice of threshold). The model's cells are about 30 km wide, so neighbouring places often share one forecast.`,
      vi: `Dự báo mưa: ${each(true)}. ECMWF SEAS5 qua Open-Meteo, chưa chỉnh theo số đo tại chỗ, tính ngày ${id}/${im}/${iy}, đầu tháng dự báo đầu tiên. Đây là dự báo, không phải số đo: "nhiều hơn" hoặc "ít hơn" là lệch trên 20% so với mức thường lệ của chính mô hình cho tháng đó (ngưỡng do nhóm chọn). Mô hình tính theo ô rộng khoảng 30 km, nên các nơi gần nhau thường chung một dự báo.`
    };
  }
  /* Rice price (build.py rice_price, from pipeline/fetch_prices.py): FAO FPMA Bạc Liêu wholesale rice, 5% broken, VND/kg, latest month against its 2020-26 median.
     It sits beside the profit figures but does not move them. Hidden when the latest month is over 3 months old (team choice) or missing. Not a "season ahead" item, so it has no site argument. */
  const PRICE_MONTHS = 3;
  function price(today = new Date(), short = false) {
    const p = typeof SITES_JSON !== "undefined" && SITES_JSON.rice_price;
    if (!p) return null;
    const [y, m] = ymd(p.month);
    if ((today.getFullYear() - y) * 12 + today.getMonth() + 1 - m > PRICE_MONTHS) return null;
    const up = p.pct >= 0, pc = num(Math.abs(p.pct)), when = `${MON[m - 1]} ${y}`, n = p.n;
    if (short) return {  // one line for each planner card
      en: `Rice price (milled, wholesale, FAO/VFA, ${when}): ${Money.kg(p.vnd_kg, false)}, ${up ? "+" : "−"}${pc}% vs 2020–26 median`,
      vi: `Giá gạo (gạo xay xát, bán buôn, FAO/VFA, tháng ${m}/${y}): ${Money.kg(p.vnd_kg, true)}, ${up ? "+" : "−"}${num(Math.abs(p.pct), true)}% so với mức thường 2020–26`,
      src: "FAO FPMA · VFA"
    };
    return {
      en: `Rice price (Bạc Liêu wholesale, FAO/VFA, ${when}): ${Money.kg(p.vnd_kg, false)} (milled, 5% broken), ${pc}% ${up ? "above" : "below"} its 2020–26 median (${n} months). Profit figures are fixed published medians; they do not move with this price.`,
      vi: `Giá gạo (bán buôn Bạc Liêu, FAO/VFA, tháng ${m}/${y}): ${Money.kg(p.vnd_kg, true)} (gạo 5% tấm), ${num(Math.abs(p.pct), true)}% ${up ? "cao hơn" : "thấp hơn"} mức thường 2020–26 (${n} tháng). Các số liệu lợi nhuận là số ở giữa của các số đã công bố, cố định; không thay đổi theo giá này.`,
      src: "FAO FPMA · VFA"
    };
  }
  /* The salt card (SALT_NOW = data/salt_now.json, build.py salt_now): the newest bulletin at the station matched to the area's water.
     {state: "on", title, rows, note, share, v} while the bulletin is current (the forecast's 14-day rule); else "nostation" (no station reads this water) or "old" (no current bulletin, Dec-May only); else null. */
  const PROV_DAYS = 10, SALT_MONTHS = [12, 1, 2, 3, 4, 5];
  const day = (iso, vi) => { const [y, m, d] = ymd(iso); return vi ? `${d}/${m}/${y}` : `${d} ${MON[m - 1]} ${y}` };
  const both = (f) => ({ en: f(false), vi: f(true) });
  const spanY = (a, b, vi) => span(a, b, vi) + (vi ? "/" : " ") + b.slice(0, 4);   /* for shared text, which is read weeks later */
  const SAMPLE_DAYS = 7, OLDER_DAYS = 30;   /* a canal sample is water now for a week (Ken, 24 Dec 2026), then a dated line until a month */
  const utc = (today) => Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  /* the newest still-valid province forecast for this area */
  const provFor = (J, id, t) => { const age = (p) => t - Date.parse(p.date); return (J.province || []).filter((p) => p.areas.includes(id) && age(p) >= 0 && age(p) <= PROV_DAYS * 864e5 && !(p.to && t > Date.parse(p.to))).sort((a, b) => age(a) - age(b))[0] || null };
  /* who measured a J.samples entry (its "by"; none is Viện Kỹ thuật Biển). canal: sampled again and again, so a recent one is current water. */
  const BY = {
    icoe: { canal: true, name: "Viện Kỹ thuật Biển", en: "Institute of Coastal and Offshore Engineering" },
    tg: { canal: true, daily: true, name: "Công ty Thủy lợi Tiền Giang", en: "Tiền Giang irrigation company" },
    siwrp: { canal: true, name: "Viện Quy hoạch Thủy lợi miền Nam", en: "Southern Institute of Water Resources Planning" },
    cm: { canal: true, name: "Chi cục Thủy sản Cà Mau", en: "Cà Mau Fisheries Sub-department" },
    ct: { canal: true, daily: true, live: true, name: "Trung tâm Quan trắc tài nguyên và môi trường TP. Cần Thơ", en: "Cần Thơ environmental monitoring centre" },
    namb: { name: "Đài Khí tượng Thủy văn Nam Bộ", en: "Southern Regional Hydro-Meteorological Station" },
    camau: { name: "Chi cục Thủy sản Cà Mau", en: "Cà Mau Fisheries Sub-department" },
    kg: { name: "Sustainable Environment Research (2022)", en: "a published 2020 survey" },
    paper: { name: "Báo Vĩnh Long", en: "Vĩnh Long newspaper" },
    dt: { spot: true, report: true, name: "Chi cục Chăn nuôi, Thú y và Thủy sản Đồng Tháp (www.dongthapxanh.vn)", en: "Đồng Tháp livestock and fisheries sub-department (www.dongthapxanh.vn)" },
    bct: { spot: true, name: "Báo Cần Thơ", en: "Cần Thơ newspaper" },
    vov: { spot: true, name: "Phòng Kinh tế thị xã Cai Lậy (theo VOV)", en: "Cai Lậy town economic office (reported by VOV)" }
  };
  const whose = (by, vi) => (vi ? (by === BY.kg ? "một khảo sát năm 2020 đã công bố" : by.name) : by === BY.kg ? by.en : `the ${by.en}`);
  /* "6.3 km away, "; nothing under 1 km, where a commune-centre position would read as "0.0 km". */
  const kmAway = (km, vi) => (km < 1 ? "" : vi ? `cách ${num(km, true)} km, ` : `${num(km)} km away, `);
  /* A reading that is not current water (an old sample, or a map, notice or survey): a dated line under the card, never a level or a score. */
  function older(card, s, by, province) {
    const val = both((vi) => (s.by === "kg" && s.ppt <= 1.5 ? (vi ? "dưới 1,5‰" : "under 1.5‰") : num(s.ppt, vi) + "‰"));
    const text = both((vi) => { const v = val[vi ? "vi" : "en"], when = (by.report ? (vi ? "báo cáo ngày " : "report of ") : "") + span(s.from, s.to, vi) + (vi ? "/" : " ") + s.to.slice(0, 4), rough = s.by !== "kg" ? "" : vi ? " Đọc từ bản đồ, sai khoảng 2‰." : " Read off a map, about 2‰ either way.";
      const away = s.km < 1 ? (vi ? "gần đây" : "nearby") : vi ? `cách khoảng ${num(s.km, true)} km` : `about ${num(s.km)} km away`;  // a commune-centre position can sit on the commune's own
      return vi
        ? `${by.canal ? "Mẫu nước cũ" : by.spot ? "Số đo cũ" : s.by === "paper" ? `Số đo báo đăng, cao nhất của năm ${s.to.slice(0, 4)}` : `Số đo cũ, cao nhất còn lưu của năm ${s.to.slice(0, 4)}`}: ${v}, ${s.vi}, ${away}, ${when}, của ${whose(by, true)}.${rough} Đo tại điểm đó, không phải ruộng của bạn.`
        : `${by.canal ? "Older sample" : by.spot ? "Older reading" : s.by === "paper" ? `Newspaper reading, the highest reported for ${s.to.slice(0, 4)}` : `Older reading, the highest on file for ${s.to.slice(0, 4)}`}: ${v}, ${s.en}, ${away}, ${when}, by ${whose(by, false)}.${rough} It is from that point, not your field.` });
    return { ...(card || { state: "older", province }), older: [...((card && card.older) || []), { text, ppt: s.ppt, src: { url: s.url, name: { vi: by.name, en: by.en } }, stale: +s.to.slice(0, 4) < new Date().getFullYear() - 2 }] };
  }
  /* The institute's weekly forecast (J.week, communes with no station): where no current reading speaks, it sets the level from its issue date to its last day. Older readings stay under it. */
  function week(id, today, card) {
    const J = typeof SALT_NOW !== "undefined" && SALT_NOW, W = J && J.week, a = W && W.areas[id], t = utc(today);
    if (!a || (card && card.state === "on") || t < Date.parse(W.issued)) return card;
    const name = "Viện Khoa học Thủy lợi Miền Nam", en = "Southern Institute of Water Resources Research";
    if (t > Date.parse(W.to)) {  // say the forecast ran out, so its going does not read as "no more salt"
      if (t - Date.parse(W.to) > STALE_DAYS * 864e5) return card;
      const gone = both((vi) => vi ? `Dự báo tuần của ${name} chỉ đến ngày ${day(W.to, true)}; ứng dụng chưa có bản mới.` : `The weekly forecast by the ${en} ran to ${day(W.to)}; the app has no newer one.`);
      return { ...(card || { state: "old", province: provFor(J, id, t) }), note: both((vi) => [gone, card && card.note].filter(Boolean).map((x) => x[vi ? "vi" : "en"]).join(" ")) };
    }
    const title = both((vi) => { const n = vi ? a.vi : a.en, at = !a.km ? (vi ? `điểm dự báo tại ${a.at}` : `forecast point in ${a.at}`)
      : vi ? `điểm dự báo ở ${a.at}, trung tâm nơi này cách khoảng ${num(a.km, true)} km` : `forecast point in ${a.at}, whose centre is about ${num(a.km)} km away`;
      return `${n[0].toUpperCase()}${n.slice(1)}, ${at}`; });
    const k = both((vi) => `${vi ? "Cao nhất dự báo," : "Highest forecast,"} ${span(W.from, W.to, vi)}`), val = both((vi) => num(a.ppt, vi) + "‰");
    return { older: card && card.older, state: "on", head: both((vi) => (vi ? "Dự báo mặn tuần này" : "This week's salt forecast")), province: provFor(J, id, t), v: a.ppt, src: { url: W.url, name: { vi: name, en } }, title, rows: [{ k, v: val }],
      note: both((vi) => vi ? `Dự báo tuần của ${name}, ban hành ngày ${day(W.issued, true)}. Đây là dự báo, không phải số đo, và không phải ruộng của bạn.`
        : `Weekly forecast by the ${en}, issued ${day(W.issued)}. A forecast, not a measurement, and not your field.`),
      share: both((vi) => `${vi ? "Dự báo độ mặn" : "Salt forecast"}: ${title[vi ? "vi" : "en"]}. ${vi ? "Cao nhất dự báo," : "Highest forecast,"} ${spanY(W.from, W.to, vi)}: ${val[vi ? "vi" : "en"]}. ${vi ? `Dự báo của ${name}, không phải số đo.` : `By the ${en}; not a measurement.`}`) };
  }
  /* A canal sample taken in the last SAMPLE_DAYS (J.samples) joins the bulletin card, or is the card where there is no current bulletin reading. */
  function now(id, today = new Date()) {
    const J = typeof SALT_NOW !== "undefined" && SALT_NOW, card = week(id, today, current(id, today));
    const s = J && (J.paper || {})[id];
    return s && utc(today) >= Date.parse(s.to) ? older(card, s, BY.paper, provFor(J, id, utc(today))) : card;
  }
  function current(id, today) {
    const J = typeof SALT_NOW !== "undefined" && SALT_NOW, card = bulletin(id, today);
    const s = J && (J.samples || {})[id], t = utc(today), age = s ? t - Date.parse(s.to) : -1;
    if (age < 0) return card;
    const by = BY[s.by || "icoe"];
    if (!by.canal || age > SAMPLE_DAYS * 864e5) return (by.canal && age <= OLDER_DAYS * 864e5) || (s.keep && !(card && card.state === "on")) ? older(card, s, by, provFor(J, id, t)) : card;
    const val = both((vi) => num(s.ppt, vi) + "‰"), when = both((vi) => span(s.from, s.to, vi)), src = { url: s.url, name: { vi: by.name, en: by.en } };
    const who = both((vi) => by.live ? (vi ? `Trạm đo tự động của ${by.name}: số cao nhất trong một ngày.` : `Automatic station of the ${by.en}: the highest reading of a day.`)
      : by.daily ? (vi ? `Số đo trên kênh của ${by.name}, từ báo cáo mặn hằng ngày.` : `Canal reading by the ${by.en}, from its daily salinity report.`)
      : vi ? `Mẫu nước của ${by.name}, vài tuần mới lấy một lần.` : `Water sample by the ${by.en}, taken every few weeks.`);
    if (card && card.state === "on" && !(card.a && card.a.borrowed)) {  // a local sample replaces a borrowed station's figure
      const k = both((vi) => vi ? `Đo tại ${s.vi}, ${kmAway(s.km, true)}${when.vi}` : `Measured at ${s.en}, ${kmAway(s.km)}${when.en}`);
      return { ...card, head: s.ppt >= card.v ? undefined : card.head, v: Math.max(card.v, s.ppt), rows: [...card.rows, { k, v: val }], src,
        note: both((vi) => `${card.note[vi ? "vi" : "en"]} ${who[vi ? "vi" : "en"]}`),
        share: both((vi) => `${card.share[vi ? "vi" : "en"]} ${vi ? `Đo tại ${s.vi}, ${kmAway(s.km, true)}` : `Measured at ${s.en}, ${kmAway(s.km)}`}${spanY(s.from, s.to, vi)}: ${val[vi ? "vi" : "en"]}.`) };
    }
    const k = both((vi) => (by.live ? (vi ? `Cao nhất đo được ${when.vi}` : `Highest measured, ${when.en}`) : vi ? `Đo ngày ${when.vi}` : `Measured, ${when.en}`));
    return { state: "on", province: provFor(J, id, t), v: s.ppt, src, rows: [{ k, v: val }],
      title: both((vi) => { const n = vi ? s.vi : s.en; return (n[0].toUpperCase() + n.slice(1) + ", " + kmAway(s.km, vi)).replace(/, $/, ""); }),
      note: both((vi) => { const gone = card && card.state === "old" && (J.areas[id] || SITES_JSON.sites.some((w) => w.id === id && w.water)) ? card.note[vi ? "vi" : "en"] + " " : "";  // a river station is matched here too: say its bulletin is not current
        return `${gone}${who[vi ? "vi" : "en"]} ${vi ? "Đây là nước tại điểm lấy mẫu, không phải ruộng của bạn." : "This is the water at the sampling point, not your field."}` }),
      share: both((vi) => `${vi ? "Độ mặn tại" : "Salt at"} ${vi ? s.vi : s.en}. ${by.live ? (vi ? "Cao nhất đo được" : "Highest measured,") : vi ? "Đo ngày" : "Measured,"} ${spanY(s.from, s.to, vi)}: ${val[vi ? "vi" : "en"]}. ${vi ? `${by.daily ? "Số đo" : "Mẫu nước"} của ${by.name}.` : `${by.daily ? "Reading" : "Sample"} by the ${by.en}.`}`) };
  }
  function bulletin(id, today) {
    const J = typeof SALT_NOW !== "undefined" && SALT_NOW;
    if (!J || !J.forecast) return null;
    /* a commune (load.js Areas) reads its station's newest figures; one past the farthest salt has no station and says so all year */
    const w = SITES_JSON.sites.find((s) => s.id === id && s.water !== undefined);
    const province = provFor(J, id, utc(today));
    if (w && !w.water && w.salinity.inland) return { state: "nostation", province, note: both((vi) => vi
      ? "Chưa ghi nhận mặn vào xa đến đây trên sông, và không có trạm đo nào ở đây. Năm hạn, hãy theo dõi bản tin độ mặn của tỉnh."
      : "No salt has been reported this far up the river, and no station is here. In a dry year, follow your province's salt bulletin.") };
    const old = () => {
      if (!SALT_MONTHS.includes(today.getMonth() + 1)) return null;
      return { state: "old", province, note: both((vi) => vi
        ? `Chưa có bản tin mặn chính thức còn hiệu lực. Bản gần nhất ban hành ngày ${day(J.issued, true)} cho ${span(J.forecast.from, J.forecast.to, true)}.`
        : `No current official salt bulletin. The last one was issued ${day(J.issued)} for ${span(J.forecast.from, J.forecast.to)}.`) };
    };
    if (staleFc(J.forecast, today)) return old();
    const now = w && w.water && (J.stations || {})[w.water.station];
    const a = w ? now && { ...w.water, max: now.max, next: now.next } : J.areas[id];
    if (!a || (a.max == null && a.next == null)) return { state: "nostation", province, note: both((vi) => vi
      ? "Bản tin mới nhất không có trạm nào đo nguồn nước của khu vực này. Theo dõi bản tin độ mặn của tỉnh trên Zalo, đài và loa xã."
      : "The latest bulletin has no station reading this area's water. Follow your province's salt bulletin on Zalo, radio and the commune speakers.") };
    const rows = [a.max != null && J.measured && { k: both((vi) => `${vi ? "Cao nhất" : "Highest,"} ${span(J.measured.from, J.measured.to, vi)}`), v: a.max },
      a.next != null && { k: both((vi) => `${vi ? "Dự báo" : "Forecast,"} ${span(J.forecast.from, J.forecast.to, vi)}`), v: a.next }].filter(Boolean);
    /* under 1‰ is a claim that the water is fresh: it lasts a week, as a sample does (Ken, 24 Dec 2026); salt stays for the full 14 days */
    if (Math.max(...rows.map((r) => r.v)) < 1 && utc(today) - Date.parse(J.forecast.to) > SAMPLE_DAYS * 864e5) return old();
    const head = a.next != null && (a.max == null || a.next > a.max) ? both((vi) => (vi ? "Dự báo mặn của bản tin" : "Bulletin salt forecast")) : undefined;
    const issued = both((vi) => (vi ? `Bản tin KTTV ngày ${day(J.issued, true)}` : `Official KTTV bulletin of ${day(J.issued)}`));
    return {
      state: "on", a, head, province, url: J.url, v: Math.max(...rows.map((r) => r.v)), rows: rows.map((r) => ({ k: r.k, v: both((vi) => num(r.v, vi) + "‰") })),
      title: both((vi) => (vi ? `Trạm ${a.station}, ${a.vi}, cách ${num(a.km, true)} km` : `${a.station} station, ${a.en}, ${num(a.km)} km away`)),
      note: both((vi) => `${issued[vi ? "vi" : "en"]}. ${a.borrowed ? (vi ? LENT.vi : LENT.en) + " " : ""}${vi ? "Đây là nước sông hoặc kênh tại trạm, không phải ruộng của bạn." : "This is the river or canal at the station, not your field."}`),
      share: both((vi) => `${vi ? "Độ mặn tại trạm" : "Salt at"} ${a.station}${vi ? ` (${a.vi})` : ` station (${a.en})`}. ${rows.map((r) => `${r.k[vi ? "vi" : "en"]}: ${num(r.v, vi)}‰`).join(". ")}. ${issued[vi ? "vi" : "en"]}.${a.borrowed ? " " + (vi ? LENT.vi : LENT.en) : ""}`)
    };
  }
  return { salt, saltNone, advice, planting, outlook, price, now };
})();
