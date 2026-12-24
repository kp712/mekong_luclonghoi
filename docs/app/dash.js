/* dash.js: "Ruộng của tôi" — the dashboard of saved fields, drawn as a glass panel over the satellite map
   (same look as the area panel, side.js). "Thêm ruộng" opens the map flow (app.js steps 1–4); the plan chosen
   there is saved back here with "Lưu vào Ruộng của tôi". Reads DATA, RX.Model, MapView, window.App. */
const Dash = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const get = Prefs.getJson, put = Prefs.setJson;
  const lang = () => Prefs.lang;
  const L = (o) => (o == null ? "" : typeof o === "string" ? o : o[lang()] || o.vi || o.en || "");
  /* N, P2O5 and K2O named in words: "đạm (N) 90–100, lân (P2O5) 30–40, kali (K2O) 30–40 kg/ha" (the data keeps the short form) */
  const fertW = (x) => { const v = L(x), vi = lang() === "vi", W = vi ? ["đạm (N)", "lân (P2O5)", "kali (K2O)"] : ["nitrogen (N)", "phosphate (P2O5)", "potash (K2O)"]; return v.replace(/\bN(?= \d)/g, W[0]).replace(/\bP2O5(?= \d)/g, W[1]).replace(/\bK2O(?= \d)/g, W[2]) };
  const chem = (s) => String(s).replace(/P2O5/g, "P<sub>2</sub>O<sub>5</sub>").replace(/K2O/g, "K<sub>2</sub>O");   /* subscripts, so the O is not read as 0 (critique 7 F30); apply after esc() */
  const srcLinks = (ids) => (ids && ids.length ? ids.map((i) => `<a class="cite" href="#src-${i + 1}" data-src="${i + 1}">[${i + 1}]</a>`).join(" ") : "");
  const nf = (x, d = 0) => { const s = (+x).toFixed(d); return lang() === "vi" ? s.replace(".", ",") : s };
  let CM = Season.now().getMonth();   /* the month on show: today, or the month being played in the year simulation */
  /* whole numbers with a thousands mark (1.335 / 1,335); a size keeps up to 2 decimals (0,05 ha) */
  const big = (x) => Math.round(+x).toLocaleString(lang() === "vi" ? "vi-VN" : "en-US");
  const haS = (x) => nf(+x, 2).replace(/[.,]?0+$/, "");

  /* ---------------- words ---------------- */
  const W = {
    vi: {
      viewing: "Đang xem", nowTag: "(tháng này)", resetM: "Về tháng này", pickM: "Chọn tháng để xem", tapTile: "Chạm vào một ô để mở to và xem chi tiết. Chạm vào một tháng để xem tháng đó.", open: "Mở",
      saltA: "Độ mặn trong ruộng", rainMo: "Mưa tháng này", needMo: "Cây cần nước", cropH: "Trồng", needH: "Cây cần nước",
      mOk: (m) => `${m}: cây trồng an toàn`, mBad: (m) => `${m}: cây gặp nước mặn`, mRest: (m) => `${m}: không trồng lúa hay cây màu`,
      rangeK: "thấp nhất · giữa · cao nhất (triệu đồng/ha)", figs: "số liệu", cmpH: "So với các cách trồng khác", safeWhy: "Các tháng có lúa hoặc cây màu, tháng nào nước trong ruộng không mặn (dưới 2‰) là an toàn.",
      zOk: "An toàn", zBad: "Gặp mặn", whyScores: "Vì sao có điểm này", rainNeed: "Mưa và nước cây cần, từng tháng", ndviH: "Độ xanh của ruộng (NDVI, NASA HLS-VI, 30 m)", ndviHc: "Độ xanh đất lúa của xã (NDVI, NASA MODIS, 250 m)",
      kNone: "(xã này không hiệu chỉnh bằng vệ tinh: lấy nước ruộng bằng nước sông, có thể mặn hơn thực tế).",
      kWhy: (n) => `(hiệu chỉnh bằng NASA MODIS: vệ tinh thấy ${n} vụ/năm, nên các vụ đó không mất mùa vì mặn năm thường).`,
      peakH: "Mặn cao nhất ở trạm", saltMs: "Tháng mặn", rainCmp: "Mưa từng tháng: năm thường và năm El Niño",
      delThis: "Xoá ruộng này", delH: (n) => `Xoá "${n}"?`, delP: "Kế hoạch của ruộng này sẽ bị xoá khỏi máy. Không lấy lại được.", delYes: "Xoá ruộng", cancel: "Không xoá", deleted: "Đã xoá ruộng",
      foldWhy: "Vì sao hợp",
      sNow: "Nước tháng này", sMoney: "Tiền lời", sTodo: "Việc tháng này",
      addShort: "Thêm ruộng", welcome: "Chào mừng! Hãy tạo ruộng đầu tiên", welcomeP: "Bạn chưa có ruộng nào. Tạo ruộng để xem lịch làm, nước mặn và tiền lời của ruộng mình.",  create: "Tạo ruộng",
      wcQ: "Bạn vừa đo nước? Nhập số ‰", wcYou: (v) => `Số bạn đo hôm nay: ${v}‰`, wcSow: ["Sạ lúa: dưới giới hạn 1‰.", "Sạ lúa: giới hạn là dưới 1‰. Hướng dẫn: chưa nên xuống giống."], wcGrow: ["Lúa đang trồng: dưới mức làm giảm năng suất.", "Lúa đang trồng: bắt đầu yếu (1–2‰).", "Lúa đang trồng: giảm năng suất (từ 2‰, FAO)."], wcOther: "Tôm hay cây khác: hỏi cán bộ khuyến nông.", wcTide: "Nước đổi theo con triều. Đo lại khi bơm.", wcUnit: "Số này lớn quá. Ô này nhận số ‰ (1‰ = 1 g/L = 1000 ppm). Kiểm tra đơn vị trên bút đo.", wcSend: "Gửi cho cán bộ khuyến nông",
      wcBad: "Nhập số, ví dụ 1,5.", wcAsk: (n, c) => `${n} (đang làm ${c}): nước này bơm vào ruộng được không?`, wcAsk0: "Nước này bơm vào ruộng được không?",
      howH: "Đo thế nào?", how: ["Dùng bút đo độ mặn. Bút hiện ppm thì 1000 ppm là 1‰.", "Múc nước ngay chỗ sẽ bơm, đo ngay trước khi bơm vì nước đổi theo con triều.", "Chưa có bút: nhờ cán bộ khuyến nông đo giúp."],
      usualShare: (a, m, w) => `${a}: nước ${m} thường gặp là ${w}. Đây là ước tính, không phải số đo hôm nay. Lúa chỉ sạ khi nước dưới 1‰, đo nước trước khi bơm.`,
      peek: "Chỉ xem nước ở xã tôi", fbZalo: "Gửi qua Zalo", fbZaloP: "Gửi cho người đã chỉ bạn dùng ứng dụng, hoặc cán bộ khuyến nông.", fbGit: "Mở trang GitHub (cần tài khoản)", fbMsg: (a) => `Góp ý về ứng dụng mekong (khu vực ${a}): `, wcShare: (a, d, t, v) => `Tôi đo nước ở ${a} ngày ${d}${t ? ` lúc ${t}` : ""}: ${v}‰.`,
      waterNow: "Nước ruộng thường gặp tháng này", saltH: "Độ mặn mới nhất", saltProv: "Dự báo của tỉnh", saltHigher: "Mức trên lấy số cao nhất trong các số dưới đây.", saltShare: "Gửi Zalo", saltCopied: "Đã chép. Dán vào Zalo.", perHa: "triệu đồng mỗi ha mỗi năm", perHaS: "triệu đồng/ha", tapPlanS: "Kế hoạch 12 tháng", ninoShort: "Năm nay có thể hạn mặn (El Niño). Mặn có thể đến sớm hơn.",
      saltNowA: "Độ mặn trong ruộng, tháng này", chartH: "Mặn và mưa trong 12 tháng", chartL: "Biểu đồ độ mặn và lượng mưa theo tháng", rainM: "Mưa", safeH: "Tháng có cây trồng an toàn mặn", safeL: "tháng có cây",
      nums: "Số liệu khu vực", cropsY: "Vụ/năm thấy từ vệ tinh", rainY: "Mưa cả năm", needY: "Cây cần nước cả năm", kL: "hệ số sông → ruộng", rankH: "Cách trồng hợp nhất", rankSrc: "Điểm 1–5 theo câu trả lời của bạn", ninoH: "El Niño năm nay", aheadH: "Mùa tới", aheadHow: "Cách tính, nguồn và lưu ý",
      eyebrow: "Ven biển Đồng bằng sông Cửu Long · số liệu mưa, mặn và vệ tinh", brand: "Ruộng của tôi", lead: "Các ruộng bạn đã lập kế hoạch. Chạm vào một ruộng để xem lại kế hoạch đã chọn.",
      add: "Thêm ruộng trên bản đồ", emptyP: "Chọn khu vực trên bản đồ, trả lời vài câu, rồi chọn cách luân canh. Kế hoạch sẽ được lưu ở đây.",
      monthOn: (m) => `Tháng ${m} trên ruộng của bạn`, nextM: (m) => `Tháng ${m}`,
      saltIn: (a, b) => `Nước mặn từ tháng ${a} đến khoảng tháng ${b}`, saltNow: (lv, m) => `Nước đang ${lv}, đến khoảng tháng ${m}`, saltNone: "Chưa thấy mặn từ 4‰ ở ruộng này trong năm", stn: (n, km, low, lent) => `Trạm đo gần nhất: ${n}, cách ${km} km.${lent ? " Trạm mượn, không nằm trên nguồn nước của bạn nên độ tin cậy thấp." : low ? " Xa hơn 25 km nên độ tin cậy thấp." : ""}`,
      est: "Độ mặn là ước tính từ báo cáo trạm đo, không đo bằng vệ tinh. ‰ là gam muối trong một lít nước", ribbonH: "Lịch 12 tháng", tapPlan: "Xem bảng kế hoạch 12 tháng",
      lvInland: "Chưa ghi nhận mặn", saltInland: "Chưa ghi nhận mặn vào xa đến đây trên sông; ở đây không có trạm đo.", sowLimit: "Sạ lúa: nước phải dưới 1‰.", sNow2: (v) => `Nước đo được ${v}. Lúa chỉ sạ khi dưới 1‰.`, youNow: "Bạn đo hôm nay", nextUsual: (m, v) => `${m} thường khoảng ${v}.`, lvNone: "Dưới 4‰", lvNoneS: "chưa biết ngọt hay hơi mặn: đo nước trước khi bơm", lvNoneD: "Số đo chỉ cho biết mức dưới 4‰; chưa nói ngọt hay hơi mặn.",
      lv: { ngot: "Ngọt", lo: "Hơi mặn", man: "Mặn", unk: "Chưa có số liệu mặn" }, lvL: { ngot: "ngọt", lo: "hơi mặn", man: "mặn" },
      lvD: { ngot: "dưới 1‰: lúa an toàn", lo: "1–2‰: lúa bắt đầu yếu", man: "trên 2‰: lúa giảm năng suất (FAO)", unk: "Chưa có trạm đo nào đại diện cho xã này: hãy đo nước trước khi bơm." },
      clash: (xs) => `Chú ý: lúa gặp nước mặn ở ${xs.join(", ")}. Đo độ mặn trước khi sạ hoặc lấy nước vào ruộng: lúa đang đứng thì đóng cống khi nước mặn, chưa sạ thì chờ mưa.`, noClash: "Tốt: lịch này tránh được tháng nước mặn",
      ninoNote: "Năm nay nhiều khả năng là năm hạn mặn (El Niño, theo dự báo của NOAA). Mặn có thể đến sớm hơn và mặn hơn.", thisYr: "Năm nay", years: { typical: "Năm thường", elnino: "Năm hạn mặn (El Niño)" },
      moneyYr: "Năm nay, có thể hạn mặn.", moneyTyp: (a) => `Năm bình thường: ${a} triệu đồng/ha.`, moneySrcS: "Lấy số giữa của các số liệu lợi nhuận đã công bố",
      rbKey: "Số = tháng · Thanh màu = nước trong kênh", rbNow: "Tháng này", rbKeyA: "T1–T12 = tháng 1–12 · Thanh màu = nước trong kênh", usedT: (n) => `Đã đổi sang: ${n}`, editField: "Dời ruộng trên bản đồ",  editForm: "Sửa tên, diện tích", langH: "Ngôn ngữ · Language",
      moneyH: "Tiền lời ước tính", money: (a, b) => `Năm nay khoảng <b>${b}</b> triệu đồng/ha. Năm bình thường: ${a} triệu đồng/ha.`, money1: (a) => `Khoảng <b>${a}</b> triệu đồng/ha mỗi năm.`,
      tot: (h, v) => `Cả ruộng ${h} ha: khoảng ${v} triệu đồng.`, noMoney: "Chưa đủ số liệu lợi nhuận cho cách trồng này", moneySrc: "Trung vị lợi nhuận đã công bố",
      whyH: "Vì sao chọn cách này", riskH: "Cần lưu ý", scoreH: "Điểm của cách trồng (1–5)", sc: { salt: "An toàn mặn", water: "Tiết kiệm nước", soil: "Tốt cho đất", income: "Thu nhập", pests: "Ít sâu bệnh" },
      print: "In / lưu file", change: "Đổi cách trồng", editMap: "Sửa trên bản đồ", sources: "Nguồn dữ liệu", back: "Quay lại", close: "Đóng",
      crop: { R: "Lúa", S: "Tôm", U: "Cây màu", "-": "Nghỉ" },
      job: { restA: "Cho ruộng nghỉ, dọn rơm rạ", rest: "Ruộng nghỉ, chuẩn bị vụ sau", R0: (n) => `Làm đất, gieo sạ ${n}`, R1: (n) => `Thu hoạch ${n}`, R: (n) => `Chăm ${n}: bón phân, giữ nước`,
        S0: "Cải tạo ao, thả giống tôm", S1: "Thu hoạch tôm", S: "Chăm tôm: giữ mực nước, đo độ mặn", U0: (n) => `Làm luống, gieo ${n}`, U1: (n) => `Thu hoạch ${n}`, U: (n) => `Chăm ${n}: tưới, bón phân` },
      sowWait: (n) => `Đo độ mặn trước khi sạ ${n}. Nước còn mặn thì chờ mưa rửa mặn.`,
      reapedH: "Đã gặt chưa?", reapedP: (d) => `Ngày thu hoạch bạn nhập (≈ ${d}) đã qua. Cho biết ruộng giờ thế nào để việc cần làm đúng.`, reapedJob: "Đã qua ngày thu hoạch: thu rồi thì dọn ruộng",
      tendSalt: (n) => `Tháng nước mặn: đo mặn trước khi lấy nước vào ruộng ${n}. Nước mặn thì đóng cống, giữ nước ngọt.`,
      tMonth: "Tháng", tJob: "Việc chính", tSalt: "Nước", seed: "Giống", fert: "Phân bón", steps: "Các bước chính", tapMonth: "Chạm vào một tháng để xem giống, phân bón và các bước.",
      preview: "Bản in", save: "Lưu file", doPrint: "In", printHint: "Bản in khổ A4. Lưu file rồi mở để in hoặc lưu PDF.", saved: "Đã lưu",
      ask: "Hỏi cán bộ khuyến nông trước khi đổi cách canh tác.", chooseH: "Đổi cách trồng", chooseP: "Các cách trồng xếp theo độ hợp với ruộng của bạn:", bestFor: (n) => `Hợp với ruộng bạn nhất: ${n}`,
      use: "Dùng cách này", current: "Đang dùng", fit: "Điểm hợp", optsH: "Câu trả lời về ruộng", editAns: "Sửa câu trả lời", sizeErr: "Hãy nhập diện tích lớn hơn 0 và dưới 1.000 ha (1 ha = 10 công).", notHere: "Không làm được ở ruộng này", planNo: "Ruộng bạn không lấy được nước lợ, nên cách trồng này không làm được ở đây. Hãy chọn cách trồng khác.",
      yrsH: "Kế hoạch nhiều năm", extrasH: "Nhắc việc, tiến độ và gợi ý", yrsN: (n) => `${n} năm`, yrsP: "Mỗi năm chọn một cách trồng và năm thường hay năm El Niño. Năm 1 theo dự báo NOAA; các năm sau là giả định để so sánh.",
      yrN: (i) => `Năm ${i}`, yrPick: (i) => `Cách trồng năm ${i}`, yrType: (i) => `Loại năm ${i}`, yrProfit: "Lời", yrCost: "Vốn", yrNoFig: "chưa có số liệu",
      yrClash: (n) => `${n} tháng cây gặp mặn`, yrSafe: "Cây không gặp mặn", yrSum: (n) => `Cộng ${n} năm`, yrSumP: "Tổng lời", yrSumC: "Tổng vốn",
      yrHa: "cho 1 ha",
      yrSwitch: "Đổi cách trồng giữa hai năm: ruộng cần thời gian rửa mặn hoặc làm lại bờ, nên tháng đầu năm mới có thể trễ hơn.",
      yrWho: (p, m) => `Câu trả lời của bạn: người làm trong nhà: ${p} · máy móc: ${m}.`, yrHow: "Tổng lời = lời giữa các số liệu đã công bố × số năm (năm El Niño dùng số năm El Niño). Giá thay đổi mỗi năm; đây là ước tính, không phải dự báo giá.",
      seasons: "Ba vụ trong năm", sz: ["Vụ Đông Xuân (T11–T2)", "Vụ Hè Thu (T4–T7)", "Vụ Thu Đông (T8–T10)"],
      people: "Người làm trong nhà", machines: "Máy móc", pv: ["Ít", "Vừa", "Nhiều"], mv: ["Không có", "Thuê được", "Có sẵn"], dyked: "Ruộng có đê bao (không ngập)", floodW: (m) => `Thường ngập vào ${m}, mà cách làm này có lúa hoặc màu trong tháng đó.`, floodT: (m) => `Ngập: ${m}`, floodSown: (m) => `Còn nước ${m}: chờ rút mới sạ`, floodNone: "Bản đồ không đánh giá được lũ ở đây (đất lúa quá ít, hoặc có nước quanh năm).", brack: "Ruộng không lấy được nước lợ",
      goal: "Điều quan trọng nhất", goals: { salt: "Tránh mặn", profit: "Lãi nhiều", water: "Ít nước" }, year: "Tính theo", size: "Diện tích (ha)", name: "Tên ruộng",
      better: (n) => `Với câu trả lời mới, cách trồng hợp hơn: ${n}`, del: "Xoá ruộng", delQ: "Xoá ruộng này?", fieldN: (i) => `Ruộng ${i}`,
      swH: (n) => `Đổi cách trồng của ruộng sang ${n}?`, swP: (n) => `Ruộng đang ghi: ${n}. Đổi thì việc cần làm và lịch mùa vụ sẽ theo cách trồng mới.`, swYes: "Đổi", swNo: (n) => `Giữ ${n}`,
      saveSalt: "Lưu xã này", savedSalt: "Đã lưu xã. Đang tạm ghi 3 vụ lúa mỗi năm; sửa ở Khác, Ruộng của tôi.",
      saveField: "Dùng kế hoạch này cho ruộng", updField: "Dùng kế hoạch này cho ruộng", savedT: "Đã lưu vào Ruộng của tôi", toDash: "Ruộng của tôi", mapHint: "Chạm vào xã có ruộng của bạn", mapDelta: "Bản đồ độ mặn ĐBSCL: chạm một khu vực", mapEdit: "Đang sửa: {n}",
      tabs: { salt: "Mặn", money: "Tiền", soil: "Đất & nước" }, river: "Sông (ước tính)", field: "Trong ruộng (ước tính)",
      seen: (n) => `Vệ tinh NASA MODIS thấy khoảng ${n} vụ/năm`, rain: (n) => `Mưa cả năm khoảng ${n} mm (CHIRPS)`, clay: "Đất sét", range: (a, b, c) => `${a}–${c} triệu đồng/ha (giữa ${b})`,
      areaSalt: { high: "Mặn cao", medium: "Mặn vừa", low: "Mặn thấp" }, conf: "Độ tin cậy", confL: { high: "cao", medium: "vừa", low: "thấp" },
      scSrc: "Nước: mưa CHIRPS và thời tiết ERA5 · Mặn: trạm đo KTTV · Thu nhập: lợi nhuận đã công bố · Sâu bệnh: ước tính từ nhiệt độ", why: "Vì sao"
    },
    en: {
      viewing: "Viewing", nowTag: "(this month)", resetM: "Back to this month", pickM: "Pick a month to view", tapTile: "Tap a tile to open it large with details. Tap a month to view that month.", open: "Open",
      saltA: "Salt in the field", rainMo: "Rain this month", needMo: "Crop water need", cropH: "Growing", needH: "Crop water need",
      mOk: (m) => `${m}: crops are safe`, mBad: (m) => `${m}: crops meet salty water`, mRest: (m) => `${m}: no rice or upland crop`,
      rangeK: "lowest · middle · highest (per ha)", figs: "figures", cmpH: "Compared with other plans", safeWhy: "Months with rice or an upland crop; a month is safe when the field water is not salty (under 2‰).",
      zOk: "Safe", zBad: "Salty", whyScores: "Why these scores", rainNeed: "Rain and crop water need, month by month", ndviH: "Field greenness (NDVI, NASA HLS-VI, 30 m)", ndviHc: "Greenness of the commune's rice land (NDVI, NASA MODIS, 250 m)",
      kNone: "(no satellite calibration for a commune: field water is taken as river water, which may be saltier than it is).",
      kWhy: (n) => `(NASA MODIS calibration: the satellite sees ${n} crops a year, so those crops lose nothing to salt in a typical year).`,
      peakH: "Highest salt at the station", saltMs: "Salty months", rainCmp: "Rain by month: typical and El Niño years",
      delThis: "Delete this field", delH: (n) => `Delete "${n}"?`, delP: "This field's plan will be removed from this device. It cannot be undone.", delYes: "Delete field", cancel: "Keep it", deleted: "Field deleted",
      foldWhy: "Why it fits",
      sNow: "Water this month", sMoney: "Profit", sTodo: "This month's job",
      addShort: "Add field", welcome: "Welcome! Please create your first field", welcomeP: "You have no fields yet. Create one to see your jobs, salty water and profit for your field.",  create: "Create a field",
      wcQ: "Measured your water? Enter ‰", wcYou: (v) => `Your reading today: ${v}‰`, wcSow: ["Sowing rice: under the 1‰ limit.", "Sowing rice: the limit is under 1‰. Guidance says do not sow yet."], wcGrow: ["Growing rice: under the level that cuts yield.", "Growing rice: starts to suffer (1 to 2‰).", "Growing rice: loses yield (2‰ and over, FAO)."], wcOther: "Shrimp or other crops: ask your officer.", wcTide: "Water changes with the tide. Measure again when you pump.", wcUnit: "That number is too big. This box takes ‰ (1‰ = 1 g/L = 1,000 ppm). Check the unit on your pen.", wcSend: "Send to my officer",
      wcBad: "Enter a number, for example 1.5.", wcAsk: (n, c) => `${n} (growing ${c}): can I pump this water in?`, wcAsk0: "Can I pump this water in?",
      howH: "How to measure", how: ["Use a salt pen. If it shows ppm, 1000 ppm is 1‰.", "Scoop water where you will pump, and measure just before pumping: it changes with the tide.", "No pen: ask your extension officer to measure for you."],
      usualShare: (a, m, w) => `${a}: in ${m} the water is usually: ${w}. This is an estimate, not a reading from today. Sow rice only under 1‰, and measure before pumping.`,
      peek: "Just check the water in my commune", fbZalo: "Send by Zalo", fbZaloP: "Send it to whoever showed you the app, or your extension officer.", fbGit: "Open GitHub (needs an account)", fbMsg: (a) => `Feedback on the mekong app (area ${a}): `, wcShare: (a, d, t, v) => `I measured the water at ${a} on ${d}${t ? ` at ${t}` : ""}: ${v}‰.`,
      waterNow: "Usual water in your field this month", saltH: "Latest salt reading", saltProv: "Province forecast", saltHigher: "The level above is the highest of the numbers below.", saltShare: "Share to Zalo", saltCopied: "Copied. Paste it into Zalo.", perHa: "per ha per year", perHaS: "per ha", tapPlanS: "12-month plan", ninoShort: "This may be a drought-and-salt year (El Niño). Salt may come earlier.",
      saltNowA: "Salt in the field, this month", chartH: "Salt and rain over 12 months", chartL: "Chart of salt and rain by month", rainM: "Rain", safeH: "Crop months safe from salt", safeL: "crop months",
      nums: "Area numbers", cropsY: "Crops/year seen by satellite", rainY: "Rain in a year", needY: "Crop water need in a year", kL: "river → field factor", rankH: "Best-fitting plans", rankSrc: "Scores 1–5 from your answers", ninoH: "El Niño this year", aheadH: "The season ahead", aheadHow: "Method, source and notes",
      eyebrow: "Mekong Delta coast · rain, salt and satellite data", brand: "My fields", lead: "Fields you have planned. Tap one to see the plan you chose.",
      add: "Add a field on the map", emptyP: "Pick your area on the map, answer a few questions, then choose a rotation. The plan is saved here.",
      monthOn: (m) => `${MLONG(m - 1)} on your field`, nextM: (m) => MLONG(m - 1),
      saltIn: (a, b) => `Salty water from ${MLONG(a - 1)} to about ${MLONG(b - 1)}`, saltNow: (lv, m) => `Water is ${lv} now, until about ${MLONG(m - 1)}`, saltNone: "No salt of 4‰ or more seen in this field all year", stn: (n, km, low, lent) => `Nearest salinity station: ${n}, ${km} km away.${lent ? " Borrowed: it is not on your water, so low confidence." : low ? " Over 25 km, so low confidence." : ""}`,
      est: "Salt is an estimate from station reports, not measured by satellite. ‰ means grams of salt per litre of water", ribbonH: "12-month calendar", tapPlan: "See the 12-month plan table",
      lvInland: "No salt reported", saltInland: "No salt reported this far up the river; there is no station here.", sowLimit: "Rice sowing needs water under 1‰.", sNow2: (v) => `Latest water reading ${v}. Sow rice only under 1‰.`, youNow: "Your reading today", nextUsual: (m, v) => `${m} is usually about ${v}.`, lvNone: "Under 4‰", lvNoneS: "fresh or slightly salty is not known: measure before pumping", lvNoneD: "The data only say below 4‰; they do not say fresh or slightly salty.",
      lv: { ngot: "Fresh", lo: "Brackish", man: "Salty", unk: "No salt data" }, lvL: { ngot: "fresh", lo: "brackish", man: "salty" },
      lvD: { ngot: "under 1‰: rice is safe", lo: "1–2‰: rice starts to suffer", man: "over 2‰: rice loses yield (FAO)", unk: "No station speaks for this commune: measure your water before pumping." },
      clash: (xs) => `Careful: crops meet salty water in ${xs.join(", ")}. Measure salt before sowing or letting water in: keep the sluice shut for a standing crop while it is salty, and wait for rain before sowing.`, noClash: "Good: this plan avoids the salty months",
      ninoNote: "This is likely a drought-and-salt year (El Niño, per NOAA's forecast). Salt may come earlier and stronger.", thisYr: "This year", years: { typical: "Typical year", elnino: "Dry, salty year (El Niño)" },
      moneyYr: "This year, a possible drought-and-salt year.", moneyTyp: (a) => `Typical year: ${a} per ha.`, moneySrcS: "Middle value of the published profit figures",
      rbKey: "Coloured bar = canal water", rbNow: "This month", rbKeyA: "Coloured bar = canal water", usedT: (n) => `Changed to: ${n}`, editField: "Move on the map", editForm: "Edit name and size", langH: "Language · Ngôn ngữ",
      moneyH: "Estimated profit", money: (a, b) => `This year about <b>${b}</b> per ha. Typical year: ${a} per ha.`, money1: (a) => `About <b>${a}</b> per ha a year.`,
      tot: (h, v) => `Whole field ${h} ha: about ${v}.`, noMoney: "Not enough profit data for this plan yet", moneySrc: "Median of published profit figures",
      whyH: "Why this plan", riskH: "Watch out for", scoreH: "Plan scores (1–5)", sc: { salt: "Salt safety", water: "Saves water", soil: "Better soil", income: "Income", pests: "Fewer pests" },
      print: "Print / save file", change: "Change plan", editMap: "Edit on the map", sources: "Data sources", back: "Back", close: "Close",
      crop: { R: "Rice", S: "Shrimp", U: "Upland crop", "-": "Rest" },
      job: { restA: "Rest the field, clear the straw", rest: "Field rests, prepare the next crop", R0: (n) => `Prepare the field, sow ${n}`, R1: (n) => `Harvest ${n}`, R: (n) => `Tend ${n}: fertilise, keep water`,
        S0: "Clean the pond, stock shrimp", S1: "Harvest shrimp", S: "Tend shrimp: keep water level, check salt", U0: (n) => `Make beds, sow ${n}`, U1: (n) => `Harvest ${n}`, U: (n) => `Tend ${n}: water, fertilise` },
      sowWait: (n) => `Measure salt before sowing ${n}. If the water is still salty, wait for rain.`,
      reapedH: "Harvested yet?", reapedP: (d) => `The harvest date you gave (≈ ${d}) has passed. Say what is in the field now so the jobs are right.`, reapedJob: "Harvest date has passed: if it is in, clear the field",
      tendSalt: (n) => `Salty month: measure salt before letting water onto ${n}. If it is salty, keep the sluice shut and hold fresh water.`,
      tMonth: "Month", tJob: "Main job", tSalt: "Water", seed: "Seed", fert: "Fertiliser", steps: "Key steps", tapMonth: "Tap a month to see seed, fertiliser and steps.",
      preview: "Print view", save: "Save file", doPrint: "Print", printHint: "A4 print view. Save the file, then open it to print or save as PDF.", saved: "Saved",
      ask: "Talk to your extension officer before you change how you farm.", chooseH: "Change plan", chooseP: "Plans ranked by how well they fit your field:", bestFor: (n) => `Best fit for your field: ${n}`,
      use: "Use this plan", current: "In use", fit: "Fit", optsH: "About your field", editAns: "Change my answers", sizeErr: "Enter a size above 0 and under 1,000 ha (1 ha = 10 công).", notHere: "Not possible on this field", planNo: "No brackish water reaches your field, so this plan cannot work here. Please pick another plan.",
      yrsH: "Plan over several years", extrasH: "Reminders, progress and tips", yrsN: (n) => (n === 1 ? "1 year" : `${n} years`), yrsP: "Pick a plan for each year, and a typical or El Niño year. Year 1 follows the NOAA forecast; later years are what-ifs to compare.",
      yrN: (i) => `Year ${i}`, yrPick: (i) => `Plan for year ${i}`, yrType: (i) => `Kind of year ${i}`, yrProfit: "Profit", yrCost: "Cost", yrNoFig: "no figure yet",
      yrClash: (n) => (n === 1 ? "1 crop month meets salt" : `${n} crop months meet salt`), yrSafe: "Crops stay clear of salt", yrSum: (n) => (n === 1 ? "1 year" : `${n} years together`), yrSumP: "Total profit", yrSumC: "Total cost",
      yrHa: "for 1 ha",
      yrSwitch: "Changing plan between two years: the field needs time to flush salt or rebuild banks, so the first month of the new year may start later.",
      yrWho: (p, m) => `Your answers: people at home: ${p} · machines: ${m}.`, yrHow: "Total profit = middle of the published profit figures, year by year (El Niño years use the El Niño figure). Prices change every year; this is an estimate, not a price forecast.",
      seasons: "Three seasons", sz: ["Winter–spring (Nov–Feb)", "Summer–autumn (Apr–Jul)", "Autumn–winter (Aug–Oct)"],
      people: "People at home", machines: "Machines", pv: ["Few", "Some", "Many"], mv: ["None", "Can hire", "Own"], brack: "No brackish water reaches the field", dyked: "My field is dyked (no floods)", floodW: (m) => `Usually flooded in ${m}, and this plan has rice or an upland crop then.`, floodT: (m) => `Floods: ${m}`, floodSown: (m) => `Water in ${m}: sow once drained`, floodNone: "The flood maps cannot judge floods here (too little rice land, or water there all year).",
      goal: "What matters most", goals: { salt: "Avoid salt", profit: "More profit", water: "Less water" }, year: "Based on", size: "Size (ha)", name: "Field name",
      better: (n) => `With your new answers, a better fit: ${n}`, del: "Delete field", delQ: "Delete this field?", fieldN: (i) => `Field ${i}`,
      swH: (n) => `Switch this field to ${n}?`, swP: (n) => `The field is set to ${n}. If you switch, the to-dos and season calendar follow the new one.`, swYes: "Switch", swNo: (n) => `Keep ${n}`,
      saveSalt: "Save this commune", savedSalt: "Commune saved. It is set to 3 rice crops a year for now; change it in More, My fields.",
      saveField: "Use this plan for my field", updField: "Use this plan for my field", savedT: "Saved to My fields", toDash: "My fields", mapHint: "Tap the commune where your field is", mapDelta: "Delta salinity map: tap an area", mapEdit: "Editing: {n}",
      tabs: { salt: "Salt", money: "Money", soil: "Soil & water" }, river: "River (estimate)", field: "In the field (estimate)",
      seen: (n) => `NASA MODIS sees about ${n} crops a year`, rain: (n) => `Rain about ${n} mm a year (CHIRPS)`, clay: "Clay", range: (a, b, c) => `${a}–${c} per ha (middle ${b})`,
      areaSalt: { high: "High salt", medium: "Medium salt", low: "Low salt" }, conf: "Confidence", confL: { high: "high", medium: "medium", low: "low" },
      scSrc: "Water: CHIRPS rain and ERA5 weather · Salt: KTTV stations · Income: published profit · Pests: estimated from temperature", why: "Why"
    }
  };
  const T = (k) => W[lang()][k];

  /* line icons, same set and stroke as the Plan Lab */
  const ICON = {
    bug: '<ellipse cx="12" cy="14" rx="4.6" ry="5.8"/><path d="M12 8.2V20"/><path d="M9.4 6.4 8 4.5M14.6 6.4 16 4.5"/><path d="M7.4 11.5 4.5 10M7.4 15H4M7.8 18.2 5 20M16.6 11.5l2.9-1.5M16.6 15H20M16.2 18.2 19 20"/><circle cx="12" cy="7.6" r="2.2"/>',
    rice: '<path d="M12 21V8"/><path d="M12 8c-2.4-.6-3.6-2.4-3.6-5 2.4.6 3.6 2.4 3.6 5Z"/><path d="M12 8c2.4-.6 3.6-2.4 3.6-5-2.4.6-3.6 2.4-3.6 5Z"/><path d="M12 14c-2.4-.6-3.6-2.4-3.6-5"/><path d="M12 14c2.4-.6 3.6-2.4 3.6-5"/>',
    shrimp: '<path d="M4 16c.8-6 5.6-10 11.5-9.2 3.2.4 4 3.4 2 5.2-1.8 1.7-4.6 1-5.8 3.2L9 20"/><path d="M4 16l3 1"/><circle cx="16" cy="9.5" r=".6"/>',
    upland: '<path d="M12 21v-8"/><path d="M12 13c-4.2 0-6.2-3-6.2-7 4.2 0 6.2 3 6.2 7Z"/><path d="M12 15c0-4 2-6 6-6 0 4-2 6-6 6Z"/>',
    speaker: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    fallow: '<path d="M3 18h18"/><path d="M5.5 14h13"/><path d="M8 10h8"/>',
    warn: '<path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 10v4.5"/><path d="M12 17.4v.1"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', basket: '<path d="M3.5 10h17l-2 9.5h-13L3.5 10Z"/><path d="M8 10l3-6M16 10l-3-6M9 14v2.5M12 14v2.5M15 14v2.5"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M14.6 9.2c-.4-.9-1.3-1.4-2.6-1.4-1.6 0-2.6.7-2.6 1.8 0 2.6 5.2 1.2 5.2 3.8 0 1.1-1.1 1.8-2.6 1.8-1.3 0-2.2-.6-2.6-1.5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><path d="M6 14h12v7H6z"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>', sound: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>', map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>', chev: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    seed: '<path d="M12 20c-4 0-7-3-7-8 4 0 7 3 7 8Z"/><path d="M12 20c0-6 3-10 8-11 0 6-3 10-8 11Z"/>', drop: '<path d="M12 3.5c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.5Z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    edit: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4Z"/><path d="M14 7l3 3"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
    more: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    chart: '<path d="M4 20h16"/><path d="M7 20v-7"/><path d="M12 20V6"/><path d="M17 20v-10"/>'
  };
  const ic = (n, s = 18) => `<svg class="dv-i" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON[n] || ""}</svg>`;

  /* ---------------- model helpers ---------------- */
  const sites = () => DATA.sites;
  const siteOf = (id) => sites().find((s) => s.id === id) || sites()[0];
  const short = (s) => { const m = lang() === "vi" ? L(s.name).match(/Khu vực (.+?) cũ/) : L(s.name).match(/Former (.+?) area/); return m ? m[1] : L(s.name).split(" (")[0] };
  const areaLv = (id) => { try { return (RX.DATA.sites.find((x) => x.id === id) || {}).level || "medium" } catch (e) { return "medium" } };
  const SK = ["salt", "water", "soil", "pests", "income"];   /* the five card scores, in the order the bars show them */
  const GOALS = { salt: { salt: 3, water: 2, income: 1, soil: 1, pests: 1 }, profit: { income: 3, salt: 1, water: 1, soil: 1, pests: 1 }, water: { water: 3, salt: 2, income: 1, soil: 1, pests: 1 } };
  const EVEN = { salt: 2, water: 2, income: 2, soil: 2, pests: 2 };   /* no priority chosen: the planner's own starting weights, so both give one score */
  const PEN = [[0.5, 0.4, 0.3], [0, 0, 0], [0, 0, 0]];
  const SEAS_OF = { rice3: ["R", "R", "R"], rice2: ["R", "R", "-"], rice_shrimp: ["S", "S", "R"], rice_upland: ["U", "R", "R"] };
  const resolve = (c, crop) => { if (!c.variants) return c; const ks = Object.keys(c.variants); return { ...(c.variants[ks.includes(crop) ? crop : c.crop_default] || c.variants[ks[0]]), id: c.id } };
  const cardsFor = (s, year, crop) => ((year === "elnino" && s.el && s.el.cards) ? s.el.cards : s.cards).map((c) => resolve(c, crop));
  const isNino = (f) => (Season.yearOf() >= 1 ? false : f.year ? f.year === "elnino" : !!(DATA.outlook && DATA.outlook.elnino));   /* default: El Niño this season only when NOAA's outlook says so; plan years 2–3 use the typical year (the outlook covers one season) */
  const yr = (f) => (isNino(f) ? "elnino" : "typical");
  const cardOf = (f, year) => { const cs = cardsFor(siteOf(f.site), year || yr(f), f.crop); return cs.find((c) => c.id === f.rot) || cs[0] };
  /* the field's 12-month plan from this month: today's crop first, then the rotation (season.js) */
  /* not a month to sow: the field water is usually at 1‰ or more (guidance: sow below 1‰), or the land usually floods */
  const sowBlock = (id, dyked, nino) => (m) => (["lo", "man"].includes(level(fieldSalt(id, m, nino))) ? "salt" : !dyked && (siteOf(id).flood || []).includes(m + 1) ? "flood" : "");
  const planOf = (f, year) => { const a0 = Season.absOf(Season.real()); return Season.windowOf(cardOf(f, year), f.now, Season.mStart(a0 + 12 * Season.yearOf()), undefined, sowBlock(f.site, f.dyked, year ? year === "elnino" : isNino(f))) };
  const reaped = (nw) => Season.growing(nw) && +Season.harvestOf(nw) + Season.DAY <= +Season.now();   /* the day after the harvest the farmer gave */
  const PV = (c, m) => (c.pv ? c.pv[m] : c.months[(m + 11) % 12]), NX = (c, m) => (c.nx ? c.nx[m] : c.months[(m + 1) % 12]);
  const W0 = (c) => (c.m0 != null ? c.m0 : CM);   /* first month of the plan window */
  const weightsOf = (f) => { const w = f.weights || GOALS[f.goal] || EVEN; return { ...w, pests: w.pests ?? 2 } };   /* fields saved before the Pests score have no pests weight */
  function scoreOf(c, f) {
    const w = weightsOf(f), ks = SK.filter((k) => c.scores[k] != null), tot = ks.reduce((a, k) => a + w[k], 0);
    let s = tot ? ks.reduce((a, k) => a + w[k] * c.scores[k], 0) / tot : ks.reduce((a, k) => a + c.scores[k], 0) / ks.length;
    if (c.upland) s -= PEN[f.wfP ?? 1][f.wfM ?? 0];
    return Math.max(1, s);
  }
  const rank = (f) => cardsFor(siteOf(f.site), yr(f), f.crop).map((c) => ({ c, s: scoreOf(c, f), no: !!(c.not_here || (c.needs_brackish && f.noBrackish)), fl: floodHit(siteOf(f.site), c, f.dyked) })).sort((a, b) => (a.no - b.no) || (!!a.fl.length - !!b.fl.length) || (b.s - a.s));
  /* null = no station speaks for this commune: every salt word, strip and tile then says "no salt data", never fresh */
  const noSalt = (id) => areaLv(id) === "unknown";
  const fieldSalt = (id, m, nino) => { if (noSalt(id)) return null; try { return RX.Model.saltAt(id, m, nino, true) || 0 } catch (e) { return 0 } };
  const level = (g) => (g == null ? "unk" : g < 1 ? "ngot" : g < 2 ? "lo" : "man");
  /* g is 0 when no reading reached 4‰: that is a data floor, not a measured fresh (critique 7 F2), so it gets a neutral word */
  const inland = (id) => !!(siteOf(id) || {}).inland;   /* past the farthest salt: no station, so never "under 4‰" */
  const lvWord = (lv, g) => (!(g > 0) && lv === "ngot" ? T("lvNone") : T("lv")[lv]), lvCls = (lv, g) => (lv === "unk" || (!(g > 0) && lv === "ngot") ? "none" : lv);
  /* every month row says the same thing for one field: inland has its own word, and a 0 reading gets no "under 1‰: rice is safe" */
  const sWord = (id, lv, g) => (inland(id) ? T("lvInland") : lvWord(lv, g)), sNote = (lv, g) => (lvCls(lv, g) === "none" && lv !== "unk" ? "" : T("lvD")[lv]);
  /* One answer to "what is the water now", for every screen (critique 24 Dec F1, F3, F10): the farmer's own reading today,
     else a current bulletin or sample, else the usual month's estimate. A previewed month has only the estimate. */
  function waterNow(id, nino) {
    if (!Season.simOn()) {
      const own = wcNum(wcRead(id)), n = Ahead.now(id), said = own != null && own <= 40;
      const v = said ? own : n && n.state === "on" ? n.v : null;
      if (v != null) return { v, lv: level(v), cls: level(v), word: T("lv")[level(v)], by: said ? "own" : "bul" };
    }
    const g = fieldSalt(id, CM, nino), lv = level(g), far = inland(id);
    return { v: g, lv, cls: far ? "none" : lvCls(lv, g), word: far ? T("lvInland") : lvWord(lv, g), by: "usual" };
  }
  const waterWords = (w) => (w.cls === "none" || w.cls === "unk" ? w.word : T("waterW")(w.word));
  const monthLv = (id, m, nino) => (m === CM ? waterNow(id, nino).lv : level(fieldSalt(id, m, nino)));
  /* a salt figure: the model gives 0 outside the salt months, which reads "< 4‰", never "0,0‰" (as vn.js salTxt); small wraps the unit */
  const ppt = (g, small) => (g == null ? "–" : g > 0 ? nf(g, 1) + (small ? "<small>‰</small>" : "‰") : "< 4‰");
  const LVC = { ngot: "low", lo: "medium", man: "high", none: "unknown" };
  const resKey = (c, code) => { const p = c.plan && c.plan[code]; if (p && p.res && p.res[0]) return p.res[0]; return code[0] === "S" ? "shrimp" : code[0] === "U" ? (c.crop || "watermelon") : c.id === "salt_tolerant" ? "rice_st" : "rice" };
  const cropName = (c, code) => { if (code === "-") return T("crop")["-"]; const p = c.plan && c.plan[code]; if (p && p.name) return L(p.name); const r = DATA.resources[resKey(c, code)]; return r ? L(r.name) : T("crop")[code[0]] };
  const iconOf = (code) => ic({ R: "rice", S: "shrimp", U: "upland" }[code[0]] || "fallow", 16);
  let curSite = null, curNino = true;
  function jobAt(c, m) {
    const code = c.months[m], prev = PV(c, m), next = NX(c, m), J = T("job");
    const cl = c.cells && c.cells.find((y) => y.m === m);
    if (code === "-") return cl && cl.src === "wait" ? (cl.why ? T("waitJobW")[cl.why] : T("waitJob")) : prev !== "-" && prev[0] !== "S" ? J.restA : J.rest;
    const k = code[0], n = cropName(c, code), st0 = prev !== code, en = next !== code, f = (x) => (typeof x === "function" ? x(n) : x);
    if (code[1] === "0" && m === CM && reaped(c.now)) return T("reapedJob");
    if (st0 && k !== "S" && curSite && monthLv(curSite, m, curNino) === "man") return T("sowWait")(n);
    if (st0 && cl && cl.late) return T("lateSow")(n);
    if (!st0 && !en && k !== "S" && curSite && monthLv(curSite, m, curNino) === "man") return T("tendSalt")(n);
    return st0 ? f(J[k + "0"]) : en ? f(J[k + "1"]) : f(J[k]);
  }
  const clashOf = (f, c) => { const nino = isNino(f), out = []; c.months.forEach((code, m) => { if ((code[0] === "R" || code[0] === "U") && !(code[1] === "0" && m === CM && reaped(c.now)) && monthLv(f.site, m, nino) === "man") out.push(lang() === "vi" ? "T" + (m + 1) : new Date(2000, m, 1).toLocaleString("en-US", { month: "short" })) }); return out };
  function saltLine(f) {
    if (inland(f.site)) return { txt: T("saltInland"), lv: "ngot" };
    const nino = isNino(f), lvs = [...Array(12)].map((_, m) => level(fieldSalt(f.site, m, nino)));
    if (lvs[CM] === "unk") return { txt: T("lvD").unk, lv: "unk" };
    if (lvs.every((x) => x === "ngot")) return { txt: T("saltNone"), lv: "ngot" };
    if (lvs[CM] !== "ngot") { let e = CM; for (let i = 1; i < 12; i++) { const m = (CM + i) % 12; if (lvs[m] === "ngot") break; e = m } return { txt: T("saltNow")(T("lvL")[lvs[CM]], e + 1), lv: lvs[CM] } }
    for (let i = 1; i < 12; i++) { const m = (CM + i) % 12; if (lvs[m] !== "ngot") { let e = m; for (let j = 1; j < 12; j++) { const k = (m + j) % 12; if (lvs[k] === "ngot") break; e = k } return { txt: T("saltIn")(m + 1, e + 1), lv: lvs.includes("man") ? "man" : lvs[m] } } }
    return { txt: T("saltNone"), lv: "ngot" };
  }
  /* where the salt number comes from: the pins on new provinces read a station that may be far (critique 6 F4) */
  const stnNote = (s) => { const z = s && s.stn; return z && z.km != null ? T("stn")(z.name, nf(z.km), z.far, z.borrowed) : "" };
  const profit = (c) => (c && c.profit_range && c.profit_range.mid ? c.profit_range : null);
  const srcM = (k) => T(k) + (Money.note() ? " · " + Money.note() : "");   /* English: the dollar rate and its date */
  const cong = (m) => Money.n(m, 1);   /* million ₫ per ha, in the language's money (money.js); Ken chose per hectare everywhere */

  /* ---------------- state ---------------- */
  const st = Farm.st;   /* the one saved field list, shared with the planner (load.js) */
  const save = Farm.save;
  const fieldSel = () => st.fields.find((f) => f.id === st.sel) || st.fields[0] || null;
  let view = "dash", editing = null, on = false;

  /* ---------------- panel ---------------- */
  function shell() {
    if ($("#dv")) return;
    const d = document.createElement("div"); d.id = "dv";
    d.innerHTML = `<main id="dvPanel" class="dv-page" aria-labelledby="dvH"></main>
      <nav id="dvNav" class="dv-nav"></nav>
      <div id="dvSheet" class="dv-sheet" hidden><div class="dv-scrim" data-dv="close"></div><div class="dv-sh" role="dialog" aria-modal="true"><div class="dv-grab" aria-hidden="true"></div><div id="dvShBody"></div></div></div>`;
    document.body.appendChild(d);
    const b = document.createElement("button"); b.type = "button"; b.id = "dvBack"; b.className = "dv-backmap"; b.hidden = true; document.body.appendChild(b);
  }
  const MS = () => (lang() === "vi" ? ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12"] : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  const pageHead = () => `<header class="dv-top"><div class="dv-tt"><p class="sd-eyebrow">${esc(T("eyebrow"))}</p><h2 id="dvH" class="dv-name">${esc(T("brand"))}</h2></div></header>`;
  function welcome() {
    return `<section class="dv-welcome"><div class="dv-wi">${ic("rice", 40)}</div><h3>${esc(T("welcome"))}</h3><p>${esc(T("welcomeP"))}</p>
      <div class="dv-wbtns"><button type="button" class="btn gold dv-addbig" data-dv="add">${ic("plus", 20)}<span>${esc(T("create"))}</span></button><button type="button" class="btn" data-dv="peek">${ic("drop", 20)}<span>${esc(T("peek"))}</span></button></div>
      <p class="sd-note dv-demop"><button type="button" class="dv-link" data-dv="demo">${esc(T("demoB"))}</button><br>${esc(T("demoP"))}</p>
      <p class="sd-note"><button type="button" class="dv-link" data-tour>${esc(T("tourL"))}</button></p></section>`;
  }
  function facts(f) {
    const c = planOf(f), s = siteOf(f.site), nino = isNino(f); curSite = f.site; curNino = nino;
    const job = jobAt(c, CM); let nk = 1; while (nk < 12 && jobAt(c, (CM + nk) % 12) === job) nk++;
    const p = profit(c), pe = profit(cardOf(f, "elnino")), pt = profit(cardOf(f, "typical")), shown = pe || p;
    const g = fieldSalt(f.site, CM, nino), w = waterNow(f.site, nino);
    return { c, s, nino, job, nm: (CM + nk) % 12, p, pe, pt, shown, g, w, lv: w.lv, sl: saltLine(f), clash: clashOf(f, c) };
  }

  const planNo = (f) => { const id = cardOf(f).id, r = rank(f).find((y) => y.c.id === id); return r && r.no ? `<div class="s-card s-warn dv-planno" role="alert">${ic("warn", 30)}<div><b>${esc(T("planNo"))}</b></div><button type="button" class="btn gold" data-dv="choose">${ic("swap", 18)}<span>${esc(T("change"))}</span></button></div>` : "" };
  const floodMonths = (fl) => fl.map((m) => MNUM(m - 1)).join(", ");
  const floodWarn = (f) => { const c = planOf(f), fl = floodHit(siteOf(f.site), c, f.dyked), wet = floodSown(siteOf(f.site), c, f.dyked); return fl.length ? `<div class="s-card s-warn dv-planno dv-flood">${ic("warn", 30)}<div><b>${esc(T("floodW")(floodMonths(fl)))}</b></div><button type="button" class="btn" data-dv="dyked">${esc(T("dyked"))}</button></div>` : wet.length ? `<p class="sd-note">${esc(T("floodSown")(floodMonths(wet)))}</p>` : "" };
  function shownMoney(f, x) {
    const m = x.shown; if (!m) return null;
    return { per: cong(m.mid), tot: f.size ? T("tot")(haS(f.size), Money.n(m.mid * f.size, 0)) : "" };
  }

  const MLONG = (m) => (lang() === "vi" ? "Tháng " + (m + 1) : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m]);
  /* the season ahead: the KTTV salt forecast now; the planting window and the rain outlook join it (Ahead, ahead.js). Hidden when nothing is current. */
  const aheadParts = (f) => ({ sf: Ahead.salt(f.site), sn: Ahead.salt(f.site) ? null : Ahead.saltNone(), sa: Ahead.advice(siteOf(f.site).region), ro: Ahead.outlook(f.site), pw: Ahead.planting(siteOf(f.site).region) });
  /* one sentence per line, the rest (method, thresholds, notes) under a fold */
  const aheadText = (f) => { const { sf, sn, sa, ro, pw } = aheadParts(f), one = (x) => { const t = L(x), i = t.search(/\.\s/); return i < 0 ? t : t.slice(0, i + 1) };
    const parts = [sf, sf && sf.risk, sn, ...sa, ro, pw].filter(Boolean); if (!parts.length) return "";
    const rest = [sn, ...sa, ro, pw].filter((x) => x && L(x) !== one(x));
    return parts.map((x) => `<p class="a-mut">${esc(one(x))}</p>`).join("") + (rest.length ? `<details class="fold"${Folds.attrs("ahead")}><summary>${esc(T("aheadHow"))}</summary>${rest.map((x) => `<p class="a-mut">${esc(L(x))}</p>`).join("")}</details>` : "") };
  const aheadSrc = (f) => { const { sf, sn, sa, ro, pw } = aheadParts(f); return [...new Set([(sf || sn) && "KTTV", ...sa.map((x) => x.src), ro && "ECMWF SEAS5 · Open-Meteo", pw && "Cục Trồng trọt và BVTV"].filter(Boolean))].join(" · ") };
  Object.assign(W.vi, { sgSaltNow: "Nước đang mặn: đo độ mặn trước khi bơm nước vào ruộng. Lúa cần nước dưới 1‰.", sgSaltSoon: (m) => `Mặn có thể về từ tháng ${m}: trữ đủ nước ngọt dùng khoảng 15 ngày trong ao, kênh, bồn.`,
    sgOpen: "Đổi cách trồng", rmSow: "Gieo sạ", rmStock: "Thả giống", onlyFresh: ", chỉ khi nước dưới 1‰.", compare: "So sánh các cách trồng", cropQ: "Ruộng đang trồng gì?", cropLater: "Diện tích và các vụ khác hỏi sau, khi cần.", fldSaved: "Đã lưu ruộng. Sửa ở Khác, Ruộng của tôi.", cwUnit: "Tiền vốn và tiền lời cho 1 ha, mỗi năm.", cwMine: "Cách bạn đang làm", cwProfit: "Tiền lời", cwCost: "Tiền vốn", cwSalt: "Cây gặp mặn", cwN: (n) => `${n} tháng`, cwWhy: "Vì sao & nguồn", cwPick: "Chọn cách trồng này", cwOther: "Các cách khác", cwSrc: "Ước tính từ số liệu đã công bố.", cwSrcH: "Nguồn", navWater: "Nước", seedFold: "Giống, phân bón và các bước", greenYr: "Độ xanh 12 tháng (tháng 1 đến 12)" });
  Object.assign(W.en, { sgSaltNow: "The water is salty: measure salt before pumping water in. Rice needs water under 1‰.", sgSaltSoon: (m) => `Salt may come from ${MLONG(m - 1)}: store enough fresh water for about 15 days in ponds, canals or tanks.`,
    sgOpen: "Change plan", rmSow: "Sow", rmStock: "Stock", onlyFresh: ", only when the water is under 1‰.", compare: "Compare ways to grow", cropQ: "What is in the field now?", cropLater: "Size and the other seasons can wait.", fldSaved: "Field saved. Edit it in More, My fields.", cwUnit: "Cost and profit for 1 ha, per year.", cwMine: "What you do now", cwProfit: "Profit", cwCost: "Cost", cwSalt: "Crops in salt", cwN: (n) => `${n} month${n === 1 ? "" : "s"}`, cwWhy: "Why, and sources", cwPick: "Choose this way", cwOther: "Other ways", cwSrc: "Estimated from published figures.", cwSrcH: "Sources", navWater: "Water", seedFold: "Seed, fertiliser and steps", greenYr: "Greenness over 12 months (January to December)" });
  const MNUM = (m) => (lang() === "vi" ? "T" + (m + 1) : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m]);
  Object.assign(W.vi, {
    demoB: "Dùng ruộng mẫu", tourL: "Cách dùng ứng dụng", demoP: "Ruộng mẫu ở khu vực Mỹ Xuyên, đang có lúa còn 6 tuần nữa gặt. Xoá được bất cứ lúc nào.", demoN: "Ruộng mẫu",
    navLabel: "Các trang", waterW: (w) => `Nước ${w.toLowerCase()}`, navToday: "Hôm nay", navSeason: "Mùa vụ", navPlan: "Kế hoạch", navData: "Số liệu", navFields: "Ruộng", navMore: "Khác", moreDet: "Chi tiết: mưa, sâu bệnh, tiền lời, nhắc việc",
    moreG1: "Ruộng của tôi", moreG2: "Lập kế hoạch và bản đồ", moreG3: "Về ứng dụng", moreData: "Số liệu của ruộng", moreDataS: "Mưa, độ mặn, cây và lợi nhuận theo tháng", moreFields: "Ruộng của tôi", moreFieldsS: "Thêm, sửa hoặc xoá ruộng", moreMap: "Bản đồ Đồng bằng sông Cửu Long", moreMapS: "Độ mặn cả vùng, từng tháng", moreLab: "Tự xếp lịch mùa vụ", moreLabS: "Vẽ lịch 12 tháng của bạn và xem điểm", moreTools: "Công cụ", moreToolsS: "Tính thử, giống, nguồn, màu, góp ý", moreSheet: "Tờ kế hoạch vụ Hè Thu 2027", moreSheetS: "So ba cách làm cho một xã, để in hoặc gửi", moreSrc: "Nguồn dữ liệu", moreSrcS: "Số liệu lấy từ đâu", moreSet: "Cài đặt và nguồn dữ liệu", moreSetS: "Ngôn ngữ, cỡ chữ, nền sáng hoặc tối, số liệu lấy từ đâu", moreFb: "Góp ý, báo lỗi", moreFbS: "Gửi tin nhắn Zalo, hoặc mở trang GitHub",
    clkToday: "Bây giờ", clkNow: "Bây giờ", clkSim: (y) => `Xem trước năm ${y}`, clkPlayS: "Chạy", clkPauseS: "Dừng", clkPlay: (y) => `Chạy thử ${y} năm tới`, clkPause: "Tạm dừng", clkReset: "Về hôm nay", navNeed: "Tạo ruộng trước, rồi lịch mùa vụ sẽ hiện ở đây.", clkOpen: "Xem trước", clkShut: "Thu gọn", clkPrev: "Lùi một tuần", clkNext: "Lật sang tuần sau", clkSlider: (y) => `Kéo để xem thử một ngày trong ${y} năm tới`,
    hzH: "Xem trước bao xa", hzL: (y) => `${y} năm`,
    clkNote: (y2) => `Đang xem thử: không lưu gì. Mưa, nước và độ mặn là trung bình nhiều năm, không phải dự báo.${y2 ? " Năm 2–3 dùng năm điển hình (dự báo El Niño chỉ cho mùa này)." : ""}`,
    heroRest: "Ruộng đang nghỉ", dayOf: (a, b) => `ngày ${a}/${b}`, daysTo: { R: "ngày nữa gặt", S: "ngày nữa thu tôm", U: "ngày nữa thu hoạch" }, daysSow: (k, n) => `ngày nữa ${k === "S" ? "thả" : "sạ"} ${n}`,
    enteredA: (d) => `nhập ngày ${d}`, sowA: (d) => `sạ ≈ ${d}`, stockA: (d) => `thả ≈ ${d}`, harA: (d) => `thu ≈ ${d}`, restEnd: "Nghỉ đến hết 12 tháng", nextMark: "Việc sắp tới",
    afterL: (n, d) => `Sau đó: ${n}, bắt đầu ≈ ${d}`, afterRest: (r) => `nghỉ ${r}`, afterNone: "Sau đó: cho ruộng nghỉ", restFrom: (d) => `nghỉ từ ${d}`,
    heroSrc0: "Ngày là ước tính từ lịch vụ và số tuần bạn nhập.", heroSrc: "Ngày là ước tính từ lịch vụ và số tuần bạn nhập. Lúa 90–100 ngày; bón thúc 7–10, 18–22, 38–42 ngày sau sạ; rút nước 7–15 ngày trước gặt (hướng dẫn kỹ thuật).",
    mk: { top1: "Bón thúc lần 1", top2: "Bón thúc lần 2", top3: "Bón thúc lần 3", drain: "Rút nước trước khi gặt" },
    todoH: "Việc cần làm", seedSrc: "Nguồn của lượng giống và phân:", flSort: "Xếp theo việc gấp: nước mặn trước, rồi ngày gần nhất.", jumpH: "Đến mục", jSalt: "Độ mặn", jMoney: "Tiền lời", jChart: "Mặn và mưa theo tháng", jRank: "Cách trồng khác", jRib: "Lịch 12 tháng", jYrs: "Nhiều năm", dataMore: "Xem thêm số liệu", dataLess: "Ẩn bớt số liệu", flGuess: "tạm tính", hxSim: "Xem trước", flActH: "Làm gì với ruộng này", hxKey: "Vạch trên thanh: bón thúc, rút nước", todoTemp: "Tạm tính theo lịch chung của khu vực. Cho biết ruộng đang có gì ở trang Mùa vụ.", todoNow: (m) => `Tháng ${m}`, todoNext: (m) => `Tháng ${m}`, planL: "Cách trồng",
    pestH: "Sâu bệnh tháng này", pestLv: { lo: "Thấp", mid: "Vừa", hi: "Cao" }, pestWord: (l) => `Áp lực sâu bệnh: ${l}`,
    pestWho: { R: "Rầy nâu trên lúa", S: "Bệnh tôm khi trời nóng", U: "Sâu hại cây màu", "-": "Ruộng nghỉ" },
    pestWhy: { R: (t) => `Nhiệt độ trung bình ${t} °C. Rầy nâu phát triển đủ ở 25–30 °C, không lớn được ở 20 °C và 35 °C.`, S: (h) => `${h} ngày từ 35 °C trở lên trong tháng. Không có ngày nào thì vẫn tính mức nền (ước tính của nhóm).`, U: "Chưa có số liệu sâu cây màu theo nhiệt độ, nên tính ở mức cao.", "-": "Không có lúa trong ruộng: vòng đời rầy nâu bị cắt." },
    pestYr: "12 tháng tới", pestThr: "Vạch đứt: từ vạch trở lên là Cao", pestScore: (x) => `Cả năm, kế hoạch này được ${x}/5 về sâu bệnh (5 = ít sâu bệnh nhất)`, pestBreak: (n) => `${n} tháng nghỉ hoặc cây khác cắt vòng đời rầy.`,
    pestSrc: "Ước tính từ nhiệt độ (số liệu ERA5), trung bình nhiều năm, không phải dự báo.", pestSrcN: "Ước tính từ nhiệt độ (số liệu ERA5) của một năm hạn mặn (El Niño).",
    tilesH: "Nước và cây tháng này", tRain: "Mưa", tNeed: "Cây cần", tEt: "nước bay hơi, tính từ thời tiết", tFrom: "Nguồn: ", tSrcR: "CHIRPS (vệ tinh)", tSrcE: "ERA5 (thời tiết)", tSrcG: "vệ tinh NASA (HLS)", tSrcGc: "vệ tinh NASA (MODIS), đất lúa của xã", tGreen: "Độ xanh", tShort: (n) => `thiếu ${n} mm`, tOk: "mưa đủ", tNd: "0 đến 1, cao là xanh",
    tAvg: (y) => `Trung bình nhiều năm${y ? " · năm El Niño" : ""}. Không phải dự báo.`,
    nowQ: "Ruộng đang có gì bây giờ?", nowWhy: "Kế hoạch 12 tháng bắt đầu từ hôm nay và từ vụ đang có trên ruộng.",
    nowK: { R: "Lúa", S: "Tôm", U: "Cây màu", "-": "Đang trống" }, nowLeft: "Còn bao lâu nữa thì thu hoạch?",
    wk: (n) => `${n} tuần`, wkAbout: (n) => (n === 0 ? "thu hoạch tuần này" : n < 3 ? "dưới 1 tháng" : `khoảng ${nf(Math.max(1, Math.round((n / 4.35) * 2) / 2), 1).replace(/,0$/, "")} tháng`), wkLess: "Bớt 1 tuần", wkMore: "Thêm 1 tuần",
    harvH: "Thu hoạch thế nào?", keep: { R: "Để lúa chín rồi gặt", S: "Nuôi đủ ngày rồi thu", U: "Để chín rồi thu" },
    keepS: { R: "Gặt khi lúa chín 85–90%", S: "Tôm đủ cỡ, giá tốt hơn", U: "Thu đúng lúc" },
    early: { R: "Gặt sớm", S: "Thu tôm sớm", U: "Thu sớm" },
    earlyS: { R: "Sớm khoảng 2 tuần: hạt có thể chưa chắc, hao một ít (ước tính của nhóm)", S: "Thu trong tuần tới: tôm nhỏ hơn, bán giá thấp hơn", U: "Sớm khoảng 2 tuần: trái nhỏ hơn (ước tính của nhóm)" },
    earlyNo: (n) => `Chỉ gặt sớm được khi còn ${n} tuần trở xuống: lúa cần chín 85–90%.`,
    hitsL: (n) => (n ? `Cây gặp nước mặn ${n} tháng trong 12 tháng (ước tính)` : "Không tháng nào nước mặn từ 4‰ trở lên (ước tính)"), hDate: (d) => `Thu ≈ ${d}`, waterAt: (w) => `nước lúc đó: ${w}`, rec: "Nên chọn",
    nextOk: (n, mo) => `Vụ sau: ${n}, ${mo}`, nextLate: (n, mo) => `Vụ sau: ${n} sạ muộn ${mo}`, nextWait: (mo, n) => `Vụ sau: chờ đến ${mo} (${n})`, nextNone: "Vụ sau: cho ruộng nghỉ",
    nowSrc: "Lúa thường 90–100 ngày (hướng dẫn kỹ thuật). Ngày thu là ước tính.", nowSrc2: "Ngày thu là ước tính từ số tuần bạn nhập.", nowFree: "Kế hoạch bắt đầu ngay tháng này.",
    nowSave: "Lưu", nowLater: "Để sau", nowSaved: "Đã lưu. Kế hoạch bắt đầu từ hôm nay.", nowEdit: "Sửa vụ đang trồng", acTable: "Bảng tháng", acPrint: "In / lưu", sayL: "Nghe", sayStop: "Dừng nghe", sayNo: "Thiết bị này chưa cài giọng đọc tiếng Việt. Hãy cài giọng đọc trong cài đặt điện thoại.",
    nowAskH: "Ruộng đang có gì?", nowAskP: "Trả lời 2 câu để kế hoạch bắt đầu đúng từ hôm nay: đang trồng gì, còn bao lâu nữa thu hoạch.", nowAskB: "Trả lời", nowAskH2: "Còn bao lâu nữa thu hoạch?", nowAskP2: (n) => `Bạn đã nhập ruộng đang có ${n}. Cho biết còn mấy tuần để biết ngày thu hoạch; việc cần làm bên dưới tạm theo lịch chung.`, nowNote: (n) => `Ruộng đang có ${n}, nên kế hoạch dưới đây bắt đầu từ lịch chung. Cho biết còn mấy tuần ở trang Mùa vụ để có ngày đúng.`,
    nowFlow: "Chưa trả lời thì kế hoạch giả định ruộng đang theo đúng lịch vụ.",
    waitJob: "Chờ vụ sau: không kịp sạ vụ này", waitJobW: { salt: "Chờ: thời điểm này nước thường còn mặn. Đo mặn trước khi gieo", flood: "Chờ nước lũ rút rồi mới gieo" },
    stWhy: { salt: "Chờ nước bớt mặn", flood: "Chờ lũ rút" }, waitWhyW: { salt: (n) => `Nước thường còn quá mặn để gieo ${n}.`, flood: (n) => `Ruộng thường còn ngập: chưa gieo được ${n}.` },
    nxK: "Vụ tới", nxSalt: (m) => `Ở đây mặn thường kéo dài đến ${m.toLowerCase()}. Nếu đo thấy nước dưới 1‰ sớm hơn, có thể sạ sớm hơn.`, nxFlood: (m) => `Ở đây lũ thường kéo dài đến ${m.toLowerCase()}.`, nxTest: "Trước khi gieo, đo độ mặn của nước. Chỉ gieo sạ khi dưới 1‰, sau khi đã mưa nhiều hoặc chắc chắn có nước ngọt.", nxTestShort: "Đo độ mặn trước.",
    nxNoSalt: "Khu vực này chưa có ước tính mặn theo tháng, nên lịch bên dưới là lịch chung, chưa tính mặn. Đo độ mặn của nước, chỉ gieo sạ khi dưới 1‰.", nxLineNoSalt: (n) => `Trước khi gieo ${n}, đo độ mặn: chỉ gieo khi dưới 1‰.`,
    nxNone: "Không có tháng nào thường đủ an toàn để gieo trước vụ kế tiếp.", nxNoneDo: (n) => `Đo độ mặn của nước. Nếu vẫn mặn hoặc còn ngập, cho ruộng nghỉ đến ${n.toLowerCase()}.`,
    nxWait: (m, n) => `Nếu nước còn mặn: chờ và đo lại. Nếu đến cuối ${m.toLowerCase()} vẫn mặn, cho ruộng nghỉ đến vụ ${n.toLowerCase()}.`, nxTol: "Mặn thường trở lại trước khi thu hoạch: hãy chọn giống ngắn ngày, chịu mặn.", nxKeep: "Mặn thường trở lại trước khi thu hoạch: chuẩn bị sẵn nước ngọt.",
    nxUpland: "Nếu không chắc có đủ nước ngọt, hãy chuyển sang trồng màu.", nxRest: "Nếu không chắc có đủ nước ngọt, cho ruộng nghỉ.", nxOff: "Chưa có lịch xuống giống chính thức cho vụ này.", nxEst: "Các tháng này dựa trên ước tính mặn và lũ thường lệ của ứng dụng, không phải số đo.", nxSrc: "Ngưỡng 1‰:",
    lateSow: (n) => `Sạ muộn ${n}: dùng giống ngắn ngày (90–100 ngày)`,
    seasH: "Mùa vụ 12 tháng", stDone: "Xong", stNow: "Đang ở đây", stNext: "Sắp tới", stRest: "Cho ruộng nghỉ", stWait: "Chờ vụ sau",
    lateTag: "sạ muộn", saltTag: (ms) => `gặp mặn ${ms}`, waitWhy: (n) => `Không kịp ${n}: ruộng còn bận vụ trước.`, tableB: "Bảng việc từng tháng", seasTap: "Chạm vào một vụ để xem giống, phân bón và các bước.",
    fieldsH: "Ruộng của tôi", setH: "Cài đặt", langH2: "Ngôn ngữ", srcL: "Nguồn số liệu",
    evSow: (n) => `Sạ ${n}`, evStock: (n) => `Thả ${n}`, evHar: (n) => `Thu hoạch ${n}`, evSaltIn: "Nước bắt đầu mặn (ước tính)", evSaltOut: "Hết mặn, nước ngọt trở lại (ước tính)", evSaltHit: (n) => `Mặn vào khi ${n} còn trên ruộng: đo mặn, giữ nước ngọt`, evSowSalt: (n) => `Đến lúc sạ ${n} nhưng nước còn mặn: đo mặn, chờ mưa rửa mặn`
  });
  Object.assign(W.en, {
    demoB: "Try a sample field", tourL: "How to use the app", demoP: "A sample field in the Mỹ Xuyên area, with rice 6 weeks from harvest. You can delete it any time.", demoN: "Sample field",
    navLabel: "Pages", waterW: (w) => `${w} water`, navToday: "Today", navSeason: "Season", navPlan: "Plan", navData: "Data", navFields: "Fields", navMore: "More", moreDet: "Details: rain, pests, profit, reminders",
    moreG1: "My fields", moreG2: "Planning and maps", moreG3: "About the app", moreData: "Field data", moreDataS: "Rain, salt, crop and profit by month", moreFields: "My fields", moreFieldsS: "Add, edit or remove a field", moreMap: "Mekong Delta map", moreMapS: "Salt across the region, month by month", moreLab: "Plan Lab", moreLabS: "Paint your own 12-month calendar and see its score", moreTools: "Tools", moreToolsS: "Quick estimate, varieties, sources, colours, feedback", moreSheet: "Summer–autumn 2027 sheet", moreSheetS: "Three options for a commune, to print or send", moreSrc: "Data sources", moreSrcS: "Where the numbers come from", moreSet: "Settings and data sources", moreSetS: "Language, text size, light or dark, where the numbers come from", moreFb: "Feedback and problems", moreFbS: "Send a Zalo message, or open GitHub",
    clkToday: "Now", clkNow: "Now", clkSim: (y) => `Preview · year ${y}`, clkPlayS: "Play", clkPauseS: "Pause", clkPlay: (y) => `Play the next ${y} year${y > 1 ? "s" : ""}`, clkPause: "Pause", clkReset: "Back to today", navNeed: "Create a field first. Then your season plan shows here.", clkOpen: "Look ahead", clkShut: "Close", clkPrev: "Back one week", clkNext: "Flip to next week", clkSlider: (y) => `Drag to preview a day in the next ${y} year${y > 1 ? "s" : ""}`,
    hzH: "How far to preview", hzL: (y) => `${y} yr`,
    clkNote: (y2) => `Preview only: nothing is saved. Rain, water and salt are long-term averages, not a forecast.${y2 ? " Years 2–3 use the typical year (the El Niño outlook covers this season only)." : ""}`,
    heroRest: "Field is resting", dayOf: (a, b) => `day ${a}/${b}`, daysTo: { R: "days to harvest", S: "days to shrimp harvest", U: "days to harvest" }, daysSow: (k, n) => `days to ${k === "S" ? "stock" : "sow"} ${n}`,
    enteredA: (d) => `entered ${d}`, sowA: (d) => `sow ≈ ${d}`, stockA: (d) => `stock ≈ ${d}`, harA: (d) => `harvest ≈ ${d}`, restEnd: "Rests to the end of the 12 months", nextMark: "Next step",
    afterL: (n, d) => `Then: ${n}, starting ≈ ${d}`, afterRest: (r) => `rest ${r}`, afterNone: "Then: the field rests", restFrom: (d) => `rest from ${d}`,
    heroSrc0: "Dates are estimates from the crop calendar and the weeks you entered.", heroSrc: "Dates are estimates from the crop calendar and the weeks you entered. Rice takes 90–100 days; top-dress at 7–10, 18–22 and 38–42 days after sowing; drain 7–15 days before harvest (technical guide).",
    mk: { top1: "First top-dressing", top2: "Second top-dressing", top3: "Third top-dressing", drain: "Drain before harvest" },
    todoH: "What to do", seedSrc: "Source of the seed and fertiliser amounts:", flSort: "Most urgent first: salty water, then the nearest date.", jumpH: "Jump to", jSalt: "Salt", jMoney: "Profit", jChart: "Salt and rain by month", jRank: "Other plans", jRib: "12-month calendar", jYrs: "Several years", dataMore: "Show more figures", dataLess: "Show fewer figures", flGuess: "rough guess", hxSim: "Preview", flActH: "What to do with this field", hxKey: "Marks on the bar: top-dressing, draining", todoTemp: "A rough guess from the area's usual calendar. Tell us what is in the field on the Season page.", todoNow: (m) => MLONG(m - 1), todoNext: (m) => MLONG(m - 1), planL: "Rotation",
    pestH: "Pests this month", pestLv: { lo: "Low", mid: "Medium", hi: "High" }, pestWord: (l) => `Pest pressure: ${l}`,
    pestWho: { R: "Brown planthopper on rice", S: "Shrimp disease in hot spells", U: "Upland crop pests", "-": "Field resting" },
    pestWhy: { R: (t) => `Mean temperature ${t} °C. Brown planthoppers develop fully at 25–30 °C and fail to grow at 20 °C and 35 °C.`, S: (h) => `${h} days at or above 35 °C this month. With none, a base level still counts (team estimate).`, U: "No temperature data for upland pests yet, so it counts as high.", "-": "No rice in the field: the brown planthopper cycle is broken." },
    pestYr: "Next 12 months", pestThr: "Dashed line: High starts at the line", pestScore: (x) => `Over the year this plan scores ${x}/5 for pests (5 = fewest pests)`, pestBreak: (n) => `${n} rest or other-crop months break the planthopper cycle.`,
    pestSrc: "Estimated from temperature (ERA5 data), a long-term average, not a forecast.", pestSrcN: "Estimated from temperature (ERA5 data) in a dry, salty (El Niño) year.",
    tilesH: "Water and crops this month", tRain: "Rain", tNeed: "Crops need", tEt: "water lost to the air, from weather", tFrom: "Source: ", tSrcR: "CHIRPS (satellite)", tSrcE: "ERA5 (weather)", tSrcG: "NASA satellite (HLS)", tSrcGc: "NASA satellite (MODIS), commune's rice land", tGreen: "Greenness", tShort: (n) => `${n} mm short`, tOk: "rain is enough", tNd: "0 to 1, high is green",
    tAvg: (y) => `Long-term average${y ? " · El Niño year" : ""}. Not a forecast.`,
    nowQ: "What is in the field now?", nowWhy: "The 12-month plan starts today, from the crop in your field now.",
    nowK: { R: "Rice", S: "Shrimp", U: "Upland crop", "-": "Empty" }, nowLeft: "How long until harvest?",
    wk: (n) => `${n} week${n === 1 ? "" : "s"}`, wkAbout: (n) => { const x = Math.max(1, Math.round((n / 4.35) * 2) / 2); return n === 0 ? "harvest this week" : n < 3 ? "under a month" : `about ${String(x)} month${x === 1 ? "" : "s"}` }, wkLess: "One week less", wkMore: "One week more",
    harvH: "How will you harvest?", keep: { R: "Let it ripen, then harvest", S: "Grow to full size", U: "Let it ripen" },
    keepS: { R: "Harvest when 85–90% of grains are ripe", S: "Bigger shrimp, better price", U: "Harvest on time" },
    early: { R: "Harvest early", S: "Harvest shrimp early", U: "Harvest early" },
    earlyS: { R: "About 2 weeks early: some grains not full, a small loss (team estimate)", S: "Within a week: smaller shrimp, lower price", U: "About 2 weeks early: smaller fruit (team estimate)" },
    earlyNo: (n) => `Early harvest only when ${n} weeks or less are left: rice must be 85–90% ripe.`,
    hitsL: (n) => (n ? `Crops in salty water ${n} month${n > 1 ? "s" : ""} of 12 (estimate)` : "No month with salt at 4‰ or more (estimate)"), hDate: (d) => `Harvest ≈ ${d}`, waterAt: (w) => `water then: ${w}`, rec: "Best choice",
    nextOk: (n, mo) => `Next: ${n}, ${mo}`, nextLate: (n, mo) => `Next: ${n} sown late, ${mo}`, nextWait: (mo, n) => `Next: wait until ${mo} (${n})`, nextNone: "Next: the field rests",
    nowSrc: "Rice usually takes 90–100 days (technical guide). Harvest dates are estimates.", nowSrc2: "Harvest date is an estimate from the weeks you entered.", nowFree: "The plan starts this month.",
    nowSave: "Save", nowLater: "Later", nowSaved: "Saved. The plan now starts today.", nowEdit: "Edit the crop in the field", acTable: "Month table", acPrint: "Print / save", sayL: "Listen", sayStop: "Stop", sayNo: "This device has no voice for this language. Add one in the phone settings.",
    nowAskH: "What is in your field?", nowAskP: "Answer 2 questions so the plan starts from today: what grows now, and how long until harvest.", nowAskB: "Answer", nowAskH2: "How long until harvest?", nowAskP2: (n) => `You entered ${n} in the field now. Tell us the weeks left to get the harvest date; the to-do list below follows the general calendar for now.`, nowNote: (n) => `The field has ${n} now, so the plan below starts from the general calendar. Tell us the weeks left on Season for exact dates.`,
    nowFlow: "If you skip this, the plan assumes the field follows the usual crop calendar.",
    waitJob: "Wait for the next season: too late to sow this one", waitJobW: { salt: "Wait: the water is usually still salty. Test it before sowing", flood: "Wait for the flood to pass before sowing" },
    stWhy: { salt: "Wait for fresher water", flood: "Wait for the flood to pass" }, waitWhyW: { salt: (n) => `The water is usually still too salty to sow ${n}.`, flood: (n) => `The land usually floods: too early for ${n}.` },
    nxK: "Next crop", nxSalt: (m) => `Salt usually lasts to ${m} here. If your water tests below 1‰ sooner, you can sow sooner.`, nxFlood: (m) => `Floods usually last to ${m} here.`, nxTest: "Before sowing, test your water. Sow only below 1‰, after good rain or with sure fresh water.", nxTestShort: "Test your water first.",
    nxNoSalt: "No monthly salt estimate here, so the calendar below is the usual one and does not allow for salt. Test your water and sow only below 1‰.", nxLineNoSalt: (n) => `Before sowing ${n}, test your water: sow only below 1‰.`,
    nxNone: "No month is usually safe to sow before the following crop.", nxNoneDo: (n) => `Test your water. If it stays salty or flooded, rest the field until ${n}.`,
    nxWait: (m, n) => `If it is still salty: wait and test again. If still salty at the end of ${m}, rest the field until the ${n} crop.`, nxTol: "Salt usually comes back before harvest: sow a short, salt-tolerant variety instead.", nxKeep: "Salt usually comes back before harvest: keep fresh water ready.",
    nxUpland: "If fresh water is not sure, grow an upland crop instead.", nxRest: "If fresh water is not sure, rest the field.", nxOff: "No official sowing dates for this season yet.", nxEst: "Months come from the app's usual salt and flood estimate, not from a reading.", nxSrc: "1‰ limit:",
    lateSow: (n) => `Sow ${n} late: use a short variety (90–100 days)`,
    seasH: "Your 12 months", stDone: "Done", stNow: "You are here", stNext: "Coming", stRest: "Rest the field", stWait: "Wait for the next season",
    lateTag: "sown late", saltTag: (ms) => `salt in ${ms}`, waitWhy: (n) => `Too late for ${n}: the field is still busy.`, tableB: "Month-by-month table", seasTap: "Tap a season to see seed, fertiliser and steps.",
    fieldsH: "My fields", setH: "Settings", langH2: "Language", srcL: "Data sources",
    evSow: (n) => `Sow ${n}`, evStock: (n) => `Stock ${n}`, evHar: (n) => `Harvest ${n}`, evSaltIn: "Water turns salty (estimate)", evSaltOut: "Salt has gone, fresh water is back (estimate)", evSaltHit: (n) => `Salt arrives while ${n} is in the field: measure salt, keep fresh water`, evSowSalt: (n) => `Time to sow ${n}, but the water is still salty: measure salt, wait for rain`
  });
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const KI = { R: "rice", S: "shrimp", U: "upland", "-": "fallow" };
  const fD = (d) => (lang() === "vi" ? `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
  const fDs = (d) => (lang() === "vi" ? `${d.getDate()}/${d.getMonth() + 1}` : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }));
  const fMY = (idx) => `${MNUM(((idx % 12) + 12) % 12)}${lang() === "vi" ? "/" : " "}${Math.floor(idx / 12)}`;
  const fRg = (a, b) => (a === b ? fMY(a) : Math.floor(a / 12) === Math.floor(b / 12) ? `${MNUM(a % 12)}–${fMY(b)}` : `${fMY(a)} – ${fMY(b)}`);
  const runName = (c, code) => cap(cropName(c, code));

  /* ---------- the crop in the field now: one form for the dashboard sheet and the create-plan flow ---------- */
  /* what a saved field last said is growing, with the weeks counted down to today */
  const nowAt = (field) => (field && Season.valid(field.now) ? { ...field.now, weeks: Season.growing(field.now) ? Season.weeksLeft(field.now) : 0, at: Date.now() } : null);
  let flowNow = null, shNow = null, deltaMap = false;   /* the Delta map was opened from Khác: its back strip says so before the map has zoomed out */
  const WK = { R: [2, 4, 6, 8, 10, 12], U: [2, 4, 6, 8, 10, 12], S: [2, 4, 8, 12, 16, 20] }, WMAX = { R: 15, U: 16, S: 26 };
  function nowForm(nw, ctx, flow) {
    const d = nw || {}, k = d.k, P = flow ? "nf" : "ns", H = flow ? "h3" : "h2";
    const kinds = ["R", "S", "U", "-"].map((x) => `<button type="button" class="nw-k nk-${x === "-" ? "rest" : x}" id="${P}K${x === "-" ? "F" : x}" data-nw="k" data-v="${x}" aria-pressed="${k === x}"><span class="nw-ki" aria-hidden="true">${ic(KI[x], 26)}</span><span class="nw-kl">${esc(T("nowK")[x])}</span></button>`).join("");
    let body = "";
    if (k && k !== "-") {
      const wk = d.weeks == null ? 6 : d.weeks, base = { k, weeks: wk, at: Date.now() }, eOk = Season.earlyOk(base);
      const hk = Season.harvestOf(base, "keep"), he = eOk ? Season.harvestOf(base, "early") : null, ch = d.choice === "early" && eOk ? "early" : "keep";
      const lvAt = (dt) => level(fieldSalt(ctx.site, dt.getMonth(), ctx.nino));
      const un = ctx.site ? sowBlock(ctx.site, ctx.dyked, ctx.nino) : undefined;
      const nextOf = (choice) => { if (!ctx.card) return ""; const w = Season.windowOf(ctx.card, { ...base, choice }, Season.real(), undefined, un), r = w.runs.find((x) => !x.cur);
        if (!r) return T("nextNone"); const mo = fMY(w.a0 + r.from), n = runName(w, r.code), gap = w.cells.slice(0, r.from).some((x) => x.src === "wait");
        return r.late ? T("nextLate")(n, mo) : gap ? T("nextWait")(mo, n) : T("nextOk")(n, mo) };
      /* best choice: the option whose 12 months put fewer crop months in salty water (estimate); a tie keeps the crop to ripeness */
      const hits = (choice) => { if (!ctx.site) return 0; const w = ctx.card ? Season.windowOf(ctx.card, { ...base, choice }, Season.real(), undefined, un) : null;
        return w ? w.cells.filter((x) => (x.code[0] === "R" || x.code[0] === "U") && level(fieldSalt(ctx.site, x.m, ctx.nino)) === "man").length : lvAt(choice === "early" ? he : hk) === "man" ? 1 : 0 };
      const rec = ctx.site && he && hits("early") < hits("keep") ? "early" : "keep";
      const opt = (v, dt, dis) => `<button type="button" class="nw-o" id="${P}C${v}" data-nw="ch" data-v="${v}" aria-pressed="${ch === v}"${dis ? " disabled" : ""}>
        <span class="nw-ot"><span class="nw-rd" aria-hidden="true"></span><b>${esc(T(v)[k])}</b>${!dis && rec === v ? `<em>${esc(T("rec"))}</em>` : ""}</span>
        <span class="nw-os">${esc(dis ? T("earlyNo")(Season.RIPE_WEEKS) : T(v === "keep" ? "keepS" : "earlyS")[k])}</span>
        ${dt ? `<span class="nw-od">${ic("basket", 16)}<span>${esc(T("hDate")(fD(dt)))}${ctx.site ? ` · ${esc(T("waterAt")(sWord(ctx.site, lvAt(dt), fieldSalt(ctx.site, dt.getMonth(), ctx.nino))))}` : ""}</span></span>${ctx.card ? `<span class="nw-od">${ic("seed", 16)}<span>${esc(nextOf(v))}</span></span>` : ""}${ctx.card && ctx.site ? (() => { const h = hits(v); return `<span class="nw-od${h ? " bad" : " good"}">${ic(h ? "warn" : "check", 16)}<span>${esc(T("hitsL")(h))}</span></span>` })() : ""}` : ""}</button>`;
      body = `<p class="nw-q" id="${P}LQ">${esc(T("nowLeft"))}</p>
        <div class="nw-step" role="group" aria-labelledby="${P}LQ"><button type="button" class="nw-pm" id="${P}M" data-nw="wk" data-v="-1" aria-label="${esc(T("wkLess"))}"${wk <= 0 ? " disabled" : ""}><span aria-hidden="true">−</span></button>
          <output class="nw-wk" aria-live="polite"><b>${esc(T("wk")(wk))}</b><small>${esc(T("wkAbout")(wk))}</small></output>
          <button type="button" class="nw-pm" id="${P}P" data-nw="wk" data-v="1" aria-label="${esc(T("wkMore"))}"${wk >= WMAX[k] ? " disabled" : ""}><span aria-hidden="true">+</span></button></div>
        <div class="nw-chips" role="group" aria-labelledby="${P}LQ">${WK[k].map((n) => `<button type="button" id="${P}W${n}" data-nw="w" data-v="${n}" aria-pressed="${wk === n}">${esc(T("wk")(n))}</button>`).join("")}</div>
        <p class="nw-q">${esc(T("harvH"))}</p>
        <div class="nw-opts">${opt("keep", hk, false)}${opt("early", he, !eOk)}</div>
        <p class="nw-src">${esc(T(k === "R" ? "nowSrc" : "nowSrc2"))}</p>`;
    } else if (k === "-") body = `<p class="nw-free">${ic("check", 18)}<span>${esc(T("nowFree"))}</span></p>`;
    else if (flow) body = `<p class="nw-src">${esc(T("nowFlow"))}</p>`;
    return `<${H} class="nw-h" id="${P}H">${esc(T("nowQ"))}</${H}><p class="nw-why">${esc(T("nowWhy"))}</p><div class="nw-kinds" role="group" aria-labelledby="${P}H">${kinds}</div>${body}`;
  }
  function nwApply(d0, b) {
    const v = b.dataset.v, t = b.dataset.nw, d = { ...(d0 || {}) };
    if (t === "k") { d.k = v; if (v !== "-") { d.weeks = Math.min(d.weeks == null ? (v === "S" ? 8 : 6) : d.weeks, WMAX[v]); d.choice = d.choice || "keep" } }
    if (t === "wk") d.weeks = Math.max(0, Math.min(WMAX[d.k] || 26, (d.weeks == null ? 6 : d.weeks) + +v));
    if (t === "w") d.weeks = +v;
    if (t === "ch") d.choice = v;
    d.at = Date.now(); if (d.choice === "early" && !Season.earlyOk(d)) d.choice = "keep";
    return d;
  }
  const flowCtx = () => { const A = window.App, s = A && A.site && A.site(); return { site: s ? s.id : null, nino: !!(A && A.mode && A.mode() === "elnino"), card: null } };
  /* what the add-field form said grows in the season running now (null when it said nothing usable) */
  const formKind = (f) => { const k = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 0, 0][Season.real().getMonth()], v = f.seasons && f.seasons[k]; return v && v !== "-" && T("nowK")[v] ? v : null };
  function nowSheet(open) {
    const f = fieldSel(); if (!f) return;
    if (open) shNow = Season.valid(f.now) && !reaped(f.now) ? { ...f.now, weeks: Season.growing(f.now) ? Season.weeksLeft(f.now) : 0 } : formKind(f) ? nwApply({}, { dataset: { nw: "k", v: formKind(f) } }) : null;
    sheet(`<div class="nw nw-sheet">${nowForm(shNow, { site: f.site, dyked: f.dyked, nino: isNino(f), card: cardOf(f) }, false)}
      <div class="dv-acts"><button type="button" class="btn gold" id="nsSave" data-dv="nwsave"${shNow && shNow.k ? "" : " disabled"}>${ic("check", 16)}<span>${esc(T("nowSave"))}</span></button><button type="button" class="btn" data-dv="close"><span>${esc(T("nowLater"))}</span></button></div></div>`);
  }
  function paintFlowNow(focusId) {
    if (!document.getElementById("nowCrop")) return;
    /* the plan of step 4 is built from this answer: re-draw it too */
    try { window.App && App.refresh && App.refresh() } catch (e) {}
    const el2 = document.getElementById("nowCrop"); if (el2) el2.innerHTML = nowForm(flowNow, flowCtx(), true);
    const b = focusId && document.getElementById(focusId); if (b) b.focus({ preventScroll: true });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-nw]"); if (!b || b.disabled) return;
    if (b.closest("#dvShBody")) { shNow = nwApply(shNow, b); return nowSheet(false) }
    if (b.closest("#nowCrop")) { flowNow = nwApply(flowNow, b); paintFlowNow(b.id) }
  });

  /* ---------- Water ---------- */
  function todo(f, x) {
    const { c } = x, it = [], nino = x.nino, salty = (m) => ["lo", "man"].includes(level(fieldSalt(f.site, m, nino)));
    const job = (m, key, t) => it.push({ i: KI[c.months[m][0] === "-" ? "-" : c.months[m][0]], when: T(key)(m + 1), t });
    job(CM, "todoNow", x.job);
    if (salty(x.nm)) job(x.nm, "todoNext", jobAt(c, x.nm));
    if (x.lv === "lo" || x.lv === "man") it.push({ i: "drop", t: T("sgSaltNow"), w: 1 });
    else { const m = [1, 2].map((k) => (CM + k) % 12).find(salty); if (m != null) it.push({ i: "drop", t: T("sgSaltSoon")(m + 1), w: 1 }) }
    if (x.clash.length) it.push({ i: "warn", t: T("clash")(x.clash), w: 1, a: "choose", al: T("sgOpen") });
    return `<section class="t-card t-todo" aria-labelledby="tTdH"><h3 class="t-k" id="tTdH">${ic("check", 18)}<span>${esc(T("todoH"))}</span></h3>
      <ul class="t-list">${it.map((y) => `<li class="${y.w ? "w" : ""}"><span class="t-ti" aria-hidden="true">${ic(y.i, 20)}</span><span class="t-tx">${y.when ? `<small>${esc(y.when)}</small>` : ""}<b>${esc(y.t)}</b>${y.a ? `<button type="button" class="dv-link" data-dv="${y.a}">${esc(y.al)}${ic("chev", 14)}</button>` : ""}</span></li>`).join("")}</ul>${Season.valid(f.now) ? "" : `<p class="t-note">${esc(T("todoTemp"))}</p>`}</section>`;
  }
  /* pests: Score.monthPest (score.js, checked against build.py), on the plan window, plus the numbers its text names */
  function pestAt(f, k, m) {
    const J = typeof SITES_JSON !== "undefined" ? SITES_JSON : null, raw = J && J.pest_rule && J.sites.find((y) => y.id === f.site);
    if (!raw) return null;
    const cl = (isNino(f) && raw.elnino && raw.elnino.climate) || raw.climate, p = Score.monthPest(k, cl, m);
    if (k === "R" || k === "T") return { p, t: cl.tmean_c[m], k: "R" };
    if (k === "S") return { p, h: cl.hot_days[m] || 0, k: "S" };
    return { p, k: k === "U" ? "U" : "-" };
  }
  const pestLv = (p) => (p >= 0.67 ? "hi" : p >= 0.34 ? "mid" : "lo");
  /* Salt on Today and behind a shared link. n = Ahead.now(site): a current bulletin gives its own card; otherwise the usual-month estimate, with the reason and any province forecast. */
  const provLine = (p) => p ? `<p class="s-sub"><b>${esc(T("saltProv"))}:</b> ${esc(L(p))}</p><small><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.src)}</a></small>` : "";
  const olderLines = (n) => ((n && n.older) || []).map((o) => `<p class="s-sub">${esc(L(o.text))}</p><small><a href="${esc(o.src.url)}" target="_blank" rel="noopener">${esc(o.src.name)}</a></small>`).join("");
  const saltFace = (id, nino) => {
    const w = waterNow(id, nino), next = fieldSalt(id, (CM + 1) % 12, nino), blank = w.cls === "none" || w.cls === "unk";
    const fig = w.cls === "unk" ? "" : w.by !== "usual" ? nf(w.v, 1) + "‰" : inland(id) ? "" : w.v > 0 ? ppt(w.v) : esc(T("lvNoneS"));
    return `<div class="s-face" data-face="${esc(id)}" data-nino="${nino ? 1 : ""}"><div class="s-row"><span class="s-drop" aria-hidden="true">${ic("drop", 46)}</span><div><b class="s-word">${esc(w.word)} <small>${fig}</small></b>
        ${blank ? "" : `<span class="s-light" aria-hidden="true"><i class="ngot"></i><i class="lo"></i><i class="man"></i></span>`}</div></div>
      ${w.by === "own" ? `<span class="s-sub"><b>${esc(T("youNow"))}</b></span>` : ""}<span class="s-sub s-limit"><b>${esc(T("sowLimit"))}</b></span>
      ${next > 0 && next > (w.v || 0) ? `<span class="s-sub">${esc(T("nextUsual")(MLONG((CM + 1) % 12), ppt(next)))}</span>` : ""}</div>`;
  };
  /* a reading typed or cleared: the figure, the chip and the jobs follow at once, without redrawing the box being typed in */
  function waterRepaint(id) {
    $$("[data-face]").filter((el) => el.dataset.face === id).forEach((el) => {
      const card = el.closest(".s-salt"), nino = !!el.dataset.nino;
      card.className = card.className.replace(/\blv-\w+/, "lv-" + waterNow(id, nino).cls); el.outerHTML = saltFace(id, nino);
    });
    const f = fieldSel(), todoEl = $(".t-page .t-todo"); if (!f || f.site !== id || !todoEl) return;
    todoEl.outerHTML = todo(f, facts(f));
  }
  /* the farmer's own salt-pen reading, kept on this phone for the day: shown beside the sourced rice limits, never as a take / don't take verdict */
  const wcNum = (raw) => (/^\d+([.,]\d*)?$/.test(raw.trim()) ? +raw.trim().replace(",", ".") : null);
  const wcShown = (raw) => raw.trim().replace(/[.,]$/, "").replace(/[.,]/, lang() === "vi" ? "," : ".");
  const wcRead = (id) => { const r = get("mre-water", {})[id]; return r && r.d === new Date().toDateString() ? r.v : ""; };
  const wcScale = (v) => `<div class="wc-scale" aria-hidden="true">${[["0–1‰", v < 1], ["1–2‰", v >= 1 && v < 2], ["2‰+", v >= 2]].map(([l, on]) => `<span${on ? ' class="on"' : ""}>${on ? ic("drop", 16) : ""}${l}</span>`).join("")}</div>`;   /* the words under it say what each step means */
  function wcOut(id, raw) {
    const v = wcNum(raw); if (v == null) return /^[.,]?$/.test(raw.trim()) ? "" : `<p class="s-sub s-err"><b>${esc(T("wcBad"))}</b></p>`;
    if (v > 40) return `<p class="s-sub"><b>${esc(T("wcUnit"))}</b></p>`;   /* sea water is about 35‰: more is another unit */
    return `<p class="s-sub"><b>${esc(T("wcYou")(wcShown(raw)))}</b></p>${wcScale(v)}<p class="s-sub">${esc(T("wcSow")[v < 1 ? 0 : 1])}</p><p class="s-sub">${esc(T("wcGrow")[v < 1 ? 0 : v < 2 ? 1 : 2])}</p>
      <small>${esc(T("wcOther"))} ${esc(T("wcTide"))}</small><small>${SOW_SRC.map(([name, url]) => `<a href="${url}" target="_blank" rel="noopener">${esc(name)}</a>`).join(" · ")}</small>
      <button type="button" class="btn t-wide" data-dv="watershare" data-site="${esc(id)}" data-v="${esc(raw.trim())}">${ic("chat", 18)}<span>${esc(T("wcSend"))}</span></button>`;
  }
  const wcBox = (id) => `<div class="s-water"><label>${esc(T("wcQ"))}<input type="text" inputmode="decimal" autocomplete="off" maxlength="6" data-wc="${esc(id)}" value="${esc(wcRead(id))}"></label><details class="s-how"><summary>${esc(T("howH"))}</summary><ul>${T("how").map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details><div data-wc-out aria-live="polite">${wcOut(id, wcRead(id))}</div></div>`;
  const wcTyped = {};   /* when each area's box was last typed in, for a phone that cannot save */
  document.addEventListener("input", (e) => {
    const i = e.target.closest && e.target.closest("[data-wc]"); if (!i) return;
    const id = i.dataset.wc, v = wcNum(i.value), all = get("mre-water", {});
    wcTyped[id] = Date.now();
    if (v != null && v <= 40) all[id] = { v: i.value.trim(), d: new Date().toDateString(), t: wcTyped[id] }; else delete all[id];
    put("mre-water", all);
    /* Today and a shared link's sheet can both show this area's box: keep them on one number */
    $$("[data-wc]").filter((j) => j.dataset.wc === id).forEach((j) => { if (j !== i) j.value = i.value; j.closest(".s-water").querySelector("[data-wc-out]").innerHTML = wcOut(id, i.value) });
    waterRepaint(id);
  });
  /* the number on screen, not the saved one (a phone may refuse to save), with the day and hour it was typed */
  function waterShare(id, raw) {
    const t = wcTyped[id] || (get("mre-water", {})[id] || {}).t, at = new Date(t || Date.now());
    const own = st.fields.filter((x) => x.site === id && !x.demo), f = own.find((x) => x.id === st.sel) || own[0];
    send(`${T("wcShare")(L(siteOf(id).name), fD(at), t ? `${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}` : "", wcShown(raw))} ${f ? T("wcAsk")(f.name, L(planOf(f).name)) : T("wcAsk0")}`, id);
  }
  const usualSalt = (s, nino, txt, n) => `<div class="s-card s-salt lv-${waterNow(s.id, nino).cls}"><h3 class="s-k">${ic("drop", 18)}${esc(T("waterNow"))}</h3>
        ${saltFace(s.id, nino)}<span class="s-sub">${esc(txt)}</span>
        ${n ? `${olderLines(n)}${provLine(n.province)}${n.note ? `<small class="s-nobul">${esc(L(n.note))}</small>` : ""}` : ""}<small>${esc(T("est"))}</small>${stnNote(s) ? `<small class="s-stn">${esc(stnNote(s))}</small>` : ""}
        <button type="button" class="btn t-wide" data-dv="usualshare" data-site="${esc(s.id)}">${ic("chat", 18)}<span>${esc(T("saltShare"))}</span></button>${wcBox(s.id)}</div>`;
  const bulletinSalt = (id, n, nino) => `<div class="s-card s-salt s-bul lv-${waterNow(id, nino).cls}"><h3 class="s-k">${ic("drop", 18)}${esc(n.head ? L(n.head) : T("saltH"))}</h3>
        <span class="s-sub">${esc(L(n.title))}</span>${saltFace(id, nino)}${n.rows.length > 1 ? `<small>${esc(T("saltHigher"))}</small>` : ""}
        ${n.rows.map((r) => `<span class="s-sub s-val">${esc(L(r.k))}: <b>${esc(L(r.v))}</b></span>`).join("")}
        <small>${esc(L(n.note))}</small>${n.src ? `<small><a href="${esc(n.src.url)}" target="_blank" rel="noopener">${esc(n.src.name)}</a></small>` : ""}${olderLines(n)}${provLine(n.province)}
        <button type="button" class="btn gold t-wide" data-dv="saltshare" data-site="${esc(id)}">${ic("chat", 18)}<span>${esc(T("saltShare"))}</span></button>${wcBox(id)}</div>`;
  function saltShare(id) {
    const n = Ahead.now(id); if (n && n.share) send(L(n.share), id);
  }
  function usualShare(id) {
    const w = waterNow(id, isNino({ site: id }));
    send(T("usualShare")(L(siteOf(id).name), MLONG(CM).toLowerCase(), `${w.word}${w.v > 0 ? ` ${ppt(w.v)}` : ""}`), id);
  }
  /* a message with the area's link, through the phone's share menu (Zalo) */
  function send(text, id) {
    const txt = `${text} ${location.origin + location.pathname}${id ? `#s=${id}` : ""}`, tst = (m) => { try { App.toast(m) } catch (e) {} };
    Prefs.count("share");
    if (navigator.share) navigator.share({ text: txt }).catch(() => {});
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => tst(T("saltCopied"))).catch(() => tst(txt));
    else tst(txt);
  }
  /* a shared #s=<area> link: that area's salt card, with or without a field */
  function saltSheet(id) {
    const f = { site: id }, s = siteOf(id), n = Ahead.now(id);
    sheet(`<div class="dv-sheethead"><h2>${esc(L(s.name))}</h2><button type="button" class="dv-shx" data-dv="close" aria-label="${esc(T("close"))}">${ic("x", 22)}</button></div>
      ${n && n.state === "on" ? bulletinSalt(id, n, isNino(f)) : usualSalt(s, isNino(f), saltLine(f).txt, n)}
      ${st.fields.some((x) => x.site === id && !x.demo) ? "" : `<div class="dv-acts"><button type="button" class="btn gold" data-dv="keepsite" data-id="${id}">${ic("plus", 16)}<span>${esc(T("saveSalt"))}</span></button></div>`}`);
  }
  function keepSite(id) {
    if (!sites().some((s) => s.id === id)) return;
    const f = { id: "f" + Date.now(), name: L(siteOf(id).name), site: id, seasons: ["R", "R", "R"], size: null };
    st.fields.push(f); st.sel = f.id; importPlanner(); save(); closeSheet(); backToDash();
    try { App.toast(T("savedSalt")) } catch (e) {}
  }
  const reapedCard = (f) => (reaped(f.now) ? `<section class="t-card t-ask" aria-labelledby="tRpH"><span class="t-aki" aria-hidden="true">${ic("basket", 28)}</span><div><h3 id="tRpH">${esc(T("reapedH"))}</h3><p>${esc(T("reapedP")(fD(Season.harvestOf(f.now))))}</p></div>
      <button type="button" class="btn gold" data-dv="nownow"><span>${esc(T("nowAskB"))}</span>${ic("chev", 16)}</button></section>` : "");
  function waterPage(f) {
    const x = facts(f), { c } = x, n = Ahead.now(f.site);
    const salt = n && n.state === "on" ? bulletinSalt(f.site, n, x.nino) : usualSalt(x.s, x.nino, x.sl.txt, n);
    return `<div class="t-page"><h2 id="dvH" class="sr">${esc(f.name)} · ${esc(T("navWater"))}</h2>
      <button type="button" class="t-fline" data-dv="fields"><b>${esc(f.name)}</b> · ${esc(short(x.s))}${ic("chev", 14)}</button>
      ${salt}${planNo(f)}${floodWarn(f)}${nextLine(f, c)}${todo(f, x)}</div>`;
  }

  /* ---------- the next crop in the farmer's plan: when to sow it, and what if that fails ---------- */
  const SOW_SRC = [["Báo Nhân Dân (Sóc Trăng, 2024)", "https://nhandan.vn/chu-dong-canh-tac-vu-lua-he-thu-hieu-qua-post810147.html"], ["Khuyến nông Việt Nam (2015)", "https://khuyennongvn.gov.vn/khoa-hoc-cong-nghe/khcn-trong-nuoc/mot-so-giai-phap-xu-ly-ngo-doc-man-cho-cay-lua-13363.html"]];
  const nextName = (c, w) => cropName(c, w.code), sowRange = (w) => fRg(w.from, w.to);
  function nextCard(f, c) {
    const w = c.sow; if (!w) return "";
    const unk = noSalt(f.site), shrimp = w.k === "S", inl = inland(f.site);
    const verb = T(shrimp ? "rmStock" : "rmSow"), line = (t, cls = "") => `<p${cls ? ` class="${cls}"` : ""}>${esc(t)}</p>`;
    let body = "";
    if (w.from == null) body = line(T("nxNone"), "nx-big") + line(T("nxNoneDo")(MLONG(w.next % 12)));
    else {
      if (!(unk && !shrimp)) body = `<p class="nx-big"><b>${esc(verb)}: ${esc(sowRange(w))}</b></p>`;
      if (shrimp) body += "";
      else if (unk) body += line(T("nxNoSalt"), "nx-big");
      else {
        if (w.why && w.from > w.planned) body += line(T(w.why === "salt" ? "nxSalt" : "nxFlood")(MLONG((w.from - 1) % 12)));
        if (!inl) body += line(T("nxTest"));
        body += line(w.before ? T("nxWait")(MLONG(w.latest % 12), MLONG(w.next % 12)) : w.during ? T(c.id === "salt_tolerant" ? "nxKeep" : w.k === "R" ? "nxTol" : "nxRest") : T(w.k === "R" ? "nxUpland" : "nxRest"));
      }
    }
    if (!shrimp && w.from != null && !unk) {
      const a = Season.mStart(w.from), b = Season.mEnd(w.to), reg = siteOf(f.site).region || "mekong_delta", day = (x) => new Date(x + "T12:00:00");
      const off = (SITES_JSON.planting || []).some((p) => p.region === reg && p.windows.some((x) => day(x.from) <= b && day(x.to) >= a)) ? Ahead.planting(reg, a) : null;
      body += line(off ? L(off) : c.official && w.code === "R1" ? L(c.calendar) : T("nxOff"), "t-note");
      const o = (SITES_JSON.sites.find((x) => x.id === f.site) || {}).outlook3, ro = o && o.some((x) => { const [y, m] = x.month.split("-").map(Number), i = y * 12 + m - 1; return i >= w.from && i <= w.to }) && Ahead.outlook(f.site);
      if (ro) body += line(L(ro), "t-note");
      body += (c.official && w.code === "R1" && w.from === w.planned ? "" : line(T("nxEst"), "t-note")) + (inl ? "" : `<p class="t-note">${esc(T("nxSrc"))} ${SOW_SRC.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</p>`);
    }
    return `<section class="t-card t-next" aria-labelledby="nxH"><h3 class="t-k" id="nxH">${ic(KI[w.k], 18)}<span>${esc(T("nxK"))}: ${esc(nextName(c, w))}</span></h3>${body}</section>`;
  }
  /* when to sow the next crop, in one sentence; the whole card opens from it */
  function sowText(f, c) {
    const w = c.sow, n = nextName(c, w), shrimp = w.k === "S";
    if (w.from == null) return `${cap(n)}: ${T("nxNone")}`;
    if (noSalt(f.site) && !shrimp) return T("nxLineNoSalt")(n);
    return `${T(shrimp ? "rmStock" : "rmSow")} ${n}: ${sowRange(w)}${shrimp || inland(f.site) ? "." : T("onlyFresh")}`;
  }
  const sowBtn = (f, c, cls) => `<button type="button" class="btn t-wide ${cls}" data-dv="sow">${ic("seed", 18)}<span>${esc(sowText(f, c))}</span></button>`;
  /* on Water from 30 days before the first sowing month (the planned one when none is safe) until the last one is over */
  function nextLine(f, c) {
    const w = c.sow, d = Season.now();
    if (!w || Season.days(d, Season.mStart(w.from ?? w.planned)) > 30 || d > Season.mEnd(w.to ?? w.latest)) return "";
    return sowBtn(f, c, "t-nxl");
  }

  /* a measured or typed salty reading is said on Season as well, so it never reads calmer than Today */
  function seasonSalt(f, c, nino) {
    const w = waterNow(f.site, nino);
    if (w.by === "usual" || w.v < 1 || !c.months.some((x) => x[0] === "R")) return "";
    return `<div class="s-card s-warn dv-planno">${ic("warn", 30)}<div><b>${esc(T("sNow2")(nf(w.v, 1) + "‰"))}</b></div></div>`;
  }
  /* ---------- Season: the 12 months as a path, done / you are here / coming ---------- */
  function seasonPage(f) {
    const c = planOf(f), d = Season.now(), ni = Season.absOf(d), nino = isNino(f), segs = [];
    c.cells.forEach((x) => { const l = segs[segs.length - 1]; if (l && l.code === x.code && l.src === x.src && l.why === x.why) l.to = x.i; else segs.push({ code: x.code, src: x.src, why: x.why, from: x.i, to: x.i, miss: x.miss }) });
    const rows = segs.map((g) => {
      const a = c.a0 + g.from, b = c.a0 + g.to, stt = b < ni ? "done" : a <= ni ? "now" : "next", k = g.code === "-" ? "rest" : g.code[0];
      const r = g.code !== "-" && c.runs.find((y) => y.from === g.from), why = c.cells[g.from].why, name = g.code === "-" ? (why ? T("stWhy")[why] : T(g.src === "wait" ? "stWait" : "stRest")) : runName(c, g.code);
      const sm = []; for (let i = g.from; i <= g.to; i++) { const m = c.cells[i].m; if ((k === "R" || k === "U") && level(fieldSalt(f.site, m, nino)) === "man") sm.push(MNUM(m)) }
      const det = !r && g.src === "wait" && g.miss ? esc(why ? T("waitWhyW")[why](cropName(c, g.miss)) : T("waitWhy")(cropName(c, g.miss))) : "";
      return `<li class="ss-st st-${stt} ssk-${k}"><span class="ss-dot" aria-hidden="true">${stt === "done" ? ic("check", 16) : ic(KI[g.code === "-" ? "-" : g.code[0]], 16)}</span>
        <button type="button" class="ss-card" data-dvm="${c.cells[g.from].m}"><span class="ss-l1"><b>${esc(name)}</b>${stt === "next" ? "" : `<span class="ss-tag">${esc(T(stt === "done" ? "stDone" : g.src === "now" && reaped(f.now) ? "reapedH" : "stNow"))}</span>`}</span>
          <span class="ss-when">${esc(fRg(a, b))}</span>${det ? `<span class="ss-det">${det}</span>` : ""}
          ${(r && r.late) || sm.length ? `<span class="ss-tags">${r && r.late ? `<em class="late">${esc(T("lateTag"))}</em>` : ""}${sm.length ? `<em class="salt">${ic("warn", 12)}${esc(T("saltTag")(sm.join(", ")))}</em>` : ""}</span>` : ""}</button></li>`;
    }).join("");
    const ahead = aheadText(f);
    return `<div class="t-page">
      <header class="ss-hd"><p class="sd-eyebrow">${esc(f.name)} · ${esc(short(siteOf(f.site)))}</p><h2 id="dvH" class="ss-h">${esc(T("seasH"))}</h2><p class="ss-sub"><b>${esc(L(c.name))}</b> · ${esc(fRg(c.a0, c.a0 + 11))}</p></header>
      ${reapedCard(f)}${seasonSalt(f, c, nino)}${c.sow ? sowBtn(f, c, "t-sow") : ""}
      <ol class="ss-tl">${rows}</ol>
      <button type="button" class="btn t-wide" data-dv="compare">${ic("swap", 18)}<span>${esc(T("compare"))}</span></button>
      ${Season.valid(f.now) ? "" : `<button type="button" class="btn gold t-wide" data-dv="nownow">${ic("rice", 18)}<span>${esc(formKind(f) ? T("nowAskH2") : T("nowAskH"))}</span></button>`}
      ${ahead ? `<details class="fold s-ahead"${Folds.attrs("season")}><summary>${esc(T("aheadH"))}</summary>${ahead}<small>${esc(aheadSrc(f))}</small></details>` : ""}
      <p class="sd-src">${esc(T("est"))}</p></div>`;
  }

  /* ---------- Fields: the list, actions and settings ---------- */
  function fieldsPage() {
    const f0 = fieldSel();
    /* one line per field for an officer with several: days to the next harvest or sowing, and the water now */
    const next = (f) => { const p = planOf(f), a = Season.at(p, Season.now()), g = Season.valid(f.now) ? "" : ` (${T("flGuess")})`;   // before the weeks are answered it is the area's usual calendar (critique 6 F10)
      return a.run ? `${a.left} ${T("daysTo")[a.run.k]}${g}` : a.next ? `${a.wait} ${T("daysSow")(a.next.k, cropName(p, a.next.code))}${g}` : "" };
    /* the fields that need you first: salty water, then the nearest harvest or sowing (critique 7 F14) */
    const urgency = (f) => { const p = planOf(f), a = Season.at(p, Season.now()); return [-{ unk: 0, ngot: 0, lo: 1, man: 2 }[facts(f).lv], a.run ? a.left : a.next ? a.wait : 9999] };
    const ordered = st.fields.slice().sort((a, b) => { const x = urgency(a), y = urgency(b); return x[0] - y[0] || x[1] - y[1] });
    const list = ordered.map((f) => { const sel = !!(f0 && f.id === f0.id), c = cardOf(f), w = facts(f).w, lv = { unk: "unknown", none: "unknown", ngot: "low", lo: "medium", man: "high" }[w.cls];   // the dot is the water now, the same as the word beside it (critique 6 F9)
      return `<li><button type="button" class="fl-it${sel ? " on" : ""}" data-dvf="${f.id}" aria-pressed="${sel}"><i class="sd-dot lv-${lv}" aria-hidden="true"></i><span class="fl-tx"><b>${esc(f.name)}</b><small>${esc(short(siteOf(f.site)))}${f.size ? " · " + esc(haS(f.size)) + " ha" : ""}</small><small>${esc(L(c.name))}</small><small>${esc(next(f))}${next(f) ? " · " : ""}${esc(waterWords(w))}</small></span>${sel ? ic("check", 18) : ic("chev", 16)}</button></li>` }).join("");
    return `<div class="t-page">
      <header class="ss-hd"><h2 id="dvH" class="ss-h">${esc(T("fieldsH"))}</h2></header>
      ${st.fields.length > 1 ? `<p class="a-mut fl-sort">${esc(T("flSort"))}</p>` : ""}${st.fields.length ? `<ul class="fl-list">${list}</ul>` : ""}
      <button type="button" class="btn gold t-wide" data-dv="add">${ic("plus", 18)}<span>${esc(T("addShort"))}</span></button>
      ${f0 ? `<section class="t-card" aria-labelledby="flAH"><h3 class="t-k" id="flAH">${ic("pin", 18)}<span>${esc(T("flActH"))}</span></h3>
        <div class="t-acts g2"><button type="button" class="btn" data-dv="nownow">${ic("rice", 18)}<span>${esc(T("nowEdit"))}</span></button>
          <button type="button" class="btn" data-dv="choose">${ic("swap", 18)}<span>${esc(T("change"))}</span></button>
          <button type="button" class="btn" data-dv="editform">${ic("edit", 18)}<span>${esc(T("editForm"))}</span></button>
          <button type="button" class="btn" data-dv="editmap">${ic("map", 18)}<span>${esc(T("editField"))}</span></button>
          <button type="button" class="btn" data-dv="paper">${ic("print", 18)}<span>${esc(T("print"))}</span></button></div>
        <button type="button" class="btn dv-delrow" data-dv="delask">${ic("trash", 18)}<span>${esc(T("delThis"))}</span></button></section>` : ""}
</div>`;
  }

  /* ---------- More: everything that is not Today, Season or Plan, one tap away ---------- */
  const feedbackUrl = () => { const f = fieldSel(), vi = lang() === "vi",
    body = (vi ? "Bạn muốn nói gì về ứng dụng? (viết tiếng Việt hoặc tiếng Anh đều được)\n\n\n---\nKhu vực: " : "What would you like to tell us? (Vietnamese or English)\n\n\n---\nArea: ") + (f ? f.site : "-") + "\nData: " + (typeof SITES_JSON !== "undefined" && SITES_JSON.generated || "");
    return "https://github.com/kp712/mekong_luclonghoi/issues/new?title=" + encodeURIComponent(vi ? "Góp ý về ứng dụng" : "App feedback") + "&body=" + encodeURIComponent(body) };
  function morePage() {
    const row = (act, i, k) => `<li><button type="button" class="fl-it" data-dv="${act}">${ic(i, 22)}<span class="fl-tx"><b>${esc(T(k))}</b><small>${esc(T(k + "S"))}</small></span>${ic("chev", 16)}</button></li>`;
    return `<div class="t-page"><header class="ss-hd"><h2 id="dvH" class="ss-h">${esc(T("navMore"))}</h2></header>
      <ul class="fl-list">${row("fields", "pin", "moreFields")}${row("areamap", "map", "moreMap")}${Sheet.on() ? row("officer", "print", "moreSheet") : ""}${row("settings", "gear", "moreSet")}${row("feedback", "chat", "moreFb")}</ul></div>`;
  }

  /* ---------- bottom bar (made once; only its text and state change) ---------- */
  const NAV = [["dash", "navWater", "drop"], ["season", "navSeason", "cal"], ["more", "navMore", "more"]];
  const navOf = (v) => (v === "fields" ? "more" : v === "compare" ? "season" : v);
  function paintNav() {
    const nv = $("#dvNav"); if (!nv) return; nv.setAttribute("aria-label", T("navLabel"));
    if (!nv.firstChild) nv.innerHTML = NAV.map(([v, , i]) => `<button type="button" class="nv-b" data-dvnav="${v}"><span class="nv-i" aria-hidden="true">${ic(i, 22)}</span><span class="nv-l"></span></button>`).join("");
    const cur = navOf(view), has = !!fieldSel();
    NAV.forEach(([v, k]) => { const b = nv.querySelector(`[data-dvnav="${v}"]`); b.querySelector(".nv-l").textContent = T(k); if (v === cur) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); b.setAttribute("aria-disabled", !has && v === "season") });   /* stays tappable: the tap says why */
  }
  /* a new day re-draws the page */
  let lastDay = Season.real().toDateString();
  setInterval(() => { if (!on) return; try { const r = Season.real(); if (r.toDateString() !== lastDay) { lastDay = r.toDateString(); CM = r.getMonth(); render() } } catch (e) {} }, 15000);
  Season.on((d) => { CM = d.getMonth(); if (on) render() });
  document.addEventListener("click", (e) => {
    const nb = e.target.closest && e.target.closest("[data-dvnav]"); if (!nb) return;
    if (nb.getAttribute("aria-disabled") === "true") { try { App.toast(T("navNeed")) } catch (x) {} return }
    go(nb.dataset.dvnav);
  });

  function panelDash() {
    const f = fieldSel();
    if (!f) return `${pageHead()}${welcome()}`;
    return waterPage(f);
  }

  /* ---------------- one crop on the timeline: dates, salt, then rain, pests, greenness, profit; how to grow it behind a fold ---------------- */
  function monthSheet(m) {
    const f = fieldSel(), c = planOf(f), s = siteOf(f.site), nino = isNino(f), code = c.months[m], r = code === "-" ? null : DATA.resources[resKey(c, code)], g = fieldSalt(f.site, m, nino), lv = level(g);
    curSite = f.site; curNino = nino;
    const cell = c.cells.find((y) => y.m === m), run = cell && c.runs.find((y) => y.from === cell.i);
    const at = (k) => ((nino && s.el && s.el[k]) || s[k] || []), rain = at("rain")[m], need = at("et0")[m], nd = at("ndvi"), q = pestAt(f, code[0], m), mon = shownMoney(f, facts(f)), price = Ahead.price();
    const fact = (ico, k, v, src) => `<dt>${ic(ico, 16)}${esc(k)}</dt><dd>${v}${src ? `<small class="a-src">${esc(src)}</small>` : ""}</dd>`;
    sheet(`<h2>${esc(MLONG(m))}: ${esc(cropName(c, code))}</h2><p class="dv-job sm">${iconOf(code)}<span>${esc(jobAt(c, m))}</span></p>
      ${run ? `<p class="sd-note">${esc(T(run.k === "S" ? "stockA" : "sowA")(fDs(run.sow)))} · ${esc(T("harA")(fDs(run.har)))}</p>` : ""}
      <div class="dv-salt"><span class="sd-dot lv-${LVC[lvCls(lv, g)]}"></span><div><b>${esc(sWord(f.site, lv, g))}${(code[0] === "R" || code[0] === "U") && sNote(lv, g) ? `: ${esc(sNote(lv, g))}` : ""}</b><small>${esc(T("est"))}</small></div></div>
      <dl class="dv-dl dv-facts">${rain != null ? fact("drop", T("tRain"), `${big(rain)} mm${need != null ? ` · ${esc(T("tNeed").toLowerCase())} ${big(need)} mm` : ""}`, T("tFrom") + T("tSrcR") + (need != null ? " · " + T("tSrcE") : "")) : ""}
        ${q ? fact("bug", T("pestWho")[q.k], esc(T("pestLv")[pestLv(q.p)]), T(nino ? "pestSrcN" : "pestSrc")) : ""}
        ${nd[m] != null ? fact("rice", T("tGreen"), `${nf(nd[m], 2)}<div class="z-nd" role="img" aria-label="${esc(T("greenYr"))}">${nd.map((v, i) => `<i class="${i === m ? "on" : ""}" style="height:${(Math.max(0, v) * 100).toFixed(0)}%"></i>`).join("")}</div>`, `${T("greenYr")}. ${T("tFrom")}${T(s.riceLand ? "tSrcGc" : "tSrcG")}`) : ""}
        ${mon ? fact("coin", T("moneyH"), `<b>${mon.per}</b> ${esc(T("perHa"))}${mon.tot ? `<br>${esc(mon.tot)}` : ""}${price ? `<br>${esc(L(price))}` : ""}`, srcM("moneySrcS")) : ""}</dl>
      ${r ? `<details class="fold"${Folds.attrs("seed")}><summary>${esc(T("seedFold"))}</summary><dl class="dv-dl"><dt>${esc(T("seed"))}</dt><dd>${esc(L(r.seed))}</dd>${r.fertiliser && fertW(r.fertiliser) ? `<dt>${esc(T("fert"))}</dt><dd>${chem(esc(fertW(r.fertiliser)))}</dd>` : ""}</dl><p class="sd-k">${esc(T("steps"))}</p><ol class="dv-steps">${(r.steps || []).map((x) => `<li>${esc(L(x))}</li>`).join("")}</ol>${r.src && r.src.length ? `<p class="a-src">${esc(T("seedSrc"))} ${srcLinks(r.src)}</p>` : ""}</details>` : ""}`);
  }

  /* ---------------- print: a 12-month farm calendar on paper, one box per month, icons for every job ---------------- */
  const PW = {
    vi: { title: "Lịch làm ruộng 12 tháng", year: "Cả năm nhìn nhanh", legend: "Ký hiệu", water: "Nước", job: "Việc chính", seed: "Giống", fert: "Phân bón", steps: "Các bước", done: "Đã làm", note: "Ghi chú",
      k: { sow: "Gieo / thả giống", tend: "Chăm sóc", harvest: "Thu hoạch", rest: "Nghỉ đất", wait: "Đo mặn, chờ mưa" }, size: "Diện tích", made: "In ngày", start: "Bắt đầu vụ", tip: "Mỗi tháng làm xong, đánh dấu vào ô ☐. Mang tờ này khi gặp cán bộ khuyến nông.",
      money: "Tiền lời ước tính", cost: "Vốn cần có", fresh: "Nước ngọt", brack: "Hơi mặn", salty: "Mặn" },
    en: { title: "12-month farm calendar", year: "The year at a glance", legend: "Key", water: "Water", job: "Main job", seed: "Seed", fert: "Fertiliser", steps: "Steps", done: "Done", note: "Notes",
      k: { sow: "Sow / stock", tend: "Look after", harvest: "Harvest", rest: "Rest the field", wait: "Measure salt, wait for rain" }, size: "Size", made: "Printed", start: "Season starts", tip: "Tick the box ☐ when a month's work is done. Bring this sheet to your extension officer.",
      money: "Estimated profit", cost: "Money to put in", fresh: "Fresh", brack: "Brackish", salty: "Salty" }
  };
  const PI = {
    sow: '<path d="M12 21v-7"/><path d="M12 14c-3 0-5-2-5-5 3 0 5 2 5 5Z"/><path d="M12 14c0-3 2-5 5-5 0 3-2 5-5 5Z"/><path d="M5 21h14"/>',
    tend: '<path d="M7 4v6a5 5 0 0 0 10 0V4"/><path d="M12 15v6M8 21h8"/><path d="M4 8h3M17 8h3"/>',
    harvest: '<path d="M4 11h16l-2 9H6l-2-9Z"/><path d="M8 11 12 4l4 7"/>',
    rest: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
    wait: '<path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 10v4.5"/><path d="M12 17.4v.1"/>'
  };
  const pic = (k, n = 22) => `<svg class="pi" viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k] || ICON[k] || ""}</svg>`;
  const pcrop = (code, n = 22) => `<svg class="pi" viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[{ R: "rice", S: "shrimp", U: "upland" }[code[0]] || "fallow"]}</svg>`;
  function jobKind(c, m, site, nino) {
    const code = c.months[m], prev = PV(c, m), next = NX(c, m);
    if (code === "-") return "rest";
    const st0 = prev !== code;
    if (st0 && code[0] !== "S" && level(fieldSalt(site, m, nino)) === "man") return "wait";
    return st0 ? "sow" : next !== code ? "harvest" : "tend";
  }
  function paperHTML() {
    const f = fieldSel(), c = planOf(f), s = siteOf(f.site), nino = isNino(f), P = PW[lang()], d = new Date().toLocaleDateString(lang() === "vi" ? "vi-VN" : "en-GB");
    curSite = f.site; curNino = nino;
    const order = [...Array(12)].map((_, i) => (W0(c) + i) % 12), mon = shownMoney(f, facts(f));
    const full = cardOf(f), cost = typeof Cost !== "undefined" && Cost.calc ? Cost.calc(full).cost : 0, stn = stnNote(s);
    const strip = order.map((m) => { const code = c.months[m], g = fieldSalt(f.site, m, nino), lv = lvCls(level(g), g), k = jobKind(c, m, f.site, nino);
      return `<td class="c-${code[0] === "-" ? "rest" : code[0]}"><b>${MS()[m]}</b>${pcrop(code, 18)}<span class="w ${lv}">${pic("drop", 12)}</span>${pic(k, 14)}</td>` }).join("");
    const boxes = order.map((m) => {
      const code = c.months[m], g = fieldSalt(f.site, m, nino), lv = level(g), k = jobKind(c, m, f.site, nino), start = PV(c, m) !== code && code !== "-";
      const r = start ? DATA.resources[resKey(c, code)] : null;
      return `<section class="mb c-${code[0] === "-" ? "rest" : code[0]}${m === CM ? " now" : ""}">
        <header><span class="mn">${lang() === "vi" ? "Tháng" : "Month"} ${m + 1}</span><span class="cr">${pcrop(code, 20)}${esc(cropName(c, code))}</span><span class="tick">☐ ${esc(P.done)}</span></header>
        <p class="job k-${k}">${pic(k, 26)}<span><small>${esc(P.k[k])}</small><b>${esc(jobAt(c, m))}</b></span></p>
        <p class="wat ${lvCls(lv, g)}">${pic("drop", 16)}<span>${esc(P.water)}: <b>${esc(sWord(f.site, lv, g))}</b>${(code[0] === "R" || code[0] === "U") && lv !== "unk" && !inland(f.site) ? ` · ${esc(sNote(lv, g) || T("lvNoneS"))}` : ""}</span></p>
        ${r ? `<div class="res"><p class="st">${pic("sow", 14)}${esc(P.start)}</p><p>${pic("seed", 14)}<b>${esc(P.seed)}:</b> ${esc(L(r.seed))}</p>${r.fertiliser && fertW(r.fertiliser) ? `<p>${pic("drop", 14)}<b>${esc(P.fert)}:</b> ${esc(fertW(r.fertiliser))}</p>` : ""}
          ${(r.steps || []).length ? `<ol>${r.steps.map((x) => `<li>${esc(L(x))}</li>`).join("")}</ol>` : ""}</div>` : ""}
        <p class="nt">${esc(P.note)}: ________________________________</p></section>`;
    }).join("");
    return `<div class="paper"><header class="ph"><div><p class="pp-k">${esc(T("brand"))} · Mekong Rotation Explorer</p><h1>${esc(P.title)}</h1>
        <p class="who"><b>${esc(f.name)}</b> · ${esc(L(c.name))}<br>${esc(L(s.name))}${f.size ? ` · ${esc(P.size)} ${nf(f.size, 1)} ha` : ""} · ${esc(P.made)} ${esc(d)}</p></div>
        ${mon ? `<div class="pm">${pic("coin", 22)}<span><small>${esc(P.money)}</small><b>${mon.per}</b> ${esc(T("perHaS"))}${mon.tot ? `<small>${esc(mon.tot)}</small>` : ""}${cost ? `<small>${esc(P.cost)}: ${esc(Cost.money(cost))}/ha</small>` : ""}${full.confidence ? `<small>${esc(T("conf"))}: ${esc(T("confL")[full.confidence])}</small>` : ""}</span></div>` : ""}</header>${stn ? `<p class="who">${esc(stn)}</p>` : ""}
      <h2>${esc(P.year)}</h2><table class="strip"><tr>${strip}</tr></table>
      <p class="legend"><b>${esc(P.legend)}:</b> ${["sow", "tend", "harvest", "rest", "wait"].map((k) => `<span>${pic(k, 14)}${esc(P.k[k])}</span>`).join("")}
        <span class="w ngot">${pic("drop", 12)}${esc(P.fresh)}</span><span class="w lo">${pic("drop", 12)}${esc(P.brack)}</span><span class="w man">${pic("drop", 12)}${esc(P.salty)}</span><span class="w none">${pic("drop", 12)}${esc(T("lvNone"))}</span></p>
      <p class="tip">${esc(P.tip)}</p>
      <div class="boxes">${boxes}</div>
      ${qrHTML(f.site)}
      <footer><p>${lang() === "vi" ? "Dữ liệu: CHIRPS (mưa), ERA5 / ERA5-Land (nhiệt độ, nhu cầu nước), NASA MODIS NDVI (số vụ), NOAA (El Niño), SoilGrids (đất). Độ mặn: ước tính từ báo cáo trạm đo công khai, không đo bằng vệ tinh. Giống, phân bón và các bước: tài liệu khuyến nông đã công bố." : "Data: CHIRPS (rain), ERA5 / ERA5-Land (heat, water need), NASA MODIS NDVI (crop count), NOAA (El Niño), SoilGrids (soil). Salinity: estimate from public station reports, not satellite. Seed, fertiliser and steps: published extension guides."}</p><p><b>${esc(T("ask"))}</b></p></footer></div>`;
  }
  const PAPER_CSS = `*{box-sizing:border-box}body{margin:0;background:#fff;color:#1a1a1a;font:13px/1.45 "Be Vietnam Pro",Arial,sans-serif}
.paper{max-width:820px;margin:0 auto;padding:22px}.pi{display:inline-block;vertical-align:-.2em;flex:none}
.ph{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:3px solid #1a1a1a;padding-bottom:10px}
.pp-k{margin:0;font-size:10px;letter-spacing:.08em;color:#666}h1{margin:2px 0;font-size:24px}.who{margin:0;color:#333}
.pm{display:flex;gap:8px;align-items:center;padding:8px 12px;border:2px solid #1a1a1a;border-radius:4px;color:#1a1a1a}.pm small{display:block;font-size:10px;color:#666}.pm b{font-size:20px}
h2{font-size:13px;letter-spacing:.06em;margin:14px 0 6px;color:#444}
.strip{width:100%;border-collapse:separate;border-spacing:3px;table-layout:fixed}.strip td{text-align:center;padding:5px 2px;border-radius:4px;border:1px solid #ccc;vertical-align:top}
.strip td b{display:block;font-size:11px}.strip td .pi{display:block;margin:2px auto}
.c-R{background:#eef6e8}.c-S{background:#e8f1f7}.c-U{background:#fbf3e0}.c-rest{background:#f3f3f3}
.w{display:inline-flex;align-items:center;gap:2px}.w.ngot{color:#1f8a4c}.w.lo{color:#b8860b}.w.man{color:#c0392b}.w.none{color:#666}
.legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11px;margin:6px 0}.legend span{display:inline-flex;align-items:center;gap:3px}
.tip{margin:4px 0 10px;padding:6px 10px;background:#fff8e1;border-left:4px solid #1a1a1a;font-size:12px}
.boxes{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mb{border:1.5px solid #999;border-radius:4px;padding:8px 10px;break-inside:avoid;page-break-inside:avoid}.mb.now{border:2.5px solid #1a1a1a}
.mb header{display:flex;align-items:center;gap:8px;border-bottom:1px dashed #bbb;padding-bottom:4px;margin-bottom:6px}
.mn{font-weight:800;font-size:15px}.cr{display:inline-flex;align-items:center;gap:4px;font-weight:600}.tick{margin-left:auto;font-size:12px;color:#444;white-space:nowrap}
.job{display:flex;gap:8px;align-items:flex-start;margin:0 0 4px}.job small{display:block;font-size:10px;letter-spacing:.06em;color:#666}.job b{font-size:13.5px}
.k-wait{color:#c0392b}.k-wait b{color:#c0392b}.k-sow .pi{color:#1f8a4c}.k-harvest .pi{color:#b8860b}.k-rest .pi{color:#777}.k-tend .pi{color:#2c6e9b}
.wat{display:flex;gap:6px;align-items:flex-start;margin:0 0 4px;font-size:12px}.wat.ngot{color:#1f6e3c}.wat.lo{color:#7a5a00}.wat.man{color:#c0392b}.wat.none{color:#444}
.res{margin:4px 0;padding:6px 8px;background:#f7f7f2;border-radius:4px;font-size:11.5px}.res p{margin:0 0 3px;display:flex;gap:5px;align-items:flex-start}.res .st{font-weight:700;color:#1f8a4c}
.res ol{margin:2px 0 0;padding-left:18px}.res li{margin:1px 0}
.nt{margin:6px 0 0;font-size:11px;color:#888;white-space:nowrap;overflow:hidden}
.qr{display:flex;gap:10px;align-items:center;margin-top:12px;break-inside:avoid}.qr svg{width:84px;height:84px;flex:none}.qr p{margin:0;font-size:12px}.qr small{color:#555;word-break:break-all}
footer{margin-top:12px;font-size:10.5px;color:#444;border-top:1px solid #999;padding-top:6px}
@media (max-width:600px){.boxes{grid-template-columns:1fr}.paper{padding:12px}.ph{flex-direction:column}}
@media print{.paper{padding:0;max-width:none}@page{size:A4;margin:12mm}.mb.now{border-width:1.5px}}`;
  /* the QR on the printed plan opens the app on this field's area (#a=<id>, handled at start-up). qr.js (20 KB) loads only when a plan is printed; without it the sheet prints with no code. */
  const loadQR = () => new Promise((ok) => { if (window.qrcode) return ok(); const s = document.createElement("script"); s.src = "app/qr.js"; s.onload = s.onerror = () => ok(); document.head.appendChild(s) });
  const shareUrl = (id) => location.origin + location.pathname + "#a=" + id;
  const qrHTML = (id) => { if (!window.qrcode) return ""; try { const q = qrcode(0, "M"); q.addData(shareUrl(id)); q.make();
    return `<div class="qr">${q.createSvgTag({ cellSize: 3, margin: 0, scalable: true })}<p>${esc(lang() === "vi" ? "Quét mã để mở ứng dụng ở khu vực này trên điện thoại" : "Scan to open the app on this area on a phone")}<br><small>${esc(shareUrl(id))}</small></p></div>` } catch (e) { return "" } };
  function paperSheet() {
    const doc = `<!doctype html><html><head><meta charset="utf-8"><style>${PAPER_CSS}</style></head><body>${paperHTML()}</body></html>`;
    sheet(`<h2>${esc(T("preview"))}</h2><p class="sd-note">${esc(T("printHint"))}</p><iframe class="paper-frame" title="${esc(T("preview"))}" srcdoc="${esc(doc)}"></iframe>
      <div class="dv-acts"><button type="button" class="btn gold" data-dv="doprint">${ic("print", 16)}<span>${esc(T("doPrint"))}</span></button><button type="button" class="btn" data-dv="savefile"><span>${esc(T("save"))}</span></button></div><p class="sd-note" id="dvSaveMsg" role="status"></p>`, true);
  }
  let dl = null; try { if (window.claude && claude.use) claude.use("downloads").then((x) => (dl = x)).catch(() => {}) } catch (e) {}
  async function saveFile() {
    const f = fieldSel(), name = (f.name || "ruong").replace(/[^\p{L}\p{N}]+/gu, "-") + "-ke-hoach.html";
    const html = `<!doctype html><html lang="${lang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(f.name)}</title><style>${PAPER_CSS}</style></head><body>${paperHTML()}<script>setTimeout(function(){try{print()}catch(e){}},700)<\/script></body></html>`;
    const msg = $("#dvSaveMsg");
    if (dl) { try { await dl.save({ filename: name, data: html }); if (msg) msg.textContent = T("saved"); return } catch (e) { if (e && e.code === "declined") return } }
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([html], { type: "text/html" })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); if (msg) msg.textContent = T("saved") } catch (e) {}
  }

  /* ---------------- change plan / answers ---------------- */
  /* ---------- Compare: one row per way, the farmer's own first; one open at a time (critique 24 Dec F18, mock A) ---------- */
  const kindOf = (code) => (code === "-" ? "F" : code[0] === "T" ? "R" : code[0]);
  function strip(f, c, nino) {
    const M = App.t("months"), K = App.t("ic15"), salty = (m) => monthLv(f.site, m, nino) === "man";
    const kinds = [...new Set(c.months.map((x) => (x[0] === "T" ? "R" : x[0])))], any = c.months.some((x, m) => salty(m));
    return `<div class="ic15" role="img" aria-label="${esc(c.months.map((x, m) => `${MLONG(m)}: ${K[x[0]] || ""}${salty(m) ? ", " + App.t("ic15salt") : ""}`).join("; "))}">${c.months.map((x, m) => `<div class="ic15-m k-${kindOf(x)}${salty(m) ? " salt" : ""}"><span>${M[m]}</span><i></i></div>`).join("")}</div>
      <div class="ic15-key" aria-hidden="true">${kinds.map((k) => `<span><i class="k-${k === "-" ? "F" : k}"></i>${esc(K[k] || "")}</span>`).join("")}${any ? `<span><i class="ic15-s"></i>${esc(App.t("ic15salt"))}</span>` : ""}</div>`;
  }
  /* million ₫ without the unit in Vietnamese (the line above the list names it); dollars keep their sign */
  const bare = (m) => (m == null ? "–" : cong(m).replace(/\s*triệu\s*đồng/, ""));
  function wayFigs(f, c) {
    const k = Cost.calc(c), p = profit(c);
    return { profit: bare(p && p.mid), cost: bare(k.crops.some((x) => x.cost) ? k.cost : null), partial: k.partial, salt: noSalt(f.site) ? "–" : T("cwN")(clashOf(f, c).length) };
  }
  const threeLines = (c) => c.risks.slice(0, 2).concat(c.why).slice(0, 3);
  function wayRow(f, o, nino) {
    const { c, s: fit, no, fl } = o, mine = c.id === f.rot, g = wayFigs(f, c), src = (c.src || []).map((i) => [DATA.sources[i], i]).filter((x) => x[0]);
    const fig = (k, v) => `<span><small>${esc(T(k))}</small><b>${esc(v)}</b></span>`;
    return `<details class="t-card cw${mine ? " mine" : ""}" name="way" data-way="${c.id}">
      <summary>${mine ? `<span class="sd-chip">${esc(T("cwMine"))}</span>` : ""}<b class="cw-n">${esc(L(c.name))}</b>${no ? `<small class="a-no">${esc(T("notHere"))}</small>` : ""}
        <span class="cw-figs">${fig("cwProfit", g.profit)}${fig("cwCost", g.cost + (g.partial ? " *" : ""))}${fig("cwSalt", g.salt)}</span></summary>
      ${fl.length ? `<p class="s-sub"><b>${esc(T("floodW")(floodMonths(fl)))}</b></p>` : ""}
      ${strip(f, c, nino)}
      <button type="button" class="btn" data-dv="say" data-say="${c.id}">${ic("sound", 18)}<span>${esc(App.t("listen"))}</span></button>
      <details class="fold"><summary>${esc(T("cwWhy"))}</summary>
        <ul>${threeLines(c).map((x) => `<li>${esc(L(x))}</li>`).join("")}</ul>
        <p class="t-note">${esc(T("fit"))} ${nf(fit, 1)}/5 · ${esc(App.t("confidence"))}: ${esc(App.t(c.confidence))}</p>
        ${c.upland ? `<p class="t-note">${esc(App.t("labourWarn"))}</p>` : ""}${g.partial ? `<p class="t-note">* ${esc(Cost.partial())}</p>` : ""}
        <details><summary>${esc(T("cwSrcH"))}</summary><ul>${src.map(([x, i]) => `<li>[${i + 1}] ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}</li>`).join("")}</ul>
          <button type="button" class="btn" data-open="sources">${esc(App.t("sourcesTitle")(DATA.sources.length))}</button></details></details>
      ${mine ? "" : `<button type="button" class="btn gold t-wide" data-use="${c.id}">${esc(T("cwPick"))}</button>`}</details>`;
  }
  function comparePage(f) {
    const nino = isNino(f), all = rank(f), mine = all.find((x) => x.c.id === f.rot), others = all.filter((x) => x !== mine);
    const main = others.filter((x) => !x.no).slice(0, 3), rest = others.filter((x) => !main.includes(x));
    const rows = (l) => l.map((o) => wayRow(f, o, nino)).join("");
    return `<div class="t-page"><header class="ss-hd cw-hd"><button type="button" class="dv-shx" data-dv="toseason" aria-label="${esc(T("back"))}">${ic("back", 22)}</button><h2 id="dvH" class="ss-h">${esc(T("compare"))}</h2></header>
      <p class="sd-note">${esc(T("cwUnit"))} ${esc(Money.note())}</p>
      ${rows((mine ? [mine] : []).concat(main))}
      ${rest.length ? `<details class="fold"><summary>${esc(T("cwOther"))}</summary><div class="cw-rest">${rows(rest)}</div></details>` : ""}
      <p class="sd-src">${esc(T("cwSrc"))} ${esc(T("ask"))}</p></div>`;
  }
  const sayWay = (f, id) => { const o = rank(f).find((x) => x.c.id === id); if (!o) return ""; const c = o.c, g = wayFigs(f, c);
    return [L(c.name), `${T("cwProfit")} ${g.profit}`, `${T("cwCost")} ${g.cost}`, `${T("cwSalt")} ${g.salt}`, ...threeLines(c).map((x) => L(x))].join(". "); };

  /* ---------------- map flow: add / edit a field, save the chosen plan back ---------------- */
  /* phone: a strip under the top bar that says where you are going back to and what to do on the map */
  const backLabel = () => { const b = $("#dvBack"); if (!b) return; const f = editing && st.fields.find((x) => x.id === editing);
    const hint = deltaMap || document.body.classList.contains("vn-country") ? T("mapDelta") : f ? T("mapEdit").replace("{n}", f.name) : T("mapHint");
    b.innerHTML = `<span class="bm-ic">${ic("back", 18)}</span><span class="bm-tx"><span class="bm-t">${esc(T("toDash"))}</span> <span class="bm-h"><i class="bm-dot" aria-hidden="true"></i><span>${esc(hint)}</span></span></span>` };
  /* a new field: pick the commune, then the form; the planner opens only once the field is saved or tried */
  const newField = (id) => sheet(`<h2>${esc(T("cropQ"))}</h2><p class="sd-note">${esc(L(siteOf(id).name))}. ${esc(T("cropLater"))}</p>
    <div class="dv-crops">${[["R", "rice"], ["S", "shrimp"], ["U", "upland"], ["-", "fallow"]].map(([k, i]) => `<button type="button" class="btn t-wide" data-dv="cropnew" data-id="${id}" data-k="${k}">${ic(i, 22)}<span>${esc(T("nowK")[k])}</span></button>`).join("")}</div>`);
  const addField = () => Picker.open(newField);
  function toMap(field) {
    if (on) from = view;
    editing = field ? field.id : null; on = false; deltaMap = false;
    try { window.App && App.startAdd && App.startAdd(!field) } catch (e) {}
    flowNow = nowAt(field);
    closeSheet(); document.body.classList.remove("dv-on"); document.body.classList.add("dv-off");
    $("#dvBack").hidden = false; backLabel();
    try { if (typeof MapView !== "undefined" && MapView.resize) setTimeout(() => MapView.resize(), 60) } catch (e) {}
    if (field) setTimeout(() => { App.choose(field.site); App.openField(field.id) }, 200)
    else { try { MapView.select(null); MapView.home() } catch (e) {} }
  }
  let from = "dash";
  const showField = (id) => { st.sel = id; save(); backToDash() };
  const drawerShut = () => { if (!on && !deltaMap) backToDash(from) };
  function backToDash(to) {
    on = true; editing = null; deltaMap = false; try { window.App && App.startAdd && App.startAdd(false) } catch (e) {} $("#dvBack").hidden = true; document.body.classList.add("dv-on"); document.body.classList.remove("dv-off");
    try { if (window.App && App.closePanel) App.closePanel() } catch (e) {} view = to || "dash"; from = "dash";
    if (location.hash) { try { history.replaceState(history.state, "", location.pathname + location.search) } catch (e) {} }
    render();
  }
  const nameOf = (f, id) => { const c = cardsFor(siteOf(f.site), "typical", null).find((x) => x.id === id); return c ? L(c.name) : id };
  function askUse(id) {
    const f = fieldSel(); if (!f || !id || id === f.rot) return;
    sheet(`<div class="dv-delq"><h2>${esc(T("swH")(nameOf(f, id)))}</h2><p class="sd-note">${esc(T("swP")(nameOf(f, f.rot)))}</p>
      <div class="dv-acts"><button type="button" class="btn" data-dv="useyes" data-id="${id}"><span>${esc(T("swYes"))}</span></button><button type="button" class="btn gold" data-dv="close"><span>${esc(T("swNo")(nameOf(f, f.rot)))}</span></button></div></div>`);
  }
  function saveFromMap() {
    const A = window.App; if (!A || !A.site || !A.site()) return;
    const s = A.site(), cur = A.cur ? A.cur() : "rice3", w = A.weights ? A.weights() : null, m = A.mode ? A.mode() : "typical";
    const wf = Prefs.getJson("mre-wf2", null) || { p: 1, m: 0 };
    const base = (editing && st.fields.find((f) => f.id === editing)) || (A.fieldId && st.fields.find((f) => f.id === A.fieldId())) || null;   /* the field open in the planner, if any */
    const f = base || { id: "f" + Date.now(), name: T("fieldN")(st.fields.length + 1), size: null };
    const picked = A.planId ? A.planId() : null;
    const seas = f.site === s.id && f.seasons;   /* the season boxes the farmer filled stay as they are */
    if (f.site !== s.id) delete f.rot;
    Object.assign(f, { site: s.id, weights: w, goal: null, year: m === "latest" || m === (DATA.outlook && DATA.outlook.elnino ? "elnino" : "typical") ? null : m, crop: A.upCrop ? A.upCrop() : null, seasons: seas || SEAS_OF[cur] || ["R", "R", "R"], wfP: wf.p, wfM: wf.m, savedAt: Date.now() });
    if (!f.startAt) f.startAt = Date.now();
    if (flowNow && flowNow.k) f.now = { k: flowNow.k, weeks: flowNow.k === "-" ? 0 : flowNow.weeks, choice: flowNow.choice || "keep", at: Date.now() };
    const nb = document.getElementById("noBrackish"); f.noBrackish = !!(nb && nb.checked);
    const dk = document.getElementById("dyked"); f.dyked = !!(dk && dk.checked);
    if (!f.rot) f.rot = cardsFor(siteOf(s.id), "typical", null).some((c) => c.id === cur) ? cur : rank(f)[0].c.id;   /* what they grow now */
    if (!base) st.fields.push(f); st.sel = f.id; save();
    try { A.toast && A.toast(T("savedT")) } catch (e) {}
    backToDash();
    askUse(picked);
  }
  /* add the save button to the plan confirmation box of the map flow (#planOk, app.js renderPlan) */
  function hookPlanOk() {
    /* the "about your field" questions come right after the plan box, before the 12-month ring */
    const pr = document.getElementById("d5Pred"), ring = document.getElementById("d5W4");
    if (pr && ring && pr.parentNode === ring.parentNode && (ring.compareDocumentPosition(pr) & Node.DOCUMENT_POSITION_FOLLOWING)) ring.parentNode.insertBefore(pr, ring);
    const foot = document.querySelector("#drawer .d-foot"); if (!foot) return;
    let b = foot.querySelector(".dv-savefield");
    if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "btn gold dv-savefield"; foot.appendChild(b) }
    const lab = editing ? T("updField") : T("saveField"), h = `${ic("plus", 16)}<span>${esc(lab)}</span>`;
    if (b.dataset.l !== lab) { b.innerHTML = h; b.dataset.l = lab }
    const v4 = document.getElementById("v4"), show = !on && !!(v4 && v4.classList.contains("on")) && !!(window.App && App.site && App.site());
    if (b.hidden === show) b.hidden = !show;
    foot.classList.toggle("has-save", show);
    const nx = document.getElementById("dNext"); if (nx) nx.classList.toggle("gold", !show);
  }
  /* ---------------- sheet + render ---------------- */
  let shT = 0;   /* a sheet opened right after another one closed must not be hidden by the old close timer */
  /* a sheet is a real dialog: named by its heading, focus moves in and stays in, and goes back to the opener on close.
     A sheet re-drawn while open (an answer changed) keeps focus on the same control. */
  let shOpener = null;
  const shFocusables = (root) => [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((e) => !e.disabled && e.offsetParent !== null);
  function sheet(html, wide) {
    clearTimeout(shT); const sh = $("#dvSheet"), box = sh.querySelector(".dv-sh"), body = $("#dvShBody"), wasOpen = !sh.hidden && sh.classList.contains("on");
    const a = document.activeElement, inside = !!(a && body.contains(a)), key = inside ? (a.dataset.opt ? `[data-opt="${a.dataset.opt}"]${a.dataset.v != null ? `[data-v="${a.dataset.v}"]` : ""}` : a.id ? `#${a.id}` : a.dataset.dv ? `[data-dv="${a.dataset.dv}"]` : null) : null;
    if (!wasOpen && !inside && a && a !== document.body && !sh.contains(a)) shOpener = a;
    body.innerHTML = html; sh.classList.toggle("wide", !!wide); sh.hidden = false;
    if (!body.querySelector(".dv-shx")) body.insertAdjacentHTML("afterbegin", `<button type="button" class="dv-shx dv-shx-f" data-dv="close" aria-label="${esc(T("close"))}">${ic("x", 22)}</button>`);   /* every sheet closes the same way: a 44px X top right, Esc, scrim */
    const h = body.querySelector("h2, h3");
    if (h) { h.id = h.id || "dvShH"; h.setAttribute("tabindex", "-1"); box.setAttribute("aria-labelledby", h.id); box.removeAttribute("aria-label") } else { box.removeAttribute("aria-labelledby"); box.setAttribute("aria-label", T("brand")) }
    requestAnimationFrame(() => sh.classList.add("on"));
    setTimeout(() => { const back = key && body.querySelector(key); (back || h || shFocusables(body)[0] || box).focus({ preventScroll: !!back }) }, 0);
  }
  function closeSheet() { const sh = $("#dvSheet"); if (!sh) return; const had = !sh.hidden; sh.classList.remove("on"); clearTimeout(shT); shT = setTimeout(() => (sh.hidden = true), 220);
    if (had && shOpener && document.contains(shOpener) && sh.contains(document.activeElement)) { try { shOpener.focus({ preventScroll: true }) } catch (e) {} } shOpener = null }
  /* Tab stays inside an open sheet */
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return; const sh = $("#dvSheet"); if (!sh || sh.hidden) return; const box = sh.querySelector(".dv-sh"), fs = shFocusables(box); if (!fs.length) return;
    const first = fs[0], last = fs[fs.length - 1], a = document.activeElement;
    if (!box.contains(a)) { e.preventDefault(); first.focus(); return }
    if (e.shiftKey && (a === first || a === box.querySelector("#dvShH"))) { e.preventDefault(); last.focus() } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus() }
  });
  /* patch: update the panel in place, touching only what changed. Unchanged nodes stay (focus, scroll, typed values and
     running animations such as the swaying rice keep going); changed attributes are set on the same node, so CSS
     transitions (progress bars, colours) glide instead of jumping; a different structure is replaced outright. */
  function patch(live, next, depth) {
    const A = [...live.childNodes], B = [...next.childNodes];
    if (A.length !== B.length || depth > 8) { live.replaceChildren(...B); return }
    for (let i = 0; i < A.length; i++) {
      const x = A[i], y = B[i];
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { live.replaceChild(y, x); continue }
      if (x.nodeType === 3 || x.nodeType === 8) { if (x.data !== y.data) x.data = y.data; continue }
      if (x.nodeType !== 1 || x.isEqualNode(y)) continue;
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      patch(x, y, depth + 1);
    }
  }
  const tpl = document.createElement("template");
  function setPanel(p, html) {
    if (!p.firstChild) { p.innerHTML = html; return }
    tpl.innerHTML = html; patch(p, tpl.content, 0); tpl.innerHTML = "";
  }
  function render() {
    if (!$("#dv")) return;
    importPlanner();   /* a field from the planner's form gets its plan before anything draws it */
    const p = $("#dvPanel"), y = p.scrollTop;
    const f = fieldSel();
    if (!f && view !== "fields" && view !== "more") view = "dash";
    setPanel(p, view === "season" ? seasonPage(f) : view === "compare" ? comparePage(f) : view === "more" ? morePage() : view === "fields" ? fieldsPage() : panelDash());
    p.scrollTop = y;
    paintNav();
    document.body.classList.toggle("dv-nofield", !fieldSel());
    p.classList.add("is-simple"); p.dataset.view = view; document.body.dataset.dvView = view;
  }
  document.addEventListener("change", (e) => { if (e.target.closest && e.target.closest(".dv-fbf")) { const er = document.getElementById("fbErr"); if (er) er.textContent = "" } });
  /* page changes crossfade (View Transitions, where the browser has it and motion is not reduced); otherwise instant */
  function go(v) {
    const changed = v !== view; view = v; closeSheet(); if (changed) App.hush();   /* the latest tap always wins, even while a crossfade is running */
    const run = () => { render(); $("#dvPanel").scrollTop = 0 };
    if (changed && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) { const vt = document.startViewTransition(run); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {})) } else run();   /* a crossfade cut short (window resized) is harmless */
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("#dvBack")) return backToDash();
    if (e.target.closest(".dv-savefield")) return saveFromMap();
    if (!e.target.closest("#dv")) return;
    const a = e.target.closest("[data-dv],[data-dvf],[data-use],[data-dvm]"); if (!a || a.matches("input")) return;
    const d = a.dataset;
    if (d.dvf) { st.sel = d.dvf; save(); view = "dash"; render(); $("#dvPanel").scrollTop = 0; return refocus(`[data-dvf="${d.dvf}"]`) }
    if (d.use) return fieldSel().demo ? addField() : askUse(d.use);
    if (d.dvm != null) return monthSheet(+d.dvm);
    switch (d.dv) {
      case "home": return go("dash");
      case "useyes": { const f = fieldSel(); if (!f) return; f.rot = d.id; f.savedAt = Date.now(); save(); if (view === "compare") go("season"); else { closeSheet(); render(); $("#dvPanel").scrollTop = 0 }
        try { App.toast(T("usedT")(L(cardOf(f).name))) } catch (e) {} return }
      case "keepsite": return keepSite(d.id);
      case "usualshare": return usualShare(d.site);
      case "peek": return Picker.open((id) => saltSheet(id));
      case "fbzalo": { const f = fieldSel(); return send(T("fbMsg")(f ? L(siteOf(f.site).name) : "-"), "") }
      case "season": return go("season");
      case "fields": return go("fields");
      case "more": return go("more");
      case "areamap": { const r = typeof VnMap !== "undefined" && VnMap.country(); backLabel(); return r }
      case "feedback": return sheet(`<div class="dv-sheethead"><h2>${esc(T("moreFb"))}</h2><button type="button" class="dv-shx" data-dv="close" aria-label="${esc(T("close"))}">${ic("x", 22)}</button></div>
        <p class="sd-note">${esc(T("fbZaloP"))}</p><div class="dv-acts"><button type="button" class="btn gold" data-dv="fbzalo">${ic("chat", 18)}<span>${esc(T("fbZalo"))}</span></button><a class="btn" href="${esc(feedbackUrl())}" target="_blank" rel="noopener">${esc(T("fbGit"))}</a></div>`);
      case "settings": { const g = $("#gearBtn"); return g && g.click() }
      case "nownow": return nowSheet(true);
      case "demo": { if (!st.fields.some((x) => x.demo)) st.fields.push({ id: "fdemo", demo: true, name: T("demoN"), site: "my_xuyen", size: 1.5, seasons: ["R", "R", "R"], rot: "rice3", now: { k: "R", weeks: 6, choice: "keep", at: Date.now() }, startAt: Date.now(), savedAt: Date.now() });
        st.sel = (st.fields.find((x) => x.demo) || st.fields[0]).id; save(); go("dash"); return }
      case "nwsave": { const f = fieldSel(); if (!f || !shNow || !shNow.k) return; f.now = { k: shNow.k, weeks: shNow.k === "-" ? 0 : shNow.weeks, choice: shNow.choice || "keep", at: Date.now() }; save(); closeSheet(); render(); try { window.App && App.toast && App.toast(T("nowSaved")) } catch (e) {} return }
      case "compare": return go("compare");
      case "toseason": return go("season");
      case "say": { const f = fieldSel(); return f && App.speak(d.say, sayWay(f, d.say)) }
      case "sow": { const f = fieldSel(); return f && sheet(nextCard(f, planOf(f))) }
      case "add": return addField();
      case "cropnew": { const id = App.quickField(d.id, d.k); if (!id) return; closeSheet(); showField(id); try { App.toast(T("fldSaved")) } catch (e) {} return }
      case "editform": { const f = fieldSel(); return f && window.App && App.openFieldForm(f.site, f) }
      case "editmap": return toMap(fieldSel());
      case "paper": Prefs.count("print"); return loadQR().then(paperSheet);
      case "choose": return go("compare");
      case "dyked": { const f = fieldSel(); if (f) { f.dyked = true; save(); render() } return }
      case "close": return closeSheet();
      case "saltshare": return saltShare(d.site);
      case "watershare": return waterShare(d.site, d.v);
      case "savefile": return saveFile();
      case "officer": return Sheet.start(fieldSel() && fieldSel().site);
      case "doprint": { const w = document.createElement("iframe"); w.style.cssText = "position:fixed;width:0;height:0;border:0"; document.body.appendChild(w); w.srcdoc = `<html><head><meta charset="utf-8"><style>${PAPER_CSS}</style></head><body>${paperHTML()}</body></html>`; w.onload = () => { try { w.contentWindow.print() } catch (er) { saveFile() } setTimeout(() => w.remove(), 4000) }; return }
      case "delask": { const f = fieldSel(); if (!f) return; sheet(`<div class="dv-delq"><span class="dv-delico">${ic("trash", 30)}</span><h2>${esc(T("delH")(f.name))}</h2><p class="sd-note">${esc(T("delP"))}</p>
        <div class="dv-acts"><button type="button" class="btn dv-delyes" data-dv="del">${ic("trash", 16)}<span>${esc(T("delYes"))}</span></button><button type="button" class="btn gold" data-dv="close"><span>${esc(T("cancel"))}</span></button></div></div>`); return }
      case "del": { const f = fieldSel(); if (f) { st.fields = st.fields.filter((x) => x.id !== f.id);
        try { window.App && App.removeField && App.removeField(f.id, true) } catch (e) {}   /* the planner forgets it too */ st.sel = st.fields[0] ? st.fields[0].id : null; save(); closeSheet(); render(); refocus("#dvH"); try { window.App && App.toast && App.toast(T("deleted")) } catch (e) {} } return }
    }
  });
  document.addEventListener("keydown", (e) => {
    const sh = $("#dvSheet"); if (e.key === "Escape" && sh && !sh.hidden) return closeSheet();
  });
  /* top-bar language buttons re-draw the panel; the brand (MEKONG) goes back to the dashboard */
  document.addEventListener("click", (e) => { if (e.target.closest("#lEn, #lVi")) setTimeout(() => { render(); backLabel() }, 30) });
  document.addEventListener("click", (e) => { if (e.target.closest("#brand") && $("#dv")) { e.preventDefault(); e.stopPropagation(); backToDash() } }, true);

  /* the language switch inside Settings is rebuilt (also by the watcher in init): keep keyboard focus on it */
  function paintLang() {
    const af = document.activeElement, box = af && af.closest && af.closest(".dv-setlang");
    const back = box ? `.dv-setlang [data-dvlang="${af.dataset.dvlang}"]` : null;
    const sb = document.getElementById("setBody");
    if (sb) { const lg = sb.querySelector(".dv-setlang"), lh = `<div class="dv-setlang"><p class="dv-ml">${esc(T("langH"))}</p><div class="seg" role="group" aria-label="${esc(T("langH"))}"><button type="button" data-dvlang="vi" lang="vi" aria-pressed="${lang() === "vi"}">Tiếng Việt</button><button type="button" data-dvlang="en" lang="en" aria-pressed="${lang() === "en"}">English</button></div></div>`;
      if (lg) lg.outerHTML = lh; else sb.insertAdjacentHTML("afterbegin", lh) }
    if (back) refocus(back);
  }
  /* render() and paintLang() rebuild the clicked control: put keyboard focus back on its new copy (or a heading) */
  function refocus(sel) { const n = $(sel); if (!n) return; if (n.matches("h1,h2,h3")) n.tabIndex = -1; try { n.focus({ preventScroll: true }) } catch (e) {} }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-dvlang]"); if (!b) return; const t = document.getElementById(b.dataset.dvlang === "en" ? "lEn" : "lVi"); if (t) t.click() });
  const sheetUp = () => { const s = $("#dvSheet"); return !!s && !s.hidden && s.classList.contains("on") };
  const deeper = () => sheetUp() || !on || view !== "dash";
  function arm() { if (!deeper() || (history.state && history.state.mre)) return; history.replaceState({ mreRoot: 1 }, ""); history.pushState({ mre: 1 }, "") }
  function stepBack() {
    if (sheetUp()) closeSheet(); else if (!on) backToDash(from); else if (view !== "dash") go(view === "compare" ? "season" : "dash"); else return false;
    return true;
  }
  document.addEventListener("click", () => setTimeout(arm, 120), true);
  addEventListener("popstate", (e) => { if (!(e.state && e.state.mreRoot)) return; if (stepBack()) setTimeout(arm, 120); else history.back() });
  function init() {
    shell();
    setTimeout(paintLang, 0); document.addEventListener("click", (e) => { if (e.target.closest("#lEn, #lVi, #gearBtn")) setTimeout(paintLang, 40) });
    /* Settings is re-drawn by app.js: put the language switch back whenever it goes missing */
    let mq = 0; new MutationObserver(() => { if (mq) return; mq = setTimeout(() => { mq = 0; const sb = document.getElementById("setBody"); if (sb && !sb.querySelector(".dv-setlang")) paintLang() }, 50) }).observe(document.body, { childList: true, subtree: true });
    let hq = 0; new MutationObserver(() => { if (!hq) hq = setTimeout(() => { hq = 0; hookPlanOk() }, 30) }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    importPlanner(); on = true; document.body.classList.add("dv-on"); render();
    const shared = /^#a=([\w.]+)$/.exec(location.hash);   /* a link from a shared plan or a printed QR */
    if (shared) Areas.resolve(shared[1]).then((id) => { if (!sites().some((s) => s.id === id)) return; toMap(null); setTimeout(() => App.choose(id), 400) });
    const shown = /^#ht=([\w.]+)((?:~\w*)*)$/.exec(location.hash);   /* a link to the officer's season sheet (sheet.js) */
    if (shown) Promise.all([SALT_READY, Areas.resolve(shown[1])]).then(([, id]) => { if (sites().some((s) => s.id === id)) Sheet.open(id, shown[2].split("~").slice(1)) });
    const salted = /^#s=([\w.]+)$/.exec(location.hash);
    Promise.all([SALT_READY, salted ? Areas.resolve(salted[1]) : null]).then(([, id]) => { if (on && view === "dash") render(); if (id && sites().some((s) => s.id === id)) saltSheet(id) });
  }
  /* a field saved in the planner's form (app.js) has no plan yet: its plan is the rotation it grows now (the season boxes)
     until the farmer picks another */
  function importPlanner() {
    let n = 0;
    st.fields.forEach((f) => {
      if (f.rot || f.demo || !sites().some((x) => x.id === f.site)) return;
      if (!f.name) f.name = T("fieldN")(st.fields.indexOf(f) + 1);
      if (!Array.isArray(f.seasons)) f.seasons = SEAS_OF[f.cur] || ["R", "R", "R"];
      f.startAt = f.startAt || Date.now(); f.savedAt = f.savedAt || Date.now();
      const cs = cardsFor(siteOf(f.site), "typical", null); f.rot = cs.some((c) => c.id === f.cur) ? f.cur : rank(f)[0].c.id; n++;
    });
    if (st.fields.length && !st.fields.some((f) => f.id === st.sel)) { st.sel = st.fields[0].id; n++ }
    if (n) save();
  }
  /* the planner deleted or edited a field in the shared list: show the change */
  function unlink() { if (!st.fields.some((f) => f.id === st.sel)) st.sel = st.fields[0] ? st.fields[0].id : null; save(); if (on) render() }
  function syncField() { importPlanner(); if (on) render() }
  /* the create-plan flow (app.js) asks the same "what is in the field now" question and builds its plan from the answer */
  const nowBlock = () => `<section id="nowCrop" class="nw nw-flow" aria-labelledby="nfH">${nowForm(flowNow, flowCtx(), true)}</section>`;
  /* the map lies under the dashboard: while the dashboard is on, it is inert, so keyboard and screen-reader focus never
     lands on pins and zoom buttons nobody can see */
  function syncInert() {
    const on = document.body.classList.contains("dv-on");
    ["map", "fx", "mapKey", "d5Month"].forEach((id) => { const n = document.getElementById(id); if (!n) return;
      if (on) { if (!n.inert) { n.inert = true; n.dataset.dvInert = "1" } } else if (n.dataset.dvInert) { n.inert = false; delete n.dataset.dvInert } });
  }
  new MutationObserver(syncInert).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  syncInert();
  /* step out of the dashboard to the map, like "add" (the Việt Nam button, vnbtn.js / vn.js) */
  function showMap() { if (on) { toMap(null); deltaMap = true; backLabel() } }   /* only VnMap.country() calls this: the strip names the Delta map */
  return { showField, drawerShut, rank, block: sowBlock, salt: fieldSalt, sheet, loadQR, init, render, unlink, syncField, nowBlock, showMap, newField, flowNow: (id) => flowNow || nowAt(st.fields.find((x) => x.id === id)), stepBlock: (id, dyked, fieldId) => sowBlock(id, dyked, isNino(st.fields.find((x) => x.id === fieldId) || {})), formNote: () => { const f = fieldSel(), k = f && !flowNow && !Season.valid(f.now) && formKind(f); return k ? T("nowNote")(T("nowK")[k].toLowerCase()) : "" }, get state() { return st } };
})();
if (document.readyState === "loading" || AppReady.waiting()) AppReady.on(() => setTimeout(Dash.init, 0)); else setTimeout(Dash.init, 0);
