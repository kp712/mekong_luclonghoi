/* sheet.js: the officer's one-page sheet for summer–autumn 2027 (plans/2026-12-23-season-sheet.md). For one commune, what is grown now
   beside two options, April 2027 to March 2028, to print or send as a link (#ht=<commune>~<now>~<a>~<b>).
   Sowing months are the dashboard's own rule (season.js + Dash.block). Money counts only the crops sown or stocked inside the window.
   shortcut: one season, dates written in. The row in More hides after END; for the next season move FROM, END and the names. */
const Sheet = (() => {
  const FROM = () => new Date(2027, 3, 1), END = new Date(2027, 7, 1);
  const T = {
    h: ["Summer–autumn 2027: what to plan", "Vụ Hè Thu 2027: nên tính thế nào"],
    commune: ["Change commune", "Đổi xã"], now: ["Grown now", "Đang trồng"], a: ["Option A", "Phương án A"], b: ["Option B", "Phương án B"],
    print: ["Print or save as PDF", "In hoặc lưu PDF"], link: ["Send summary", "Gửi tóm tắt"], copied: ["Copied. Paste it into Zalo.", "Đã chép. Dán vào Zalo."],
    made: ["made {0}", "lập ngày {0}"],
    water: ["Water, estimated:", "Nước, ước tính:"],
    est: ["salt in April {0}, in May {1} (station {2}, {3} km).", "mặn {0} trong tháng 4 và {1} trong tháng 5 (trạm {2}, cách {3} km)."],
    about: ["can reach {0}‰", "có thể tới {0}‰"], under4: ["under 4‰", "dưới 4‰"],
    edge: ["First month after the salty season: the water may still be 1–4‰. Measure first.", "Vừa hết mùa mặn: nước có thể còn 1–4‰. Đo rồi mới sạ."],
    far: ["The station is far, so this is rough.", "Trạm ở xa nên số này chỉ là ước chừng."],
    measure: ["Measure the water before you sow. Sow rice only below 1‰.", "Đo mặn trước khi sạ. Chỉ sạ lúa khi mặn dưới 1‰."],
    noEst: ["no salt estimate for this commune.", "chưa có ước tính mặn cho xã này."],
    fresh: ["counted as fresh: no salt of 4‰ or more has been reported this far.", "được tính là nước ngọt: chưa ghi nhận mặn từ 4‰ trở lên vào xa đến đây."],
    offH: ["Official sowing dates:", "Lịch xuống giống chính thức:"],
    noOff: ["not published yet for summer–autumn 2027. The months below are estimates until then.", "chưa công bố cho vụ Hè Thu 2027. Khi chưa có, các tháng dưới đây là ước tính."],
    sa: ["Summer–autumn 2027", "Hè Thu 2027"], next: ["Next sowing", "Lần xuống giống tới"],
    sowR: ["Sow rice:", "Sạ lúa:"], sowS: ["Stock shrimp:", "Thả tôm:"], sowU: ["Sow the upland crop:", "Xuống giống cây màu:"],
    shrimpUntil: ["Shrimp stays until {0}.", "Tôm còn nuôi đến {0}."],
    whySalt: ["Not {0}: the water is estimated salty.", "Không sạ {0}: ước tính nước còn mặn."], whyFlood: ["Not {0}: the land usually floods.", "Không sạ {0}: ruộng thường còn ngập."],
    noSafe: ["No safe month to sow the {0}, so it is left out.", "Không có tháng an toàn để sạ {0}, nên bỏ vụ này."],
    year: ["April 2027 to March 2028", "Tháng 4/2027 đến tháng 3/2028"],
    riskH: ["Salt risk", "Nguy cơ mặn"],
    risk: ["A crop is in the field in {0}, when the field water can reach {1}‰ (estimate).", "Còn cây trên ruộng trong {0}, lúc nước ruộng có thể tới {1}‰ (ước tính)."],
    clear: ["No rice or upland crop in the field in salty months (estimate).", "Không có lúa hay màu trên ruộng trong tháng mặn (ước tính)."],
    riskNone: ["No salt estimate: measure the water.", "Chưa có ước tính mặn: hãy đo nước."],
    riskFresh: ["No salt reported here.", "Chưa ghi nhận mặn ở đây."],
    cost: ["Cost to have ready, per ha", "Vốn cần có, mỗi ha"], profit: ["Profit, per ha, typical year", "Tiền lời, mỗi ha, năm thường"],
    pub: ["published figures {0} – {1}", "số liệu công bố {0} – {1}"], noFig: ["no published figure", "chưa có số liệu"],
    partial: ["One crop has no cost figure, so this is too low.", "Thiếu số liệu vốn của một vụ, nên con số này thấp hơn thực tế."],
    own: ["My own cost", "Vốn của tôi"],
    R: ["rice", "lúa"], S: ["shrimp", "tôm"], U: ["upland", "màu"],
    dark: ["Months in a dark box are estimated salty.", "Tháng nằm trong ô đậm là tháng ước tính bị mặn."],
    conf: ["Low confidence.", "Độ tin cậy thấp."],
    foot: ["Salt is an estimate from public station reports, never measured by satellite. Money is for one year, from published figures (2019–2026) of seasons that made a profit; salt damage is mostly not subtracted. Most cost figures do not say if machine hire or labour is counted.",
      "Độ mặn là ước tính từ báo cáo trạm đo công khai, không đo bằng vệ tinh. Tiền tính cho một năm, theo số liệu đã công bố (2019–2026) của các vụ có lời; phần lớn chưa trừ thiệt hại do mặn. Đa số số liệu vốn không ghi rõ có tính tiền thuê máy, tiền công hay không."],
    nino: ["April–June salt assumes this season's El Niño.", "Mặn tháng 4–6 tính theo năm El Niño hiện nay."],
    qr: ["Scan for today's salt reading and the sources.", "Quét mã để xem độ mặn hôm nay và nguồn số liệu."],
  };
  const vi = () => Prefs.lang === "vi";
  const t = (k, ...x) => T[k][vi() ? 1 : 0].replace(/\{(\d)\}/g, (_, i) => x[i]);
  const L = (o) => (o == null ? "" : typeof o === "string" ? o : o[Prefs.lang] || o.vi || o.en || "");
  const EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mon = (m) => (vi() ? `tháng ${m + 1}` : EN[m]);
  const span = (a, b) => (a === b ? mon(a) : vi() ? `${mon(a)}–${b + 1}` : `${EN[a]}–${EN[b]}`);
  /* cells in window order -> "Apr–Jun, Oct" */
  const spans = (cells) => cells.reduce((g, c) => { const last = g[g.length - 1]; if (last && c.i === last[1].i + 1) last[1] = c; else g.push([c, c]); return g }, []).map(([a, b]) => span(a.m, b.m)).join(", ");

  /* cost and profit per ha of the crops sown or stocked inside the window; w from Season.windowOf. A season already in the field on the
     first day (ongoing) was paid for before, and a dropped one has no run at all. Profit takes the typical-year losses, as build.py does. */
  function money(card, w) {
    const calc = Cost.calc({ id: card.id, crop: card.crop, months: w.runs.filter((r) => !r.ongoing).map((r) => r.code) });
    const sum = (table) => calc.crops.reduce((total, x) => {
      if (total == null) return total;
      if (table[x.key] == null) return null;
      return total + table[x.key] * (1 - BUILDER.loss.filter((l) => l.key === x.key && l.view === "typical").reduce((a, l) => a + l.share, 0));
    }, 0);
    const r = (v) => (v == null ? null : Math.round(v * 10) / 10);
    return { codes: calc.crops.map((c) => c.code), cost: r(calc.cost), partial: calc.partial, profit: r(sum(BUILDER.median)), lo: r(sum(BUILDER.low)), hi: r(sum(BUILDER.high)) };
  }

  const place = (id) => SITES_JSON.sites.find((s) => s.id === id);
  const outlook = () => !!(DATA.outlook && DATA.outlook.elnino);

  function column(id, card, kicker, first) {
    const s = place(id).salinity;
    /* this dry season's El Niño reaches April–June 2027; every later month is a normal year */
    const nino = (m) => outlook() && m >= 3 && m <= 5;
    const unsafe = (m) => Dash.block(id, false, nino(m))(m);
    const w = Season.windowOf(card, null, FROM(), undefined, unsafe), sow = w.sow, lines = [];
    let shrimp = 0; while (shrimp < 12 && w.cells[shrimp].code === "S") shrimp++;
    if (shrimp) lines.push(`<p>${esc(t("shrimpUntil", mon(w.cells[shrimp - 1].m)))}</p>`);
    if (sow && sow.planned - w.a0 < 6) {
      const month = (k) => ((k % 12) + 12) % 12;
      if (sow.from == null) lines.push(`<p class="big">${esc(t("noSafe", L(card.plan && card.plan[sow.code] && card.plan[sow.code].name)))}</p>`);
      else {
        lines.push(`<p class="big">${esc(t("sow" + sow.k))} <b>${esc(span(month(sow.from), month(sow.to)))}</b></p>`);
        if (sow.why && sow.from > sow.planned) lines.push(`<p>${esc(t(sow.why === "salt" ? "whySalt" : "whyFlood", mon(month(sow.planned))))}</p>`);
        if (!s.inland && sow.k !== "S" && Dash.edge(id, month(sow.from), nino(month(sow.from)))) lines.push(`<p>${esc(t("edge"))}</p>`);
      }
    }
    const salty = w.cells.map((c) => unsafe(c.m) === "salt"), hit = w.cells.filter((c, i) => salty[i] && /^[RTU]/.test(c.code));
    const ppt = hit.map((c) => Math.round(Dash.salt(id, c.m, nino(c.m)))), lo = Math.min(...ppt), hi = Math.max(...ppt);
    const risk = s.level === "unknown" ? t("riskNone") : s.inland ? t("riskFresh") : hit.length ? t("risk", spans(hit), lo === hi ? lo : `${lo}–${hi}`) : t("clear");
    const strip = w.cells.map((c, i) => { const k = c.code[0];
      return `<div class="m${salty[i] ? " salt" : ""}"><i class="k-${k === "-" ? "rest" : k}">${k === "-" ? "–" : esc(t(k === "T" ? "R" : k))}</i><small>${vi() ? c.m + 1 : EN[c.m][0]}</small></div>` }).join("");
    const m = money(card, w);
    return `<section class="c${first ? " now" : ""}"><p class="k">${esc(kicker)}</p><h2>${esc(L(card.name))}</h2>
<div class="row"><p class="lab">${esc(t(sow && sow.planned - w.a0 >= 4 ? "next" : "sa"))}</p>${lines.join("")}</div>
<div class="row"><p class="lab">${esc(t("year"))}</p><div class="strip">${strip}</div></div>
<div class="row"><p class="lab">${esc(t("riskH"))}</p><p>${esc(risk)}</p></div>
<div class="row"><p class="lab">${esc(t("cost"))}</p><p class="num">${esc(Cost.money(m.cost))}</p>${m.partial ? `<p>${esc(t("partial"))}</p>` : ""}</div>
<div class="row"><p class="lab">${esc(t("profit"))}</p>${m.profit == null ? `<p>${esc(t("noFig"))}</p>` : `<p class="num">${esc(Cost.money(m.profit))}</p><p>${esc(t("pub", Cost.money(m.lo), Cost.money(m.hi)))}</p>`}</div>
<div class="row"><p class="lab">${esc(t("own"))}</p><p class="blank"></p></div></section>`;
  }

  const link = (hash) => location.origin + location.pathname + hash;
  function qr(id) {
    if (!window.qrcode) return "";
    try { const q = qrcode(0, "M"); q.addData(link("#s=" + id)); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }) } catch (e) { return "" }
  }
  const CSS = `*{box-sizing:border-box}body{margin:0;padding:16px;font:14px/1.35 system-ui,sans-serif;color:#1a1a1a;background:#fff}
h1{margin:0;font-size:22px}.sub{margin:2px 0 8px;color:#444}.top{border:2px solid #1a1a1a;border-radius:6px;padding:8px 10px;margin:0 0 10px}.top p{margin:2px 0}
.cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.c{border:1px solid #999;border-radius:6px;padding:8px}.c.now{border:2.5px solid #1a1a1a}
.k{margin:0;color:#444}h2{margin:2px 0 4px;font-size:16px}.row{border-top:1px solid #ccc;padding:5px 0}.row p{margin:0}.lab{color:#444}.big{font-size:16px}.num{font-size:20px;font-weight:700}
.strip{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:1px;margin-top:3px;text-align:center}.m i{display:block;height:40px;writing-mode:vertical-rl;width:100%;font-style:normal;font-size:11px;line-height:15px}
.k-R,.k-T{background:#dcefd0}.k-S{background:#f8d5c4}.k-U{background:#fbeab8}.k-rest{background:#eee}.m small{display:block;font-size:11px}.m.salt small{background:#1a1a1a;color:#fff;border-radius:2px}
.blank{height:22px;border-bottom:1.5px dotted #1a1a1a}.foot{display:flex;gap:10px;margin-top:10px;font-size:12px;color:#333}.foot p{margin:0 0 3px}.foot svg{width:84px;height:84px;flex:none}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.cols,.c,.foot{break-inside:avoid}
@media screen and (max-width:600px){.cols{grid-template-columns:1fr}body{padding:10px}}
@page{size:A4;margin:10mm}@media print{body{padding:0;zoom:.8}}`;   /* one page on an iPhone too, which ignores @page and prints Letter with wide margins */

  /* the whole page, for the preview and for printing */
  function page(id, cards) {
    const p = place(id), s = p.salinity, at = (m) => { const g = Math.round(Dash.salt(id, m, outlook())); return g > 0 ? t("about", g) : t("under4") };
    const salt = s.level === "unknown" ? t("noEst") : s.inland ? t("fresh") : t("est", at(3), at(4), s.station, Math.round(s.km)) + (s.borrowed || s.km > 25 ? " " + t("far") : "");
    const region = p.region || "mekong_delta";
    const official = (SITES_JSON.planting || []).some((x) => x.region === region && x.windows.some((q) => q.from <= "2027-07-31" && q.to >= "2027-04-01")) ? Ahead.planting(region, FROM()) : null;
    const made = new Date().toLocaleDateString(vi() ? "vi-VN" : "en-GB", vi() ? undefined : { day: "numeric", month: "long", year: "numeric" });   /* iOS writes the long Vietnamese date as "ngày 24 tháng 12", after "lập ngày" */
    const where = [L(p.name), L(p.former_name)].filter(Boolean).join(", ");   /* a commune's former_name is its province */
    const code = qr(id), estimated = !s.inland && s.level !== "unknown";
    return `<!doctype html><html lang="${Prefs.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t("h"))} · ${esc(L(p.name))}</title><style>${CSS}</style></head><body>
<h1>${esc(t("h"))}</h1><p class="sub">${esc(where)} · ${esc(t("made", made))}</p>
<div class="top"><p><b>${esc(t("water"))}</b> ${esc(salt)}${s.inland ? "" : " " + esc(t("measure"))}</p><p><b>${esc(t("offH"))}</b> ${esc(official ? L(official) : t("noOff"))}</p></div>
<div class="cols">${cards.map((c, i) => column(id, c, t(["now", "a", "b"][i]), !i)).join("")}</div>
<div class="foot">${code}<div><p>${esc(t("dark"))}</p><p><b>${esc(t("conf"))}</b> ${esc(t("foot"))}${outlook() && estimated ? " " + esc(t("nino")) : ""} ${esc(Money.note())}</p>${code ? `<p>${esc(t("qr"))}</p>` : ""}</div></div></body></html>`;
  }

  let cur = null;   /* { id, picks: [now, a, b], html } */
  const options = (id) => Dash.rank({ site: id, year: "typical" });
  /* open() and the selects never offer a rotation the app says cannot be done here (shrimp where the water is fresh) */
  function show() {
    const ranked = options(cur.id), cards = ranked.map((x) => x.c);
    /* opened from a link: the address follows the commune and choices on screen, so a reload shows the same sheet */
    if (/^#ht=/.test(location.hash)) history.replaceState(history.state, "", "#ht=" + [cur.id, ...cur.picks].join("~"));
    const pick = (i, k) => `<label><span>${esc(t(k))}</span><select data-htsel="${i}">${ranked.map(({ c, no }) => `<option value="${esc(c.id)}"${c.id === cur.picks[i] ? " selected" : ""}${no ? " disabled" : ""}>${esc(L(c.name))}</option>`).join("")}</select></label>`;
    cur.html = page(cur.id, cur.picks.map((id) => cards.find((c) => c.id === id)));
    Dash.sheet(`<h2>${esc(t("h"))}</h2><div class="ht-pick"><button type="button" class="btn" data-ht="commune">${esc(L(place(cur.id).name))} · ${esc(t("commune"))}</button>${pick(0, "now")}${pick(1, "a")}${pick(2, "b")}</div>
      <div class="dv-acts"><button type="button" class="btn gold" data-ht="link">${esc(t("link"))}</button><button type="button" class="btn" data-ht="print">${esc(t("print"))}</button></div><p class="sd-note" id="htMsg" role="status"></p>
      <iframe class="paper-frame" title="${esc(t("h"))}" srcdoc="${esc(cur.html)}"></iframe>`, true);
    const f = document.querySelector("#dvShBody .paper-frame");   /* as tall as the sheet inside, so only the panel scrolls */
    if (f) f.onload = () => { f.style.height = f.contentDocument.documentElement.scrollHeight + 2 + "px" };
  }
  /* id: a loaded commune (or old area). picks: rotation ids from a link; missing, unknown or not possible there are filled in: what is grown now
     is 2 rice crops where offered, the options are the best-ranked others. */
  function open(id, picks = []) {
    Dash.loadQR().then(() => {
      const ranked = options(id), ids = ranked.filter((x) => !x.no).map((x) => x.c.id);
      /* keep what still works here, then fill the gaps with rotations no other column shows */
      const keep = [0, 1, 2].map((i) => (ids.includes(picks[i]) ? picks[i] : null));
      keep.forEach((x, i) => { if (!x) keep[i] = [i ? null : "rice2", ...ids].find((y) => ids.includes(y) && !keep.includes(y)) });
      cur = { id, picks: keep };
      show();
    });
  }
  const choose = () => Picker.open((id) => open(id, cur ? cur.picks : []));
  /* from the menu: the commune of the field in use, else pick one */
  const start = (f) => { cur = f ? { picks: [f.cur || f.rot] } : null; if (f && Areas.isCommune(f.site) && place(f.site)) open(f.site, cur.picks); else choose() };   /* "grown now" is the field's own crops */
  const on = () => Season.real() < END;

  function print() {
    Prefs.count("print");
    const f = document.createElement("iframe"); f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.style.cssText = "position:fixed;width:0;height:0;border:0";
    f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000) };
    f.srcdoc = cur.html; document.body.appendChild(f);
  }
  /* a few lines a farmer can read in the chat itself, without opening the link */
  function summary() {
    const d = document.querySelector("#dvShBody .paper-frame")?.contentDocument; if (!d) return "";
    const txt = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
    return [`${t("h")} · ${L(place(cur.id).name)}`, txt(d.querySelector(".top p")), ...[...d.querySelectorAll("section.c")].map((c) => `${txt(c.querySelector(".k"))}: ${txt(c.querySelector("h2"))}. ${[...c.querySelectorAll(".big")].map(txt).join(" ")}`)].join("\n");
  }
  function send() {
    const text = summary(), url = link("#ht=" + [cur.id, ...cur.picks].join("~")), say = (s) => { const el = document.getElementById("htMsg"); if (el) el.textContent = s };
    Prefs.count("share");
    if (navigator.share) navigator.share({ title: t("h"), text, url }).catch(() => {});
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(`${text}\n${url}`).then(() => say(t("copied")), () => say(url));
    else say(url);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-ht]"); if (!b) return;
      if (b.dataset.ht === "print") print(); else if (b.dataset.ht === "link") send(); else choose();
    });
    document.addEventListener("change", (e) => {
      const el = e.target.closest && e.target.closest("[data-htsel]"); if (!el) return;
      cur.picks[+el.dataset.htsel] = el.value; show();
      const again = document.querySelector(`[data-htsel="${el.dataset.htsel}"]`); if (again) setTimeout(() => again.focus(), 20);
    });
  }
  return { money, open, start, on };
})();
