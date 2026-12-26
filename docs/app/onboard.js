/* onboard.js: the guided tour. It never starts by itself: Settings > Guided tour replays it.
   Three cards: what to do first, the water check, the bottom buttons. */
const Onboard = (() => {
  const $ = (s) => document.querySelector(s);
  const lang = () => Prefs.lang;
  const L = (o) => o[lang()] || o.en;
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" };
  const first = (sels) => { for (const s of sels) { const el = $(s); if (vis(el)) return el } return null };
  const ICON = {
    hi: '<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4.3 14a1.6 1.6 0 0 1 2.6-1.8L7 12.5"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    drop: '<path d="M12 3.5c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.5Z"/>'
  };
  const STEPS = [
    { t: { vi: "Chào bà con!", en: "Welcome!" }, d: { vi: "Chọn xã, rồi cho biết ruộng đang có gì. Ứng dụng sẽ cho biết nước ở xã bạn, việc cần làm và 12 tháng tới.", en: "Pick your commune and say what is in your field. The app then shows your water, your jobs and your next 12 months." }, i: "hi" },
    { t: { vi: "Đo nước của bạn", en: "Check your own water" }, d: { vi: "Ở trang Nước, bạn có thể nhập số đo độ mặn hôm nay. Ứng dụng sẽ nói số đó có sạ lúa được không.", en: "On Water, type today's salt reading from your own water. The app tells you if rice can be sown with it." }, i: "drop" },
    { sel: ["#dvNav"], t: { vi: "Ba nút phía dưới", en: "The three buttons below" }, d: { vi: "Nước: nước ruộng và việc cần làm. Mùa vụ: lịch 12 tháng, so sánh cách trồng. Khác: ruộng, bản đồ, cài đặt.", en: "Water: your water and what to do. Season: your 12 months and other ways to grow. More: fields, the map, settings." }, i: "pin" }
  ];
  let list = [], i = 0, root = null, lastFocus = null;

  function build() {
    root = document.createElement("div"); root.id = "ob"; root.hidden = true;
    root.innerHTML = '<div class="ob-shade"></div><div class="ob-ring" hidden></div><div class="ob-card" role="dialog" aria-modal="true" aria-labelledby="obH" tabindex="-1"></div>';
    document.body.appendChild(root);
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.ob === "skip") end();
      else if (b.dataset.ob === "back") show(i - 1);
      else if (b.dataset.ob === "next") (i >= list.length - 1 ? end() : show(i + 1));
    });
    addEventListener("keydown", (e) => {
      if (root.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(); }
      else if (e.key === "Tab") { e.preventDefault(); const b = [...root.querySelectorAll(".ob-card button")], k = b.indexOf(document.activeElement); b[k < 0 ? (e.shiftKey ? b.length - 1 : 0) : (k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
      else if (e.key === "ArrowRight") show(Math.min(list.length - 1, i + 1));
      else if (e.key === "ArrowLeft") show(Math.max(0, i - 1));
    }, true);
    addEventListener("resize", () => { if (!root.hidden) place() });
  }
  function start(steps) {
    if (!root) build();
    list = steps.filter((s) => !s.sel || first(s.sel)); if (!list.length) return;
    i = 0; lastFocus = document.activeElement; root.hidden = false; show(0);
  }
  function show(n) {
    i = Math.max(0, Math.min(list.length - 1, n)); const s = list[i], card = root.querySelector(".ob-card");
    card.innerHTML = `<div class="ob-art" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON[s.i] || ""}</svg></div>
      <p class="ob-step">${L({ vi: "Hướng dẫn", en: "Guide" })} · ${i + 1}/${list.length}</p>
      <h2 id="obH">${L(s.t)}</h2><p>${L(s.d)}</p>
      <div class="ob-dots" aria-hidden="true">${list.map((_, j) => `<i class="${j === i ? "on" : ""}"></i>`).join("")}</div>
      <div class="ob-acts"><button type="button" class="ob-skip" data-ob="skip">${L({ vi: "Bỏ qua", en: "Skip" })}</button>
        ${i ? `<button type="button" class="ob-b" data-ob="back">${L({ vi: "Quay lại", en: "Back" })}</button>` : ""}
        <button type="button" class="ob-b ob-next" data-ob="next">${i >= list.length - 1 ? L({ vi: "Đã hiểu", en: "Got it" }) : L({ vi: "Tiếp", en: "Next" })}</button></div>`;
    place(); card.focus({ preventScroll: true });
  }
  function place() {
    const s = list[i], card = root.querySelector(".ob-card"), ring = root.querySelector(".ob-ring");
    const el = s.sel ? first(s.sel) : null;
    if (!el) { card.classList.remove("ob-top"); ring.hidden = true; root.classList.remove("has-ring"); card.style.left = `calc(50% - ${card.offsetWidth / 2}px)`; card.style.top = `calc(50% - ${card.offsetHeight / 2}px)`; return; }
    if (el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
    const r = el.getBoundingClientRect(), pad = 6;
    ring.hidden = false; root.classList.add("has-ring");
    Object.assign(ring.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
    const cw = card.offsetWidth, ch = card.offsetHeight, W = innerWidth, H = innerHeight;
    card.classList.toggle("ob-top", W <= 760 && r.top + r.height / 2 > H / 2);   /* phones: keep the card off the target */
    let x, y;
    if (r.right + 16 + cw < W) { x = r.right + 16; y = Math.min(Math.max(16, r.top), H - ch - 16); }          /* right of it */
    else if (r.left - 16 - cw > 0) { x = r.left - 16 - cw; y = Math.min(Math.max(16, r.top), H - ch - 16); }  /* left of it */
    else { x = Math.min(Math.max(16, r.left), W - cw - 16); y = r.bottom + 16 + ch < H ? r.bottom + 16 : Math.max(16, r.top - 16 - ch); }
    card.style.left = x + "px"; card.style.top = y + "px";
  }
  function end() {
    root.hidden = true; list = [];
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }) } catch (e) {}
  }
  const running = () => root && !root.hidden;

  /* Settings > Guided tour replays the tutorial */
  function watch() {
    addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest("#tourBtn, [data-tour]")) return;
      e.preventDefault(); e.stopPropagation();
      const g = $("#gearBtn"); if (g && g.getAttribute("aria-expanded") === "true") g.click();
      setTimeout(() => start(STEPS), 150);
    }, true);
  }
  if (document.readyState === "loading" || AppReady.waiting()) AppReady.on(watch); else watch();
  return { start: () => start(STEPS), running };
})();
