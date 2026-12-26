/* cells.js: reads data/salt_cells.json, the salt map's cell state per month and view (decided in pipeline/salt_cells.py, painted by saltmap.js).
   SaltCells.at(x, view, month, lat, lon) -> 0 a station reads within 25 km, 1 fresh rule, 2 estimate ring, 3 nothing, 4 model fill
   (3 outside the box); month is 0-based, view "typical" or "elnino". SaltCells.readers(x, view, month) -> names of the stations that
   colour that month (the ones saltmap.js blends the colour value from). test_build.py (test_salt_cells) runs this file in Node. */
const SaltCells = (() => {
  const grid = (x, view, m) => {  // one month's rows x cols states, decoded on first use
    const key = view + m, c = x._c || (x._c = {});
    if (c[key]) return c[key];
    const a = new Uint8Array(x.rows * x.cols);
    let k = 0;
    for (const row of x.states[view][m].split("|")) for (const t of row.split(";")) { const n = +t.slice(1); a.fill(+t[0], k, k + n); k += n; }
    return (c[key] = a);
  };
  const at = (x, view, m, la, lo) => {
    const i = Math.floor((la - x.s) / x.step), j = Math.floor((lo - x.w) / x.step);
    return i < 0 || j < 0 || i >= x.rows || j >= x.cols ? 3 : grid(x, view, m)[i * x.cols + j];
  };
  const readers = (x, view, m) => x.sets[x.readers[view][m]];
  return { at, readers };
})();
if (typeof module !== "undefined") module.exports = SaltCells;
