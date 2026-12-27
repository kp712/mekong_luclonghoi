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
// The old sample areas, by their place in sites.json.
const AREAS = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sites.json'), 'utf8')).sites.map(s => s.id);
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
// Home -> a new field on Trần Đề, rice in the field, named and sized.
async function addField(page, url) {
  await home(page, url);
  await page.locator('.dv-welcome [data-dv=add]').click();
  await picked(page); await tap(page);
  await page.evaluate(() => { const f = Farm.st.fields.at(-1); f.name = 'Ruộng thử'; f.size = 1.5; Farm.save(); Dash.render(); });
}
// More > Mekong Delta map: the commune map with a month's salt colours (saltmap.js)
const saltMap = async (page) => { await toMore(page, 'areamap'); await page.waitForSelector('#picker.pk-salt .sm-bar'); await page.locator('#picker .leaflet-sm-pane img').waitFor({ state: 'attached' }); };
const compare = async (page) => { await page.locator('[data-dvnav=season]').click(); await page.locator('[data-dv=compare]').click(); await page.waitForSelector('.cw'); };
// More tab -> one of its rows (fields, areamap, officer, settings, feedback)
const toMore = async (page, row) => { await page.locator('[data-dvnav=more]').click(); await page.locator(`[data-dv=${row}]:visible`).first().click(); };
const CHECKS = [
  { name: 'width', async run({ page, url }) {
    await addField(page, url);
    const fits = async (where) => { await page.evaluate(() => document.querySelectorAll('details.fold').forEach(d => { d.open = true })); await page.waitForTimeout(250);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on ' + where); };
    await fits('Water');
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl'); await fits('Season');
    await compare(page); await fits('Compare');
    await toMore(page, 'fields'); await fits('My fields');
  } },
  { name: 'back', async run({ page, url }) {   // the phone's Back closes the picker and Settings instead of leaving the app
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await page.waitForSelector('#picker[open]'); await page.waitForTimeout(300);
    await page.goBack(); await page.waitForSelector('#picker', { state: 'detached' });
    assert(page.url().startsWith(url), 'Back left the app from the picker');
    await addField(page, url); await toMore(page, 'settings'); await page.waitForSelector('#setPanel.open'); await page.waitForTimeout(300);
    await page.goBack(); await page.waitForSelector('#setPanel.open', { state: 'detached' });
  } },
  { name: 'edit-commune', async run({ page, url }) {   // moving a field renames the app's own name and keeps the chosen plan
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page); await tap(page);
    const before = await page.evaluate(() => { const f = Farm.st.fields.at(-1); f.rot = 'rice_upland'; Farm.save(); Dash.render(); return f.name; });
    await editForm(page);
    const to = await page.evaluate(async (id) => { await Areas.resolve(id); const s = document.querySelector('#fArea'), c = (SITES_JSON.moved || {})[id] || id;
      s.insertAdjacentHTML('beforeend', `<option value="${c}">x</option>`); s.value = c; return c; }, AREAS[2]);
    await page.locator('#fieldForm [type=submit]').click();
    const f = await page.evaluate(() => Farm.st.fields.at(-1));
    assert(f.site === to && f.name !== before && f.rot === 'rice_upland', JSON.stringify({ before, to, name: f.name, site: f.site, rot: f.rot }));
  } },
  { name: 'season-print', async run({ page, url }) {   // Season opens the printed 12-month plan
    await addField(page, url); await page.locator('[data-dvnav=season]').click(); await page.locator('.t-page [data-dv=paper]').click();
    await page.waitForSelector('#dvSheet .paper-frame', { state: 'attached', timeout: 10000 });
    const doc = await page.locator('.paper-frame').getAttribute('srcdoc');
    assert(/class="strip"/.test(doc) && (doc.match(/class="mb /g) || []).length === 12, 'no 12-month calendar in the print');
    assert(await page.locator('#dvSheet [data-dv=doprint]').isVisible(), 'no print button');
    await page.evaluate(() => Prefs.setLang('en')); await page.reload(); await page.locator('[data-dvnav=season]').click();
    assert((await page.locator('.t-page [data-dv=paper]').innerText()).includes('12-month calendar'), 'English button');
  } },
  { name: 'dash', async run({ page, url }) {
    await addField(page, url); await page.reload(); await page.waitForSelector('body.dv-on .t-page');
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
    await addField(page, url);
    assert(await page.locator('body.ui-advanced, body.dv-adv').count() === 0, 'old mode class on body');
    await compare(page); assert(await page.locator('.cw').count() >= 3, 'compare rows missing');
    assert(!errs.length, 'page errors: ' + errs.join(' | '));
  } },
  { name: 'english', async run({ page, url }) {
    await addField(page, url); await page.evaluate(() => Prefs.setLang('en')); await page.reload(); await page.waitForSelector('.t-page');
    const clean = async (where) => { const txt = await page.evaluate(() => document.body.innerText);   // English money is dollars, never dong or "triệu" (money.js)
      assert(!/undefined/.test(txt), 'undefined on ' + where);
      assert(!/M ?₫|triệu/.test(txt), 'dong in English on ' + where + ': ' + (txt.match(/.{20}(M ?₫|triệu).{10}/) || [''])[0]); };
    await clean('Water');
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl'); await clean('Season');
    await compare(page); await clean('Compare');
    await toMore(page, 'fields'); await clean('My fields');
  } },
  // Commune picker: opens from the dock, searches without accents, loads one commune; unknown salt never reads as fresh; flood months and the dyked switch.
  { name: 'commune', async run({ page, url }) {
    await page.clock.setFixedTime(new Date(2027, 0, 15, 9));   // no weekly forecast running, so this commune has no salt figure
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 740 }); await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click();
      await page.waitForSelector('#picker[open]');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll with the picker open at ' + w);
      await page.keyboard.press('Escape'); await page.waitForSelector('#picker', { state: 'detached' });
    }
    await page.locator('.dv-welcome [data-dv=add]').click(); await page.locator('#picker input[type=search]').fill('phu cuong');
    await page.locator('#picker .pk-list').getByRole('button', { name: /Phú Cường/ }).first().click();
    await page.locator('#picker .pk-yes').click(); await tap(page);
    const id = await page.evaluate(() => Farm.st.fields[0].site);
    assert(id === 'VNM.019.084', 'picked another commune: ' + id);
    assert(await page.evaluate((id) => !!Ahead.outlook(id, new Date(SITES_JSON.seasonal.issued)), id), 'no rain outlook for a picked commune');
    const salt = await page.locator('.t-page .s-salt').innerText(); assert(/chưa có (số liệu|ước tính)/i.test(salt), 'unknown salt not said: ' + salt.slice(0, 200));
    await editForm(page);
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
  { name: 'money-wrap', async run({ page, url }) {   // the Today names the salt station when it is far (F4)
    await page.setViewportSize({ width: 390, height: 844 }); await addField(page, url);
    await page.evaluate(() => { const f = JSON.parse(localStorage.getItem('mre-farm')); f.fields.forEach(q => q.site = 'VNM.012.009'); localStorage.setItem('mre-farm', JSON.stringify(f)); });
    await home(page, url); await page.locator('[data-dvnav=dash]').click(); await page.waitForSelector('.s-salt .s-stn', { state: 'attached' });
    assert(/An Ninh/.test(await page.locator('.s-salt .s-stn').textContent()) && /thấp/.test(await page.locator('.s-salt .s-stn').textContent()), 'Hòa Hưng salt card names the far station and Low confidence');
  } },
  { name: 'second-field', async run({ page, url }) {   // adding another field on a phone must offer the commune search, not only the map
    await addField(page, url); await page.goto(url + '?x=1'); await page.waitForSelector('.t-page', { state: 'attached', timeout: 30000 });
    await page.locator('[data-dvnav=more]:visible').click(); await page.locator('[data-dv=fields]:visible').first().click(); await page.locator('[data-dv=add]:visible').first().click();
    await page.waitForSelector('#picker[open] input[type=search]', { timeout: 10000 });
  } },
  { name: 'harvest-past', async run({ page, url }) {   // the plan starts from the crop in the field; after its harvest date the app asks instead of listing the harvest
    await page.clock.setFixedTime(new Date(2026, 11, 23, 9)); await home(page, url);
    await page.evaluate(() => localStorage.setItem('mre-farm', JSON.stringify({ sel: 'x', fields: [{ id: 'x', name: 'x', site: 'VNM.034.009', size: 1, seasons: ['R', 'R', 'R'], cur: 'rice3', now: { k: 'R', weeks: 6, choice: 'keep', at: Date.now() } }] })));
    await page.reload(); await page.waitForSelector('.t-page'); await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    assert(/Lúa đang trồng/.test(await page.locator('.ss-st.st-now').innerText()), 'the plan does not start from the crop in the field');
    await page.clock.setFixedTime(new Date(2027, 1, 15, 9)); await page.goto(url + '?x=1'); await page.waitForSelector('.t-page', { state: 'attached', timeout: 30000 });
    assert(!/Thu hoạch lúa/.test(await page.locator('.t-todo').innerText()), 'a past harvest is still listed');
    await page.locator('[data-dvnav=season]').click(); await page.waitForSelector('.ss-tl');
    assert((await page.locator('.t-page').innerText()).includes('Đã gặt chưa?'), 'no "harvested yet?" question');
  } },
  { name: 'months', async run({ page, url }) {   // Ken, 27 Dec 2026: days only for the harvest the farmer gave; months otherwise
    const day = /\d{1,2}\/\d{1,2}(?!\/\d{4})/;
    await page.clock.setFixedTime(new Date(2026, 11, 23, 9)); await home(page, url);
    for (const guess of [true, false]) {
      await page.evaluate((g) => localStorage.setItem('mre-farm', JSON.stringify({ sel: 'x', fields: [{ id: 'x', name: 'x', site: 'VNM.034.009', size: 1, seasons: ['R', 'R', 'R'], cur: 'rice3', now: { k: 'R', weeks: 6, choice: 'keep', at: Date.now(), ...(g ? { guess: true } : {}) } }] })), guess);
      await page.goto('about:blank'); await home(page, url);
      await toMore(page, 'fields'); const line = await page.locator('.fl-it[data-dvf]').innerText();
      assert(guess ? /thu ≈ tháng \d/.test(line) && !/ngày nữa/.test(line) : /\d+ ngày nữa gặt/.test(line), `fields line (guess ${guess}): ${line}`);
      await page.locator('[data-dvnav=season]').click(); await page.locator('.ss-st.st-now [data-dvm]').click(); await page.waitForSelector('#dvSheet .sd-note');
      const note = await page.locator('#dvSheet .sd-note').first().innerText();
      assert(/sạ ≈ tháng \d/.test(note) && (guess ? /thu ≈ tháng \d/.test(note) && !day.test(note) : day.test(note)), `month sheet (guess ${guess}): ${note}`);
    }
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
      await editForm(page); await page.fill('#fSize', bad); await page.locator('#fieldForm [type=submit]').click();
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
  } },
  { name: 'create-en', async run({ page, url }) {
    await home(page, url); await page.locator('#lEn').click(); await page.locator('.dv-welcome [data-dv=add]').click(); await picked(page);
    const t = await page.locator('#dvSheet').innerText();
    for (const w of ['What is in the field now?', 'Rice', 'Shrimp', 'Upland crop', 'Empty']) assert(t.includes(w), 'EN crop question lacks "' + w + '": ' + t);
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
    await page.setViewportSize({ width: 320, height: 640 }); await addField(page, url); await compare(page);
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
    await page.setViewportSize({ width: 390, height: 844 }); await addField(page, url); await page.reload(); await page.waitForSelector('body.dv-on');
    await toMore(page, 'settings'); await page.waitForSelector('#setPanel', { state: 'visible' });
    const x = await page.locator('#setClose').boundingBox(); assert(x && x.width >= 44 && !(await page.locator('#setClose').textContent()).trim(), 'Settings close is not the 44 px X');
    await page.locator('#setClose').click(); await page.waitForSelector('#setPanel', { state: 'hidden' });
    await toMore(page, 'settings'); await page.locator('#setPanel [data-open=sources]').click(); await page.waitForSelector('#sourceList .src-h');
    const g = await page.evaluate(() => ({ h: document.querySelectorAll('#sourceList .src-h').length, n: document.querySelectorAll('#sourceList li[id^=src-]').length }));
    assert(g.h === 3 && g.n === DATA_SOURCES(), 'sources: ' + JSON.stringify(g));
    await page.fill('#srcFind', 'zzzzqq'); assert(await page.locator('#sourceList .src-h:visible').count() === 0, 'a group heading stays with no source under it');
    await page.locator('#mClose').click();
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
    await addField(page, url);
    const before = (await farm())[0];
    await toMore(page, 'fields'); await page.locator('[data-dv=add]:visible').first().click();   // More > Fields: Thêm ruộng
    await picked(page); await tap(page);
    const fs = await farm();
    assert(fs.length === 2, 'expected 2 fields, got ' + fs.length);
    assert(JSON.stringify(fs[0]) === JSON.stringify(before), 'first field changed');
    assert(fs[1].name === 'Ruộng Trần Đề 2' && fs[1].site === 'tran_de', 'new field ' + JSON.stringify(fs[1].name));
  } },
  { name: 'salt-colours', async run({ page, url }) {   // no grey month on the salt map; the key explains the colours in both languages
    await page.clock.setFixedTime(new Date(2027, 0, 15, 9));
    await page.setViewportSize({ width: 320, height: 640 });
    await addField(page, url);
    const count = () => page.evaluate(async () => {   // the colour layer's pixels: the pale fresh, the grey, anything else
      const c = { fresh: 0, grey: 0, other: 0 }, im = document.querySelector('#picker .leaflet-sm-pane img');
      await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; const x = cv.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, cv.width, cv.height).data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 40) continue;
        const near = (a, e) => Math.abs(d[i] - a[0]) + Math.abs(d[i + 1] - a[1]) + Math.abs(d[i + 2] - a[2]) < e;
        if (near([176, 210, 238], 25)) c.fresh++; else if (near([120, 120, 120], 25) && d[i + 3] > 90 && d[i + 3] < 110) c.grey++; else c.other++;   // a "no reading" cell is alpha 100; blended edges are not
      }
      return c;
    });
    for (const nino of [false, true]) {
      await page.evaluate((n) => { DATA.outlook.elnino = n }, nino);
      await saltMap(page);
      for (let m = 0; m < 12; m++) {
        const c = await count();
        assert(c.fresh + c.other > 5000 && c.grey < 50, `${nino ? 'El Niño' : 'typical'} month ${m + 1}: ${JSON.stringify(c)}`);
        if (!nino && m === 8) assert(c.fresh > 1000 && c.other > 1000, 'September colours ' + JSON.stringify(c));
        if (!nino && m === 1) assert(c.other > 5000, 'February station colour ' + JSON.stringify(c));
        await page.locator('#picker [data-sm="1"]').click(); await page.waitForTimeout(150);
      }
      await page.locator('#picker .pk-x').click(); await page.waitForSelector('#picker', { state: 'detached' });
    }
    for (const [lang, word] of [['en', 'Pale blue: fresh by a rule'], ['vi', 'Xanh nhạt: ngọt theo quy tắc']]) {
      await page.evaluate((l) => Prefs.setLang(l), lang); await page.reload(); await page.waitForSelector('.t-page'); await saltMap(page);
      await page.locator('#picker .sm-key summary').click();
      assert((await page.locator('#picker .sm-key').innerText()).includes(word), lang + ' key: ' + await page.locator('#picker .sm-key').innerText());
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll on the salt map at 320 px');
    }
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
    await page.locator('[data-dvnav=dash]').click(); await page.waitForSelector('.s-word');
    assert((await page.locator('.t-page .s-word').innerText()).includes('Từng đo thấy mặn'), 'Water still says no salt data above a salty sample');
  } },
  { name: 'live-station', async run({ page, url }) {
    // Ken, 27 Dec 2026: a Cần Thơ station's highest reading of the day is the water now, said as a station's, with its link
    const J = { issued: null, areas: {}, stations: {}, province: [], samples: { 'VNM.015.020': { en: 'Mỹ Thanh River station', vi: 'trạm đo sông Mỹ Thanh', km: 4.8, from: '2026-12-26', to: '2026-12-27', ppt: 16.09, url: 'https://quantrac.cantho.gov.vn/', by: 'ct' } } };
    await page.route('**/data/salt_now.json', (r) => r.fulfill({ json: J }));
    await page.clock.setFixedTime(new Date(2026, 11, 27, 20)); await home(page, url + '#s=VNM.015.020');
    await page.locator('#dvSheet [data-dv=keepsite]').click(); await tap(page, 'R'); await page.locator('[data-dvnav=dash]').click();
    const card = page.locator('.t-page .s-bul'); await card.waitFor();
    const t = await card.innerText();
    assert(t.includes('16,1‰') && t.includes('Cao nhất đo được') && t.includes('Trạm đo tự động') && await card.locator('a[href="https://quantrac.cantho.gov.vn/"]').count(), t);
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
    assert(t.includes('Dưới 4‰') && t.includes('Tháng 1 có thể mặn tới khoảng'), 'usual card: ' + t);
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
    // 5 Jun 2026: inside the KTTV forecast period and the planting window. 15 days after the forecast period the forecast must be gone.
    await page.clock.setFixedTime(new Date(2026, 5, 5, 9));
    const has = (t, ws, what) => ws.forEach(w => assert(t.includes(w), what + ' lacks "' + w + '": ' + t));
    await home(page, url); await page.locator('#lEn').click();
    await addField(page, url);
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
  } },
  { name: 'nextcrop', async run({ page, url }) {
    await page.clock.setFixedTime(new Date(2027, 5, 10, 9));   // June: Trần Đề is salty into June, so the April rice moves to July, under 30 days away
    await addField(page, url);   // then forget the crop tapped: a tapped crop counts as this season's, already sown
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
    await home(page, url + '?s=1#a=' + AREAS[1]);   // a shared link still shows that place's water
    await page.waitForSelector('#dvSheet.on .s-salt');
    assert(!errs.length, 'page errors: ' + errs.join(' | '));
  } },
  // A shared link or printed QR (index.html#a=<area id>) opens the add-a-field map on that area; the shared plan text carries the link; the printed sheet has a QR.
  { name: 'share-link', async run({ page, url }) {
    await page.goto(url + '#a=ba_tri'); await page.waitForSelector('#dvSheet.on .s-salt', { timeout: 15000 });   // a QR from a printed plan shows that place's water
    assert(await page.locator('#dvSheet [data-dv=keepsite]').count() === 1, 'no way to save the commune from the link');
    await addField(page, url); await toMore(page, 'fields');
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
  // Anonymous counters: on until the farmer switches it off; nothing goes out from localhost; no row without a service.
  { name: 'counters', async run({ page, url }) {
    await home(page, url);
    await page.evaluate(() => { window.__hits = []; window.Image = function () { const o = {}; Object.defineProperty(o, 'src', { set: (v) => window.__hits.push(v) }); return o } });
    const gear = () => page.evaluate(() => document.querySelector('#gearBtn').click());   // the top bar is hidden on the phone layout; Settings opens from More
    const hits = () => page.evaluate(() => window.__hits);
    await gear();
    assert(await page.locator('#countBtn').getAttribute('aria-checked') === 'true', 'the counter is not on by default');
    await gear(); await page.evaluate(() => { Prefs.countUrl = ''; }); await gear();
    assert(await page.locator('#countBtn').count() === 0, 'counter row shown with no service set');
    await page.evaluate(() => { Prefs.countUrl = 'https://x.example'; Prefs.count('share') });
    assert((await hits()).length === 0, 'counted a localhost visit');
    await page.evaluate(() => { Prefs.local = false; Prefs.count('share') });
    assert((await hits()).join() === 'https://x.example/count?p=%2Fshare&e=true', 'wrong event: ' + await hits());
    await gear(); await gear();
    await page.locator('#countBtn').click(); await page.evaluate(() => Prefs.count('share'));
    assert(await page.locator('#countBtn').getAttribute('aria-checked') === 'false' && (await hits()).length === 1, 'counted after switching off');
    await page.locator('#countBtn').click(); await page.evaluate(() => Prefs.count('share'));
    assert((await hits()).length === 2, 'not counted after switching back on');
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
    await saltMap(page);
    for (const b of await page.locator('#picker .sm-mon > *').all()) { const r = await b.boundingBox(); assert(r.x >= 0 && r.x + r.width <= 361, 'the month stepper runs off the screen'); }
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
  } },
  { name: 'narrow', async run({ page, url }) {   // audit 24 Dec 22: a 320 px phone clips and covers nothing
    await page.setViewportSize({ width: 320, height: 640 });
    await addField(page, url);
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
  { name: 'landscape', async run({ page, url }) {   // audit 24 Dec 23: a phone on its side still shows the map
    await page.setViewportSize({ width: 740, height: 360 });
    await addField(page, url); await saltMap(page);
    for (const size of [{ width: 740, height: 360 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size); await page.waitForTimeout(600);
      const h = await page.locator('#picker .pk-map').evaluate((e) => e.clientHeight);
      assert(h >= 120, `${size.width}x${size.height}: the map has only ${h}px`);
    }
  } },
  { name: 'map-phone', async run({ page, url }) {   // audit 24 Dec 33: the month bar leaves the salt map the room
    await page.setViewportSize({ width: 320, height: 640 });
    await addField(page, url); await saltMap(page);
    const bar = await page.locator('#picker .sm-bar').boundingBox(), map = await page.locator('#picker .pk-map').boundingBox();
    assert(bar.height <= 120 && map.height >= 320, `the month bar is ${bar.height}px, the map ${map.height}px of 640`);
    assert.match(await page.locator('#picker .sm-mon b').innerText(), /Tháng \d+/);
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
    await addField(page, url); await page.goto(url + '?t=1'); await page.waitForSelector('body.dv-on .t-page');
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
    await home(page, url); await page.locator('.dv-welcome [data-dv=add]').click(); await page.waitForSelector('#picker[open] input');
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
    assert(!jobs.includes('Nước đang mặn') && /Tháng này thường mặn|Tháng nước mặn/.test(jobs), 'the usual figure is told as today\'s water: ' + jobs);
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
    await saltMap(page); await page.waitForTimeout(1500);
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
    assert(page.url().endsWith('~rice3~salt_tolerant~rice_shrimp'), 'the address kept the old choice: ' + page.url());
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
    // Cần Thơ's stations report every day, so checks see the saved readings without them; 'live-station' mocks its own
    await ctx.route('**/data/salt_now.json', (r) => {
      const J = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'data', 'salt_now.json'), 'utf8'));
      for (const [i, s] of Object.entries(J.samples)) if (s.by === 'ct') delete J.samples[i];
      return r.fulfill({ json: J });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
    try { await c.run({ page, url, errs }); if (errs.length) throw new Error('page errors: ' + errs.join(' | ')); console.log('ok ' + c.name); }
    catch (e) { bad++; console.log(`FAIL ${c.name}: ${e.message.split('\n').slice(0, 4).join(' | ')}`); }
    await ctx.close();
  }
  await b.close(); server.close(); process.exit(bad ? 1 : 0);
});
