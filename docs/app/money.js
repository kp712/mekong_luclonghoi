/* money.js: how every amount of money is written. The data holds million ₫ per ha (and ₫ per kg); Vietnamese shows đồng,
   English shows US dollars at the dated rate in sites.json (fx, from pipeline/fetch_fx.py). Whole dollars, cents only for a price per kg.
   Without a rate (missing, or older than STALE_DAYS) English falls back to dong, so no dollar figure ever rests on an old rate.
   Sources tables keep the published dong; they do not come through here. */
const Money = (() => {
  const STALE_DAYS = 90, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fx = () => (typeof SITES_JSON !== "undefined" && SITES_JSON && SITES_JSON.fx) || null;
  const rate = (today = new Date()) => { const x = fx(); return x && x.usd_vnd > 0 && (today - new Date(x.date)) / 864e5 <= STALE_DAYS ? x.usd_vnd : 0 };
  const isVi = (vi) => (vi === undefined ? Prefs.lang === "vi" : vi);
  const grp = (n, vi) => Math.round(n).toLocaleString(vi ? "vi-VN" : "en-US");
  /* m: million ₫. Vietnamese: the number only (the caller writes "triệu đồng"), d decimals. English: "$3,656", or "9.5 M₫" with no rate. */
  const n = (m, d = 1, vi) => {
    if (isVi(vi)) return d ? (+m).toFixed(d).replace(".", ",") : grp(m, true);
    const r = rate();
    return r ? "$" + grp(m * 1e6 / r) : (+m).toFixed(d) + " M₫";
  };
  /* v: ₫ per kg, with its unit: "7.200 đồng/kg", "$0.28/kg" */
  const kg = (v, vi) => {
    if (isVi(vi)) return grp(v, true) + " đồng/kg";
    const r = rate();
    return r ? "$" + (v / r).toFixed(2) + "/kg" : grp(v) + " ₫/kg";
  };
  /* the rate behind the English dollars, for a source line; empty in Vietnamese or with no rate */
  const note = (vi) => {
    const r = rate(), x = fx();
    if (isVi(vi) || !r) return "";
    const [y, m, d] = x.date.split("-").map(Number);
    return `$1 = ₫${grp(r)} (${d} ${MON[m - 1]} ${y})`;
  };
  return { n, kg, note, rate };
})();
