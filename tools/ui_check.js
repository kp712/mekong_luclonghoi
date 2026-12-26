// Phone check: node tools/ui_check.js. Runs the named checks at the bottom in order, prints "ok <name>" or
// "FAIL <name>: <message>", exits 1 on any failure or page error. To add a check, add one { name, run(ctx) } entry to CHECKS.
// The static server lives inside this script (background servers get blocked in cloud sessions).
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium, devices } = require('playwright');
const root = path.join(__dirname, '..', 'docs');
const DATA_SOURCES = () => JSON.parse(fs.readFileSync(path.join(root, 'data', 'sites.json'), 'utf8')).sources.length;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});

// WCAG contrast of two computed "rgb(...)" colours (opaque ones).
const ratio = (a, b) => { const lum = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => { const x = v / (c.startsWith('color(') ? 1 : 255); return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const home = (page, url) => page.goto(url).then(() => page.waitForSelector('.dv-welcome, .t-page', { state: 'attached' }));
// The old areas have no pins any more (farmers pick a commune): choose one by its place in sites.json, as a pin tap did.
const AREAS = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sites.json'), 'utf8')).sites.map(s => s.id);
const chooseArea = (page, n = 1) => page.evaluate(id => App.choose(id), AREAS[n]);
const MOVED = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sites.json'), 'utf8')).moved;   // old area -> the commune of its pin; saved fields and links move there
// "add field" opens the commune picker: hand it an old sample area as if it had been picked (`picker` and `commune` check the picker itself).
async function picked(page, n = 1) {
  await page.waitForSelector('#picker[open]');
  await page.evaluate(id => { document.querySelector('#picker').close(); Dash.newField(id); }, AREAS[n]);
  await page.waitForSelector('#dvSheet [data-dv=cropnew]', { timeout: 3000 });
}
// the one question after the commune: what is in the field now
const tap = async (page, k = 'R') => { await page.locator(`#dvSheet [data-dv=cropnew][data-k="${k}"]`).click(); await page.waitForSelector('body.dv-on .t-page'); await page.waitForSelector('#dvSheet', { state: 'hidden' }); };
// More > My fields > edit: the field form
const editForm = async (page) => { await toMore(page, 'fields'); await page.locator('[data-dv=editform]').click(); await page.waitForSelector('#fieldForm', { state: 'visible' }); await page.waitForTimeout(150); };   // the form moves focus to the name 40 ms after opening
// the planner's own path (a shared area link, "this is my area"): the form with "Xem thử"
const mapForm = async (page, url) => { await page.goto('about:blank'); await home(page, url + '#a=' + AREAS[1]);
  await page.locator('#dNext').click(); await page.waitForSelector('#fieldForm', { state: 'visible' }); await page.waitForTimeout(150); };
// a saved field with a name and size, on step 3 of the planner
async function named(page) {
  await page.evaluate(() => { const f = Farm.st.fields.at(-1); f.name = 'Ruộng thử'; f.size = 1.5; Farm.save(); Dash.render(); });
  await toPlan(page);
}
// Home -> a new field on Trần Đề -> step 3 (the steps are area, rotations, plan).
async function toCards(page, url) {
  await home(page, url);
  await page.locator('.dv-welcome [data-dv=add]').click();
  await picked(page); await tap(page); await named(page);
}
// A field added from the dashboard lands on Water; the planner's step 3 is reached through "edit on the map". Inside the planner it opens by itself.
// Never click #dNext here: under load the click landed after step 3 had opened and ran on to step 4.
async function toPlan(page) {
  await page.waitForFunction(() => !!document.querySelector('body.dv-off #v3.on, body.dv-on .t-page'), null, { timeout: 20000 });
  if (await page.locator('body.dv-on').count()) {
    await toMore(page, 'fields'); await page.locator('[data-dv=editmap]').first().click(); await page.waitForSelector('body.dv-off'); await page.waitForTimeout(600);   // the map picks the field's area 200 ms later
    await page.evaluate(() => App.go(3));
  }
  await page.waitForSelector('#v3.on', { timeout: 20000 });
}
const compare = async (page) => { await page.locator('[data-dvnav=season]').click(); await page.locator('[data-dv=compare]').click(); await page.waitForSelector('.cw'); };
// More tab -> one of its rows (fields, areamap, officer, settings, feedback)
const toMore = async (page, row) => { await page.locator('[data-dvnav=more]').click(); await page.locator(`[data-dv=${row}]:visible`).first().click(); };
const toStep = async (page, n) => {
  if (await page.locator('body.dv-on').count()) { await toMore(page, 'fields'); await page.locator('[data-dv=editmap]').first().click(); } // after a reload the dashboard shows: "edit on the map" opens the planner
  const b = page.locator(`[data-go="${n}"]:visible`);
  if (await b.count()) await b.first().click(); else await page.evaluate(n => App.go(n), n);
  await page.waitForSelector(`#v${n}.on`);
};

// Click a fold's summary, then wait until mre-folds says "area" is open/closed (no fixed sleep).
async function flip(page, f, want) {
  const s = f.locator(':scope > summary'); await s.waitFor({ state: 'visible' }); await s.click();
  await page.waitForFunction(w => { try { return !!(JSON.parse(localStorage.getItem('mre-folds')) || {}).area === (w === 'open') } catch (e) { return false } }, want);
}

const CHECKS = [
  { name: 'folds', async run({ page, url }) {
    await toCards(page, url); await toStep(page, 1);
    const f = page.locator('#v1 details.fold[data-fold="area"]');
    assert(await f.count() === 1 && !(await f.evaluate(d => d.open)), 'area fold missing or open');
    assert(await f.locator('#areaMore').count() === 1, '#areaMore not in the fold');
    assert(await f.locator('#areaFull').count() === 1 && await f.locator('#d5W1').count() === 1, '#areaFull / #d5W1 not in the fold');
    await flip(page, f, 'open'); await page.reload(); await toStep(page, 1);
    assert(await f.evaluate(d => d.open), 'open state not remembered');
    await flip(page, f, 'closed'); await page.reload(); await toStep(page, 1);
    assert(!(await f.evaluate(d => d.open)), 'closed state not remembered');
  } },
  { name: 'cards', async run({ page, url }) {
    await toCards(page, url);
    assert(await page.locator('.cmp-btn, #compare').count() === 0, 'Compare still there');
    const cards = page.locator('#cards .card:visible');
    assert(await cards.count() === 4, 'want best 3 + current, got ' + await cards.count());
    assert(await page.locator('#cards .card.isnow').isVisible(), 'current rotation hidden');
    const fold = cards.first().locator('details.fold[data-fold="card"]');
    assert(await fold.count() === 1 && !(await fold.evaluate(d => d.open)), 'card fold missing or open');
    assert(await fold.locator('.subs li').count() === 5, 'sub-scores not in the fold');
    assert(await fold.locator('.cs-mach, .cs-src').count() >= 1, 'cost extras not in the fold');
    assert(await cards.first().locator('.rw15').isVisible(), 'fit word not on the face');
    assert(await cards.first().locator('.cs-cell:visible').count() === 2, 'face needs cost and profit only');
    assert(await cards.first().locator('.dots:visible').count() === 0, 'score dots on the card face');
    assert(await cards.first().locator('.vs-now').isHidden(), 'vs-now line on the card face');
    await fold.locator('summary').click(); await page.waitForTimeout(200);
    assert(await cards.first().locator('.vs-now').isVisible(), 'vs-now line missing');
    await page.evaluate(() => App.refresh()); await page.waitForTimeout(300);
    assert(await page.locator('#cards .card:visible details.fold[data-fold="card"][open]').count() === 4, 'open state not shared by all cards');
  } },
  { name: 'steps', async run({ page, url }) {
    await toCards(page, url); await toStep(page, 1);
    // step 1 is the pin and the confirm button: the scenario switch, year chart and outlook wait inside the closed area fold
    assert(await page.locator('#v1 #areaFold #modeSeg').count() === 1 && await page.locator('#v1 #areaFold #year').count() === 1 && await page.locator('#v1 #areaFold #outlook').count() === 1, 'chart, switch or outlook not in the area fold');
    assert(!(await page.locator('#year').isVisible()), 'year chart shown before the fold is opened');
    await page.locator('#v1 #areaFold > summary').click(); await page.waitForTimeout(200);
    assert(await page.locator('#modeSeg').isVisible() && await page.locator('#year').isVisible(), 'chart hidden in the opened fold');
    assert(await page.locator('#v1 #areaFold .nasa8').count() === 1 && await page.locator('#v1 #areaFold p.scale3[data-t]').count() === 1, '.nasa8 / .scale3 not in the area fold');
    await toStep(page, 3);
    const pr = page.locator('#v3 details#prio');
    assert(await pr.count() === 1 && !(await pr.evaluate(d => d.open)), 'priorities fold missing or open on step 3');
    assert(await page.locator('#v2, #growNow, #myFields').count() === 0, 'step 2 markup still there');
    await pr.locator(':scope > summary').click(); await page.waitForTimeout(200);
    assert(await page.locator('#sliders').isVisible(), '#sliders hidden');
    assert(await page.locator('#howText').isVisible() && await page.locator('#wDef').isVisible(), '#howText / #wDef hidden in the priorities fold');
    assert(await page.locator('#noBrackish').isVisible() && await page.locator('#bestNow').isVisible(), 'brackish switch / best box hidden in the fold');
    assert(await page.locator('.d-prog i').count() === 3, 'progress bar should have 3 steps');
    await toStep(page, 4);
    for (const s of ['#s4', '#d5Cost']) assert(await page.locator(s).isVisible(), s + ' hidden');
    const pf = page.locator('#planFold');
    assert(await pf.count() === 1 && !(await pf.evaluate(d => d.open)), '#planFold missing or open');
    for (const s of ['#calendar', '#needs', '#d5W4', '#d5Pred', '#planView', '#stripKey', '.pv-list']) assert(await pf.locator(s).count() >= 1, s + ' not in #planFold');
    assert(await page.locator('#planOk .po-where, #planOk .po-cal, #planOk .po-next').count() === 0, 'po-where/cal/next still rendered');
    const mf = page.locator('#season details.fold[data-fold="month"]');
    assert(await mf.count() === 1 && await mf.locator('#wk').count() === 1, '#wk not in the month fold');
    await page.locator('#ppRev').click(); await page.waitForSelector('#ppKeep');
    assert(await page.locator('.pp-months').isVisible() && await page.locator('.pp-score').count() === 0, 'the plan popup is the months and Keep');
  } },
  { name: 'width', async run({ page, url }) {
    await toCards(page, url);
    for (const n of [1, 3, 4]) {
      await toStep(page, n);
      await page.evaluate(() => document.querySelectorAll('details.fold').forEach(d => { d.open = true }));
      await page.waitForTimeout(250);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on step ' + n);
    }
  } },
  { name: 'print', async run({ page, url }) {
    await toCards(page, url); await toStep(page, 4);
    await page.evaluate(() => { document.querySelector('#planFold').open = false });
    const html = await page.evaluate(() => App.planDoc());
    assert(html.includes('class="calendar"') && html.includes('class="needs"'), 'calendar / needs missing from the print');
    assert(html.includes('id="d5W4"'), 'wheel missing from the print');
    assert(!html.includes('id="timeline"') && !html.includes('id="strip"'), 'calendar view prints the list too');
    const doc = await page.context().newPage();
    await doc.setContent(html); await doc.waitForLoadState('load');
    assert(await doc.evaluate(() => [...document.querySelectorAll('.cite, .src, .s-src')].some(e => e.offsetHeight > 0)), 'no visible source in the printed copy');
    await doc.close();
    await page.evaluate(() => document.querySelector('#planView [data-pv=list]').click());
    const list = await page.evaluate(() => App.planDoc());
    assert(list.includes('id="timeline"') && list.includes('id="strip"') && list.includes('id="stripKey"') && !list.includes('id="calendar"'), 'list view should print the strip, its key and the list, not the calendar');
  } },
  { name: 'dash', async run({ page, url }) {
    await toCards(page, url); await page.reload(); await page.waitForSelector('body.dv-on .t-page');
    assert(await page.locator('#brand, #langSeg').evaluateAll(els => els.every(e => !e.offsetParent)), 'a top bar on Water');
    assert(await page.locator('.dv-nav .nv-b').count() === 3, 'bottom bar should have 3 buttons');
    assert(await page.locator('#dvClock, .t-moref, .vn-key:visible').count() === 0, 'clock bar, details fold or map legend on Water');
    for (const s of ['.t-fline', '.s-salt', '.t-todo']) assert(await page.locator(s).first().isVisible(), s + ' must be on Water');
    assert(/‰/.test(await page.locator('.s-word').first().textContent()), 'no small ‰ next to the salt word');
    await page.locator('[data-dvnav=more]').click(); await page.waitForSelector('.fl-it[data-dv=settings]');
    for (const a of ['fields', 'areamap', 'settings', 'feedback']) assert(await page.locator(`.fl-it[data-dv=${a}]`).count() === 1, 'More row missing: ' + a);
    assert(await page.locator('.fl-it:is([data-dv=data], [data-dv=maplab], [data-dv=tools])').count() === 0, 'a removed page still has its row');
    await page.locator('.fl-it[data-dv=settings]').click(); await page.waitForSelector('#setPanel', { state: 'visible' });
    await page.locator('#setBody [data-dvlang=en]').click(); await page.waitForFunction(() => /Water/.test(document.querySelector('[data-dvnav=dash]').textContent), null, { timeout: 5000 });
    assert(await page.locator('[data-dvmode], #uiSeg, #uSimple, #uiPick').count() === 0, 'mode switch still there');
  } },
  { name: 'old-data', async run({ page, url, errs }) {
    await page.addInitScript(() => { try { localStorage.setItem('mre-ui', 'advanced'); localStorage.setItem('mre-farm', JSON.stringify({ fields: [], sel: null, ui: 'advanced' })); } catch (e) {} });
    await toCards(page, url);
    assert(await page.locator('body.ui-advanced, body.dv-adv').count() === 0, 'old mode class on body');
    assert(await page.locator('#cards .card:visible').count() === 4, 'step 3 should show 4 cards');
    assert(!errs.length, 'page errors: ' + errs.join(' | '));
  } },
  { name: 'english', async run({ page, url }) {
    await toCards(page, url); await page.locator('#lEn').click();
    for (const n of [1, 3, 4]) {
      await toStep(page, n);
      const s = await page.evaluate(() => [...document.querySelectorAll('details.fold > summary')].map(x => x.textContent.trim()));
      assert(s.length && s.every(x => x && !/undefined/.test(x)), 'bad fold summary on step ' + n + ': ' + JSON.stringify(s));
    }
    assert(!/undefined/.test(await page.evaluate(() => document.body.innerText)), 'undefined in the page text');
    const txt = await page.evaluate(() => document.body.innerText);   // English money is dollars, never dong or "triệu" (money.js)
    assert(!/M ?₫|triệu/.test(txt), 'dong in English step 4: ' + (txt.match(/.{20}(M ?₫|triệu).{10}/) || [''])[0]);
    assert(/\$\d/.test(txt) || !/per công|\/ha/.test(txt), 'no dollar amount in English step 4');
  } },
  // Commune picker: opens from the dock, searches without accents, loads one commune; unknown salt never reads as fresh; flood months and the dyked switch.
  { name: 'commune', async run({ page, url }) {
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 740 }); await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click();
      await page.waitForSelector('#picker[open]');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll with the picker open at ' + w);
      await page.keyboard.press('Escape'); await page.waitForSelector('#picker', { state: 'detached' });
    }
    await page.locator('.dv-welcome [data-dv=add]').click(); await page.locator('#picker input[type=search]').fill('phu cuong');
    await page.locator('#picker .pk-list').getByRole('button', { name: /Phú Cường/ }).first().click();
    await page.locator('#picker .pk-yes').click();
    await tap(page); await named(page);
    assert(await page.evaluate(() => App.site().id) === 'VNM.019.084', 'picked another commune');
    assert(await page.evaluate(() => !!Ahead.outlook(App.site().id, new Date(SITES_JSON.seasonal.issued))), 'no rain outlook for a picked commune');
    assert(await page.evaluate(() => App.site().riceLand), 'no greenness for a picked commune');
    assert(/chưa có (số liệu|ước tính)/i.test(await page.locator('#v1').textContent()), 'unknown salt not said');
    assert(/Thường ngập vào T9–T11/.test(await page.locator('#floodTx').textContent()), 'flood months not said');
    assert(await page.locator('#cards .tag.flood').count() > 0, 'no card marked as flooded');
    await page.locator('#dyked').check();
    assert(await page.locator('#cards .tag.flood').count() === 0, 'dyked field still marked');
    assert(await page.evaluate(() => Score.ofCard(App.site().id, 'typical', App.ranked()[0].c, null).scores.salt) === null, 'Plan Lab scores salt where there is no salt data');
    await page.evaluate(() => App.openFieldForm('VNM.019.084')); await page.waitForSelector('#fieldForm', { state: 'visible' });
    await page.selectOption('#fArea', '__pick'); await page.waitForSelector('#picker[open]'); await page.keyboard.press('Escape');
    await page.waitForSelector('#picker[open]', { state: 'detached' });
    assert(await page.locator('#fieldForm').isVisible(), 'Escape in the picker closed the field form too');
  } },
  { name: 'picker', async run({ page, url }) {   // the three ways in, old names, and the salt map's search
    const com = JSON.parse(fs.readFileSync(path.join(root, 'data', 'communes.json'), 'utf8')).communes;
    const [id, tranDe] = Object.entries(com).find(([, c]) => c.name === 'Trần Đề');
    await page.setViewportSize({ width: 390, height: 844 }); await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click();
    const box = page.locator('#picker input[type=search]'), list = page.locator('#picker .pk-list');
    await box.fill('dai an 2'); await list.getByRole('button', { name: /Trần Đề.*trước đây là Xã Đại Ân 2/ }).waitFor();
    await box.fill('huyen tran de'); await list.locator('.pk-head', { hasText: 'Huyện Trần Đề (cũ)' }).waitFor();
    assert(await list.locator('[data-commune]').count() === 5, 'old district: ' + await list.locator('[data-commune]').count() + ' communes');
    await box.fill('soc trang'); await list.getByRole('button', { name: /Tỉnh Sóc Trăng \(cũ\)/ }).click();
    await page.waitForSelector('#picker[data-view=map] .pk-lbl-commune'); assert(await page.locator('#picker .pk-lbl-commune').count() > 3, 'no commune names on the old province map');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the picker map');
    await page.locator('#picker .pk-back').click(); await box.fill(''); await page.locator('#picker .pk-tomap').click();
    const map = page.locator('#picker .pk-map'), r = await map.boundingBox();
    await page.waitForSelector('#picker .pk-lbl-prov'); await map.click({ position: { x: r.width / 2, y: r.height / 2 } });   // zoomed out: a tap zooms in
    await page.waitForSelector('#picker .pk-lbl-commune'); await page.waitForTimeout(400);
    await map.click({ position: { x: r.width / 2 + 30, y: r.height / 2 + 30 } });
    await page.waitForSelector('#picker[data-view=confirm] .pk-yes'); assert((await page.locator('#picker .pk-name b').textContent()).trim(), 'tapped commune has no name');
    await page.locator('#picker .pk-back').click(); await page.waitForSelector('#picker[data-view=map]');
    await page.locator('#picker .pk-back').click();
    await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation({ latitude: tranDe.lat, longitude: tranDe.lon });
    await page.locator('#picker .pk-loc').click(); await page.waitForSelector('#picker[data-view=confirm]');
    assert((await page.locator('#picker .pk-name b').textContent()) === 'Trần Đề', 'location picked ' + await page.locator('#picker .pk-name').textContent());
    await page.locator('#picker .pk-yes').click(); await page.waitForSelector('#dvSheet [data-dv=cropnew]');
    assert(await page.locator('#dvSheet [data-dv=cropnew]').first().getAttribute('data-id') === id, 'question on another commune');
    await page.locator('#dvSheet .dv-shx').click(); await page.waitForSelector('#dvSheet', { state: 'hidden' });
    assert(await page.locator('body.dv-on').count() === 1, 'closing the question left the dashboard');
    await page.locator('.dv-welcome [data-dv=demo]').click(); await page.waitForSelector('[data-dvnav=more]:visible');
    await page.locator('[data-dvnav=more]').click(); await page.locator('[data-dv=areamap]:visible').first().click();
    await page.locator('#picker.pk-salt .pk-back').click(); await page.locator('#picker input').fill('dai an 2'); await page.locator('#picker [data-commune]', { hasText: 'Trần Đề' }).first().click();
    await page.waitForFunction(() => /Trần Đề[\s\S]*Mặn tháng/.test(document.querySelector('#picker .pk-name').innerText), null, { timeout: 8000 });
  } },
  // A field saved on one of the old areas opens on the commune that holds its pin.
  { name: 'commune-moved', async run({ page, url }) {
    await page.addInitScript(() => { if (!localStorage.getItem('mre-farm')) localStorage.setItem('mre-farm', JSON.stringify({ sel: 'f1', fields: [{ id: 'f1', name: 'Ruộng cũ', site: 'tran_de', size: 1, seasons: ['R', 'R', 'R'], rot: 'rice3', savedAt: 1, startAt: 1 }] })) });
    await home(page, url);
    assert((await page.evaluate(() => Farm.st.fields[0].site)).startsWith('VNM.'), 'field not moved to a commune');
    assert(await page.evaluate(() => !!Ahead.outlook(Farm.st.fields[0].site, new Date(SITES_JSON.seasonal.issued))), 'no rain outlook for a commune loaded at start');
  } },
  { name: 'money-wrap', async run({ page, url }) {   // the money unit stays whole in the two-column tiles (critique 6 F5), and Today names the salt station when it is far (F4)
    await page.setViewportSize({ width: 390, height: 844 }); await toCards(page, url);
    await page.waitForSelector('.cs-cell > b .u', { state: 'visible' });
    const bad = await page.evaluate(() => [...document.querySelectorAll('.cs-cell > b .u')].filter(e => e.getBoundingClientRect().height > 24 || e.getBoundingClientRect().right > e.closest('.cs-cell').getBoundingClientRect().right).length);
    assert(bad === 0, bad + ' money units wrap or overflow at 390');
    await page.evaluate(() => { const f = JSON.parse(localStorage.getItem('mre-farm')); f.fields.forEach(q => q.site = 'VNM.012.009'); localStorage.setItem('mre-farm', JSON.stringify(f)); });
    await home(page, url); await page.locator('[data-dvnav=dash]').click(); await page.waitForSelector('.s-salt .s-stn', { state: 'attached' });
    assert(/An Ninh/.test(await page.locator('.s-salt .s-stn').textContent()) && /thấp/.test(await page.locator('.s-salt .s-stn').textContent()), 'Hòa Hưng salt card names the far station and Low confidence');
  } },
  { name: 'plan-wait', async run({ page, url }) {   // a coastal commune whose plans have waiting months: every plan button must still open step 3
    await home(page, url + '#a=VNM.034.009'); await page.locator('#dNext').click(); await page.waitForSelector('#fieldForm', { state: 'visible' }); await page.waitForTimeout(150);
    await page.fill('#fName', 'Ruộng thử'); await page.locator('#fieldForm [type=submit]').click(); await page.waitForSelector('#v3.on', { timeout: 20000 });
    const plans = await page.locator('#cards .plan-btn').evaluateAll(b => b.map(x => x.dataset.plan));
    for (const id of plans) { await page.locator(`#cards .plan-btn[data-plan="${id}"]`).click(); await page.waitForSelector('#v4.on', { timeout: 5000 }); await page.evaluate(() => App.go(3)); await page.waitForSelector('#v3.on'); }
  } },
  { name: 'second-field', async run({ page, url }) {   // adding another field on a phone must offer the commune search, not only the map
    await toCards(page, url); await page.goto(url + '?x=1'); await page.waitForSelector('.t-page', { state: 'attached', timeout: 30000 });
    await page.locator('[data-dvnav=more]:visible').click(); await page.locator('[data-dv=fields]:visible').first().click(); await page.locator('[data-dv=add]:visible').first().click();
    await page.waitForSelector('#picker[open] input[type=search]', { timeout: 10000 });
  } },
  { name: 'harvest-past', async run({ page, url }) {   // the plan starts from the crop in the field; after its harvest date the app asks instead of listing the harvest
    await page.clock.setFixedTime(new Date(2026, 11, 23, 9)); await home(page, url + '#a=VNM.034.009'); await page.locator('#dNext').click(); await page.waitForSelector('#fieldForm', { state: 'visible' }); await page.waitForTimeout(150);
    await page.selectOption('#fWk', '6'); await page.locator('#fieldForm [type=submit]').click(); await page.waitForSelector('#v3.on', { timeout: 20000 });
    await page.locator('#cards .plan-btn').first().click(); await page.waitForSelector('#v4.on');
    assert(/Lúa đang trồng/.test(await page.locator('.s4-st.now').innerText()), 'the plan does not start from the crop in the field');
    await page.clock.setFixedTime(new Date(2027, 1, 15, 9)); await page.goto(url + '?x=1'); await page.waitForSelector('.t-page', { state: 'attached', timeout: 30000 });
    assert(!/Thu hoạch lúa/.test(await page.locator('.t-todo').innerText()), 'a past harvest is still listed');
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    assert((await page.locator('.t-page').innerText()).includes('Đã gặt chưa?'), 'no "harvested yet?" question');
  } },
  { name: 'flood-today', async run({ page, url }) {   // Today's flood warning reads the same shifted months as the month table
    await page.clock.setFixedTime(new Date(2026, 11, 23, 9));
    const warning = async (id) => {
      await home(page, url + '?f=' + id); await page.evaluate((id) => { localStorage.clear(); localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'x', name: 'x', site: id, rot: 'rice3', size: 1 }], sel: 'x' })) }, id);
      await page.reload(); await page.waitForSelector('.t-page', { state: 'attached', timeout: 30000 }); await page.waitForTimeout(800);
      return page.locator('.t-page .dv-flood').allInnerTexts();
    };
    assert.deepStrictEqual(await warning('VNM.012.002'), [], 'warns although the plan waits for the flood');
    const w = (await warning('VNM.012.009')).join(' ');
    assert(/ngập vào T10,/.test(w), 'wrong months in the warning: ' + w);
  } },
  { name: 'create', async run({ page, url }) {   // the commune and one crop tap (Ken, 24 Dec, F22); size and name wait in the edit form
    const farm = () => page.evaluate(() => (JSON.parse(localStorage.getItem('mre-farm') || 'null') || { fields: [] }).fields);
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page);
    assert(await page.locator('#dvSheet [data-dv=cropnew]').count() === 4 && await page.locator('#fieldForm').isHidden(), 'want four crops and no form');
    await page.locator('#dvSheet .dv-shx').click(); await page.waitForSelector('#dvSheet', { state: 'hidden' });
    assert((await farm()).length === 0, 'closing the question saved a field');
    await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page, 'S');
    let fs = await farm();
    assert(fs.length === 1 && fs[0].name === 'Ruộng Trần Đề' && !fs[0].size && fs[0].cur === 'rice_shrimp' && fs[0].rot === 'rice_shrimp' && fs[0].seasons.includes('S'), 'shrimp now saved as ' + JSON.stringify(fs));
    await toMore(page, 'fields'); await page.locator('[data-dv=add]:visible').first().click(); await picked(page); await tap(page, '-');
    fs = await farm(); assert(fs.length === 2 && fs[1].name === 'Ruộng Trần Đề 2' && fs[1].now.k === '-', 'empty field saved as ' + JSON.stringify(fs[1]));
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    assert(await page.locator('.t-page [data-dv=nownow]').count() === 0, 'asked again after the farmer said the field is empty');
    for (const bad of ['0', 'abc', '5000']) {
      await editForm(page); assert(!(await page.locator('#fTry').isVisible()), 'Xem thử in the edit form');
      await page.fill('#fSize', bad); await page.locator('#fieldForm [type=submit]').click();
      assert(await page.locator('#fieldForm .f-err').isVisible(), 'no error for size ' + bad);
      assert(!(await farm())[1].size, 'saved with size ' + bad);
      await page.locator('#fCancel').click(); await page.waitForSelector('#fieldForm', { state: 'hidden' });   // reopening while the dialog still closes can wipe what was typed
    }
    const typeSize = async (v) => { for (let i = 0; i < 5; i++) { await page.fill('#fSize', v); if (await page.inputValue('#fSize') === v) return; await page.waitForTimeout(150); } };   // a fill straight after another can be lost
    await editForm(page);
    assert(await page.locator('#fieldForm .f-seasons > label.f-seas').count() === 1 && await page.locator('#fieldForm .f-seasons details.fold label.f-seas').count() === 2, 'form: current season first, two others in the fold');
    await typeSize('1,5 ha 20 công');   // mixed units add up (critique 7 F4), and the answer is echoed under the box
    assert(/3,5 ha = 35 công/.test(await page.locator('#fParsed').textContent()), 'mixed size echo: ' + await page.locator('#fParsed').textContent());
    await typeSize('15 công'); assert(/1,5 ha = 15 công/.test(await page.locator('#fParsed').textContent()), 'công echo: ' + await page.locator('#fParsed').textContent());
    await page.locator('#fieldForm [type=submit]').click(); await page.waitForSelector('#fieldForm', { state: 'hidden' });
    fs = await farm(); assert(fs.length === 2 && fs[1].name === 'Ruộng Trần Đề 2' && fs[1].size === 1.5, 'edit: ' + JSON.stringify(fs[1]));
    await page.evaluate(id => App.openField(id), fs[0].id);
    assert(await page.evaluate(() => Cost.ha()) == null, 'sizeless field borrows another field\'s hectares: ' + await page.evaluate(() => Cost.ha()));
  } },
  { name: 'create-en', async run({ page, url }) {
    await home(page, url); await page.locator('#lEn').click(); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page);
    const t = await page.locator('#dvSheet').innerText();
    for (const w of ['What is in the field now?', 'Rice', 'Shrimp', 'Upland crop', 'Empty']) assert(t.includes(w), 'EN crop question lacks "' + w + '": ' + t);
    await mapForm(page, url);
    assert(/^Field .*Liêu Tú/.test(await page.getAttribute('#fName', 'placeholder')), 'EN placeholder: ' + await page.getAttribute('#fName', 'placeholder'));
    assert((await page.locator('#fTry').textContent()).trim() === "Just look, don't save", 'EN Xem thử label');
  } },
  { name: 'form-320', async run({ page, url }) {
    await page.setViewportSize({ width: 320, height: 640 });
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await page.waitForTimeout(400);
    for (const b of await page.locator('#dvSheet [data-dv=cropnew]').all()) { const r = await b.boundingBox(); assert(r.x >= 0 && r.x + r.width <= 320 && r.y + r.height <= 640 && r.height >= 44, 'crop button off the screen or small at 320x640: ' + await b.innerText()); }
    await tap(page); await editForm(page);
    for (const b of await page.locator('#fieldForm .f-actions button:visible').all()) {
      const r = await b.boundingBox(); assert(r && r.x >= 0 && r.x + r.width <= 320, 'off screen at 320 px: ' + (await b.textContent()).trim());
      assert(r.y + r.height <= 640, 'below the screen at 320x640 (Save must stay in view): ' + (await b.textContent()).trim());
    }
    const box = await page.locator('#fieldForm').boundingBox();   // the inputs stay inside the dialog (a wide grid column once cut off their right edge)
    for (const i of await page.locator('#fieldForm input:visible, #fieldForm select:visible').all()) { const r = await i.boundingBox(); assert(r.x + r.width <= box.x + box.width + 1, 'input wider than the form at 320 px: ' + await i.getAttribute('id')); }
  } },
  { name: 'plan-tab', async run({ page, url }) {
    // Season's "compare" button: one screen, the farmer's way first, one row open at a time, listen and reasons inside (critique 24 Dec F18)
    await page.setViewportSize({ width: 320, height: 640 }); await toCards(page, url); await home(page, url); await compare(page);
    const rows = page.locator('#dvPanel .t-page > .cw'), n = await rows.count();
    assert(n >= 3 && n <= 4, 'rows: ' + n);
    assert(await rows.first().evaluate(e => e.classList.contains('mine')) && await rows.first().locator('[data-use]').count() === 0, 'the current way is not first, or offers to be chosen');
    assert((await page.locator('.cw:not([open]) .ic15:visible').count()) === 0, 'a closed row shows its strip');
    await rows.nth(1).locator('> summary').click(); await rows.nth(2).locator('> summary').click();
    assert(await page.locator('.cw[open]').count() === 1, 'more than one row open');
    for (const s of ['.ic15', '[data-dv=say]', '[data-use]']) assert(await page.locator(`.cw[open] ${s}`).first().isVisible(), s + ' missing in the open row');
    await page.locator('.cw[open] > details.fold > summary').click();
    const lines = await page.locator('.cw[open] details.fold > ul li').count(); assert(lines >= 1 && lines <= 3, 'reasons: ' + lines);
    assert(await page.locator('.cw[open] details.fold details ul').isHidden(), 'sources must wait for a second tap');
    const fits = async (w) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#dvPanel').scrollWidth <= document.querySelector('#dvPanel').clientWidth), 'sideways scroll on compare, ' + w);
    await fits('vi'); await page.evaluate(() => Prefs.setLang('en')); await page.reload(); await page.waitForSelector('.t-page'); await compare(page);
    assert(/What you do now/.test(await page.locator('.cw.mine').innerText()) && !/undefined/.test(await page.locator('#dvPanel').innerText()), 'English compare page');
    const figs = (await page.locator('.cw-figs').allInnerTexts()).join(' '); assert(/\$\d/.test(figs) && !/triệu|₫/.test(figs), 'English figures: ' + figs);
    await fits('en');
    await page.goBack(); await page.waitForSelector('.ss-tl');
    await compare(page); await page.locator('[data-dv=toseason]').click(); await page.waitForSelector('.ss-tl');
  } },
  { name: 'tour', async run({ page, url }) {
    // the tour overlay was hidden on every dashboard screen, so "How to use the app" did nothing
    await home(page, url); await page.locator('.dv-welcome [data-tour]').click();
    await page.waitForSelector('#ob .ob-card', { state: 'visible', timeout: 3000 });
    assert((await page.locator('#ob .ob-card h2').textContent()).trim().length > 0, 'tour card is empty');
    await page.locator('#ob [data-ob=skip]').click(); assert(await page.locator('#ob').isHidden(), 'tour did not close');
  } },
  { name: 'plan-demo', async run({ page, url }) {
    // the sample field can be compared, but choosing a way for it asks which commune first
    await home(page, url); await page.locator('.dv-welcome [data-dv=demo]').click(); await page.waitForSelector('.s-salt');
    await compare(page); await page.locator('.cw:not(.mine) > summary').first().click(); await page.locator('.cw[open] [data-use]').click(); await page.waitForSelector('#picker[open]', { timeout: 5000 });
    assert(await page.locator('#fieldForm').isHidden(), 'add-field form opened straight from the sample field');
  } },
  { name: 'season-needs-field', async run({ page, url }) {
    // with no field the Season tab is dimmed but still answers: a toast says why, and Today stays
    await home(page, url);
    assert((await page.getAttribute('[data-dvnav=season]', 'aria-disabled')) === 'true', 'Season tab not marked unavailable');
    await page.locator('[data-dvnav=season]').click({ force: true });   // Playwright treats aria-disabled as not clickable; a thumb can tap it
    await page.waitForFunction(() => /Tạo ruộng trước/.test(document.body.innerText), null, { timeout: 3000 });
    assert((await page.getAttribute('[data-dvnav=dash]', 'aria-current')) === 'page', 'left Today without a field');
  } },
  { name: 'ask-crop', async run({ page, url }) {
    // a field whose form said "rice now" but has no weeks-left answer: Season asks only for the weeks and names the crop
    await home(page, url); await page.locator('.dv-welcome [data-dv=demo]').click(); await page.waitForSelector('.s-salt');
    await page.evaluate(() => { const f = Farm.st.fields[0]; f.now = null; f.seasons = ['R', 'R', 'R']; Farm.save(); });
    await page.reload(); await page.waitForSelector('.t-page'); await page.locator('[data-dvnav=season]').click();
    const ask = page.locator('.t-page [data-dv=nownow]');
    assert(/Còn bao lâu/.test(await ask.innerText()), 'Season does not ask for the weeks: ' + await ask.innerText());
    await ask.click(); await page.waitForSelector('.nw-sheet [aria-pressed=true]');
    assert(/Lúa/.test(await page.innerText('.nw-sheet .nk-R[aria-pressed=true]')), 'sheet did not preselect rice');
  } },
  { name: 'size-cong', async run({ page, url }) {
    // "15 công" is 1.5 ha
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page); await editForm(page);
    await page.fill('#fName', 'Ruộng công'); await page.fill('#fSize', '15 công'); await page.locator('#fieldForm [type=submit]').click();
    await page.waitForFunction(() => Farm.st.fields.some((f) => f.name === 'Ruộng công' && f.size === 1.5), null, { timeout: 3000 });
    // audit 24 Dec 8: the size typed is the size saved, not rounded to 0,1 ha
    await editForm(page); await page.fill('#fSize', '0,25'); await page.locator('#fieldForm [type=submit]').click();
    await page.waitForFunction(() => Farm.st.fields.some((f) => f.name === 'Ruộng công' && f.size === 0.25), null, { timeout: 3000 });
  } },
  { name: 'weeks-form', async run({ page, url }) {   // the form's weeks-left answer means Season shows the crop, not a question (critique 7 F8)
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    assert(/Còn bao lâu/.test(await page.locator('.t-page [data-dv=nownow]').innerText()), 'after the tap Season should ask only for the weeks');
    await editForm(page); await page.selectOption('#fWk', '6'); await page.locator('#fieldForm [type=submit]').click();
    await page.waitForFunction(() => Farm.st.fields.some((f) => f.now && f.now.weeks === 6 && f.now.k === 'R'), null, { timeout: 3000 });
    await home(page, url); await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    assert(await page.locator('.t-page [data-dv=nownow]').count() === 0, 'Season still asks after the form had the weeks');
  } },
  { name: 'leftovers', async run({ page, url }) {   // critique 7 leftovers: Sources groups, Settings closes with the same X
    await page.setViewportSize({ width: 390, height: 844 }); await toCards(page, url); await page.reload(); await page.waitForSelector('body.dv-on');
    await toMore(page, 'settings'); await page.waitForSelector('#setPanel', { state: 'visible' });
    const x = await page.locator('#setClose').boundingBox(); assert(x && x.width >= 44 && !(await page.locator('#setClose').textContent()).trim(), 'Settings close is not the 44 px X');
    await page.locator('#setClose').click(); await page.waitForSelector('#setPanel', { state: 'hidden' });
    await toMore(page, 'settings'); await page.locator('#setPanel [data-open=sources]').click(); await page.waitForSelector('#sourceList .src-h');
    const g = await page.evaluate(() => ({ h: document.querySelectorAll('#sourceList .src-h').length, n: document.querySelectorAll('#sourceList li[id^=src-]').length }));
    assert(g.h === 3 && g.n === DATA_SOURCES(), 'sources: ' + JSON.stringify(g));
    await page.fill('#srcFind', 'zzzzqq'); assert(await page.locator('#sourceList .src-h:visible').count() === 0, 'a group heading stays with no source under it');
    await page.locator('#mClose').click();
  } },
  { name: 'try', async run({ page, url }) {
    await mapForm(page, url);
    await page.locator('#fTry').click();
    await page.waitForSelector('#v3.on');
    assert(await page.evaluate(() => (JSON.parse(localStorage.getItem('mre-farm') || 'null') || { fields: [] }).fields.length) === 0, 'Xem thử saved a field');
    assert(/1 ha/.test(await page.locator('#cards .card:visible .cs-h').first().textContent()), 'cards not per 1 ha');
    assert(await page.locator('#cards .card:visible > .vs-now .vs-ask').count() >= 1, 'no "which crop do you grow" prompt on the card face when no crop is picked');
    const again = async (n) => { await page.locator('#dClose').click(); await page.waitForTimeout(300); if (await page.locator('body.dv-on').count()) await page.evaluate(() => Dash.showMap()); await chooseArea(page, n);   // the map zooms to the chosen area, so a pin can be off screen await page.waitForSelector('#v1.on');
      await page.locator('#dNext').click(); await page.waitForSelector('#fieldForm', { state: 'visible', timeout: 3000 }); await page.locator('#fCancel').click(); };
    await again(2);   // another area asks again
    await again(1);   // and back on the first area too
  } },
  { name: 'salt-text', async run({ page, url }) {
    // sample field (Mỹ Xuyên): November is outside the salt months, so the model gives 0: show "< 4‰", never "0,0‰"
    const check = async (where) => { const txt = await page.evaluate(() => document.body.innerText);
      assert(!/(^|[^\d])0[,.]0\s*‰/.test(txt), 'a 0,0‰ reading on ' + where);
      assert(txt.includes('< 4‰') || /[Dd]ưới 4‰/.test(txt), 'no "< 4‰" or "dưới 4‰" on ' + where);   // Today says "Dưới 4‰", a data floor (critique 7 F2)
      if (where === 'Water') assert(!/Ngọt/.test(await page.locator('.s-salt .s-word').innerText()), 'Water calls a data floor "Ngọt"'); };
    await home(page, url); await page.locator('.dv-welcome [data-dv=demo]').click(); await page.waitForSelector('.s-salt');
    await check('Water');
    await page.locator('[data-dvnav=season]').click(); await page.locator('.ss-card').first().click(); await page.waitForSelector('#dvSheet .dv-salt');
    assert(!/(^|[^\d])0[,.]0\s*‰/.test(await page.locator('#dvSheet').innerText()), 'a 0,0‰ reading in the month sheet');
  } },
  { name: 'add-existing', async run({ page, url }) {
    // a second "Thêm ruộng" on an area that already has a field makes a new field and leaves the first untouched
    const farm = () => page.evaluate(() => JSON.parse(localStorage.getItem('mre-farm')).fields);
    const toSave = async () => { for (let i = 0; i < 6 && !(await page.locator('.dv-savefield:visible').count()); i++) { await page.locator('#dNext').click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(300); }
      await page.locator('.dv-savefield').click(); await page.waitForSelector('body.dv-on'); };
    await toCards(page, url); await toSave();
    const before = (await farm())[0];
    await toMore(page, 'fields'); await page.locator('[data-dv=add]:visible').first().click();   // More > Fields: Thêm ruộng
    await picked(page); await tap(page); await toPlan(page);
    await toSave();
    const fs = await farm();
    assert(fs.length === 2, 'expected 2 fields, got ' + fs.length);
    assert(JSON.stringify(fs[0]) === JSON.stringify(before), 'first field changed');
    assert(fs[1].name === 'Ruộng Trần Đề 2' && fs[1].site === 'tran_de', 'new field ' + JSON.stringify(fs[1].name));
  } },
  { name: 'fresh', async run({ page, url }) {
    // the Mekong map's salt key explains the pale "beyond the farthest 4‰ reach" colour, in both languages, without sideways scroll
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url + '#vietnam'); await page.waitForSelector('.vn-fresh', { state: 'attached' });
    const key = async () => (await page.locator('.vn-fresh').first().textContent()).trim();
    const en = await page.locator('#lEn').count() ? (await page.locator('#lEn').click(), await page.waitForTimeout(300), await key()) : await key();
    assert(/beyond the farthest 4‰ reach in KTTV bulletins \(\d+ km from the river mouth, \d{4}–\d{4}\)/.test(en), 'EN fresh key: ' + en);
    await page.locator('#lVi').click(); await page.waitForTimeout(300);
    const vi = await key();
    assert(/xa hơn ranh mặn 4‰ xa nhất trong bản tin KTTV \(\d+ km tính từ cửa sông/.test(vi), 'VI fresh key: ' + vi);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the Vietnam map at 320 px');
  } },
  { name: 'salt-whole', async run({ page, url }) {
    // every month is coloured by what it rests on: the pale fresh rule and the model fill (no grey) in September, full colour in February; keys in both languages
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url + '#vietnam'); await page.waitForSelector('.vn-fresh', { state: 'attached' });
    const month = async m => { await page.evaluate(m => { window.MapView && MapView.setMonth(m); document.dispatchEvent(new CustomEvent('mre:month', { detail: m })); }, m); await page.waitForTimeout(700); };
    const pixels = () => page.evaluate(async () => {   // count the colour layer's pixels: the salt ramp's blue, the pale fresh, the grey, any other colour
      const c = { blue: 0, fresh: 0, grey: 0, other: 0 };
      for (const im of document.querySelectorAll('.leaflet-vn-grad-pane img')) {
        await im.decode().catch(() => {}); if (!im.naturalWidth) continue;
        const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const x = cv.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 40) continue;
          const [r, g, b] = [d[i], d[i + 1], d[i + 2]], near = (a, e) => Math.abs(r - a[0]) + Math.abs(g - a[1]) + Math.abs(b - a[2]) < e;
          if (near([47, 127, 208], 40)) c.blue++; else if (near([176, 210, 238], 25)) c.fresh++; else if (near([120, 120, 120], 25)) c.grey++; else c.other++;
        }
      }
      return c;
    });
    await month(8);   // September: no station read it
    const sep = await pixels();
    assert(sep.grey < 50 && sep.fresh > 1000 && sep.other > 1000, 'September colours ' + JSON.stringify(sep));
    await month(1);   // February: stations read it
    const feb = await pixels();
    assert(feb.other > 5000, 'February has station colour ' + JSON.stringify(feb));
    const key = async () => (await page.locator('#sdLayer, #vnKey').first().textContent());
    await page.locator('#lEn').click().catch(() => {}); await page.waitForTimeout(300);
    const en = await key();
    for (const w of ['Lighter: an estimate from a station 25–50 km away', 'Pale in July–November', 'Lighter, dashed edge: modelled where there is no reading']) assert(en.includes(w), 'EN key lacks "' + w + '": ' + en.slice(0, 200));
    await page.locator('#lVi').click(); await page.waitForTimeout(300);
    const vi = await key();
    for (const w of ['Màu nhạt hơn: ước tính từ trạm cách 25–50 km', 'Màu nhạt vào tháng 7–11', 'Màu nhạt, viền nét đứt: mô hình']) assert(vi.includes(w), 'VI key lacks "' + w + '": ' + vi.slice(0, 200));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the Vietnam map at 320 px');
  } },
  { name: 'salt-100', async run({ page, url }) {
    // no grey cell in any of the 12 months, typical or El Niño; the two-band note shows in the months with no reading anywhere; the model has its own key line; no sideways scroll
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url + '#vietnam'); await page.waitForSelector('.vn-fresh', { state: 'attached' });
    await page.locator('#lEn').click().catch(() => {});
    const month = async m => { await page.evaluate(m => { window.MapView && MapView.setMonth(m); document.dispatchEvent(new CustomEvent('mre:month', { detail: m })); }, m); await page.waitForTimeout(500); };
    const count = () => page.evaluate(async () => {   // pixels of the colour layer that are grey (alpha 100; the model's blended edges are alpha 85), and all
      let grey = 0, all = 0;
      for (const im of document.querySelectorAll('.leaflet-vn-grad-pane img')) {
        await im.decode().catch(() => {}); if (!im.naturalWidth) continue;
        const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const x = cv.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 40) { all++; if (d[i + 3] > 90 && d[i + 3] < 110 && Math.abs(d[i] - 120) + Math.abs(d[i + 1] - 120) + Math.abs(d[i + 2] - 120) < 25) grey++; }
      }
      return { grey, all };
    });
    const key = () => page.locator('#sdLayer, #vnKey').first().textContent();
    for (const yr of ['typical', 'elnino']) {
      await page.evaluate(y => document.querySelector(`[data-yr=${y}]`).click(), yr); await page.waitForTimeout(300);
      for (let m = 0; m < 12; m++) {
        await month(m);
        const c = await count();
        assert(c.all > 5000 && c.grey < 50, `${yr} month ${m + 1}: ${JSON.stringify(c)}`);
        const k = await key();
        assert(k.includes('modelled where there is no reading') && !k.includes('Grey: no reading'), `${yr} ${m + 1} key lacks the model line`);
        assert([9, 10, 11].includes(m) === k.includes('two bands only'), `${yr} ${m + 1} two-band note: ${k.slice(-300)}`);
      }
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the Vietnam map at 320 px');
  } },
  // Salt now: a current bulletin gets its own card above the crop card and can be shared; an old, missing or unmatched one falls back to the usual-month card.
  { name: 'saltnow', async run({ page, url }) {
    const J = { issued: '2027-02-10', url: 'https://example.invalid/b', measured: { from: '2027-02-01', to: '2027-02-10' }, forecast: { from: '2027-02-11', to: '2027-02-20', risk: 2 }, province: [],
      areas: {}, stations: { 'Trần Đề': { max: 3.2, next: 4.5 } } };   // Trần Đề's commune (Liêu Tú) reads that station
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: J }));
    await page.clock.setFixedTime(new Date(2027, 1, 12, 9));
    const sheet = page.locator('#dvSheet:not([hidden])');
    await page.goto(url + '#s=tran_de'); await sheet.locator('.s-bul').waitFor();   // no field yet
    assert((await sheet.innerText()).includes('Trạm Trần Đề'), 'shared link sheet lacks the station');
    await page.goto('about:blank'); await home(page, url + '#s=nowhere'); await page.waitForTimeout(400);
    assert(await sheet.count() === 0, 'an unknown area id opened a sheet');
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'f1', name: 'Ruộng thử', site: 'tran_de', size: 1.5, seasons: ['R', 'R', 'R'], rot: 'rice3', now: { k: 'R', weeks: 6, choice: 'keep', at: Date.now() }, startAt: Date.now(), savedAt: Date.now() }], sel: 'f1' })));
    await page.reload(); const card = page.locator('.t-page .s-bul'); await card.waitFor();
    const t = await card.innerText();
    ['Trạm Trần Đề', 'cách 13,4 km', '3,2‰', '4,5‰', 'ngày 10/2/2027'].forEach((w) => assert(t.includes(w), 'salt card lacks "' + w + '": ' + t));
    assert(await page.locator('.t-page .s-salt').count() === 1 && await page.locator('.t-stat').count() === 0, 'the estimate card or water chip still shows beside the bulletin');
    const above = () => page.evaluate(() => { const [a, b] = ['.t-page .s-salt', '.t-page .t-todo'].map((q) => document.querySelector(q)); return !!(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) });
    assert(await above(), 'salt card is not above the jobs');
    assert(await card.locator('.s-word').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)) >= 28, 'the salt level is not drawn large');
    await page.evaluate(() => { window.__shared = null; navigator.share = async (d) => { window.__shared = d } });
    await card.locator('[data-dv=saltshare]').click();
    const sh = await page.evaluate(() => window.__shared && window.__shared.text);
    assert(sh && sh.includes('Độ mặn tại trạm Trần Đề') && sh.endsWith('#s=' + MOVED.tran_de), 'share text: ' + sh);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
    await page.clock.setFixedTime(new Date(2027, 2, 7, 9)); await page.reload(); await page.waitForSelector('.t-page .s-nobul');
    assert((await page.locator('.t-page .s-salt').innerText()).includes('Chưa có bản tin') && await card.count() === 0 && await above(), 'an old bulletin should leave the usual card, at the top, saying so');
    // a weak signal: the app opens without waiting for the salt file, and the card follows when it lands
    await page.unroute('**/data/salt_now.json'); let send; const held = new Promise((r) => { send = r });
    await page.route('**/data/salt_now.json', async (r) => { await held; r.fulfill({ json: J }) });
    await page.clock.setFixedTime(new Date(2027, 1, 12, 9)); await page.reload(); await page.waitForSelector('.t-page .s-salt');
    assert(await card.count() === 0, 'card before its file arrived'); send(); await card.waitFor();
    await page.unroute('**/data/salt_now.json'); await page.route('**/data/salt_now.json', (r) => r.fulfill({ body: 'not json', contentType: 'application/json' }));
    await page.reload(); await page.waitForSelector('.t-page .s-salt');
    assert(await page.locator('.t-page .s-nobul, .t-page .s-bul').count() === 0, 'a broken salt file should leave the plain usual card');
  } },
  // Water check: the farmer's own salt-pen reading sits beside the rice limits on the salt card, kept for the day only.
  { name: 'water', async run({ page, url }) {
    const J = { issued: '2027-02-10', url: 'https://example.invalid/b', measured: { from: '2027-02-01', to: '2027-02-10' }, forecast: { from: '2027-02-11', to: '2027-02-20', risk: 2 }, province: [],
      areas: {}, stations: { 'Trần Đề': { max: 3.2, next: 4.5 } } };
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: J }));
    await page.clock.setFixedTime(new Date(2027, 1, 12, 9));
    await home(page, url);
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'f1', name: 'Ruộng thử', site: 'tran_de', size: 1.5, seasons: ['R', 'R', 'R'], rot: 'rice3', now: { k: 'R', weeks: 6, choice: 'keep', at: Date.now() }, startAt: Date.now(), savedAt: Date.now() }], sel: 'f1' })));
    await page.reload(); await page.waitForSelector('.t-page .s-bul');
    const box = page.locator('.t-page .s-salt .s-water'), input = box.locator('input'), out = box.locator('[data-wc-out]');
    assert((await input.boundingBox()).height >= 44, 'the reading box is under 44 px');
    for (const [v, words] of [['0,5', ['0,5‰', 'dưới giới hạn 1‰', 'dưới mức làm giảm năng suất']], ['1', ['chưa nên xuống giống', 'bắt đầu yếu']], ['2', ['chưa nên xuống giống', 'giảm năng suất']], ['1.4', ['1,4‰', 'chưa nên xuống giống']]]) {
      await input.fill(v); const t = await out.innerText();
      words.forEach((w) => assert(t.includes(w), `reading ${v} lacks "${w}": ${t}`));
    }
    await input.fill(''); await input.pressSequentially('1400');
    let t = await out.innerText();
    assert(t.includes('Kiểm tra đơn vị') && !t.includes('xuống giống'), '1400 should ask about the unit: ' + t);
    await page.reload(); await input.waitFor(); assert(await input.inputValue() === '', 'a wrong-unit number was kept');
    await input.fill('1,4'); await page.reload(); await input.waitFor();
    assert(await input.inputValue() === '1,4' && (await out.innerText()).includes('chưa nên xuống giống'), 'the reading is lost on reload');
    await page.evaluate(() => { window.__shared = null; navigator.share = async (d) => { window.__shared = d } });
    // sent the next morning from a page left open: the day and hour are those of typing, not of sending
    await page.clock.setFixedTime(new Date(2027, 1, 13, 7)); await box.locator('[data-dv=watershare]').click();
    const sh = await page.evaluate(() => window.__shared && window.__shared.text);
    assert(sh && sh.includes('12/2/2027 lúc 9:00: 1,4‰') && sh.endsWith('#s=' + MOVED.tran_de), 'water share text: ' + sh);
    await page.clock.setFixedTime(new Date(2027, 1, 12, 11, 5));
    // a reading saved before the hour was kept: no hour is made up
    await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('mre-water')); Object.values(all).forEach((r) => delete r.t); localStorage.setItem('mre-water', JSON.stringify(all)) });
    await page.reload(); await input.waitFor();
    await page.evaluate(() => { window.__shared = null; navigator.share = async (d) => { window.__shared = d } });
    await box.locator('[data-dv=watershare]').click();
    const sh0 = await page.evaluate(() => window.__shared && window.__shared.text);
    assert(sh0 && sh0.includes('12/2/2027: 1,4‰'), 'an old saved reading shared: ' + sh0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
    // a phone that refuses to save: the message carries the number on screen, never an older saved one
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('blocked') }; window.__shared = null });
    await input.fill('0,8'); await box.locator('[data-dv=watershare]').click();
    const sh2 = await page.evaluate(() => window.__shared && window.__shared.text);
    assert(sh2 && sh2.includes('lúc 11:05: 0,8‰'), 'a blocked save shared another number: ' + sh2);
    // the same area's box in a sheet over Today writes to both, so Today never keeps a different number
    const area = await input.getAttribute('data-wc'); await page.goto('about:blank'); await page.goto(url + '#s=' + area);
    await page.locator('#dvSheet .s-water input').fill('2');
    assert(await input.inputValue() === '2' && (await out.innerText()).includes('giảm năng suất'), 'Today kept another reading than the sheet: ' + await input.inputValue());
    await page.locator('#dvSheet .dv-shx').click();
    await page.evaluate(() => Prefs.setLang('en')); await page.reload(); await input.waitFor();
    assert((await out.innerText()).includes('do not sow yet'), 'English meaning missing: ' + await out.innerText());
    await page.clock.setFixedTime(new Date(2027, 2, 7, 9)); await page.reload(); await page.waitForSelector('.t-page .s-nobul');   // another day, no current bulletin
    assert(await input.inputValue() === '' && (await out.innerText()).trim() === '', 'an old reading still shows');
    await page.goto('about:blank'); await page.goto(url + '#s=tran_de'); await page.locator('#dvSheet:not([hidden]) .s-water input').waitFor();   // behind a shared link too
  } },
  // One water answer (critique 24 Dec F1, F3, F10): Today's card, jobs, chip, Season and My fields agree.
  { name: 'salt-first', async run({ page, url }) {
    // critique 24 Dec F4 F11 F12 F42 F43 F46: check the water with no field; salt first on Today, sendable, with a visible level and an input error
    await page.setViewportSize({ width: 320, height: 568 });
    await home(page, url);
    const peek = page.locator('.dv-welcome [data-dv=peek]'), add = page.locator('.dv-welcome [data-dv=add]');
    const nav = (await page.locator('[data-dvnav=dash]').boundingBox()).y;
    for (const b of [add, peek]) { const r = await b.boundingBox(); assert(r.y + r.height <= nav, 'welcome button under the tab bar at 320x568'); }
    await peek.click(); await page.locator('#picker input[type=search]').fill('tran de'); await page.locator('#picker [data-commune]').first().click(); await page.locator('#picker .pk-yes').click();   // the real picker, not the helper: this route makes no field
    await page.waitForSelector('#dvSheet .s-salt h3.s-k');
    assert(await page.locator('#fieldForm').isHidden() && !(await page.evaluate(() => (JSON.parse(localStorage.getItem('mre-farm') || 'null') || { fields: [] }).fields.length)), 'checking the water made a field');
    await page.evaluate(() => { navigator.share = async (d) => { window.__shared = d.text } });
    await page.locator('#dvSheet [data-dv=usualshare]').click();
    assert(/dưới 1‰.*#s=/.test(await page.evaluate(() => window.__shared || '')), 'usual water not sendable: ' + await page.evaluate(() => window.__shared));
    const input = page.locator('#dvSheet .s-water input'), out = page.locator('#dvSheet [data-wc-out]');
    await input.fill('abc'); assert((await out.innerText()).includes('Nhập số'), 'bad input not said');
    await input.fill('1,5'); assert((await out.locator('.wc-scale .on').innerText()).includes('1–2‰'), 'level not shown');
    await page.locator('#dvSheet [data-dv=keepsite]').click(); await tap(page); await page.waitForSelector('.t-page .s-salt');
    assert(await page.evaluate(() => { const s = document.querySelector('.t-page .s-salt'); return [...document.querySelectorAll('.t-page > .t-ask, .t-page .t-cols, .t-page > .dv-flood')].every((e) => s.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) }), 'salt card is not first');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll at 320');
  } },
  { name: 'keep-crop', async run({ page, url }) {
    // critique 24 Dec F2 F5 F6 F19 F23 F41: a new field lands on Water, comparing keeps the current crop and asks before switching, X and Back return
    const rot = () => page.evaluate(() => JSON.parse(localStorage.getItem('mre-farm')).fields[0].rot);
    const today = () => page.waitForSelector('body.dv-on .t-page');
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page); await today();
    const mine = await rot(), seas = await page.evaluate(() => JSON.parse(localStorage.getItem('mre-farm')).fields[0].seasons.join(''));
    const save = async () => { await compare(page); await page.locator('.cw:not(.mine) > summary').first().click(); await page.locator('.cw[open] [data-use]').click(); await page.waitForSelector('#dvSheet [data-dv=useyes]'); };
    await save(); assert(await rot() === mine, 'switched without asking');
    await page.locator('#dvSheet .btn.gold[data-dv=close]').click(); assert(await rot() === mine, '"keep" switched it');
    await page.locator('[data-dv=toseason]').click(); await page.waitForSelector('.ss-tl');
    await save(); await page.locator('#dvSheet [data-dv=useyes]').click(); await page.waitForSelector('.ss-tl'); assert(await rot() !== mine, '"switch" did not switch');
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem('mre-farm')).fields[0].seasons.join('')) === seas, 'the season boxes were rewritten');
    // the planner (edit on the map) still returns where the farmer was
    await toPlan(page); await page.locator('#dClose').click(); await today();
    await toPlan(page); await page.goBack(); await today();
  } },
  { name: 'keep-site', async run({ page, url }) {
    // critique 24 Dec F13: a shared salt link can be kept without the form
    await page.goto(url + '#s=VNM.034.009'); await page.locator('#dvSheet [data-dv=keepsite]').click(); await tap(page, 'S');
    await page.waitForSelector('body.dv-on .t-page .s-salt');
    // the crop tapped is the crop in the field this month, and the weeks are still asked
    assert(await page.evaluate(() => { const f = JSON.parse(localStorage.getItem('mre-farm')).fields[0]; return f.now.k === 'S' && f.now.guess === true }), 'the standing crop was not recorded');
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl'); assert(await page.locator('[data-dv=nownow]').count(), 'weeks not asked');
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem('mre-farm')).fields[0].site) === 'VNM.034.009', 'commune not saved');
  } },
  { name: 'sample-warn', async run({ page, url }) {
    // Ken, 26 Dec 2026: no station but a salty sample (Đất Mới, 22‰): Season and Compare say it with its date; the advice stays
    const J = { issued: null, areas: {}, stations: {}, province: [], samples: { 'VNM.014.001': { en: 'sampling point at Đất Mới commune', vi: 'điểm lấy mẫu xã Đất Mới', km: 0, from: '2026-12-06', to: '2026-12-07', ppt: 22, url: 'https://example.invalid/s', by: 'cm', keep: true } } };
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: J }));
    await page.clock.setFixedTime(new Date(2026, 11, 26, 9)); await home(page, url);
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'f1', name: 'Ruộng thử', site: 'VNM.014.001', size: 1, seasons: ['R', 'R', 'R'], rot: 'rice3', startAt: Date.now(), savedAt: Date.now() }], sel: 'f1' })));
    await page.reload(); await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    const said = async (where) => { const w = page.locator('.t-page .s-warn'); assert(await w.count() === 1 && (await w.innerText()).includes('22,0‰'), `no dated salty sample on ${where}`) };
    await said('Season'); await page.locator('.t-page [data-dv=compare]').click(); await page.waitForSelector('.cw-hd'); await said('Compare');
  } },
  { name: 'crop-stands', async run({ page, url }) {
    // 26 Dec: the crop just tapped is this season's crop, so the plan must not say a season was missed because of it
    await page.clock.setFixedTime(new Date(2026, 11, 26, 9));
    for (const k of ['R', 'S', 'U']) {
      await home(page, url); await page.evaluate(() => localStorage.clear()); await page.goto(url + '?k=' + k + '#s=VNM.014.001');
      await page.locator('#dvSheet [data-dv=keepsite]').click(); await tap(page, k); await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
      const t = await page.locator('.ss-tl').innerText(); assert(!t.includes('Không kịp'), `${k}: ${t.replace(/\n+/g, ' | ')}`);
    }
  } },
  { name: 'salt-map', async run({ page, url }) {
    // Ken, 26 Dec 2026: More > Delta map is a salt map of the communes; a tap shows water and rain, adding a field is its own button
    await page.clock.setFixedTime(new Date(2027, 2, 10, 9)); await home(page, url);
    await toMore(page, 'areamap'); await page.waitForSelector('#picker.pk-salt .sm-bar'); await page.waitForSelector('#picker .leaflet-sm-pane img');
    assert((await page.locator('.sm-mon b').innerText()).includes('Tháng 3'), 'month');
    assert(await page.locator('.vn-pin-former, .vn-pin-own').filter({ visible: true }).count() === 0, 'old province pins');
    const m = page.locator('#picker .pk-map'), r = await m.boundingBox(), tapAt = () => page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await tapAt(); await page.waitForTimeout(600); await tapAt(); await page.waitForSelector('#picker .pk-yes:visible');
    const info = () => page.locator('.pk-name').innerText();
    assert(/Mặn tháng 3/.test(await info()) && /mm/.test(await info()), 'water and rain: ' + await info());
    await page.locator('[data-sm="1"]').click(); await page.waitForFunction(() => /Mặn tháng 4/.test(document.querySelector('.pk-name').innerText));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
    await page.locator('#picker .pk-more').click(); await page.waitForSelector('#dvSheet.on .s-salt'); await page.locator('#dvSheet .dv-shx').click(); await page.waitForSelector('#dvSheet', { state: 'hidden' });
    await toMore(page, 'areamap'); await page.waitForSelector('#picker .leaflet-sm-pane img'); await tapAt(); await page.waitForTimeout(600); await tapAt();
    await page.locator('#picker .pk-yes').click(); await page.waitForSelector('#dvSheet [data-dv=cropnew]');
  } },
  { name: 'one-water', async run({ page, url }) {
    const J = { issued: '2027-02-10', url: 'https://example.invalid/b', measured: { from: '2027-02-01', to: '2027-02-10' }, forecast: { from: '2027-02-11', to: '2027-02-20', risk: 2 }, province: [],
      areas: {}, stations: { 'Trần Đề': { max: 9, next: 10 } } };
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: J }));
    await page.clock.setFixedTime(new Date(2027, 1, 12, 9));
    await home(page, url);
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'f1', name: 'Ruộng thử', site: 'tran_de', size: 1.5, seasons: ['R', 'R', 'R'], rot: 'rice3', now: { k: 'R', weeks: 6, choice: 'keep', at: Date.now() }, startAt: Date.now(), savedAt: Date.now() }], sel: 'f1' })));
    const fields = async () => { await toMore(page, 'fields'); const t = await page.locator('.fl-it[data-dvf]').innerText(); await page.locator('[data-dvnav=dash]').click(); return t };
    await page.reload(); await page.waitForSelector('.t-page .s-bul');
    const face = page.locator('.t-page .s-face'), todo = page.locator('.t-page .t-todo'), warn = 'Nước đang mặn';
    assert((await face.innerText()).includes('10,0‰') && (await face.innerText()).includes('dưới 1‰'), 'card: ' + await face.innerText());
    assert((await todo.innerText()).includes(warn), 'a 10‰ bulletin gives no salt job: ' + await todo.innerText());
    { const m = await fields(); assert(m.includes('Nước mặn'), 'My fields disagrees with the bulletin: ' + m) }
    await page.locator('.t-page .s-water input').fill('0,5');   // the farmer's own water is fresh: every screen follows at once
    assert((await face.innerText()).includes('0,5‰') && (await face.innerText()).includes('Bạn đo hôm nay'), 'own reading is not the headline: ' + await face.innerText());
    assert(!(await todo.innerText()).includes(warn), 'the salt job stays after a fresh reading');
    assert((await fields()).includes('Nước ngọt'), 'My fields ignores the own reading');
    await page.clock.setFixedTime(new Date(2026, 11, 24, 9)); await page.unroute('**/data/salt_now.json');
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: {} })); await page.reload(); await page.waitForSelector('.t-page .s-salt');
    const t = await face.innerText(), mine = await fields();
    assert(t.includes('Dưới 4‰') && t.includes('Tháng 1 thường khoảng'), 'usual card: ' + t);
    assert(mine.includes('Dưới 4‰') && !mine.includes('Nước ngọt'), 'unknown water called fresh in My fields: ' + mine);
    await page.evaluate(() => { navigator.share = async (d) => { window.__shared = d.text } });   // the usual figure is sent, never the farmer's own
    await page.locator('.t-page .s-water input').fill('0,5'); await page.locator('.t-page [data-dv=usualshare]').click();
    const sent = await page.evaluate(() => window.__shared);
    assert(sent.includes('là dưới 4‰') && !sent.includes('0,5‰'), 'the shared usual water carries the own reading: ' + sent);
    // audit 24 Dec 4: in a salt month a typed fresh reading and the usual figure never contradict each other
    await page.clock.setFixedTime(new Date(2027, 1, 15, 9)); await page.reload(); await page.waitForSelector('.t-page .s-salt');
    await page.locator('.t-page .s-water input').fill('0,3'); await page.reload(); await page.waitForSelector('.t-page .s-salt');
    const card = await page.locator('.t-page .s-salt').innerText();
    assert(card.includes('0,3‰') && !card.includes('Nước đang mặn') && !card.includes('thường gặp tháng này') && /Thường (còn |)mặn/.test(card), 'own reading beside the usual figure: ' + card);
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    const now = page.locator('.ss-st.st-now'); assert(!(await now.locator('em.salt').count()) || !/T2\b/.test(await now.locator('em.salt').innerText()), 'Season still tags this month as salty: ' + await now.innerText());
    await now.locator('[data-dvm]').click(); await page.waitForSelector('#dvSheet .dv-salt');
    const sheetTxt = await page.locator('#dvSheet .dv-salt').innerText(); assert(sheetTxt.includes('0,3‰'), 'month sheet ignores the own reading: ' + sheetTxt);
  } },
  { name: 'layers', async run({ page, url }) {
    // 5 Jun 2026: inside the KTTV forecast period, the planting window, the SEAS5 run and the price month. 15 days after the forecast period the forecast must be gone.
    await page.clock.setFixedTime(new Date(2026, 5, 5, 9));
    const go = async n => { await page.evaluate(n => App.go(n), n); await page.waitForSelector(`#v${n}.on`) };   // the nav says "Fields" in English, which toStep does not know
    const has = (t, ws, what) => ws.forEach(w => assert(t.includes(w), what + ' lacks "' + w + '": ' + t));
    await home(page, url); await page.locator('#lEn').click();
    await toCards(page, url);
    await page.locator('#cards .card:visible details.fold[data-fold="card"] summary').first().click();
    const price = () => page.locator('#cards .card:visible .vs-price').first();
    const pr = await price().innerText();
    assert(/milled, wholesale/.test(pr) && /\$0\.\d\d\/kg/.test(pr), 'short price line on a card (dollars): ' + pr);
    await page.setViewportSize({ width: 320, height: 640 }); await page.waitForTimeout(300);
    const pb = await price().boundingBox();
    assert(pb && pb.x >= 0 && pb.x + pb.width <= 320, 'short price line off screen at 320 px: ' + JSON.stringify(pb));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the cards at 320 px');
    await go(4);
    const m4 = await page.locator('#s4m').textContent();
    has(m4, ['Rice price (B', 'Profit figures are fixed', 'do not move with this price'], 'step 4 money block');
    await go(1);
    has(await page.locator('#outlook').textContent(), ['Official planting windows', 'Rain outlook'], 'step 1 #outlook');
    await page.setViewportSize({ width: 390, height: 844 });
    const season = async () => { await page.reload(); await page.waitForSelector('.t-page'); await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl'); };
    await season(); await page.locator('details.s-ahead > summary').click();
    has(await page.locator('.s-ahead').innerText(), ['KTTV forecast', 'Official planting windows'], 'Season fold');   // communes have no 3-month rain outlook yet
    await page.setViewportSize({ width: 320, height: 640 }); await page.waitForTimeout(300);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on Season at 320 px');
    const to = await page.evaluate(() => SITES_JSON.salt_forecast.to), [ty, tm, td] = to.split('-').map(Number);
    await page.clock.setFixedTime(new Date(ty, tm - 1, td + 15, 9));
    const gone = async (where) => { const t = await page.evaluate(() => document.body.textContent); assert(!/KTTV forecast/.test(t), 'a past salt forecast shows as current on ' + where); };
    await page.reload(); await page.waitForSelector('.t-page'); await gone('Water');
    await season(); await gone('Season');
    await toStep(page, 1); await gone('step 1');
  } },
  { name: 'nextcrop', async run({ page, url }) {
    await page.clock.setFixedTime(new Date(2027, 5, 10, 9));   // June: Trần Đề is salty into June, so the April rice moves to July, under 30 days away
    await toCards(page, url);   // then forget the crop tapped: a tapped crop counts as this season's, already sown
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('mre-farm')); delete s.fields[0].now; localStorage.setItem('mre-farm', JSON.stringify(s)) });
    await page.reload(); await page.waitForSelector('body.dv-on');
    const line = await page.locator('.t-nxl').innerText(); assert(/Gieo sạ|Thả giống|đo độ mặn|an toàn/.test(line), 'Water line: ' + line);
    await page.locator('.t-nxl').click(); await page.waitForSelector('#dvSheet .t-next');
    let t = await page.locator('.t-next').innerText(); assert(t.includes('Vụ tới') && /1‰/.test(t), 'card (vi): ' + t);
    assert(t.includes('còn 1–4‰'), 'first month after the salt season is not flagged: ' + t);
    await page.evaluate(() => Prefs.setLang('en')); await page.reload(); await page.locator('.t-nxl').click(); await page.waitForSelector('#dvSheet .t-next');
    t = await page.locator('.t-next').innerText(); assert(t.includes('Next crop') && /below 1‰/.test(t) && /Sow:/.test(t), 'card (en): ' + t);
    await page.locator('#dvSheet .dv-shx').click(); await page.setViewportSize({ width: 320, height: 640 }); await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.t-sow');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the Season screen at 320 px');
  } },
  { name: 'folds-no-storage', async run({ page, url, errs }) {
    await page.addInitScript(() => { const boom = () => { throw new Error('blocked') }; Storage.prototype.getItem = boom; Storage.prototype.setItem = boom; });
    await home(page, url + '?s=1#a=' + AREAS[1]);   // a shared link still lands on "is this your area?"
    await page.waitForSelector('#v1.on');
    const f = page.locator('#v1 details.fold[data-fold="area"]');
    assert(await f.count() === 1 && !(await f.evaluate(d => d.open)), 'area fold missing or open');
    await f.locator(':scope > summary').click(); await page.waitForTimeout(200);
    assert(!errs.length, 'page errors: ' + errs.join(' | '));
  } },
  // A shared link or printed QR (index.html#a=<area id>) opens the add-a-field map on that area; the shared plan text carries the link; the printed sheet has a QR.
  { name: 'share-link', async run({ page, url }) {
    await page.goto(url + '#a=ba_tri'); await page.waitForSelector('#v1.on', { timeout: 15000 });
    assert(await page.evaluate(() => App.site() && App.site().id) === MOVED.ba_tri, 'the link did not choose the commune');
    await toCards(page, url); await toStep(page, 4);
    await page.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d } });
    await page.locator('#sharePlan').click(); await page.waitForFunction(() => window.__shared);
    assert(/#a=tran_de\b/.test(await page.evaluate(() => window.__shared.text)), 'shared plan text has no link to the area');
    await home(page, url);   // the field made above is saved, so home is its Today
    await toMore(page, 'fields');
    await page.locator('[data-dv=paper]').click(); await page.waitForSelector('.paper-frame', { timeout: 10000 });
    const doc = await page.locator('.paper-frame').getAttribute('srcdoc');
    assert(doc.includes('class="qr"') && /<svg[^>]*class=|<svg[^>]*viewBox/.test(doc) && /#a=[\w.]+/.test(doc), 'printed sheet has no QR');
  } },
  // "Góp ý, báo lỗi" on the More page opens a new GitHub issue with a short prefilled note, in both languages.
  { name: 'feedback', async run({ page, url }) {
    await home(page, url);
    await page.evaluate(() => { window.__shared = null; navigator.share = async (d) => { window.__shared = d.text } });
    await page.locator('[data-dvnav=more]').click();
    await page.locator('[data-dv=feedback]').click();
    await page.locator('#dvSheet [data-dv=fbzalo]').click();
    assert(/Góp ý về ứng dụng mekong/.test(await page.evaluate(() => window.__shared || '')), 'Zalo feedback text missing');
    const gitUrl = async () => new URL(await page.locator('#dvSheet a[href*="issues/new"]').getAttribute('href'));
    const u = await gitUrl();
    assert(u.origin + u.pathname === 'https://github.com/kp712/mekong_luclonghoi/issues/new', 'wrong address: ' + u);
    assert(u.searchParams.get('title') === 'Góp ý về ứng dụng' && /Xã: /.test(u.searchParams.get('body')), 'Vietnamese note missing');
    await page.locator('#dvSheet .dv-shx').click(); await page.locator('#lEn').click(); await page.waitForTimeout(200);
    await page.locator('[data-dv=feedback]').click();
    assert((await gitUrl()).searchParams.get('title') === 'App feedback', 'English note missing');
  } },
  // Anonymous counters: no Settings row while no service is set; with one, off until the farmer switches it on; events go out only then.
  { name: 'counters', async run({ page, url }) {
    await home(page, url);
    await page.evaluate(() => { window.__hits = []; window.Image = function () { const o = {}; Object.defineProperty(o, 'src', { set: (v) => window.__hits.push(v) }); return o } });
    const gear = () => page.evaluate(() => document.querySelector('#gearBtn').click());   // the top bar is hidden on the phone layout; Settings opens from More
    await gear();
    assert(await page.locator('#countBtn').count() === 0, 'counter row shown with no service set');
    await page.evaluate(() => { Prefs.countUrl = 'https://x.example'; Prefs.count('share') });
    assert((await page.evaluate(() => window.__hits)).length === 0, 'counted without opt-in');
    await gear(); await gear();
    await page.locator('#countBtn').click();
    assert(await page.locator('#countBtn').getAttribute('aria-checked') === 'true', 'switch did not turn on');
    await page.evaluate(() => Prefs.count('share'));
    const hits = await page.evaluate(() => window.__hits);
    assert(hits.length === 1 && hits[0] === 'https://x.example/count?p=%2Fshare&e=true', 'wrong event: ' + hits);
    await page.locator('#countBtn').click(); await page.evaluate(() => Prefs.count('share'));
    assert((await page.evaluate(() => window.__hits)).length === 1, 'counted after switching off');
  } },
  { name: 'map-search', async run({ page, url }) {   // audit 24 Dec 7: on a phone, a commune picked in the Delta map search shows its salt card
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url + '#vietnam'); await page.locator('.vn-pill').click(); await page.locator('#vnFind').fill('tran de');
    const opt = page.locator('#vnFindList [role=option]', { hasText: 'Trần Đề' }).first(); await opt.waitFor({ state: 'attached' });
    assert(await opt.evaluate((li) => { const r = li.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && e.closest('[role=option]') === li; }), 'the search results are cut off');
    await opt.click();
    await page.waitForSelector('#dvSheet.on .s-salt', { timeout: 8000 }); await page.waitForTimeout(500);
    const under = await page.evaluate(() => [...document.querySelectorAll('#dvShBody h2, #dvShBody .s-salt p')].filter((e) => { const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false; const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(hit && hit.closest('#dvSheet')); }).map((e) => e.textContent.trim().slice(0, 30)));
    assert(!under.length, 'the map controls cover the salt card: ' + under.join(' | '));
    assert((await page.locator('#dvShBody h2').innerText()).includes('Trần Đề'), 'the card is not the picked commune: ' + await page.locator('#dvShBody h2').innerText());
  } },
  { name: 'rest-shape', async run({ page, url }) {   // audit 24 Dec 10: a rest month differs from a rice month by more than colour
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page); await compare(page);
    const rest = page.locator('.cw .ic15-m.k-F i').first(); await rest.waitFor({ state: 'attached' });
    assert(await rest.evaluate((e) => getComputedStyle(e).borderTopStyle) === 'dashed', 'rest months are only a different colour');
  } },
  { name: 'big-text', async run({ page, url }) {   // audit 24 Dec 9 (WCAG 1.4.4): the phone's text at 200%
    const cdp = await page.context().newCDPSession(page); await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
    await page.setViewportSize({ width: 360, height: 740 });
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const box = await page.locator('.t-page .s-water input').boundingBox(), label = await page.locator('.t-page .s-water label').boundingBox();
    assert(box.width > label.width * 0.8, `the salt box squeezes its own label: input ${box.width} of ${label.width}`);
    await compare(page);
    assert(await page.locator('.cw-figs > *').first().evaluate((e) => e.clientWidth) >= 150, 'compare figures too narrow for large text');
    await toPlan(page);
    const out = await page.evaluate(() => [...document.querySelectorAll('#drawer .d-foot .btn')].filter((b) => b.offsetParent && (b.getBoundingClientRect().right > innerWidth + 1 || b.getBoundingClientRect().left < -1)).map((b) => b.textContent.trim()));
    assert(!out.length, 'footer buttons run off the screen: ' + out.join(' | '));
    await page.goto(url + '#vietnam'); await page.reload(); await page.waitForSelector('#d5Month', { state: 'visible' }); await page.waitForTimeout(1500);   // the map's own buttons arrive late
    const head = await page.evaluate(() => Math.max(...['#topbar', '#dvBack'].map((s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect().bottom : 0 })));   // both are fixed, so offsetParent is null
    const month = await page.locator('#d5Month').boundingBox();
    assert(month.y >= head - 1, `the month box covers the header: ${month.y} < ${head}`);
  } },
  { name: 'storage-full', async run({ page, url }) {   // audit 24 Dec 13: a phone that cannot save says so
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const said = await page.locator('#toast').innerText();
    assert(said.includes('Chưa lưu được'), 'claims the field is saved: ' + said);
  } },
  { name: 'commune-down', async run({ page, url, errs }) {   // audit 24 Dec 14, 15: one commune file failing neither blocks the app nor shows another place
    await home(page, url);
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'f1', name: 'Ruộng A', site: 'VNM.034.009', seasons: ['R', 'R', 'R'] }, { id: 'f2', name: 'Ruộng B', site: 'VNM.015.023', seasons: ['R', 'R', 'R'] }], sel: 'f1' })));
    await page.route('**/data/communes/VNM.034.009.json', (r) => r.fulfill({ status: 500, body: 'no' }));
    await page.reload(); await page.waitForSelector('.t-page', { state: 'attached', timeout: 8000 });
    assert((await page.locator('.t-page .t-fline').innerText()).includes('Ruộng B'), 'the field whose commune did not load is shown');
    assert((await page.locator('#toast').innerText()).includes('Chưa tải được'), 'silent about the missing field');
    const kept = await page.evaluate(() => { Farm.save(); return JSON.parse(localStorage.getItem('mre-farm')).fields.map((f) => f.id); });
    assert(kept.includes('f1') && kept.includes('f2'), 'a field was lost: ' + kept);
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ fields: [{ id: 'f1', name: 'Ruộng A', site: 'VNM.034.009', seasons: ['R', 'R', 'R'] }], sel: 'f1' })));
    await page.reload(); await page.waitForSelector('.dv-welcome', { state: 'attached', timeout: 8000 });
    errs.length = 0;   // the failed file is logged by the browser
  } },
  { name: 'bad-link', async run({ page, url, errs }) {   // audit 24 Dec 15, 21: a link whose commune cannot load says so
    await page.route('**/data/communes/VNM.034.048.json', (r) => r.abort());
    await page.goto(url + '#s=VNM.034.048'); await home(page, url + '#s=VNM.034.048');
    await page.waitForFunction(() => /Không tải được/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 8000 });
    assert(!(await page.locator('#dvSheet.on .s-salt').count()), 'a salt card for a place that did not load');
    errs.length = 0;
  } },
  { name: 'share-plain', async run({ page, url }) {   // audit 24 Dec 21: with no share menu and no clipboard, the message stays on screen
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'clipboard', { value: undefined }); });
    await page.goto(url + '#s=VNM.015.023'); await page.locator('#dvSheet.on [data-dv=usualshare]').click();
    const box = page.locator('#dvShBody textarea'); await box.waitFor({ timeout: 4000 });
    assert((await box.inputValue()).includes('#s=VNM.015.023'), 'no link to copy');
    await page.clock.setFixedTime(new Date(2026, 11, 24, 16)); await page.goto('about:blank'); await page.goto(url + '#s=VNM.015.076'); await page.locator('#dvSheet.on [data-dv=usualshare]').click(); await box.waitFor();
    assert((await box.inputValue()).includes('là dưới 4‰'), 'a capital letter mid-sentence: ' + await box.inputValue());
  } },
  { name: 'home-screen', async run({ page, url }) {   // audit 24 Dec 12: an iPhone browser is told how to keep the saved field
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const note = page.locator('.t-page .t-keep'); await note.waitFor({ timeout: 4000 });
    assert((await note.innerText()).includes('MH chính'), 'no home screen advice');
    await note.locator('[data-dv=keepok]').click(); await note.waitFor({ state: 'detached', timeout: 4000 });
    await page.reload(); await page.waitForSelector('.t-page', { state: 'attached' });
    assert(!(await page.locator('.t-page .t-keep').count()), 'the advice came back');
  } },
  { name: 'river-note', async run({ page, url }) {   // audit 24 Dec 11: "under 4‰" beside a forecast of 4‰ up the river
    const J = { issued: '2026-12-01', url: 'https://example.invalid/b', measured: { from: '2026-11-21', to: '2026-11-30' }, forecast: { from: '2026-12-01', to: '2026-12-10', risk: 1 }, areas: {}, stations: {},
      province: [{ areas: ['VNM.034.009'], date: '2026-12-21', vi: 'Nước mặn 4‰ trên sông có thể vào sâu 36 km.', en: '4‰ water may reach 36 km up the river.', url: 'https://example.invalid/p', src: 'Đài tỉnh' }] };
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: J }));
    await page.clock.setFixedTime(new Date(2026, 11, 23, 9)); await page.goto(url + '#s=VNM.034.009');
    const card = page.locator('#dvSheet.on .s-salt'); await card.waitFor();
    const said = await card.innerText();
    assert(said.includes('36 km'), 'no province forecast on the card: ' + said);
    assert(said.includes('Nước sông gần bạn có thể mặn hơn'), 'under 4‰ and 4‰ up the river, with no word on how both hold');
  } },
  { name: 'map-lazy', async run({ page, url }) {   // audit 24 Dec 18: nothing is drawn or fetched for the map while the dashboard covers it
    const asked = []; page.on('request', (r) => { if (r.url().includes('open-meteo')) asked.push(r.url()); });
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    asked.length = 0; await page.reload(); await page.waitForSelector('.t-page', { state: 'attached' }); await page.waitForTimeout(1500);
    assert(await page.locator('.sg-grad').count() === 0, 'the hidden salt layer was painted');
    assert(!asked.length, 'the hidden month panel asked for weather: ' + asked[0]);
    await page.goto(url + '?m=1#a=VNM.015.023'); await page.locator('.sg-grad').first().waitFor({ state: 'attached', timeout: 8000 });
  } },
  { name: 'narrow', async run({ page, url }) {   // audit 24 Dec 22: a 320 px phone clips and covers nothing
    await page.setViewportSize({ width: 320, height: 640 });
    await toCards(page, url);
    const [plan] = await page.locator('#cards .plan-btn').evaluateAll((b) => b.map((x) => x.dataset.plan));
    await page.locator(`#cards .plan-btn[data-plan="${plan}"]`).click(); await page.waitForSelector('#v4.on');
    await page.evaluate(() => { document.querySelector('#planFold').open = true; document.querySelector('#planView [data-pv=list]').click(); });
    const hit = await page.evaluate(() => [...document.querySelectorAll('#strip span')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); })
      .filter((b, i, a) => i && b.width && a[i - 1].right > b.left + 0.5 && Math.abs(a[i - 1].top - b.top) < b.height / 2).length);
    assert.strictEqual(hit, 0, 'month labels print over each other');
    await page.evaluate(() => { location.hash = '#about'; }); await page.waitForSelector('#aboutBox', { state: 'visible' });
    const over = await page.locator('#aboutBox').evaluate((b) => b.scrollWidth - b.clientWidth);
    assert(over <= 0, `About is cut off by ${over}px: ` + await page.locator('#aboutBox').evaluate((b) => [...b.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > b.getBoundingClientRect().left + b.clientWidth + 1).slice(0, 6).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().width)).join(', ')));
    await page.locator('#mClose').click();
    await page.goto(url + '?n=1'); await page.waitForSelector('body.dv-on .t-page'); await editForm(page);
    await page.fill('#fSize', 'abc'); await page.locator('#fieldForm [type=submit]').click(); await page.waitForTimeout(300);
    const x = await page.locator('#mClose').boundingBox(), inp = await page.locator('#fSize').boundingBox();
    assert(!(x.x < inp.x + inp.width && x.x + x.width > inp.x && x.y < inp.y + inp.height && x.y + x.height > inp.y), 'the close button sits on the size box');
    await page.locator('#mClose').click();
    await toMore(page, 'fields'); await page.locator('[data-dv=nownow]').first().click(); await page.waitForSelector('#dvSheet .nw-kinds');
    await page.waitForTimeout(400);
    const spill = await page.locator('#dvSheet .nw-k').evaluateAll((t) => t.filter((k) => k.querySelector('.nw-ki').getBoundingClientRect().width > k.clientWidth - 2).length);
    assert.strictEqual(spill, 0, 'crop icons spill out of their tiles');
  } },
  { name: 'landscape', async run({ page, url }) {   // audit 24 Dec 23: a phone on its side still shows the plan and the map
    await page.setViewportSize({ width: 740, height: 360 });
    await toCards(page, url);
    for (const size of [{ width: 740, height: 360 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size); await page.waitForTimeout(600);
      const h = await page.locator('#drawer .d-body').evaluate((e) => e.clientHeight);
      assert(h >= 150, `${size.width}x${size.height}: the plan has only ${h}px`);
    }
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto(url + '#vietnam'); await page.reload(); await page.waitForSelector('#d5Month', { state: 'visible' }); await page.waitForTimeout(1500);
    const m = await page.locator('#d5Month').boundingBox();
    assert(m.width <= 740 * 0.55, `the month box takes ${m.width}px of the width, leaving a sliver of map`);
    const head = await page.evaluate(() => Math.max(...['#topbar', '#dvBack'].map((s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect().bottom : 0; })));
    assert(m.y >= head - 1, `the month box runs under the header: ${m.y} < ${head}`);
  } },
  { name: 'map-phone', async run({ page, url }) {   // audit 24 Dec 33: the month box leaves the Delta map the room
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url + '#vietnam'); await page.waitForSelector('#d5Month', { state: 'visible' }); await page.waitForTimeout(1500);
    const m = await page.locator('#d5Month').boundingBox();
    assert(m.height <= 180, `the month box is ${m.height}px of 640`);
    assert.match(await page.locator('#d5Range').getAttribute('aria-valuetext') || '', /Tháng/, 'the month slider reads a bare number');
    assert.strictEqual(await page.locator('#vnPanel').getAttribute('aria-live'), null, 'the whole province panel is read out on every change');
  } },
  { name: 'names', async run({ page, url }) {   // audit 24 Dec 24, 29: a screen reader hears one heading, named dialogs and short updates
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const cdp = await page.context().newCDPSession(page), { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const top = nodes.filter((n) => !n.ignored && n.role && n.role.value === 'heading' && (n.properties || []).some((q) => q.name === 'level' && q.value.value === 1));
    assert.strictEqual(top.length, 1, 'level 1 headings on the dashboard');
    assert.strictEqual(await page.locator('[data-wc-out]').first().getAttribute('aria-live'), null, 'the whole salt answer is read out on every key');
    await page.locator('.t-page [data-wc]').first().fill('1,5');
    const said = await page.locator('.t-page [data-wc-say]').first().textContent();
    assert(/1,5‰/.test(said) && said.length < 200, 'no short spoken answer: ' + said);
    await page.evaluate(() => { location.hash = '#about'; });
    await page.getByRole('dialog', { name: 'Giới thiệu ứng dụng' }).waitFor({ timeout: 3000 });
  } },
  { name: 'tour-trap', async run({ page, url }) {   // audit 24 Dec 25: Tab stays in the guide
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    await toMore(page, 'settings'); await page.locator('#tourBtn').click(); await page.waitForSelector('.ob-card', { state: 'visible' });
    for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      assert(await page.evaluate(() => !!document.activeElement.closest('.ob-card')), key + ' left the guide');
    }
  } },
  { name: 'salt-box', async run({ page, url }) {   // audit 24 Dec 30: the reading box takes "1,5‰", shows its error and never calls 1,0‰ fresh
    await page.setViewportSize({ width: 320, height: 640 });
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const box = page.locator('.t-page [data-wc]').first(), out = page.locator('.t-page [data-wc-out]').first();
    await box.fill('1,5‰');
    assert(/1,5‰/.test(await out.innerText()) && await out.locator('.s-err').count() === 0, '"1,5‰" is turned away');
    await box.fill('abc');
    assert.strictEqual(await box.getAttribute('aria-invalid'), 'true');
    const err = await out.locator('.s-err').boundingBox(), nav = await page.locator('#dvNav').boundingBox();
    assert(err.y + err.height <= nav.y, `the error is under the bottom bar (${err.y} of ${nav.y})`);
    await box.fill('0,96'); assert.strictEqual(await box.getAttribute('aria-invalid'), null);
    await page.waitForTimeout(300);
    const card = await page.locator('.t-page .s-salt').first().innerText();
    assert(card.includes('0,96‰'), '0,96 is shown rounded up over the 1‰ limit: ' + card);
  } },
  { name: 'targets', async run({ page, url }) {   // audit 24 Dec 28, 31: controls are 44 px and the "?" badge is readable
    await toCards(page, url); await page.goto(url + '?t=1'); await page.waitForSelector('body.dv-on .t-page');
    await compare(page);
    const tall = async (sel) => { const h = await page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().height); assert(h >= 43.5, `${sel} is ${h}px tall`); };
    await page.locator('.cw > summary').first().click(); await tall('.cw details.fold > summary');   // the card is closed until tapped: measure what the farmer sees
    await page.locator('.cw details.fold > summary').first().click(); await tall('.cw details.fold details > summary');
    const size = await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<details class="fold" open><a class="cite" id="tc" href="#">[1]</a></details><ul class="sz-checks"><li class="mid"><i id="tq">?</i></li></ul>');
      const q = getComputedStyle(document.querySelector('#tq')); return { cite: document.querySelector('#tc').getBoundingClientRect().height, fg: q.color, bg: q.backgroundColor }; });
    assert(size.cite >= 43.5, `a citation link is ${size.cite}px tall`);
    assert(ratio(size.fg, size.bg) >= 4.5, `the "?" badge is ${ratio(size.fg, size.bg).toFixed(2)}:1`);
    await toMore(page, 'fields'); await page.locator('[data-dv=add]:visible').first().click(); await page.waitForSelector('#picker[open]');
    await page.locator('#picker .pk-tomap').click(); await tall('#picker .leaflet-control-zoom a');
  } },
  { name: 'theme', async run({ page, url }) {   // audit 24 Dec 31: the phone's status bar follows the theme chosen in the app
    await page.emulateMedia({ colorScheme: 'light' });
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    await toMore(page, 'settings'); await page.locator('[data-thm=dark]:visible').click(); await page.waitForTimeout(200);
    const tc = await page.locator('meta[name=theme-color]').evaluateAll((m) => m.map((x) => x.content.toUpperCase()));
    assert(tc.every((c) => c === '#241A11'), 'the status bar stays light: ' + tc);
    const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
    assert.deepStrictEqual([man.theme_color, man.background_color], ['#F9EDB8', '#F9EDB8'], 'the installed app still opens in the old green');
  } },
  { name: 'paper', async run({ page, url }) {   // audit 24 Dec 26: the printed field sheet is readable and wastes no page
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    await toMore(page, 'fields'); await page.locator('[data-dv=paper]:visible').first().click(); await page.waitForSelector('.paper-frame', { state: 'attached' });
    const doc = await page.context().newPage();
    await doc.setContent(await page.locator('.paper-frame').getAttribute('srcdoc'));
    const bad = await doc.evaluate(() => [...document.querySelectorAll('.paper *')].filter((e) => !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => {
      let b = e; while (b && getComputedStyle(b).backgroundColor === 'rgba(0, 0, 0, 0)') b = b.parentElement;
      const s = getComputedStyle(e); return { t: e.textContent.trim().slice(0, 30), px: parseFloat(s.fontSize), fg: s.color, bg: b ? getComputedStyle(b).backgroundColor : 'rgb(255, 255, 255)' }; }));
    const small = bad.filter((x) => x.px < 11), faint = bad.filter((x) => ratio(x.fg, x.bg) < 4.5);
    assert(!small.length, 'print under 11px: ' + JSON.stringify(small.slice(0, 3)));
    assert(!faint.length, 'print under 4.5:1: ' + JSON.stringify(faint.slice(0, 3)));
    assert(await doc.locator('.paper .last .mb').count() === 2 && await doc.locator('.paper .last footer').count() === 1, 'the sources can print alone on a page');
    assert.strictEqual(await doc.locator('.paper .mb').count(), 12);
    // the plan's own print: the "this month" tag
    await page.goto(url + '?p=1'); await page.waitForSelector('body.dv-on .t-page'); await toPlan(page);
    const [plan] = await page.locator('#cards .plan-btn').evaluateAll((b) => b.map((x) => x.dataset.plan));
    await page.locator(`#cards .plan-btn[data-plan="${plan}"]`).click(); await page.waitForSelector('#v4.on');
    await doc.setContent(await page.evaluate(() => App.planDoc())); await doc.waitForLoadState('load'); await doc.emulateMedia({ media: 'print' });
    const tag = await doc.locator('.cal-now').evaluate((e) => { const s = getComputedStyle(e); return [s.color, s.backgroundColor]; });
    assert(ratio(...tag) >= 4.5, `the printed "this month" tag is ${ratio(...tag).toFixed(2)}:1`);
    await doc.close();
  } },
  { name: 'sheet-past', async run({ page, url }) {   // audit 24 Dec 35: a season-sheet link opened after that season says so
    await page.clock.setFixedTime(new Date(2027, 8, 15, 9));
    await page.goto(url + '#ht=VNM.034.009~rice2~rice3'); await page.waitForSelector('#toast.show, #toast:not(:empty)', { timeout: 20000 });
    assert((await page.locator('#toast').innerText()).includes('đã qua'), 'no word that the season is over: ' + await page.locator('#toast').innerText());
    await page.waitForSelector('#dvSheet .dv-salt, #dvSheet .s-salt', { timeout: 10000 });
    assert.strictEqual(await page.locator('#dvSheet .paper-frame').count(), 0, 'last season\'s sheet still opens');
  } },
  { name: 'sheet-print', async run({ page, url }) {   // Ken's iPhone, 24 Dec: the officer sheet printed on 3 Letter pages, the first all but empty
    await page.clock.setFixedTime(new Date(2026, 11, 24, 16));
    const doc = await page.context().newPage(); await doc.setViewportSize({ width: 593, height: 747 }); await doc.emulateMedia({ media: 'print' });   // the room iOS gives a Letter page
    for (const hash of ['#ht=VNM.012.009', '#ht=VNM.015.076']) {   // the tallest sheet, and the one from the phone
      await page.goto('about:blank'); await page.goto(url + hash); await page.waitForSelector('.paper-frame', { state: 'attached', timeout: 20000 });
      await doc.setContent(await page.locator('.paper-frame').getAttribute('srcdoc'));
      const h = await doc.evaluate(() => Math.ceil(document.body.getBoundingClientRect().bottom));
      assert(h <= 735, `${hash}: the sheet is ${h}px tall, one page holds 747`);
      assert(/lập ngày 24\/12\/2026/.test(await doc.locator('.sub').innerText()), 'the date reads ' + await doc.locator('.sub').innerText());   // iOS writes the long date as "ngày 24 tháng 12"
    }
    await page.evaluate(() => localStorage.setItem('mre-lang', 'en')); await page.goto('about:blank'); await page.goto(url + '#ht=VNM.012.009'); await page.waitForSelector('.paper-frame', { state: 'attached', timeout: 20000 });
    await doc.setContent(await page.locator('.paper-frame').getAttribute('srcdoc'));   // English runs longer
    const en = await doc.evaluate(() => Math.ceil(document.body.getBoundingClientRect().bottom)); assert(en <= 735, `the English sheet is ${en}px tall`);
    await doc.close();
  } },
  { name: 'no-zoom', async run({ page, url }) {   // iPhones zoom the page on a text box under 16px
    const small = () => page.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea:not([readonly])')].filter((e) => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => (e.id || e.type) + ' ' + getComputedStyle(e).fontSize));
    await page.goto(url + '#vietnam'); await page.locator('.vn-pill').click(); await page.waitForSelector('#vnFind');
    assert.deepStrictEqual(await small(), [], 'map search');
    await page.goto('about:blank'); await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await page.waitForSelector('#picker[open] input');
    assert.deepStrictEqual(await small(), [], 'commune search');
    await picked(page); await tap(page); await page.waitForSelector('[data-wc]:visible');
    assert.deepStrictEqual(await small(), [], 'reading box');
    await editForm(page); assert.deepStrictEqual(await small(), [], 'field form');
  } },
  { name: 'carry', async run({ page, url }) {   // Ken's iPhone, 24 Dec: the Home Screen app opened without the field saved in Safari
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    await page.waitForFunction(() => location.hash.startsWith('#keep='), null, { timeout: 3000 });
    assert.strictEqual(await page.locator('link[rel=manifest]').count(), 0, 'the manifest start_url still decides what the icon opens');
    assert(!/rel="manifest"/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')), 'Safari reads the manifest from the page as sent: removing it later did not work on a real iPhone (25 Dec)');
    const droid = await page.context().browser().newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' }), dp = await droid.newPage();
    await home(dp, url); assert.strictEqual(await dp.locator('link[rel=manifest][href="manifest.webmanifest"]').count(), 1, 'Android can no longer install the app'); await droid.close();
    const saved = await page.locator('.t-fline b').innerText(), icon = page.url();
    // the icon: the same address, empty storage, navigator.standalone true
    const open = async (address, standalone) => { const ctx = await page.context().browser().newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }), p = await ctx.newPage(), bad = [];
      p.on('pageerror', (e) => bad.push(e.message)); if (standalone) await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
      await home(p, address); await p.waitForTimeout(800); assert(!bad.length, bad.join(' | ')); return { ctx, p }; };
    let { ctx, p } = await open(icon, true);
    assert.strictEqual(await p.locator('.t-fline b').innerText(), saved, 'the field did not come along');
    await p.evaluate(() => { Farm.st.fields.length = 0; Farm.save() }); await p.reload(); await p.waitForSelector('.dv-welcome', { timeout: 8000 });   // deleted there: the icon does not bring it back
    await ctx.close();
    ({ ctx, p } = await open(icon, false)); assert(await p.locator('.dv-welcome').count(), 'someone else\'s browser took the field from a shared address'); await ctx.close();
    const bad = url + '#keep=' + encodeURIComponent(JSON.stringify({ lang: 'vi', sel: 'x', fields: [{ id: '"><b>', site: 'VNM.015.076', name: 'x' }] }));
    ({ ctx, p } = await open(bad, true)); assert(await p.locator('.dv-welcome').count(), 'a crafted address was taken in'); await ctx.close();
  } },
  { name: 'usual-salt-words', async run({ page, url }) {   // audit 24 Dec 34: an estimate is not told as a fact
    await page.clock.setFixedTime(new Date(2027, 2, 15, 9));
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: {} }));
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const jobs = await page.locator('.t-page .t-todo').innerText();
    assert(!jobs.includes('Nước đang mặn') && jobs.includes('Tháng này thường mặn'), 'the usual figure is told as today\'s water: ' + jobs);
  } },
  { name: 'hardening', async run({ page, url }) {   // audit 24 Dec 36, 37: a content policy nothing breaks, broken saved data starts fresh, an icon, a pull down closes a sheet
    await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    await home(page, url);
    assert.strictEqual(await page.locator('meta[http-equiv="Content-Security-Policy"]').count(), 1, 'no content policy');
    assert.strictEqual(await page.locator('link[rel=icon]').count(), 1, 'no tab icon: the browser asks for /favicon.ico');
    await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    await toMore(page, 'fields'); await page.locator('[data-dv=nownow]').first().click(); await page.waitForSelector('#dvSheet.on'); await page.waitForTimeout(400);
    const g = await page.locator('#dvSheet .dv-grab').boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y + 140, { steps: 5 }); await page.mouse.up();
    await page.waitForSelector('#dvSheet', { state: 'hidden', timeout: 3000 });
    await page.goto(url + '#vietnam'); await page.reload(); await page.waitForSelector('#d5Month', { state: 'visible' }); await page.waitForTimeout(1500);
    assert.deepStrictEqual(await page.evaluate(() => window.__csp), [], 'the policy blocks part of the app');
    await page.evaluate(() => { localStorage.setItem('mre-farm', '{"fields":[null,{"id":"x"}]}'); localStorage.setItem('mre-communes', '{"a":1}'); });
    await page.goto(url + '?c=1');
    await page.waitForSelector('.dv-welcome', { state: 'attached', timeout: 10000 });
  } },
  { name: 'sheet-zero', async run({ page, url }) {   // audit 24 Dec 6: a month with no reported salt reads under 4‰, never 0‰
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00+07:00'));
    await home(page, `${url}#ht=VNM.034.011~rice3~rice2~rice_shrimp`); await page.locator('.paper-frame').waitFor({ state: 'visible' });
    const body = page.frameLocator('.paper-frame'); await body.locator('section.c').nth(2).waitFor();
    const t = await body.locator('.top').innerText(); assert(/dưới 4‰/.test(t) && !/(^|[^\d,.])0‰/.test(t), 'sheet salt line: ' + t);
  } },
  { name: 'sheet', async run({ page, url }) {   // the officer's season sheet: menu, link, swap, both languages, 360 px
    const com = JSON.parse(fs.readFileSync(path.join(root, 'data', 'communes.json'), 'utf8')).communes;
    const salty = Object.entries(com).find(([, c]) => c.name === 'Trần Đề')[0], fresh = Object.entries(com).find(([, c]) => c.name === 'Long Phú' && c.province === 'an_giang')[0];
    const sheet = async () => { await page.locator('.paper-frame').waitFor({ state: 'visible' }); const f = page.frameLocator('.paper-frame'); await f.locator('section.c').nth(2).waitFor(); return f };
    const cols = async () => (await (await sheet()).locator('section.c').allInnerTexts()).map(x => x.replace(/\u00a0/g, ' ').replace(/\s+/g, ' '));
    await page.setViewportSize({ width: 360, height: 780 });
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00+07:00'));   // the More row hides after July 2027
    await home(page, `${url}#ht=${salty}~rice3~rice2~rice_shrimp`);
    let c = await cols(), body = await (await sheet()).locator('body').innerText();
    assert(!/(^|[^\d,.])0‰/.test(body), 'the sheet prints 0‰ salt: ' + body.slice(0, 300));
    assert(/Trần Đề/.test(body) && /Lịch xuống giống chính thức/.test(body) && /Độ tin cậy thấp/.test(body), 'heading, official dates or confidence missing: ' + body.slice(0, 300));
    assert(/Không có tháng an toàn để sạ lúa Hè Thu/.test(c[0]) && !/92,9/.test(c[0]), 'the dropped summer–autumn crop is still counted: ' + c[0]);
    assert(/Sạ lúa: tháng/.test(c[1]) && /ước tính nước còn mặn/.test(c[1]), 'no moved sowing month: ' + c[1]);
    assert(/LẦN XUỐNG GIỐNG TỚI|Lần xuống giống tới/.test(c[2]), 'September rice shown as summer–autumn: ' + c[2]);
    assert(/Tôm còn nuôi đến tháng 6/.test(c[2]) && c.every(x => /triệu đồng/.test(x)), 'shrimp or money missing: ' + c[2]);
    assert(await page.evaluate(() => { const d = document.querySelector('.paper-frame').contentDocument; return d.documentElement.scrollWidth <= d.documentElement.clientWidth && document.documentElement.scrollWidth <= innerWidth }), 'sideways scroll at 360');
    await page.selectOption('[data-htsel="1"]', 'salt_tolerant');
    await page.waitForFunction(() => /chịu mặn/i.test(document.querySelector('.paper-frame').contentDocument?.querySelectorAll('section.c')[1]?.textContent || ''));
    await page.evaluate(() => { navigator.share = (d) => { window.__shared = d.url; return Promise.resolve() } });
    await page.locator('[data-ht=link]').click();
    assert((await page.evaluate(() => window.__shared)).endsWith(`#ht=${salty}~rice3~salt_tolerant~rice_shrimp`), 'wrong link ' + await page.evaluate(() => window.__shared));
    await page.locator('[data-ht=print]').click();
    await page.evaluate(() => Prefs.setLang('en')); await page.goto('about:blank'); await home(page, `${url}#ht=${fresh}~nonsense`);
    c = await cols();
    assert(c.every(x => /\$\d/.test(x) && !/triệu|₫/.test(x)) && c.every(x => /No salt reported here/.test(x)), 'fresh commune in English: ' + c.join(' | '));
    await page.evaluate(() => Prefs.setLang('vi'));
    await page.goto('about:blank'); await home(page, `${url}#ht=VNM.019.084`);   // no salt estimate for this commune
    c = await cols();
    assert(c.every(x => /Chưa có ước tính mặn/.test(x)), 'unknown salt not said: ' + c[0]);
    await page.goto('about:blank'); await home(page, url);
    await toMore(page, 'officer'); await page.waitForSelector('#picker[open]');
    await page.locator('#picker input[type=search]').fill('phu cuong'); await page.locator('#picker .pk-list').getByRole('button', { name: /Phú Cường/ }).first().click();
    await page.locator('#picker .pk-yes').click(); await sheet();
    await page.goto('about:blank'); await home(page, `${url}#ht=VNM.019.005~rice2~rice_shrimp`);   // fresh water: rice and shrimp is not possible here
    await sheet();
    assert(await page.evaluate(() => [...document.querySelectorAll('[data-htsel]')].every(s => s.value !== 'rice_shrimp' && s.querySelector('[value=rice_shrimp]').disabled)), 'rice and shrimp offered where it is not grown');
    assert(await page.evaluate(() => new Set([...document.querySelectorAll('[data-htsel]')].map(s => s.value)).size === 3), 'two columns show the same rotation');
  } },
  // The one check that lets sw.js run (all others block it): the worker registers, then the app reopens offline from the saved copy.
  { name: 'offline', sw: true, async run({ page, url, errs }) {
    await home(page, url);
    await page.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw.js never became active')), 15000))]));   // active only after install saved every PRECACHE file
    await page.context().setOffline(true);
    await page.reload(); await page.waitForSelector('.dv-welcome', { timeout: 15000 });
    errs.splice(0, errs.length, ...errs.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)));   // map tiles and live weather cannot load offline
  } },
];

