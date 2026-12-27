/* app.js: the dialogs and controls around the dashboard (dash.js): About, Sources, the field form, settings, toast,
   read aloud, and the per-công figures added next to per-ha ones. */
/* field first: the plan steps (3 and 4) need the farmer's own field */
Object.assign(STR.en, { needSizeMax: "That is too big for one field. Enter less than 1,000 ha (1 ha = 10 công).", needFieldB: "Enter my field", needSize: "Please write the size, for example 1,5 ha or 15 công", fieldReady: f => `Your field: ${f}` });
Object.assign(STR.vi, { needSizeMax: "Số này quá lớn cho một ruộng. Hãy nhập dưới 1.000 ha (1 ha = 10 công).", needFieldB: "Nhập ruộng của tôi", needSize: "Hãy nhập diện tích, ví dụ 1,5 ha hoặc 15 công", fieldReady: f => `Ruộng của bạn: ${f}` });
/* ---- Draft 3 text from later parts, copied verbatim (part 10, 11, 12, 15, 17, app fixes, draft 3, copy note) ---- */
Object.assign(STR.en, {
});
Object.assign(STR.vi, {
});
Object.assign(STR.en, {
cfTitle: "Is this your commune?", cfYes: "Yes, this is my commune. Continue", cfNo: "Exit, back to the map",
ppEye: "Your 12-month plan", ppScore: "Plan score", ppOf: "out of 100", ppGrade: "Grade",
ppGradeA: "Very good fit for this area and what matters to you.", ppGradeB: "Good fit. A few months could be better.", ppGradeC: "It works, with clear risks. Try a change.", ppGradeD: "Risky here. Try changing the plan.",
ppKeep: "Keep this plan", ppChange: "Change this plan", ppHint: "Change the months yourself, and the score updates as you go.",
ppRev: "See my plan's score, or change it", ppNoScore: "No score for this area yet.",
ppK: { income: "Income", salt: "Weather & salt", water: "Water", soil: "Soil", pests: "Pests" }, ppLeg: { R: "Rice", T: "Salt-tolerant rice", S: "Shrimp", U: "Upland crop", "-": "Rest" },
plGuideBtn: "How to use this page", gdOf: (a, b) => `Step ${a} of ${b}`, gdNext: "Next", gdBack: "Back", gdDone: "Got it", gdSkip: "Skip",
gd: [["Pick your commune", "Tap the commune where your field is. The label under each name shows how salty it gets."],
["Choose how to start", "Start from an empty year, or from one of our plans for this area, then change it."],
["Pick what to plant", "Tap a crop button: rice, salt-tolerant rice, shrimp, upland crop, or rest."],
["Fill in the months", "Tap a month to put that crop there. Gold marks months when salty water comes in."],
["See your score", "Your plan gets a score out of 100 and a grade, next to the best plan for this area."],
["Check the warnings", "Warnings name the risky months, for example rice in salty months."],
["Try a better idea", "Tap a suggestion to change your plan in one step. Undo puts it back."]]
});
Object.assign(STR.vi, {
cfTitle: "Đây có phải xã của bạn?", cfYes: "Đúng, đây là xã của tôi. Tiếp tục", cfNo: "Thoát, quay lại bản đồ",
ppEye: "Kế hoạch 12 tháng của bạn", ppScore: "Điểm kế hoạch", ppOf: "trên 100", ppGrade: "Hạng",
ppGradeA: "Rất hợp với xã này và điều bạn quan tâm.", ppGradeB: "Khá hợp. Vài tháng có thể tốt hơn.", ppGradeC: "Làm được, nhưng có rủi ro rõ. Hãy thử thay đổi.", ppGradeD: "Rủi ro ở đây. Hãy thử đổi kế hoạch.",
ppKeep: "Giữ kế hoạch này", ppChange: "Thay đổi kế hoạch này", ppHint: "Tự đổi các tháng, điểm sẽ cập nhật ngay.",
ppRev: "Xem điểm kế hoạch, hoặc thay đổi", ppNoScore: "Chưa có điểm cho xã này.",
ppK: { income: "Thu nhập", salt: "Thời tiết & mặn", water: "Nước", soil: "Đất", pests: "Sâu bệnh" }, ppLeg: { R: "Lúa", T: "Lúa chịu mặn", S: "Tôm", U: "Cây màu", "-": "Nghỉ" },
plGuideBtn: "Cách dùng trang này", gdOf: (a, b) => `Bước ${a} / ${b}`, gdNext: "Tiếp", gdBack: "Quay lại", gdDone: "Đã hiểu", gdSkip: "Bỏ qua",
gd: [["Chọn xã", "Bấm vào xã có ruộng của bạn. Nhãn dưới mỗi tên cho biết mức mặn."],
["Chọn cách bắt đầu", "Bắt đầu từ một năm trống, hoặc từ một kế hoạch của chúng tôi cho xã này, rồi sửa lại."],
["Chọn cây trồng", "Bấm một nút: lúa, lúa chịu mặn, tôm, cây màu, hoặc nghỉ."],
["Điền các tháng", "Bấm vào một tháng để đặt cây đó vào. Màu vàng là tháng nước mặn vào."],
["Xem điểm", "Kế hoạch của bạn có điểm trên 100 và một hạng, bên cạnh kế hoạch tốt nhất cho xã này."],
["Xem cảnh báo", "Cảnh báo chỉ ra các tháng rủi ro, ví dụ trồng lúa trong tháng mặn."],
["Thử ý tốt hơn", "Bấm một gợi ý để đổi kế hoạch một bước. Nút Hoàn tác sẽ trả lại."]]
});
Object.assign(STR.en, {
st12: "Start", st12s: "Pick your commune on the map", st12w: "3 short steps: your commune, what matters to you, your plan",
nx1: a => `OK, ${a} is my commune. Next`, nx1wait: "Tap your commune on the map above first",
nx3: "OK, show my best plans", nx4: n => `See the plan: ${n}`, nx4s: "See the top-scoring plan", nx5top: "Done. Back to the top", nx5lab: "Edit in Plan Lab",
nxL1: "OK, next: how to start", nxL2: "OK, next: fill in the months", nxL3: "OK, see my score"
});
Object.assign(STR.vi, {
st12: "Bắt đầu", st12s: "Chọn xã của bạn trên bản đồ", st12w: "3 bước ngắn: xã của bạn, điều bạn quan tâm, kế hoạch",
nx1: a => `Đồng ý, ${a} là xã của tôi. Tiếp`, nx1wait: "Hãy bấm vào xã của bạn trên bản đồ trước",
nx3: "Đồng ý, xem phương án hợp nhất", nx4: n => `Xem kế hoạch: ${n}`, nx4s: "Xem kế hoạch điểm cao nhất", nx5top: "Xong. Về đầu trang", nx5lab: "Sửa trong Tự xếp lịch",
nxL1: "Đồng ý, tiếp: cách bắt đầu", nxL2: "Đồng ý, tiếp: điền các tháng", nxL3: "Đồng ý, xem điểm"
});
Object.assign(STR.en, {
q15: "Quick choice", q15d: "Tap one, or set each one below.", 
});
Object.assign(STR.vi, {
q15: "Chọn nhanh", q15d: "Chạm một nút, hoặc chỉnh từng mục bên dưới.", 
});
Object.assign(STR.en, { });
Object.assign(STR.vi, { });
Object.assign(STR.en, { fit4: "Very good", fit3: "Good", fit2: "Fair", fit1: "Poor", ppWA: "Very good fit", ppWB: "Good fit", ppWC: "Fair fit", ppWD: "Risky here" });
Object.assign(STR.vi, { fit4: "Rất hợp", fit3: "Hợp", fit2: "Tạm được", fit1: "Kém", ppWA: "Rất hợp", ppWB: "Hợp", ppWC: "Tạm được", ppWD: "Rủi ro ở đây" });
Object.assign(STR.en, { more15: n => `Show ${n} more option${n > 1 ? "s" : ""}`, less15: "Show fewer options" });
Object.assign(STR.vi, { more15: n => `Xem thêm ${n} cách trồng`, less15: "Ẩn bớt cách trồng" });
Object.assign(STR.en, { sunL: "Sunlight: stronger contrast", ic15: { R: "Rice", T: "Rice", S: "Shrimp", U: "Upland crop", "-": "Rest" }, ic15salt: "Salt", monthH: "Month (outlined: now)" });
Object.assign(STR.vi, { sunL: "Nắng: tăng độ tương phản", ic15: { R: "Lúa", T: "Lúa", S: "Tôm", U: "Cây màu", "-": "Nghỉ" }, ic15salt: "Mặn", monthH: "Tháng (ô viền: tháng này)" });
Object.assign(STR.en, {
step1hintTap: "Tap your commune on the map, or use the button below.",
planAuto: "Choose this plan", s4Temp: "Estimate", srcFind: "Filter sources (name, year, place)", srcG: ["Data and methods", "Studies and papers", "Government and news"], dlgDetails: "Details", skipTo: "Skip to content", alArea: "Area", alYear: "Year", alRot: "Rotations", alPlan12: "12-month plan", alPlanView: "Plan view", alLab: "Plan Lab", alClose: "Close", docTitle: "Mekong Rotation Explorer", poLow: "Confidence is low. Read the risks before you start.", bestLow: "Best match, low confidence",
curDefault: "Guessed from satellite. Tap to change",
wDefault: "Starting point: all five count the same. Tap a goal or change a level to set your own.",
congNote: "1 công = 1,000 m² = 1/10 ha. Figures per công are the per-ha figures divided by 10."
});
Object.assign(STR.vi, {
step1hintTap: "Chạm vào xã của bạn trên bản đồ, hoặc bấm nút bên dưới.",
planAuto: "Chọn cách trồng này", s4Temp: "Tạm tính", srcFind: "Lọc nguồn (tên, năm, nơi)", srcG: ["Dữ liệu và phương pháp", "Nghiên cứu và bài báo khoa học", "Cơ quan nhà nước và báo chí"], dlgDetails: "Chi tiết", skipTo: "Chuyển đến nội dung", alArea: "Xã", alYear: "Năm", alRot: "Cách trồng", alPlan12: "Kế hoạch 12 tháng", alPlanView: "Cách xem kế hoạch", alLab: "Tự xếp lịch", alClose: "Đóng", docTitle: "Mekong Rotation Explorer: chọn luân canh lúa", poLow: "Độ tin cậy thấp. Đọc kỹ rủi ro trước khi làm.", bestLow: "Hợp nhất, nhưng độ tin cậy thấp",
curDefault: "Tạm đoán theo ảnh vệ tinh. Chạm để đổi",
wDefault: "Đang để sẵn: năm mục quan trọng như nhau. Chạm một mục tiêu hoặc đổi mức để chọn theo ý bà con.",
congNote: "1 công = 1.000 m² = 1/10 ha. Số cho mỗi công là số mỗi ha chia 10."
});
Object.assign(STR.en, {
whKey3: "Thin line: least to most rain this month has had in any year (CHIRPS, every year since Dec 2000)",
whKeyEl3: "Thin line: least to most rain this month has had in the El Niño years (CHIRPS)",
whA3: (a, b) => `from ${a} to ${b} mm depending on the year`,
greenTyp3: "(typical year)",
scale3: "Rain is CHIRPS v3.0 (about 5 km, satellite and rain-gauge estimate). Heat days are ERA5-Land (about 10 km) and crop water need is ERA5 (about 25 km), so neighbouring areas can show the same values. Greenness is NASA MODIS (250 m, for each area).",
scale3s: "Crop water need comes from a coarse NASA grid (about 50 km), so nearby areas show the same value.",
ex3Btn: "Try an example commune",
ex3Ban: n => `Showing ${n} as an example. Pick your own commune on the map.`,
ex3Back: "Back to the map",
lab3: "Arrange your own calendar and see its score"
});
Object.assign(STR.vi, {
whKey3: "Vạch mảnh: tháng đó mưa ít nhất và nhiều nhất trong mọi năm từ tháng 12/2000 (CHIRPS)",
whKeyEl3: "Vạch mảnh: tháng đó mưa ít nhất và nhiều nhất trong các năm El Niño (CHIRPS)",
whA3: (a, b) => `tùy năm từ ${a} đến ${b} mm`,
greenTyp3: "(năm điển hình)",
scale3: "Mưa lấy từ CHIRPS v3.0 (ô khoảng 5 km, ước tính từ vệ tinh và trạm đo mưa). Số ngày nắng nóng lấy từ ERA5-Land (ô khoảng 10 km) và nhu cầu nước của cây từ ERA5 (ô khoảng 25 km), nên các xã gần nhau có thể có số giống nhau. Độ xanh của ruộng lấy từ NASA MODIS (250 m, riêng từng xã).",
scale3s: "Nhu cầu nước của cây tính theo ô lớn của NASA (khoảng 50 km), nên các xã gần nhau có số giống nhau.",
ex3Btn: "Xem thử một xã",
ex3Ban: n => `Đang xem ví dụ ${n}. Chọn xã của bạn trên bản đồ.`,
ex3Back: "Về bản đồ",
lab3: "Tự xếp lịch của bạn và xem điểm"
});
Object.assign(STR.en, { cntL: "Count my visits anonymously", cntH: "Helps us see if the app is used. No name, no phone number, not your commune. The counting service notes your country and kind of phone. On unless you switch it off." });
Object.assign(STR.vi, { cntL: "Đếm lượt dùng ẩn danh", cntH: "Giúp nhóm biết ứng dụng có được dùng không. Không ghi tên, số điện thoại hay xã của bạn. Dịch vụ đếm có ghi tên nước và loại điện thoại. Mặc định bật, bạn tắt thì không đếm." });
Object.assign(STR.en, { copy4: "© 2026 Mekong Rotation Explorer team · Free to use and share: code MIT, content CC BY 4.0 (calculated data CC BY-SA 4.0). Questions: github.com/kp712/mekong_luclonghoi/issues" });
Object.assign(STR.vi, { copy4: "© 2026 Nhóm Mekong Rotation Explorer · Được dùng và chia sẻ tự do: mã nguồn MIT, nội dung CC BY 4.0 (số liệu tính toán CC BY-SA 4.0). Hỏi đáp: github.com/kp712/mekong_luclonghoi/issues" });
/* ================= the app (Draft 3 logic, new DOM targets) ================= */
(() => {
"use strict";
const root = document.documentElement;
/* a missing shell element gives a detached dummy, so nothing throws while the shell is partial */
const $ = s => document.querySelector(s) || document.createElement("div");
const $$ = s => [...document.querySelectorAll(s)];
const has = s => !!document.querySelector(s);
const load = Prefs.get, save = Prefs.set, drop = Prefs.drop;

let lang = Prefs.lang;
/* the farmer's fields: the shared list in load.js (Farm), without the dashboard's demo field */
const fields = () => Farm.st.fields.filter(f => !f.demo && DATA.sites.some(s => s.id === f.site));
let editId = null;

const t = k => STR[lang][k];
const pick = o => o[lang];
const num = x => lang === "vi" ? String(x).replace(".", ",") : String(x);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const calm = () => still || document.body.classList.contains("calm");
const V = s => DATA.outlook && DATA.outlook.elnino ? s.el : s;   /* the year the dashboard shows: El Niño when NOAA's outlook says so */
const shortName = s => { const m = lang === "vi" ? s.name.vi.match(/Khu vực (.+?) cũ/) : s.name.en.match(/Former (.+?) area/); return m ? m[1] : pick(s.name) };
/* "–" where the reports show no 4‰ months; "none reported" past the farthest salt (no station); "no data" where nothing speaks for the place */
const siteById = id => DATA.sites.find(s => s.id === id);

/* line icons (the illustrated Draft 3 sprites are dropped) */
const IC = {
rice: '<path d="M12 21V8"/><path d="M12 8c-2.4-.6-3.6-2.4-3.6-5 2.4.6 3.6 2.4 3.6 5Z"/><path d="M12 8c2.4-.6 3.6-2.4 3.6-5-2.4.6-3.6 2.4-3.6 5Z"/><path d="M12 14c-2.4-.6-3.6-2.4-3.6-5"/><path d="M12 14c2.4-.6 3.6-2.4 3.6-5"/>',
shrimp: '<path d="M4 16c.8-6 5.6-10 11.5-9.2 3.2.4 4 3.4 2 5.2-1.8 1.7-4.6 1-5.8 3.2L9 20"/><path d="M4 16l3 1"/><circle cx="16" cy="9.5" r=".6"/>',
upland: '<path d="M12 21v-8"/><path d="M12 13c-4.2 0-6.2-3-6.2-7 4.2 0 6.2 3 6.2 7Z"/><path d="M12 15c0-4 2-6 6-6 0 4-2 6-6 6Z"/>',
fallow: '<path d="M3 18h18"/><path d="M5.5 14h13"/><path d="M8 10h8"/>',
trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><path d="M6 14h12v7H6z"/>',
share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
listen: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
plus: '<path d="M12 5v14M5 12h14"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M5 12l5 5L20 7"/>',
tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
drop: '<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
sat: '<path d="M4 10l3-3 4 4-3 3zM13 19l3-3-4-4-3 3zM10 10l4 4M15 5a4 4 0 0 1 4 4M14 2a7 7 0 0 1 8 8"/>',
star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
guide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.6a2.6 2.6 0 0 1 5 .6c0 1.6-2.5 2.1-2.5 3.7"/><path d="M12 17.2v.1"/>',
alert: '<path d="M12 4 3 20h18z"/><path d="M12 10v5M12 18v.01"/>', salt: '<path d="M12 3l3 3-3 3-3-3zM6 10l3 3-3 3-3-3zM18 10l3 3-3 3-3-3z"/>', pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'
};
const ico = (n, s = 16) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${IC[n] || ""}</svg>`;
const nasaBadges = () => `<div class="nasa8" role="list" aria-label="${esc(t("nasaL"))}">
<span role="listitem" class="nb sat">${ico("sat", 12)}<b>CHIRPS</b> ${t("nbRain")}</span>
<span role="listitem" class="nb sat">${ico("sat", 12)}<b>ERA5</b> ${t("nbEt")}</span>
<span role="listitem" class="nb sat">${ico("sat", 12)}<b>NASA MODIS</b> ${t("nbNdvi")}</span>
<span role="listitem" class="nb est">${ico("salt", 12)}${t("nbSalt")}</span></div>`;

/* ---------- Draft 3 text kept outside STR (nature parts 2, 4, 5), verbatim ---------- */
const TT = {
en: { size: "Text size",
settings: "Settings", lang: "Language", text: "Text size", motion: "Motion", guide: "Guided tour", anim: "Animated", lite: "Lite", theme: "Colours", thLight: "Light", thDark: "Dark", thAuto: "Auto" },
vi: { size: "Cỡ chữ",
settings: "Cài đặt", lang: "Ngôn ngữ", text: "Cỡ chữ", motion: "Chuyển động", theme: "Màu nền", thLight: "Sáng", thDark: "Tối", thAuto: "Tự động", guide: "Hướng dẫn từng bước", anim: "Sinh động", lite: "Nhẹ" }
};
const tt = k => TT[lang][k];

/* ---------- part 15: plain words, merged into STR once ---------- */
const SIMPLE = {
en: {
wRain: (a, b) => a === b ? "All of its rice grows in the rainy months, so rain does most of the watering." : a * 2 >= b ? "Most of its rice grows in the rainy months." : "Most of its rice grows in the dry months, so it needs canal water.",
wWater: (mm, p) => p ? "It uses less canal water than three rice crops a year." : "It needs about as much canal water as rice usually does.",
wCrops: n => (n = parseFloat(String(n).replace(",", "."))) >= 2.5 ? "Fields here usually grow three crops a year." : n >= 1.5 ? "Fields here usually grow two crops a year." : "Fields here usually grow one crop a year.",
crops: n => (n = parseFloat(String(n).replace(",", "."))) >= 2.5 ? "Fields here usually grow three crops a year." : n >= 1.5 ? "Fields here usually grow two crops a year." : "Fields here usually grow one crop a year.",
recSalt: n => `Salty water often comes here in the dry season. If salt has hurt your crops before, raise "Lower weather & salt risk".`
},
vi: {
wRain: (a, b) => a === b ? "Toàn bộ vụ lúa nằm trong các tháng mưa, nên nước mưa tưới gần hết." : a * 2 >= b ? "Phần lớn vụ lúa nằm trong các tháng mưa." : "Phần lớn vụ lúa nằm trong các tháng khô, nên cần nước kênh.",
wWater: (mm, p) => p ? "Dùng ít nước kênh hơn ba vụ lúa mỗi năm." : "Cần lượng nước kênh tương đương trồng lúa.",
wCrops: n => (n = parseFloat(String(n).replace(",", "."))) >= 2.5 ? "Ruộng ở đây thường làm ba vụ mỗi năm." : n >= 1.5 ? "Ruộng ở đây thường làm hai vụ mỗi năm." : "Ruộng ở đây thường làm một vụ mỗi năm.",
crops: n => (n = parseFloat(String(n).replace(",", "."))) >= 2.5 ? "Ruộng ở đây thường làm ba vụ mỗi năm." : n >= 1.5 ? "Ruộng ở đây thường làm hai vụ mỗi năm." : "Ruộng ở đây thường làm một vụ mỗi năm.",
recSalt: n => `Nước mặn thường vào đây trong mùa khô. Nếu mặn từng làm hại cây trồng, hãy tăng mục "Giảm rủi ro thời tiết & mặn".`
}
};
["en", "vi"].forEach(l => Object.assign(STR[l], SIMPLE[l]));

/* ---------- part 18: Simple view key steps, short (verbatim) ---------- */

/* ---------- about this app ---------- */
const ABOUT = {
en: [["What it is", "A phone-first tool for Mekong Delta rice farmers and extension officers. It shows how salty the water usually is in each commune, compares the farmer's current rotation with local alternatives (rice–shrimp, rice with a dry-season upland crop, salt-tolerant rice with a rest), ranks them by what the farmer cares about, and turns the chosen one into a 12-month plan. English and Vietnamese."],
["Data in the app", "Rain: CHIRPS v3.0 monthly (Climate Hazards Center, UC Santa Barbara; satellite and rain-gauge estimate, ~5 km; averages run from Dec 2000 to the latest whole Dec–Nov season). NASA GPM IMERG is used only to cross-check it. Water demand (ET₀): FAO-56 reference evapotranspiration computed by Open-Meteo from ERA5 (Copernicus / ECMWF). Field greenness and crops per year: NASA MODIS NDVI (MOD13Q1, 250 m) through NASA AppEEARS. Heat days: ERA5-Land daily maximum. The 7-day strip in the month panel reads Open-Meteo's forecast API (past 7 days) live."],
["Other data", "El Niño seasons and forecast: NOAA's Relative Oceanic Niño Index (RONI) and CPC outlook. Topsoil: SoilGrids 2.0 (ISRIC, not NASA). Salt: an estimate from provincial river-station records and public reports. Satellites cannot measure salt in rice fields. Seasonal rain outlook for each commune: ECMWF SEAS5 seasonal forecast via Open-Meteo, not bias-corrected. Salt forecast: the 10-day KTTV bulletin (National Center for Hydro-Meteorological Forecasting). Official planting windows: Cục Trồng trọt và Bảo vệ thực vật (Ministry of Agriculture and Environment). Rice price: FAO FPMA, republishing the Vietnam Food Association (VFA) weekly prices."],
["How the scores work", "Each option gets water, income, soil, pests and weather & salt scores from 1.0 to 5.0, computed at each area from the data above and published profit figures. Pests: rice pest pressure follows ERA5 mean temperature (brown planthopper, Horgan et al. 2020), upland crop months count in full, shrimp months rise with hot days, and rest months and other crops break the rice pest cycle. The sliders set the weights; the match is the weighted average. Full formulas are in the project README under \"How the scores are set\"."],
["Limits", "The data describe the area, not one field. The averages (rain, heat, salt) are the past, not a forecast; the season-ahead lines (KTTV salt forecast, SEAS5 rain outlook, official planting windows) are forecasts and official guidance, labelled as such. The plan is a starting point to talk over with a local agricultural extension officer."]],
vi: [["Dự án là gì", "Công cụ ưu tiên điện thoại cho nông dân trồng lúa và cán bộ khuyến nông Đồng bằng sông Cửu Long. Công cụ cho biết nước ở mỗi xã thường mặn thế nào, so sánh cách trồng hiện tại với các lựa chọn tại chỗ (lúa – tôm, lúa luân canh với cây màu mùa khô, lúa chịu mặn có thời gian nghỉ), xếp hạng theo điều nông dân quan tâm và biến lựa chọn thành kế hoạch 12 tháng. Có tiếng Anh và tiếng Việt."],
["Dữ liệu trong ứng dụng", "Mưa: CHIRPS v3.0 theo tháng (Climate Hazards Center, Đại học California Santa Barbara; ước tính từ vệ tinh và trạm đo mưa, ~5 km; trung bình tính từ tháng 12/2000 đến mùa tháng 12–11 trọn vẹn gần nhất). NASA GPM IMERG chỉ dùng để đối chiếu. Nhu cầu nước (ET₀): phương pháp FAO-56 do Open-Meteo tính từ ERA5 (Copernicus / ECMWF). Độ xanh của ruộng và số vụ mỗi năm: NASA MODIS NDVI (MOD13Q1, 250 m) qua NASA AppEEARS. Số ngày nắng nóng: ERA5-Land. Dải 7 ngày trong phần từng tháng đọc trực tiếp API dự báo của Open-Meteo (7 ngày vừa qua)."],
["Dữ liệu khác", "Các mùa El Niño và dự báo: chỉ số Niño đại dương tương đối (RONI) và bản tin CPC của NOAA. Đất mặt: SoilGrids 2.0 (ISRIC, không phải NASA). Độ mặn: ước tính từ số liệu trạm đo trên sông của tỉnh và báo cáo công khai. Vệ tinh không đo được độ mặn trong ruộng lúa. Dự báo mưa theo mùa cho mỗi xã: dự báo mùa ECMWF SEAS5 qua Open-Meteo, chưa hiệu chỉnh sai lệch. Dự báo mặn: bản tin dự báo 10 ngày của KTTV (Trung tâm Dự báo khí tượng thủy văn quốc gia). Lịch thời vụ chính thức: Cục Trồng trọt và Bảo vệ thực vật (Bộ Nông nghiệp và Môi trường). Giá gạo: FAO FPMA, đăng lại giá hằng tuần của Hiệp hội Lương thực Việt Nam (VFA)."],
["Cách tính điểm", "Mỗi lựa chọn có điểm nước, thu nhập, đất, sâu bệnh và thời tiết & mặn từ 1,0 đến 5,0, tính cho từng xã từ dữ liệu trên và số liệu lợi nhuận đã công bố. Sâu bệnh: áp lực sâu hại lúa theo nhiệt độ trung bình của ERA5 (rầy nâu, Horgan và cộng sự 2020), tháng trồng màu tính đủ, tháng nuôi tôm tăng theo số ngày nắng nóng, còn tháng nghỉ và cây trồng khác cắt vòng đời sâu hại lúa. Thanh trượt đặt trọng số; mức hợp là trung bình có trọng số. Công thức đầy đủ có trong README của dự án, mục \"How the scores are set\"."],
["Giới hạn", "Dữ liệu mô tả cả xã, không phải một thửa ruộng. Các số trung bình (mưa, nắng nóng, mặn) là quá khứ, không phải dự báo; các dòng cho mùa sắp tới (dự báo mặn KTTV, dự báo mưa SEAS5, lịch thời vụ chính thức) là dự báo và hướng dẫn chính thức, có ghi rõ nguồn. Kế hoạch là điểm khởi đầu để trao đổi với cán bộ khuyến nông địa phương."]]
};

/* ---------- small DOM helpers for the shell ---------- */
/* give a shell button a label span with data-t, unless the shell already wrote one */
const fillT = (scope = document) => { scope.querySelectorAll("[data-t]").forEach(el => { const v = t(el.dataset.t); if (typeof v === "string") el.textContent = v });
scope.querySelectorAll("[data-al]").forEach(el => { const v = t(el.dataset.al); if (typeof v === "string") el.setAttribute("aria-label", v) }) };   /* dialog names follow the page language */

/* the pieces Draft 3 built on top of its base markup (parts 8, 11, 12, 15, app fixes, draft 3) */

/* ---------- the area's year (Draft 3 renderYear) ---------- */

/* ---------- step 1: the area panel (year, modes, outlook, fresh/salt strip, fit, months, confirm) ---------- */
/* lists offer the farmer's communes (and the chosen place), grouped by province; any other commune comes through the picker */
const listed = also => { const m = Areas.mine(); const s = also && DATA.sites.find(x => x.id === also); if (s && !m.includes(s)) m.push(s); return m.sort((a, b) => pick(a.former_name).localeCompare(pick(b.former_name), "vi")) };
const newFormer = (s, i, list) => !i || list[i - 1].former !== s.former;
const areaOptions = sel => { const l = listed(sel); return (l.length ? "" : `<option value="">${esc(t("step1"))}</option>`) + l.map((s, i) => (newFormer(s, i, l) ? (i ? "</optgroup>" : "") + `<optgroup label="${esc(pick(s.former_name))}">` : "") + `<option value="${s.id}"${s.id === sel ? " selected" : ""}>${esc(pick(s.name))}</option>`).join("") + (l.length ? "</optgroup>" : "") + `<option value="__pick">＋ ${esc(t("pickOther"))}</option>` };

/* ---------- month by month (Draft 3 renderSeason + weather + scale note) ---------- */
const CUR = { rice3: ["rice3"], rice2: ["rice2"], rice_shrimp: ["riceShrimp"], rice_upland: ["riceUpland"] };
/* ---- What you grow, one box per season (rice, shrimp, other crop, rest). The app's plans are whole-year
   rotations, so the boxes are matched to the nearest one (curFrom) and that match is said in words. ---- */
Object.assign(STR.en, {
  riceUpland: "Rice + other crop", seasH: "What do you grow? Tap one for each season",
  seasons: [["Winter–spring", "Nov–Feb"], ["Summer–autumn", "Apr–Jul"], ["Autumn–winter / rainy", "Aug–Oct"]],
  sCrop: { R: "Rice", S: "Shrimp", U: "Other crop", "-": "Nothing / rest" }, sCropS: { R: "Rice", S: "Shrimp", U: "Other", "-": "Rest" },
  sMatch: (n) => `The closest plan in this app: ${n}.`, sMatchOne: "Only one rice crop: the app compares it with 2 rice crops, the closest plan it has.",
  sGuess: "Filled in from satellite. Change any box that is wrong.",
  wfH: "Your workforce", wfSub: "Choose people and machines separately.",
  wfPL: "People who work the field", wfP: ["Few", "Enough", "Many"],
  wfML: "Machines (tractor, harvester, pump)", wfM: ["None", "Can hire", "Own machines"],
  wfFewMach: "Few people but machines: rice can be done by machine; melon and chilli still need picking by hand.",
  wfPen: (p) => p > 0 ? `Other crops (melon, maize, chilli) need much hand work, so their scores drop by ${p.toFixed(1)} point (team estimate).` : "Enough hands for other crops: no score is taken off.",
  fSeasons: "What you grow in each season", foldPrio: "Change what matters to you", fOther: "The other two seasons (optional)", fYear: x => `Your whole year: ${x}.`, fSaved: "Field saved.", fPlanNow: "The plan is now:", fWk: "Weeks until harvest (optional)", fWkNo: "Not sure", fWkU: "weeks", fNowS: "What are you growing now?", setT: "Settings", mapRegion: "Map of the Mekong Delta coast", langG: "Language", fcH: "Checking what you entered:", poEye: "Your plan is:", s4H: "Your season path", s4Need: "What to get ready",
  s4Rest: "Rest the field", s4Wait: "Wait for the next season (too late to sow)", s4WaitSalt: "Wait for fresher water before sowing", s4WaitFlood: "Wait for the flood to pass", s4Late: "sown late, short variety", s4Salt: "Salty water", s4SaltS: "Salt", sCropL: { R: "Rice", S: "Shrimp" }, s4Cost: "Money to put in", s4Profit: "Profit", s4Year: (h) => h ? `for ${h} ha, a year` : "for 1 ha, a year", s4Est: "Estimate from published figures.", s4Full: "Money is for a full year of the plan; your first year has fewer crops.", poFit: "Fit with your priorities:", poWhy: "Why:", poOther: "Choose another option", poScore: "See the plan score", szHow: ["Each row is one crop season of the year.", "In each row, tap what you grow then.", "Nothing grown that season? Tap “Nothing / rest”."], szQuick: "Quick pick:", szYear: "Your year:", szEx: [["3 rice crops", ["R","R","R"]], ["2 rice crops", ["R","R","-"]], ["1 rice crop", ["R","-","-"]], ["Shrimp, then rice", ["S","S","R"]], ["Rice + other crop", ["R","U","R"]]], 
});
Object.assign(STR.vi, {
  riceUpland: "Lúa + cây màu", seasH: "Bạn đang trồng gì? Chạm chọn cho từng vụ",
  seasons: [["Vụ Đông Xuân", "T11–T2"], ["Vụ Hè Thu", "T4–T7"], ["Vụ Thu Đông / mùa mưa", "T8–T10"]],
  sCrop: { R: "Lúa", S: "Tôm", U: "Cây màu", "-": "Bỏ trống / nghỉ" }, sCropS: { R: "Lúa", S: "Tôm", U: "Màu", "-": "Nghỉ" },
  sMatch: (n) => `Phương án gần nhất trong ứng dụng: ${n}.`, sMatchOne: "Chỉ 1 vụ lúa: ứng dụng so với 2 vụ lúa, phương án gần nhất hiện có.",
  sGuess: "Đã điền sẵn theo ảnh vệ tinh. Ô nào sai thì chạm để đổi.",
  wfH: "Sức làm của nhà bạn", wfSub: "Chọn riêng số người và máy móc.",
  wfPL: "Người làm ruộng", wfP: ["Ít người", "Đủ người", "Nhiều người"],
  wfML: "Máy móc (máy cày, máy gặt, máy bơm)", wfM: ["Không có", "Thuê được", "Có máy"],
  wfFewMach: "Ít người nhưng có máy: lúa làm bằng máy được; dưa, ớt vẫn phải hái tay.",
  wfPen: (p) => p > 0 ? `Cây màu (dưa, bắp, ớt) cần nhiều công tay, nên điểm cây màu bị trừ ${p.toFixed(1).replace(".", ",")} điểm (ước tính của nhóm).` : "Đủ sức làm cây màu: không trừ điểm.",
  fSeasons: "Trồng gì trong từng vụ", foldPrio: "Đổi điều bạn coi trọng", fSaved: "Đã lưu ruộng.", fPlanNow: "Cách trồng giờ là:", fWk: "Còn mấy tuần thu hoạch (tùy chọn)", fWkNo: "Chưa biết", fWkU: "tuần", fOther: "Hai vụ còn lại (không bắt buộc)", fYear: x => `Cả năm đang ghi: ${x}.`, fNowS: "Đang trồng gì?", setT: "Cài đặt", mapRegion: "Bản đồ vùng ven biển Đồng bằng sông Cửu Long", langG: "Ngôn ngữ", fcH: "Kiểm tra thông tin bạn nhập:", poEye: "Kế hoạch của bạn là:", s4H: "Đường mùa vụ của bạn", s4Need: "Cần chuẩn bị gì",
  s4Rest: "Cho ruộng nghỉ", s4Wait: "Chờ vụ sau (không kịp sạ)", s4WaitSalt: "Chờ nước bớt mặn rồi mới gieo", s4WaitFlood: "Chờ lũ rút", s4Late: "sạ muộn, giống ngắn ngày", s4Salt: "Nước mặn", s4SaltS: "Mặn", sCropL: { R: "Lúa", S: "Tôm" }, s4Cost: "Vốn cần có", s4Profit: "Tiền lời", s4Year: (h) => h ? `cho ${h} ha, mỗi năm` : "cho 1 ha, mỗi năm", s4Est: "Ước tính từ số liệu đã công bố.", s4Full: "Tiền tính cho một năm đủ các vụ; năm đầu của bạn ít vụ hơn.", poFit: "Mức hợp với ưu tiên của bạn:", poWhy: "Vì sao:", poOther: "Chọn phương án khác", poScore: "Xem điểm kế hoạch", szHow: ["Mỗi hàng là một vụ trong năm.", "Ở mỗi hàng, chạm vào thứ bạn trồng vụ đó.", "Vụ nào không trồng gì thì chạm “Bỏ trống / nghỉ”."], szQuick: "Chọn nhanh:", szYear: "Năm của bạn:", szEx: [["3 vụ lúa", ["R","R","R"]], ["2 vụ lúa", ["R","R","-"]], ["1 vụ lúa", ["R","-","-"]], ["Tôm rồi lúa", ["S","S","R"]], ["Lúa + cây màu", ["R","U","R"]]], 
});
const SEAS_OPTS = ["R", "S", "U", "-"];
const SEAS_OF = { rice3: ["R", "R", "R"], rice2: ["R", "R", "-"], rice_shrimp: ["S", "S", "R"], rice_upland: ["U", "R", "R"] };
function curFrom(sz) {
  const n = (c) => sz.filter(x => x === c).length;
  if (n("S")) return "rice_shrimp";
  if (n("U") && n("R")) return "rice_upland";
  if (n("R") >= 3) return "rice3";
  return "rice2";
}
const curName = (k, id) => { const s = siteById(id), c = s && cardsOf(V(s)).find(x => x.id === k); return c ? pick(c.name) : t((CUR[k] || CUR.rice2)[0]) };
/* workforce: people (0-2) and machines (0-2) chosen apart; too few hands takes points off upland-crop cards */
/* team estimate: machines cut field prep and rice harvest, but melon and chilli are still picked by hand */
/* Checks on what the farmer entered: season vs the area's usual salt months (estimate from station reports),
   shrimp vs fresh-water months, and the crop count against what NASA MODIS sees. Each says why it is fine or not. */
const SZ_MONTHS = [[11, 12, 1, 2], [4, 5, 6, 7], [8, 9, 10]];
function seasonChecks(s, sz) {
  if (!s) return [];
  const vi = lang === "vi", S = t("seasons"), salt = (V(s).salt || s.salt || []), out = [], area = shortName(s);
  const mm = (a) => (vi ? "tháng " : "") + a.map(m => (vi ? m : t("monthsLong")[m - 1])).join(", ");
  const sluice = s.level === "low" && !s.borrowed && !s.inland, noData = s.level === "unknown";
  if (noData && sz.some(c => c !== "-")) out.push({ ok: false, t: t("saltUnk") });
  sz.forEach((c, i) => {
    if (noData) return;   /* nothing to say about salt months: never "usually fresh" */
    const hit = SZ_MONTHS[i].filter(m => salt.includes(m)), nm = S[i][0];
    if (c === "R" || c === "U") {
      const crop = c === "R" ? (vi ? "lúa" : "rice") : (vi ? "cây màu" : "the other crop");
      if (hit.length) out.push({ ok: false, t: vi ? `${nm}: trùng tháng mặn thường gặp ở ${area} (${mm(hit)}). ${crop[0].toUpperCase() + crop.slice(1)} cần nước dưới 1‰ khi bơm vào${sluice ? "; xã có cống nên thường ngọt hơn sông" : ""}. Chỉ trồng khi có nước ngọt dự trữ hoặc cống giữ ngọt.` : `${nm}: falls in ${area}'s usual salt months (${mm(hit)}). ${crop[0].toUpperCase() + crop.slice(1)} needs water under 1‰ when you pump it in${sluice ? "; sluices here keep fields fresher than the river" : ""}. Plant only with stored fresh water or a sluice.` });
      else out.push({ ok: true, t: vi ? `${nm}: không trùng mùa mặn ở ${area}. Tốt cho ${crop}.` : `${nm}: no usual salt months in ${area}. Good for ${crop}.` });
    } else if (c === "S") {
      if (hit.length) out.push({ ok: true, t: vi ? `${nm}: có nước lợ (${mm(hit)}). Tôm sú lớn tốt nhất ở 10–25‰.` : `${nm}: brackish water comes (${mm(hit)}). Tiger shrimp grow best at 10–25‰.` });
      else out.push({ ok: false, t: vi ? `${nm}: thường là nước ngọt ở ${area}. Tôm sú cần 10–25‰ để lớn tốt; vụ này dễ thiếu nước lợ.` : `${nm}: usually fresh water in ${area}. Tiger shrimp need 10–25‰ to grow well; this season may lack brackish water.` });
    }
  });
  const n = sz.filter(c => c === "R" || c === "U").length, seen = s.crops;
  if (typeof seen === "number") {
    const r = Math.round(seen), sv = num(seen.toFixed(1));
    if (n === r) out.push({ ok: true, t: vi ? `Khớp với ảnh vệ tinh: xã này thấy khoảng ${sv} vụ/năm.` : `Matches satellite images: about ${sv} crops a year are seen in this area.` });
    else out.push({ ok: null, t: vi ? `Ảnh vệ tinh thấy khoảng ${sv} vụ/năm ở cả xã; bạn chọn ${n} vụ cây trồng. Ruộng của bạn có thể khác, nhưng hãy xem lại nếu bấm nhầm.` : `Satellite images show about ${sv} crops a year across the area; you chose ${n}. Your field can differ, but check if you tapped by mistake.` });
  }
  return out;
}
const checksHTML = (xs) => xs.length ? `<ul class="sz-checks">${xs.map(x => `<li class="${x.ok === true ? "ok" : x.ok === false ? "no" : "mid"}"><i aria-hidden="true">${x.ok === true ? "✓" : x.ok === false ? "!" : "?"}</i><span>${esc(x.t)}</span></li>`).join("")}</ul>` : "";
/* a size typed in ha, or with "công" (1 công = 1/10 ha) */
/* "1,5 ha 20 công" adds up to 3,5 ha (it used to read 0,15); a bare number is ha */
const parseHa = (v) => { const m = [...String(v || "").toLowerCase().replace(/,/g, ".").matchAll(/(\d+(?:\.\d+)?|\.\d+)\s*(ha|c[oô]ng)?/g)]; if (!m.length) return NaN; return m.reduce((a, [, n, u]) => a + (u && u[0] === "c" ? +n / 10 : +n), 0) };
const sizeEcho = ha => { const vi = lang === "vi"; return ha > 0 ? `= ${num(Math.round(ha * 1000) / 1000)} ha = ${num(Math.round(ha * 100) / 10)} công` : vi ? "Bỏ trống: số tiền sẽ tính cho 1 ha." : "Left empty: money is shown for 1 ha." };
function sizeCheck(ha) {
  const vi = lang === "vi";
  if (!(ha > 0)) return null;
  const cong = num(Math.round(ha * 100) / 10);
  if (ha > 50) return { ok: false, t: vi ? `${num(ha)} ha = ${cong} công: rất lớn cho một thửa ruộng. Xem lại đơn vị: 1 ha = 10 công.` : `${num(ha)} ha = ${cong} công: very large for one field. Check the unit: 1 ha = 10 công.` };
  if (ha < 0.05) return { ok: false, t: vi ? `${num(ha)} ha chưa tới nửa công (500 m²). Nếu bạn tính bằng công, chia cho 10 để ra ha.` : `${num(ha)} ha is under half a công (500 m²). If you counted in công, divide by 10 to get ha.` };
  return { ok: true, t: vi ? `${num(ha)} ha = ${cong} công. Ứng dụng dùng số này để tính nước và lợi nhuận cho ruộng của bạn.` : `${num(ha)} ha = ${cong} công. The app uses it for your field's water and profit.` };
}
const fchk = () => `<details class="fold"${Folds.attrs("checks")}><summary>${esc(t("foldField"))}</summary><div id="fChecks" class="f-checks" aria-live="polite"></div></details>`;
function formChecks(first) {
  const fa = document.querySelector("#fArea"), fn = document.querySelector("#fName"); if (fa && fn) fn.placeholder = defaultName(fa.value);
  const box = document.querySelector("#fChecks"); if (!box) return;
  const s = siteById((document.querySelector("#fArea") || {}).value), sz = [0, 1, 2].map(i => (document.querySelector("#fS" + i) || {}).value || "R");
  const ha = parseHa((document.querySelector("#fSize") || {}).value), sc = sizeCheck(ha);
  box.innerHTML = checksHTML((sc ? [sc] : []).concat(seasonChecks(s, sz)));
  const yl = document.querySelector("#fYear"); if (yl) yl.textContent = t("fYear")(sz.map((v, i) => `${t("seasons")[i][0]}: ${t("sCrop")[v].toLowerCase()}`).join("; "));
  const pe = document.querySelector("#fParsed"); if (pe) pe.textContent = sizeEcho(ha);
  const wl = document.querySelector("#fWkL"), cs = document.querySelector("#fS" + curSeas()); if (wl && cs) wl.hidden = cs.value === "-";
  if (!first && box.querySelector(".no")) box.closest("details").open = true;   /* a warning must not hide in a closed fold once the farmer has typed (this also saves "checks" as open); the first draw of an untouched form stays shut */
}

