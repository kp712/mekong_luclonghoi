/* prefs.js: the one owner of the language and of saved settings (localStorage, keys "mre-..."), loaded before every other script.
   Prefs.lang ("vi" or "en"), Prefs.setLang(l) (saves it, sets <html lang>, tells the Prefs.onLang(f) subscribers, in the order they subscribed).
   Prefs.get / set / drop: a raw string; Prefs.getJson(k, fallback) / setJson(k, v): a JSON value. Storage that throws (private mode,
   blocked) never throws here: get gives null, getJson its fallback, set and drop do nothing; the language then lasts until reload.
   test_build.py (test_prefs) runs this file in Node with a fake localStorage. */
const Prefs = (() => {
  const safe = (f) => (...a) => { try { return f(...a) } catch (e) { return null } };
  const get = safe((k) => localStorage.getItem(k)), set = safe((k, v) => localStorage.setItem(k, v)), drop = safe((k) => localStorage.removeItem(k));
  const getJson = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const setJson = (k, v) => set(k, JSON.stringify(v));
  let lang = get("mre-lang") === "en" ? "en" : "vi";
  const subs = [];
  document.documentElement.lang = lang;
  const setLang = (l) => { lang = l === "en" ? "en" : "vi"; set("mre-lang", lang); document.documentElement.lang = lang; subs.forEach((f) => f(lang)); };
  return { get lang() { return lang }, setLang, onLang: (f) => subs.push(f), get, set, drop, getJson, setJson };
})();
if (typeof module !== "undefined") module.exports = Prefs;
