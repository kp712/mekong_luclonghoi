/* prefs.js: the one owner of the language and of saved settings (localStorage, keys "mre-..."), loaded before every other script.
   Prefs.lang ("vi" or "en"), Prefs.setLang(l) (saves it, sets <html lang>, tells the Prefs.onLang(f) subscribers, in the order they subscribed).
   Prefs.get / set / drop: a raw string; Prefs.getJson(k, fallback) / setJson(k, v): a JSON value. Storage that throws (private mode,
   blocked) never throws here: get gives null, getJson its fallback, set and drop do nothing; the language then lasts until reload.
   Prefs.count(name) sends an anonymous event when Prefs.countOn() (on unless the farmer switched it off in Settings), Prefs.countUrl is set
   and the page is not served from this machine (Prefs.local); else nothing.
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
  /* Anonymous counters: on by default (Ken, 27 Dec 2026), off once the farmer switches them off ("mre-count" = "0"). The service is Ken's GoatCounter
     site (27 Dec 2026): GET <url>/count?p=/<name>&e=true, no cookies, no ids. It has to be named in img-src, in the content policy of index.html. */
  const api = { get lang() { return lang }, setLang, onLang: (f) => subs.push(f), get, set, drop, getJson, setJson, countUrl: "https://kenpham.goatcounter.com" };
  api.local = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // test and dev visits are not farmers
  api.countOn = () => get("mre-count") !== "0";
  api.setCount = (on) => set("mre-count", on ? "1" : "0");
  api.count = (name) => { if (api.countUrl && !api.local && api.countOn()) try { new Image().src = api.countUrl + "/count?p=" + encodeURIComponent("/" + name) + "&e=true" } catch (e) {} };
  api.count("open");
  return api;
})();
if (typeof module !== "undefined") module.exports = Prefs;