/* weather this week: Open-Meteo forecast API (its past 7 days), near real time */

/* ---------- hover readout on the map (compact year box) ---------- */

/* a commune that has just loaded (picker, map tap): onto the map, chosen, and into the lists */

/* ---------- choosing an area (Draft 3 choose, with the parts that wrapped it) ---------- */

/* ---------- step 2: priorities (sliders, tap levels, quick goals, limits) ---------- */
let q = 0;

/* ---------- step 3: cards (same scoring and ranking as docs/app.js) ---------- */
const cardsOf = v => v.cards.map(c => {
if (!c.variants) return c;
return { ...(c.variants[c.crop_default] || Object.values(c.variants)[0]), id: c.id };
});
/* dyked: kept on the open field; with no field it holds for the commune it was ticked on */
/* score ring: the plain fit word and x/5 (part 15) */
/* the rice price line (Ahead.price): FAO FPMA Bạc Liêu wholesale, beside the profit figures; says they do not move with it */
/* each other card against what the farmer grows now: profit and cost for their hectares, and salt months with a crop that salt hurts */
/* part 17: the 12 months as numbered tiles, coloured by crop (both views).
   water (Advanced only): one "wet" / "dry" per month, drawn as a thin bar under that month's tile */
 let speaking = null;
/* the card in view (else the plan card): the footer button of step 2 commits to it and says so */
/* the best match now, in plain words */
/* ---------- step 4: the 12-month plan (same month logic as docs/app.js) ---------- */
/* Simple view of step 4: one season path, a stop per crop (when, what to do, salt, what to get ready) and one money line.
   It stands in for the forecast, wheel, cost, calendar and needs boxes, which stay in Advanced. */
