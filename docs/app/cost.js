/* cost.js: money for each rotation, for the dashboard (dash.js) and the officer's sheet (sheet.js).
   - Cost: published production costs per crop (COSTS, from src/costs.json; each figure has its source and quote).
     Per crop key the median of the figures is used, with the lowest and highest as a range.
   - Profit: the card's published profit range per ha per year (profit_range, from pipeline/profits.json via sites.json).
   Advice wording needs claude-pro2's check. */
const Cost = (() => {
  const lang = () => Prefs.lang;
  const L = (o) => (o == null ? "" : typeof o === "string" ? o : o[lang()] || o.en || "");
  const num = (n, d = 0) => (n == null || isNaN(n) ? "–" : n.toLocaleString(lang() === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }));
  const money = (m) => { /* m in million ₫ */
    if (m == null || isNaN(m)) return "–";
    const r = m >= 100 ? Math.round(m) : Math.round(m * 10) / 10;
    return lang() === "vi" ? `${num(r, 1)}\u00a0triệu\u00a0đồng` : Money.n(m, 1);
  };

  const T = { partial: { vi: "Thiếu số liệu chi phí cho một vụ, nên tổng vốn thấp hơn thực tế.", en: "One crop has no cost figure, so the total cost is too low." } };

  /* ---------- data ---------- */
  const figs = () => (typeof COSTS !== "undefined" && COSTS && Array.isArray(COSTS.figures) ? COSTS.figures : []);
  const med = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null };
  function costOf(key) {
    const fs = figs().filter((f) => f.key === key && typeof f.cost === "number" && f.use !== false);
    if (!fs.length) return null;
    const lo = Math.min(...fs.map((f) => (f.range ? f.range[0] : f.cost))), hi = Math.max(...fs.map((f) => (f.range ? f.range[1] : f.cost)));
    return { mid: med(fs.map((f) => f.cost)), lo, hi, n: fs.length, figs: fs };
  }
  const B = () => (typeof BUILDER !== "undefined" ? BUILDER : null);
  /* the crops of a rotation: one entry per crop code (R1, R2, R3, S, U) with its profit key and first month */
  function cropsOf(c) {
    const b = B(), rp = b && b.rot_profit && b.rot_profit[c.id];
    const map = Object.assign({}, rp ? rp.profit : {});
    if (map.U && c.crop) map.U = c.crop;                    /* upland variant chosen in the card */
    const out = [], seen = {};
    const ms = c.months || (rp && rp.months) || [];
    ms.forEach((m, i) => {
      if (m === "-" || seen[m]) return;
      const key = map[m] || map[m[0]]; if (!key) return;
      /* the first month of this crop's block, going back over a Dec→Jan wrap */
      let s = i; while (ms[(s + 11) % 12] === m && (s + 11) % 12 !== i) s = (s + 11) % 12;
      seen[m] = 1; out.push({ code: m, key, start: s, cost: costOf(key) });
    });
    return out;
  }

  function calc(c) {
    const crops = cropsOf(c), have = crops.filter((x) => x.cost);
    const cost = have.reduce((t, x) => t + x.cost.mid, 0), lo = have.reduce((t, x) => t + x.cost.lo, 0), hi = have.reduce((t, x) => t + x.cost.hi, 0);
    const pr = c.profit_range || null;
    return { crops, cost, lo, hi, partial: have.length < crops.length, profit: pr ? pr.mid : null, plo: pr ? pr.lo : null, phi: pr ? pr.hi : null };
  }

  return { calc, money, partial: () => L(T.partial) };
})();
