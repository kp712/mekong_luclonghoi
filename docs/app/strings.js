const STR = {
en: {
title: "Mekong Rotation Explorer",

step1: "Pick your commune", pickOther: "Another commune…", saltNone: "none reported",
wet: "Rain above crop water use", dry: "Drier than crops need", salt: "Usual salt months (estimate)",
rice3: "3 rice crops", rice2: "2 rice crops", riceShrimp: "Rice–shrimp",
dyked: "My field is dyked (no floods)", floodTag: m => `Floods: ${m}`, floodSown: m => `Water in ${m}: sow once drained`,
notHere: "Needs brackish water", 
confidence: "Confidence", high: "High", medium: "Medium", low: "Low",
why: "Why suggested", benefits: "Benefits", risks: "Risks and unknowns",
labourWarn: "Upland crops need more work by hand.",
seed: "Seed", fert: "Fertiliser (per ha, one season)", steps: "Key steps",

fEdit: "Edit", fUpdate: "Save changes",
noVoice: "This device has no Vietnamese voice installed, so it cannot read the plan aloud.",
offline: "Offline · using the saved copy", 
and: "and",
closeBig: "Close",
aboutH: "About this app", 
welcomeP: "Add your fields, see what each month brings, compare crops and get a 12-month plan.",
fieldsH: "My fields", addField: "Add a field", fName: "Field name", fArea: "Commune", fNow: "Growing now", fSize: "Size (ha or công)", fSizeEg: "e.g. 1.5 ha or 15 công",
fSave: "Save field", fCancel: "Cancel", fDefault: "Field",
fNote: "Saved only in this browser, on this device.",
copied: "Plan copied. Paste it into Zalo, a text message or a note.",
sourcesTitle: n => `Sources (${n})`, unverified: "(not yet checked against the source)",
disclaimer: "For reference only. The numbers describe your whole area, not your own field. Before you change how you farm, ask your local agricultural extension officer.",
months: ["1","2","3","4","5","6","7","8","9","10","11","12"], monthsLong: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
},
vi: {
title: "Khám phá luân canh Mê Kông",

step1: "Chọn xã của bạn", pickOther: "Xã khác…", saltNone: "chưa ghi nhận",
wet: "Mưa nhiều hơn nhu cầu nước", dry: "Khô hơn nhu cầu của cây", salt: "Tháng thường bị mặn (ước tính)",
rice3: "3 vụ lúa", rice2: "2 vụ lúa", riceShrimp: "Lúa – tôm",
dyked: "Ruộng có đê bao (không ngập)", floodTag: m => `Ngập: ${m}`, floodSown: m => `Còn nước ${m}: chờ rút mới sạ`,
notHere: "Cần nước lợ", 
confidence: "Độ tin cậy", high: "Cao", medium: "Trung bình", low: "Thấp",
why: "Vì sao đề xuất", benefits: "Lợi ích", risks: "Rủi ro và điều chưa biết",
labourWarn: "Cây màu cần nhiều công tay hơn.",
seed: "Giống", fert: "Phân bón (mỗi ha, một vụ)", steps: "Các bước chính",

fEdit: "Sửa", fUpdate: "Lưu thay đổi",
noVoice: "Thiết bị này chưa cài giọng đọc tiếng Việt nên không đọc to kế hoạch được.",
offline: "Ngoại tuyến · đang dùng bản đã lưu", 
and: "và",
closeBig: "Đóng",
aboutH: "Giới thiệu ứng dụng", 
welcomeP: "Thêm ruộng của bạn, xem từng tháng ra sao, so sánh cây trồng và nhận kế hoạch 12 tháng.",
fieldsH: "Ruộng của tôi", addField: "Thêm ruộng", fName: "Tên ruộng", fArea: "Xã, phường", fNow: "Đang canh tác", fSize: "Diện tích (ha hoặc công)", fSizeEg: "vd. 1,5 ha hoặc 15 công",
fSave: "Lưu ruộng", fCancel: "Hủy", fDefault: "Ruộng",
fNote: "Chỉ lưu trong trình duyệt này, trên thiết bị này.",
copied: "Đã chép kế hoạch. Dán vào Zalo, tin nhắn hoặc ghi chú.",
sourcesTitle: n => `Nguồn tài liệu (${n}) · tên giữ tiếng gốc`, unverified: "(chưa đối chiếu với nguồn)",
disclaimer: "Thông tin chỉ để bà con tham khảo. Số liệu nói về cả xã, không phải riêng ruộng nhà mình. Trước khi đổi cách làm ruộng, bà con nên hỏi cán bộ khuyến nông ở địa phương.",
months: ["1","2","3","4","5","6","7","8","9","10","11","12"], monthsLong: ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"]
}
};
Object.assign(STR.en, {
foldField: "Check my field",
nasaL: "Where the numbers come from", nbRain: "rain", nbEt: "crop water use", nbNdvi: "crop greenness", nbSalt: "Salt: estimate from station reports, not satellite",
saltUnk: "No salt data for this commune: no station speaks for it. Measure your water before pumping.",
listen: "Listen", listenStop: "Stop",
guideB: "How to use this app", guideS: "A short step-by-step tour",
setNote: "Changes are saved on this device.",
h_text: "Make text and boxes bigger (A+) or smaller (A−).", h_theme: "Auto follows your phone's light or dark setting.", h_motion: "Turn animations down to save battery on older phones."
});
Object.assign(STR.vi, {
foldField: "Kiểm tra ruộng",
nasaL: "Số liệu lấy từ đâu", nbRain: "mưa", nbEt: "nhu cầu nước của cây", nbNdvi: "độ xanh của ruộng", nbSalt: "Mặn: ước tính từ báo cáo trạm đo, không phải vệ tinh",
saltUnk: "Chưa có số liệu độ mặn cho xã này: chưa có trạm đo nào đại diện. Hãy đo nước trước khi bơm.",
listen: "Nghe", listenStop: "Dừng",
guideB: "Cách dùng ứng dụng", guideS: "Hướng dẫn ngắn từng bước",
setNote: "Thay đổi được lưu trên thiết bị này.",
h_text: "Phóng to (A+) hoặc thu nhỏ (A−) chữ và các khung.", h_theme: "Tự động: theo nền sáng hoặc tối của điện thoại.", h_motion: "Giảm hiệu ứng động để tiết kiệm pin trên điện thoại cũ."
});
/* ---------- Draft 4 shell text ---------- */
Object.assign(STR.en, {
  drawerClose: "Close",
  sources: "Sources", about: "About this app",
  /* draft5: fields in step 2 */
});
Object.assign(STR.vi, {
  drawerClose: "Đóng",
  sources: "Nguồn", about: "Giới thiệu",
  /* draft5: ruộng ở bước 2 */
});