/* print, share and read the plan aloud */
const ss = window.speechSynthesis; try { ss && ss.getVoices(); ss && ss.addEventListener && ss.addEventListener("voiceschanged", () => ss.getVoices()) } catch (e) {}
/* listen aloud, card by card (part 8) */
const markListen = () => $$("[data-listen],[data-say]").forEach(b => { const on = (b.dataset.listen || b.dataset.say) === speaking; b.setAttribute("aria-pressed", on); const sp = b.querySelector("span"); if (sp) sp.textContent = t(on ? "listenStop" : "listen") });
function stopSpeak() { try { ss && ss.cancel() } catch (e) {} speaking = null; markListen() }
/* read a text aloud; a second tap on the same button stops it */
function speak(id, text) {
if (speaking === id) return stopSpeak();
stopSpeak();
const voice = ss && ss.getVoices().find(x => x.lang.toLowerCase().startsWith(lang));
speaking = id; markListen();
if (!ss || (!voice && lang === "vi")) { speaking = null; markListen(); $("#shareMsg").textContent = t("noVoice"); toast(t("noVoice")); return }
const u = new SpeechSynthesisUtterance(text); u.lang = lang === "vi" ? "vi-VN" : "en-US"; if (voice) u.voice = voice; u.rate = .95;
u.onend = u.onerror = () => { if (speaking === id) { speaking = null; markListen() } };
ss.speak(u);
}