server.listen(0, async () => {
  const url = `http://localhost:${server.address().port}/index.html`;
  const b = await chromium.launch(); let bad = 0;
  const only = process.argv.slice(2);   // node tools/ui_check.js create try: run only those checks
  for (const c of CHECKS.filter(c => !only.length || only.includes(c.name))) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: c.sw ? 'allow' : 'block' }), errs = [];
    // LEAFLET_JS=<path to leaflet.js> (npm pack leaflet, dist/leaflet-src.js): offline mode for a sandbox that cannot reach the CDN, tiles or Open-Meteo
    if (process.env.LEAFLET_JS) {
      await ctx.route('**/leaflet.min.js', r => r.fulfill({ path: process.env.LEAFLET_JS, contentType: 'text/javascript' }));
      await ctx.route(/arcgisonline\.com|tile\./, r => r.fulfill({ status: 204 }));   // map tiles and the live forecast call are blocked there too
      await ctx.route(/open-meteo/, r => r.fulfill({ json: {} }));
    }
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
    try { await c.run({ page, url, errs }); if (errs.length) throw new Error('page errors: ' + errs.join(' | ')); console.log('ok ' + c.name); }
    catch (e) { bad++; console.log(`FAIL ${c.name}: ${e.message.split('\n').slice(0, 4).join(' | ')}`); }
    await ctx.close();
  }
  await b.close(); server.close(); process.exit(bad ? 1 : 0);
});