/* ---------- the modal: plan popup with score, about, sources, field form ---------- */
let mFrom = null, mKind = null;
const modal = () => document.querySelector("#modal");
const modalOpen = () => { const m = modal(); return !!m && (m.open || m.classList.contains("open")) };
const PARTS = ["#aboutBox", "#sourcesBox", "#fieldForm"];
/* the shell keeps about, sources and the field form as sections next to #mBody; the plan popup goes into #mBody */
function openModal(html, kind, labelId, part) {
const m = modal(); if (!m) return;
if (!modalOpen()) mFrom = document.activeElement;
mKind = kind; $("#mBody").innerHTML = part ? "" : html; m.dataset.kind = kind;
PARTS.forEach(sel => { const el = document.querySelector(sel); if (el && !document.querySelector("#mBody").contains(el)) el.hidden = sel !== part });
m.setAttribute("role", m.getAttribute("role") || "dialog"); m.setAttribute("aria-modal", "true");
if (labelId) m.setAttribute("aria-labelledby", labelId);
m.hidden = false; m.classList.add("open", "show");
if (typeof m.showModal === "function" && !m.open) { try { m.showModal() } catch (e) {} }
document.body.classList.add("modal-open");
const f = $("#mBody").querySelector("[autofocus]") || $("#mBody").querySelector("h2[tabindex]");
setTimeout(() => (f || m).focus && (f || m).focus({ preventScroll: true }), 20);
}
function closeModal(back = true) {
const m = modal(); if (!m || !modalOpen()) return;
m.classList.remove("open", "show"); if (typeof m.close === "function" && m.open) { try { m.close() } catch (e) {} } m.hidden = true;
document.body.classList.remove("modal-open"); mKind = null;
if (back && mFrom && mFrom.focus && document.contains(mFrom)) mFrom.focus({ preventScroll: true });
}
/* 3. plan popup: the 12 months, with Keep (part 11) */
const aboutInner = () => `${nasaBadges()}${ABOUT[lang].map(([h, p]) => `<div class="about-item"><h3>${h}</h3><p>${p}</p></div>`).join("")}
<button type="button" class="ghost-btn" data-open="sources">${esc(t("sourcesTitle")(DATA.sources.length))}</button>
<p class="disclaimer">${esc(t("disclaimer"))}</p><p class="copy4">${esc(t("copy4"))}</p>`;
/* Sources grouped by type, Vietnamese first (Ken, 14 Dec 2026). shortcut: type is read from the title and web address, no tag in the data; add a `kind` to the pipeline's source if a guess goes wrong. Numbers stay the citation numbers (value=). */
const VIET = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const srcKind = x => /doi\.org|vjol|ctujsvn|journal|banglajol|\(\d{4}\)|et al\.|Tạp chí/i.test(x.title + " " + (x.url || "")) ? 1 : /ERA5|CHIRPS|MODIS|HLS|NOAA|FAO|SoilGrids|IMERG|SEAS5|NASA|Open-Meteo|AppEEARS|geoBoundaries|OCHA|OpenStreetMap|RONI|FPMA/.test(x.title) ? 0 : 2;
const sourceItems = () => [0, 1, 2].map(k => {
const rows = DATA.sources.map((x, i) => [x, i]).filter(([x]) => srcKind(x) === k).sort((a, b) => VIET.test(b[0].title) - VIET.test(a[0].title) || a[1] - b[1]);
return rows.length ? `<li class="src-h" role="presentation">${esc(t("srcG")[k])} (${rows.length})</li>` + rows.map(([x, i]) => `<li id="src-${i + 1}" value="${i + 1}" tabindex="-1"><span lang="${VIET.test(x.title) ? "vi" : "en"}">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}</span> ${x.verified ? "" : `<span class="unv">${t("unverified")}</span>`}</li>`).join("") : "" }).join("");
const inShell = sel => has(sel) && !document.querySelector("#mBody").contains(document.querySelector(sel));
function openAbout() {
if (inShell("#aboutBox")) { $("#aboutBody").innerHTML = aboutInner(); $("#aboutH").textContent = t("aboutH"); $("#aboutH").setAttribute("tabindex", "-1"); openModal("", "about", "aboutH", "#aboutBox"); setTimeout(() => $("#aboutH").focus({ preventScroll: true }), 30); return }
openModal(`<div class="about"><h2 id="aboutH" tabindex="-1">${esc(t("aboutH"))}</h2>${nasaBadges()}<div class="about-grid" id="aboutBody">${ABOUT[lang].map(([h, p]) => `<div class="about-item"><h3>${h}</h3><p>${p}</p></div>`).join("")}</div>
<button type="button" class="ghost-btn" data-open="sources">${esc(t("sourcesTitle")(DATA.sources.length))}</button>
<p class="disclaimer">${esc(t("disclaimer"))}</p><p class="copy4">${esc(t("copy4"))}</p></div>`, "about", "aboutH");
}
document.addEventListener("input", e => { if (e.target.id !== "srcFind") return; const q = e.target.value.trim().toLowerCase(); let h = null, any = false; $$("#sourceList li").forEach(li => { if (li.classList.contains("src-h")) { if (h) h.hidden = !any; h = li; any = false; return } li.hidden = !!q && !li.textContent.toLowerCase().includes(q); any = any || !li.hidden }); if (h) h.hidden = !any });   /* 100+ sources: a plain text filter */
function openSources(n) {
if (inShell("#sourcesBox")) { $("#sourceList").innerHTML = sourceItems(); { const f = $("#srcFind"); f.placeholder = t("srcFind"); f.setAttribute("aria-label", t("srcFind")); f.value = "" } $("#sourcesH").textContent = t("sourcesTitle")(DATA.sources.length); $("#sourcesH").setAttribute("tabindex", "-1"); openModal("", "sources", "sourcesH", "#sourcesBox"); setTimeout(() => $("#sourcesH").focus({ preventScroll: true }), 30) }
else openModal(`<div class="sources"><h2 id="sourcesH" tabindex="-1">${esc(t("sourcesTitle")(DATA.sources.length))}</h2>
<input type="search" id="srcFind" class="src-find" autocomplete="off" aria-controls="sourceList" placeholder="${esc(t("srcFind"))}" aria-label="${esc(t("srcFind"))}"><ol id="sourceList">${sourceItems()}</ol>
<p class="disclaimer">${esc(t("disclaimer"))}</p></div>`, "sources", "sourcesH");
if (n) setTimeout(() => { const li = document.querySelector("#src-" + n); if (!li) return;
li.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" }); li.focus({ preventScroll: true });
li.classList.remove("flash"); void li.offsetWidth; li.classList.add("flash"); setTimeout(() => li.classList.remove("flash"), 2400) }, 60);
}
/* field form (add / edit), Draft 3's form in the modal */
/* the season running now comes first; the other two sit under "Other seasons" (the fields keep their ids fS0..fS2) */
const curSeas = () => [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 0, 0][new Date().getMonth()];
const seasonsHTML = () => { const S = t("seasons"), k = curSeas();
const row = i => `<label class="f-seas"><span>${esc(S[i][0])} <small>${esc(S[i][1])}</small></span><select id="fS${i}">${SEAS_OPTS.map(o => `<option value="${o}">${esc(t("sCrop")[o])}</option>`).join("")}</select></label>`;
const wk = `<label class="f-wk" id="fWkL"><span>${esc(t("fWk"))}</span><select id="fWk"><option value="">${esc(t("fWkNo"))}</option>${[2, 4, 6, 8, 10, 12].map(n => `<option value="${n}">${n} ${esc(t("fWkU"))}</option>`).join("")}</select></label>`;   /* so the first Today shows the crop, not a question (critique 7 F8) */
return `<fieldset class="f-seasons"><legend>${esc(t("fNowS"))}</legend>${row(k)}${wk}<p class="f-year" id="fYear" aria-live="polite"></p><details class="fold"${Folds.attrs("seasons")}><summary>${esc(t("fOther"))}</summary>${[0, 1, 2].filter(i => i !== k).map(row).join("")}</details></fieldset>` };
function openFieldForm(preset, edit) {
editId = edit ? edit.id : null;
document.querySelectorAll("#fieldForm [aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); fErr("");
if (inShell("#fieldForm")) {
const fm0 = $("#fieldForm"); if (fm0.reset) fm0.reset();
const h = fm0.querySelector("h2"); if (h) { h.id = h.id || "fH"; h.removeAttribute("data-t"); h.setAttribute("tabindex", "-1"); h.textContent = t(edit ? "fEdit" : "addField") }
fm0.querySelectorAll("label > span[data-t]").forEach(x => x.textContent = t(x.dataset.t));
$("#fArea").innerHTML = areaOptions(preset);
{ const fn = $("#fNow"), host = fm0.querySelector(".f-seasons") || (fn && fn.closest("label")), keep = $("#fSize").closest("label"); if (host && host.contains(keep)) host.before(keep); if (host) host.outerHTML = seasonsHTML() }   /* the size label lives inside the fieldset after the first open: take it out before the fieldset is rebuilt */
{ const lb = $("#fSize").closest("label"), d = fm0.querySelector(".f-seasons > details");   /* size right under the crop, above the fold of the other two seasons (critique 7 F3) */
  if (lb && d) d.before(lb); if (lb && !fm0.querySelector("#fParsed")) lb.insertAdjacentHTML("afterend", `<p class="f-parsed" id="fParsed" aria-live="polite"></p>`) }
if (!fm0.querySelector(".f-cong")) { const fa = fm0.querySelector(".f-actions"); if (fa) fa.insertAdjacentHTML("beforebegin", `<p class="f-cong"></p>`) }
const fc = fm0.querySelector(".f-cong"); if (fc) fc.textContent = t("congNote");
$("#fSize").placeholder = t("fSizeEg");
if (!fm0.querySelector("#fChecks")) { const fa = fm0.querySelector(".f-actions"); if (fa) fa.insertAdjacentHTML("beforebegin", fchk()) }
const sb = fm0.querySelector("[type=submit]"); if (sb) { sb.removeAttribute("data-t"); sb.textContent = t(edit ? "fUpdate" : "fSave") }
const fn = fm0.querySelector(".f-note"); if (fn) fn.textContent = t("fNote");
openModal("", "field", h ? h.id : null, "#fieldForm");
if (preset) $("#fArea").value = preset;
if (edit) { $("#fName").value = edit.name; $("#fArea").value = edit.site; $("#fSize").value = edit.size || "" }
[0, 1, 2].forEach(i => { const el = document.querySelector("#fS" + i); if (el) el.value = ((edit && (edit.seasons || SEAS_OF[edit.cur])) || SEAS_OF.rice3)[i] }); formChecks(true);
setTimeout(() => (matchMedia("(pointer: coarse)").matches ? $("#fH") : $("#fName")).focus({ preventScroll: true }), 40);
return }
openModal(`<form class="f-form" id="fieldForm"><h2 id="fH" tabindex="-1">${esc(t(edit ? "fEdit" : "addField"))}</h2>
<label><span>${t("fName")}</span><input id="fName" maxlength="40" autocomplete="off"></label>
<label><span>${t("fArea")}</span><select id="fArea">${areaOptions(preset)}</select></label>
${seasonsHTML().replace("<details", `<label><span>${t("fSize")}</span><input id="fSize" type="text" inputmode="decimal" autocomplete="off" placeholder="${esc(t("fSizeEg"))}"></label><p class="f-parsed" id="fParsed" aria-live="polite"></p><details`)}
<p class="f-cong">${esc(t("congNote"))}</p>${fchk()}
<div class="f-actions"><button type="submit" class="go-btn">${t(edit ? "fUpdate" : "fSave")}</button><button type="button" class="ghost-btn" id="fCancel">${t("fCancel")}</button></div>
<p class="f-note">${t("fNote")}</p></form>`, "field", "fH");
if (preset) $("#fArea").value = preset;
if (edit) { $("#fName").value = edit.name; $("#fArea").value = edit.site; $("#fSize").value = edit.size || "" }
[0, 1, 2].forEach(i => { const el = document.querySelector("#fS" + i); if (el) el.value = ((edit && (edit.seasons || SEAS_OF[edit.cur])) || SEAS_OF.rice3)[i] }); formChecks(true);
}
/* "another commune" in the form's list: the picker, then the list again with it chosen */
function pickForForm() { const sel = $("#fArea"), before = sel.dataset.was || sel.options[0].value; sel.value = before; Picker.open(id => { sel.innerHTML = areaOptions(id); sel.value = id; sel.dataset.was = id; formChecks() }) }
document.addEventListener("change", e => { if (e.target.id !== "fArea") return; if (e.target.value === "__pick") pickForForm(); else e.target.dataset.was = e.target.value });
function submitField() {
if (!siteById($("#fArea").value)) { pickForForm(); return }
const ha = parseHa($("#fSize").value);
if (String($("#fSize").value).trim() && !(ha > 0)) { fErr(t("needSize")); $("#fSize").setAttribute("aria-invalid", "true"); $("#fSize").focus(); return }
if (ha >= MAX_HA) { fErr(t("needSizeMax")); $("#fSize").setAttribute("aria-invalid", "true"); $("#fSize").focus(); return }
$("#fName").removeAttribute("aria-invalid"); $("#fSize").removeAttribute("aria-invalid");
const old = editId && fields().find(x => x.id === editId), was = old && old.rot;
const f = { id: old ? old.id : Date.now().toString(36), name: String($("#fName").value || "").trim() || (old ? old.name : defaultName($("#fArea").value)), site: $("#fArea").value, seasons: [0, 1, 2].map(i => (document.querySelector("#fS" + i) || {}).value || "R"), size: ha > 0 ? Math.round(ha * 1000) / 1000 : null };
f.cur = curFrom(f.seasons);
/* a name the app gave ("Field <commune>") follows the field to its new commune */
if (old && old.site !== f.site && f.name === old.name && siteById(old.site) && f.name.replace(/ \d+$/, "") === `${t("fDefault")} ${shortName(siteById(old.site))}`) f.name = defaultName(f.site);
{ const n = +($("#fWk") || {}).value, k = f.seasons[curSeas()]; if (n > 0 && ["R", "S", "U"].includes(k)) f.now = { k, weeks: n, choice: "keep", at: Date.now() } }   /* the farmer said what grows and how long is left: Today starts from it */
if (old) { if (old.site !== f.site) delete old.dyked; if (old.rot === old.cur && f.cur !== old.cur) delete old.rot;   /* a plan that was just what they grow follows the change; a chosen one stays */
Object.assign(old, f) } else Farm.st.fields.push(f);   /* in place: the dashboard's plan for this field stays */
try { typeof Dash !== "undefined" && Dash.syncField && Dash.syncField() } catch (e) {}
saveFields(); closeModal(false); toast(Farm.said(was && old.rot !== was ? `${t("fSaved")} ${t("fPlanNow")} ${curName(old.rot, f.site)}.` : t("fSaved")));   /* the field is saved here; step 3 is only the plan (critique 7 F9) */
}
const saveFields = () => Farm.save();

/* ---------- drawer and steps ---------- */
/* the X and Esc: past the area step, closing the planner returns to the screen it was opened from (critique 24 Dec F6) */
/* a saved field on the chosen area (the example area needs none) */
   /* dashboard "Thêm ruộng": a new field, so an area's existing field is not adopted (and not overwritten) */   /* "Xem thử": the area being looked at without a saved field (never stored) */
/* empty name: "Ruộng Trần Đề", then "Ruộng Trần Đề 2" for a second field in that area */
const defaultName = id => { const s0 = siteById(id), n = fields().filter(f => f.site === id).length + 1; return `${t("fDefault")} ${s0 ? shortName(s0) : ""}${n > 1 ? " " + n : ""}`.trim() };
const MAX_HA = 1000;   /* one field is under 1,000 ha; the dashboard uses the same limit */
/* inline message in the field form (a toast would sit under the modal dialog) */
function fErr(msg) {
const fm = document.querySelector("#fieldForm"); if (!fm) return;
let p = fm.querySelector(".f-err");
if (!p) { p = document.createElement("p"); p.className = "f-err"; p.setAttribute("role", "alert"); const fa = fm.querySelector(".f-actions"); fa ? fa.parentNode.insertBefore(p, fa) : fm.appendChild(p) }
p.textContent = msg || ""; p.hidden = !msg;
if (msg) p.scrollIntoView({ block: "center" });   /* the sticky Save row must not cover it */
}
/* "add field" from the dashboard (Ken, 24 Dec, critique F22): the commune and one crop tap. Name, size and the other seasons wait in "edit field". */
function quickField(id, k) {
const s = siteById(id); if (!s) return null;
const sz = SEAS_OF[s.crops && s.crops < 2.5 ? "rice2" : "rice3"].slice(); sz[curSeas()] = k;   /* the other seasons come from the commune */
const f = { id: Date.now().toString(36), name: defaultName(id), site: id, seasons: sz, size: null, cur: curFrom(sz) };
if (k === "-") f.now = { k, weeks: 0, choice: "keep", at: Date.now() };   /* said empty: do not ask again */
Farm.st.fields.push(f); saveFields();
return f.id;
}
/* delete a field: the dashboard asks, and draws itself again */
function removeField(id) {
if (!fields().some(x => x.id === id)) return;
Farm.st.fields = Farm.st.fields.filter(x => x.id !== id); saveFields();
}

/* ---------- settings popover ---------- */
const setOpen = () => { const b = document.querySelector("#gearBtn"); return !!b && b.getAttribute("aria-expanded") === "true" };
let setFrom = null;
function toggleSettings(on) {
const p = document.querySelector("#setPanel"), b = document.querySelector("#gearBtn"); if (!p) return;
const was = p.classList.contains("open");
if (on && !was) setFrom = document.activeElement;
if (!on && was) setTimeout(() => { if (document.activeElement !== document.body && !p.contains(document.activeElement)) return;
  const to = [setFrom, document.querySelector('[data-dv="settings"]'), b].find((x) => x && x.isConnected && x.getClientRects().length); to && to.focus({ preventScroll: true }) }, 0);
p.classList.toggle("open", on); if (b) b.setAttribute("aria-expanded", on);
if (on) { renderSettings(); const f = p.querySelector("button"); f && f.focus({ preventScroll: true }) }
}
function renderSettings() {
if (!has("#setBody")) return;
const seg = (attr, items, pressed) => `<div class="seg" role="group">${items.map(([v, txt, id]) => `<button type="button" ${id ? `id="${id}" ` : ""}data-${attr}="${v}" aria-pressed="${pressed(v)}">${txt}</button>`).join("")}</div>`;
const size = root.classList.contains("big") ? "big" : root.classList.contains("small") ? "small" : "n", lite = document.body.classList.contains("calm");
const pe = document.querySelector("#setPanel > .eyebrow"); if (pe) pe.textContent = tt("settings");
$("#setBody").innerHTML = `<button type="button" class="icon-btn" id="setClose" aria-label="${esc(t("drawerClose"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><p class="set-note">${esc(t("setNote"))}</p>
<div class="set-row"><span class="set-cap">${esc(tt("text"))}</span><div class="seg textsize" role="group" aria-label="${esc(tt("size"))}">${[["small", "A−"], ["n", "A"], ["big", "A+"]].map(([v, x]) => `<button type="button" data-size="${v}" aria-label="${x}" aria-pressed="${v === size}">${x}</button>`).join("")}</div><small class="set-hint">${esc(t("h_text"))}</small></div>
<div class="set-row"><span class="set-cap">${esc(tt("theme"))}</span>${seg("thm", [["light", esc(tt("thLight"))], ["dark", esc(tt("thDark"))], ["auto", esc(tt("thAuto"))]], v => v === (root.dataset.theme || "auto"))}<small class="set-hint">${esc(t("h_theme"))}</small></div>
<div class="set-row"><span class="set-cap">${esc(tt("motion"))}</span>${seg("motion", [["anim", esc(tt("anim"))], ["lite", esc(tt("lite"))]], v => (v === "lite") === lite)}<small class="set-hint">${esc(t("h_motion"))}</small></div>
${Prefs.countUrl ? `<div class="set-row"><button type="button" class="ghost-btn" id="countBtn" role="switch" aria-checked="${Prefs.countOn()}">${esc(t("cntL"))}: ${Prefs.countOn() ? "✓" : "–"}</button><small class="set-hint">${esc(t("cntH"))}</small></div>` : ""}
<button type="button" class="set-guide" id="tourBtn">${ico("guide", 20)}<span><b>${esc(t("guideB"))}</b><small>${esc(t("guideS"))}</small></span></button>
<div class="set-links"><button type="button" class="ghost-btn" data-open="about">${esc(t("about"))}</button><button type="button" class="ghost-btn" data-open="sources">${esc(t("sources"))}</button></div>
<p class="copy4">${esc(t("copy4"))}</p>`;
}
Prefs.onLang(l => { lang = l; applyAll() });
function setSize(z) {
root.classList.toggle("big", z === "big"); root.classList.toggle("small", z === "small"); save("mre-text", z);
$$("[data-size]").forEach(x => x.setAttribute("aria-pressed", x.dataset.size === z));
}
function setCalm(lite, keep) {
document.body.classList.toggle("calm", lite); if (keep) save("mre-motion", lite ? "lite" : "anim");
$$("[data-motion]").forEach(b => b.setAttribute("aria-pressed", (b.dataset.motion === "lite") === lite));
}

/* ---------- toast, offline note, save a copy ---------- */
let toastT = 0;
function toast(msg) {
const el = document.querySelector("#toast"); if (!el) return;
if (!el.hasAttribute("role")) el.setAttribute("role", "status");
el.textContent = msg; el.hidden = false; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), Math.max(2600, msg.length * 70));
}
const offChip = document.createElement("div"); offChip.className = "offline-chip"; offChip.setAttribute("role", "status");
const netState = () => { offChip.hidden = navigator.onLine; const day = typeof SITES_JSON !== "undefined" && SITES_JSON && SITES_JSON.generated; offChip.textContent = t("offline") + (day ? " " + new Date(day).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", { day: "numeric", month: "numeric" }) : "") };
/* "Print or save as PDF": a clean copy of the plan as the farmer sees it (Simple or Advanced), light colours,
   one column, no buttons, printed from a hidden frame so the drawer's scroll boxes and columns never cut it. */
/* the list behind the [n] marks of a printout */

/* ---------- per-công next to every per-ha money, seed and fertiliser figure (app fixes 17) ---------- */
const N = x => { x = x.trim().replace(/[.,]$/, ""); return lang === "vi" ? +x.replace(/\./g, "").replace(",", ".") : +x.replace(/,/g, "") };
const F = x => { const r = x >= 100 ? Math.round(x) : Math.round(x * 10) / 10; const v = r.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: 1 }); return v };
const NUMRE = "\\d[\\d.,]*(?:\\s*[–-]\\s*\\d[\\d.,]*)?";
const per = range => range.split(/\s*[–-]\s*/).map(N).map(x => x / 10);
const kgTxt = r => r.every(x => x < 1) ? r.map(x => F(x * 1000)).join("–") + " g" : r.map(F).join("–") + " kg";
const NOT_AFTER = "(?!(?:\\/năm| a year)?\\s*\\((?:≈|,? ?khoảng|\\d|mỗi công|per công))";
const reList = new RegExp("((?:(?:N|P2O5|K2O|P|K)\\s+" + NUMRE + "(?:,\\s*|\\s*·\\s*))+(?:N|P2O5|K2O|P|K)\\s+" + NUMRE + ")\\s*kg\\/ha" + NOT_AFTER, "g");
const reKg = new RegExp("(" + NUMRE + ")\\s*kg( hạt)?\\/ha" + NOT_AFTER, "g");
const reMoney = new RegExp("(" + NUMRE + ")(?:\\s+(vs|so với)\\s+(" + NUMRE + "))?\\s*(M ₫|triệu đồng|triệu đ|triệu)\\/ha((?:\\/năm)|(?: a year))?" + NOT_AFTER, "g");
function cong(txt) {
if (txt.indexOf("/ha") < 0 || /\/công|mỗi công|per công/.test(txt)) return txt;
const vi = lang === "vi";
txt = txt.replace(reList, (all, list) => all + ` (${vi ? "mỗi công" : "per công"}: ${list.replace(new RegExp("\\b(N|P2O5|K2O|P|K)(\\s+)(" + NUMRE + ")", "g"), (m, lab, sp, v) => { const tail = /[.,]$/.test(v) ? v.slice(-1) : ""; return lab + sp + per(tail ? v.slice(0, -1) : v).map(F).join("–") + tail })} kg/công)`);
txt = txt.replace(reKg, (all, a) => all + (vi ? `, khoảng ${kgTxt(per(a))}/công` : ` (≈ ${kgTxt(per(a))}/công)`));
txt = txt.replace(reMoney, (all, a, vs, b, unit, yr) => {
if (vi) return all;
/* English: the pipeline text is in million ₫; show dollars (money.js), per ha (Ken: money is per hectare everywhere) */
const usd = (r, k) => r.split(/\s*[–-]\s*/).map(N).map(x => Money.n(x / k, 1, false)).join("–");
return `${usd(a, 1)}${vs ? ` ${vs} ${usd(b, 1)}` : ""}/ha${yr || ""}`;
});
return txt;
}
const SKIP = "script, style, svg, #sourceList, .cite, a, q, blockquote, textarea, input, select, #map";
function walk(n) {
if (!n) return;
if (n.nodeType === 3) { const p = n.parentElement; if (p && !p.closest(SKIP)) { const v = cong(n.data); if (v !== n.data) n.data = v } return }
if (n.nodeType !== 1 || n.tagName === "IMG" || n.closest(SKIP)) return;
const it = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, { acceptNode: x => x.data.indexOf("/ha") >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
const list = []; let x; while ((x = it.nextNode())) list.push(x);
list.forEach(walk);
}

/* ---------- language, detail level, everything at once ---------- */
function applyAll() {
document.documentElement.lang = lang; document.title = t("docTitle");   /* the tab and the screen reader say it in the page language (critique 7 B6) */
const b = document.body;
b.classList.toggle("lang-vi", lang === "vi");
fillT();
$("#lEn").setAttribute("aria-pressed", lang === "en"); $("#lVi").setAttribute("aria-pressed", lang === "vi");
$("#gearBtn").setAttribute("aria-label", tt("settings")); $("#setPanel").setAttribute("aria-label", tt("settings"));
$("#mClose").setAttribute("aria-label", t("closeBig"));
netState(); renderSettings(); if (setOpen()) { const f = document.querySelector("#setBody button"); f && f.focus({ preventScroll: true }) }
markListen();
if (mKind === "about") openAbout(); else if (mKind === "sources") openSources();
}
/* ---------- one click handler for the whole page ---------- */
document.addEventListener("click", e => {
const T = e.target; if (!T.closest) return;
const c = sel => T.closest(sel);
let b;
/* cite marks open the numbered sources */
if ((b = c(".cite"))) { e.preventDefault(); openSources(b.dataset.src); return }
if ((b = c("[data-open]"))) { e.preventDefault(); b.dataset.open === "about" ? openAbout() : openSources(); return }
if (c("#aboutLink") || c('a[href="#about"]')) { e.preventDefault(); openAbout(); return }
if (c('a[href="#sources"]')) { e.preventDefault(); openSources(); return }
if (c(".skip-link")) { e.preventDefault(); const m = document.querySelector("#dvPanel:not([hidden])"); if (m) { m.setAttribute("tabindex", "-1"); m.focus() } return }
/* modal */
if (c("#mClose")) return closeModal();
if (T === modal()) return closeModal();
if (c("#fCancel")) return closeModal();
/* settings */
if (c("#gearBtn")) { toggleSettings(!setOpen()); return }
if (c("#setClose")) { toggleSettings(false); const g = document.querySelector("#gearBtn"); g && g.focus(); return }
if (setOpen() && !c("#setPanel")) toggleSettings(false);
if (c("#countBtn")) { Prefs.setCount(!Prefs.countOn()); renderSettings(); const f = document.querySelector("#countBtn"); f && f.focus({ preventScroll: true }); return }
if ((b = c("[data-size]"))) { setSize(b.dataset.size); return }
if ((b = c("[data-motion]"))) { setCalm(b.dataset.motion === "lite", true); return }
if ((b = c("[data-thm]"))) { const v = b.dataset.thm;   /* not data-theme: <html> carries that one */ if (v === "auto") { delete root.dataset.theme; drop("mre-theme") } else { root.dataset.theme = v; save("mre-theme", v) } renderSettings(); return }
/* top bar */
if (c("#lEn")) return Prefs.setLang("en"); if (c("#lVi")) return Prefs.setLang("vi");
});
document.addEventListener("change", e => { if (e.target.closest && e.target.closest("#fieldForm")) formChecks() });
document.addEventListener("input", e => {
if (e.target.closest && e.target.closest("#fieldForm")) { formChecks(); if (e.target.hasAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); fErr("") } }

});
document.addEventListener("submit", e => { if (e.target.id === "fieldForm") { e.preventDefault(); submitField() } });
/* Settings is a popover over the page: Tab stays inside it until it is closed (critique 7 B10) */
document.addEventListener("keydown", e => {
if (e.key !== "Tab" || !setOpen()) return;
const xs = [...document.querySelectorAll("#setPanel button, #setPanel a[href], #setPanel input, #setPanel select")].filter(x => !x.disabled && x.getClientRects().length); if (!xs.length) return;
const first = xs[0], last = xs[xs.length - 1], on = document.activeElement;
if (e.shiftKey && (on === first || !document.querySelector("#setPanel").contains(on))) { e.preventDefault(); last.focus() }
else if (!e.shiftKey && (on === last || !document.querySelector("#setPanel").contains(on))) { e.preventDefault(); first.focus() }
});
document.addEventListener("keydown", e => {
if (e.key === "Escape") {
if (document.querySelector("#picker[open]")) return;   // the dialog closes itself
if (modalOpen()) { e.preventDefault(); return closeModal() }
if (setOpen()) { toggleSettings(false); const g = document.querySelector("#gearBtn"); g && g.focus(); return }
return;
}
if (e.key === "Tab" && modalOpen()) {   /* keep focus inside the modal (part 11) */
const f = $$("#modal button, #modal a[href], #modal input, #modal select, #modal [tabindex]:not([tabindex='-1'])").filter(x => x.offsetParent !== null);
if (!f.length) return; const a = f[0], z = f[f.length - 1];
if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
}
});

/* ---------- start ---------- */
window.App = { speak, hush: stopSpeak, t, toast, removeField, openFieldForm: (siteId, edit) => openFieldForm(siteId, edit), quickField,
  modalUp: () => modalOpen(), closeModal: () => closeModal(), settingsUp: () => setOpen(), closeSettings: () => toggleSettings(false) };
function start() {
(document.querySelector("#brand") || document.body).appendChild(offChip);
addEventListener("online", netState); addEventListener("offline", netState);
const m = modal(); if (m) { m.addEventListener("cancel", e => { e.preventDefault(); closeModal() }); if (!m.open && !m.classList.contains("open")) m.hidden = true }
const th = load("mre-theme"); if (th === "light" || th === "dark") root.dataset.theme = th;
/* the phone's status bar follows the theme chosen in the app, not only the phone's own (audit 24 Dec 31) */
const metas = [...document.querySelectorAll('meta[name="theme-color"]')], barWas = metas.map(x => x.content);
const paintBar = () => metas.forEach((x, i) => { const v = root.dataset.theme; x.content = v ? barWas[v === "dark" ? 1 : 0] : barWas[i] });
new MutationObserver(paintBar).observe(root, { attributes: true, attributeFilter: ["data-theme"] }); paintBar();
let sz = load("mre-text"); setSize(sz === "big" || sz === "small" ? sz : "n");
const mo = load("mre-motion"); setCalm(mo ? mo === "lite" : still, false);
applyAll();
new MutationObserver(ms => ms.forEach(x => x.addedNodes.forEach(walk))).observe(document.body, { childList: true, subtree: true });
const hash = () => { const h = location.hash; if (h === "#about") openAbout(); else if (h === "#sources") openSources() };
addEventListener("hashchange", hash); hash();
}
if (document.readyState === "loading" || AppReady.waiting()) AppReady.on(start); else start();
})();


/* Narrow phones (about 360px and less): the top bar wraps to two rows. --top-h then follows its real height,
   so the dashboard starts below it instead of under it. */
(() => {
  const tb = document.getElementById("topbar"); if (!tb) return;
  const root = document.documentElement, phone = window.matchMedia ? matchMedia("(max-width: 760px)") : null;
  const set = () => { const h = Math.round(tb.getBoundingClientRect().height);
    if (phone && phone.matches && h > 57) root.style.setProperty("--top-h", h + "px"); else root.style.removeProperty("--top-h") };
  if (window.ResizeObserver) new ResizeObserver(set).observe(tb);
  addEventListener("resize", set); set();
})();
