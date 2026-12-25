// СИГНАЛЫ — ЦУ-2: экраны телефонов на пульте (src/player/screen.js) — настоящий центр (Java), восемь телефонов игроков, телефон
// мастера и ноутбук (dist/desk) в Chromium одновременно; у каждого — свой посредник (bad-net.mjs), он же считает байты.
// Проверяет: пока пульт не смотрит — ни одной просьбы; восемь маленьких окон — у каждого свой экран, текст стоит на своём месте;
// щелчок — крупное, «Кому» — этот игрок; крупное чаще маленьких; экран не изменился — «то же» вместо копии; набранный пароль — точками;
// камера — подписью, без картинки, и сама не включается; картинка пакета — своим файлом; копию получает только мастер (другой игрок
// просит — центр не передаёт, телефон не отвечает, чужих копий ни у кого нет); нажатия на копию на телефон не уходят; экран погашен,
// нет связи, не входил — сказано; связь слабая — копии реже и пропускаются, сообщение игры проходит; ноутбук свернули, вернулись в
// «Обзор», закрыли пульт на телефоне — просьбы прекращаются; то же — на телефоне мастера; замер трафика и нагрузки на центр.
// node tests/scr-e2e.mjs <playwright> <папка для снимков> [--measure]   (--measure — подробный замер: по 40 с вместо 8 и худший случай — все листают разом)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { badNet } from './bad-net.mjs';
import { g, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const LONG = process.argv.includes('--measure');
const tmp = '/tmp/sg-scr';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 10000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };

const para = 'Дежурный проверил давление в трубопроводе, записал показания и вернулся на пост. Отклонений нет, следующая проверка — через два часа. ';
const game = JSON.parse(JSON.stringify(g));
game.blocks = game.blocks.filter((b) => !b.story);
game.blocks.push({ id: 'bLong', title: 'Журнал дежурства', start: true, items: [{ type: 'text', text: '**Смена 1.** ' + Array.from({ length: 30 }, () => para).join('\n\n') }] });
game.blocks.push({ id: 'bPic', title: 'Схема шлюза', start: true, items: [{ type: 'image', file: 'ev.png', caption: 'Вид сверху' }, { type: 'text', text: 'Проход — слева.' }] });
const pack = await makePack(game);

buildJava();
const file = tmp + '/center.json';
if (existsSync(file)) rmSync(file);
const PORT = 18881;
const center = await startCenter(PORT, file);
const web = spawn('python3', ['-m', 'http.server', '8778', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errors = [];
function watch(p, name) {
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate|favicon|404/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
}
const clear = (p) => p.evaluate(() => { const P = window.sgPlayer.P; for (let i = 0; i < 12 && P.stack.length && P.stack[P.stack.length - 1].id === 'dlg'; i++) P.closeTop(); });
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 830 }, hasTouch: true, permissions: ['camera', 'microphone'] });
  // кто звал камеру — считаем; что пришло по сети — тоже
  await ctx.addInitScript(() => {
    window.__cam = 0; window.__scr = [];
    const md = navigator.mediaDevices; if (md) { const f = md.getUserMedia.bind(md); md.getUserMedia = (c) => { window.__cam++; return f(c); }; }
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__hid });
  });
  const p = await ctx.newPage();
  watch(p, name);
  await p.goto('http://127.0.0.1:8778/www/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  await p.evaluate(() => window.SGNet.on('scr', (o) => window.__scr.push(o)));
  return p;
}
const ph = {}, via = {}, IDS = [['aA', '111111'], ['aB', '222222'], ['aC', '333333'], ['aD', '444444'], ['aE', '666666'], ['aF', '777777'], ['aG', '888888'], ['aT', '555555']];
for (const [id, c] of IDS) {
  const p = ph[id] = await phone(id), v = via[id] = await badNet(PORT);
  await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), 'SGNET:ws://127.0.0.1:' + v.port);
  if (id === 'aG') continue;   // войдёт позже: «НЕ ВХОДИЛ»
  await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), c);
  await waitFor(() => p.evaluate(() => window.SGNet.up && !!window.sgPlayer.P.acc()));
  await clear(p);
}
const pM = await phone('мастер'), vM = await badNet(PORT);
await pM.evaluate((x) => window.sgPlayer.enter(x, 'pad'), 'SGNET:ws://127.0.0.1:' + vM.port);
await pM.evaluate(() => { const P = window.sgPlayer.P; P.state.masterDev = true; P.save(); P.helloNet(); });
await waitFor(() => pM.evaluate(() => window.SGNet.up && window.SGNet.peers.length >= 8));
await clear(pM);

/* у каждого — свой экран */
await ph.aA.evaluate(() => { const P = window.sgPlayer.P; P.openBlock(window.SG.byId(P.game.blocks, 'bLong')); });
await ph.aB.evaluate(() => { const P = window.sgPlayer.P; P.openBlock(window.SG.byId(P.game.blocks, 'bPic')); });
await pM.evaluate(() => { for (let i = 0; i < 30; i++) window.SGNet.msg(['all'], 'chat', { text: 'Сообщение номер ' + i + ': всем постам доложить обстановку.' }); });
await ph.aC.evaluate(() => window.sgPlayer.P.setTab('chat'));
await ph.aD.evaluate(() => window.sgPlayer.P.setTab('code'));
await ph.aF.evaluate(() => window.sgPlayer.P.setTab('notes'));
await ph.aT.evaluate(() => window.sgPlayer.P.setTab('photo'));

const vD = await badNet(PORT);
const dctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await dctx.addInitScript(() => { window.sgDesk = { version: 'проба', find: () => Promise.resolve(null), seen: (f) => { window.__seen = f; } }; });
const pD = await dctx.newPage();
watch(pD, 'ноутбук');
await pD.goto('http://127.0.0.1:8778/desk/');
await pD.locator('#scr-boot.on').waitFor();
await pD.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
await pD.locator('#dk-login').waitFor();
await pD.fill('#dk-addr', '127.0.0.1:' + vD.port);
await pD.fill('#dk-code', '98765432'); await pD.click('#dk-in');
ok(await waitFor(() => pD.evaluate(() => window.SGNet.up && window.SGNet.scr)), 'ноутбук в сети, центр копии экранов передаёт');
const w = (p = pD) => p.evaluate(() => window.sgPlayer.P.scrWatch());
const win = (id) => '#dk-scr .sw[data-scr=' + id + ']';
const txt = (sel, p = pD) => p.evaluate((x) => { const e = document.querySelector(x); return e ? e.textContent : ''; }, sel);
const jiff = () => { const f = readFileSync('/proc/' + center.pid + '/stat', 'utf8').split(') ')[1].split(' '); return (+f[11] + +f[12]) * 10; };   // мс процессора центра
const sum = () => Object.values(via).reduce((n, v) => ({ up: n.up + v.up, down: n.down + v.down }), { up: 0, down: 0 });

console.log('Пульт не смотрит');
await sleep(2500);
ok((await w()).asks === 0 && await ph.aA.evaluate(() => window.sgPlayer.P.scrStat().sent) === 0, 'на «Обзоре» — ни одной просьбы, телефоны ничего не шлют');
const span = LONG ? 40000 : 8000;
async function meter(name) {
  await sleep(1500);
  const a = sum(), c0 = jiff(), d0 = vD.down, t0 = Date.now();
  await sleep(span);
  const s = (Date.now() - t0) / 1000, b = sum(), r = { name, phones: (b.up - a.up) / s / 1024, ask: (b.down - a.down) / s / 1024, desk: (vD.down - d0) / s / 1024, cpu: (jiff() - c0) / s / 10 };
  console.log(`  · ${name}: телефоны → центр ${r.phones.toFixed(1)} КБ/с, центр → телефоны ${r.ask.toFixed(1)}, центр → ноутбук ${r.desk.toFixed(1)} КБ/с; центр занят ${r.cpu.toFixed(2)} % одного ядра`);
  return r;
}
const m0 = await meter('экраны закрыты');

console.log('Восемь окон');
await pD.locator('#dk-mode button', { hasText: 'Экраны' }).click();
ok(await pD.locator('#dk-scr .sw').count() === 8 && !(await pD.locator('#dk-cards').isVisible()) && await pD.locator('#dk-feed').isVisible(), 'восемь окон вместо карточек, лента — рядом');
ok(await waitFor(async () => { const x = (await w()).w; return ['aA', 'aB', 'aC', 'aD', 'aE', 'aF', 'aT'].every((k) => x[k] && x[k].f && x[k].st === 'ok'); }), 'копии пришли со всех семи телефонов');
ok(/Журнал дежурства/.test(await txt(win('aA'))) && /проверил давление/.test(await txt(win('aA'))) && /Схема шлюза/.test(await txt(win('aB'))) && /Сообщение номер 29/.test(await txt(win('aC'))) && !/Журнал дежурства/.test(await txt(win('aB') + ' .sw-st')), 'у каждого — его экран: файл, схема, переписка');
ok(/НЕ ВХОДИЛ/.test(await txt(win('aG') + ' .sw-m')), 'кто не вошёл — сказано');
const same = await ph.aA.evaluate(() => { const n = document.querySelector('#view-body h2'), r = n.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(n); const q = g.getClientRects()[0]; return { x: q.left, y: q.top, w: q.width, W: innerWidth, H: innerHeight }; });
const drawn = await pD.evaluate((sel) => { const s = document.querySelector(sel + ' .sw-st'), R = s.getBoundingClientRect(), k = R.width / s.offsetWidth, e = [...s.querySelectorAll('.hk-t')].find((x) => /журнал дежурства/i.test(x.textContent)), r = e.getBoundingClientRect(); return { x: (r.left - R.left) / k, y: (r.top - R.top) / k, w: r.width / k, W: s.offsetWidth, H: s.offsetHeight, in: R.bottom <= document.querySelector(sel).getBoundingClientRect().bottom + 1 }; }, win('aA'));
ok(Math.abs(same.x - drawn.x) < 4 && Math.abs(same.y - drawn.y) < 4 && Math.abs(same.w - drawn.w) < 6 && drawn.W === same.W && drawn.H === same.H && drawn.in, 'заголовок стоит там же, где на телефоне; экран виден целиком');
ok(await pD.evaluate((sel) => { const i = document.querySelector(sel + ' img.hk-b'); return !!i && i.naturalWidth === 320 && /^blob:/.test(i.src); }, win('aB')), 'картинка пакета — из пакета ноутбука, по сети не шла');
ok(await pD.evaluate((x) => document.querySelectorAll(x + ' svg path[d]').length, win('aD')) >= 5, 'значки меню — рисунком, а не серым квадратом');
ok(await pD.evaluate(() => document.querySelectorAll('#dk-scr .hk-t').length) > 60 && !/Открыть|undefined|NaN/.test(await txt('#dk-scr .sw-m')), 'окна нарисованы');
const camOff = await ph.aT.evaluate(() => window.__cam);
ok(camOff === 0 || /КАМЕРА/.test(await txt(win('aT'))), 'раздел снимка: камеру пульт не включал');
await sleep(300);
await pD.screenshot({ path: shots + '/scr-1920-grid.png' });
const m1 = await meter('восемь окон');
// ничего не меняется — «то же»
const q0 = await pD.evaluate(() => { window.__f = 0; window.__s = 0; window.SGNet.on('scr', (o) => { if (o.f) window.__f++; if (o.same) window.__s++; }); return 1; });
await sleep(5000);
const fs = await pD.evaluate(() => [window.__f, window.__s]);
ok(q0 && fs[1] >= 5 && fs[0] <= 5, 'экран не изменился — телефон отвечает «то же», а не копией (копий ' + fs[0] + ', «то же» ' + fs[1] + ')');

console.log('Крупное окно');
await pD.locator(win('aA')).click();
ok(await waitFor(async () => (await pD.locator('#dk-big .sw-big').count()) === 1 && /проверил давление/.test(await txt('#dk-big'))) && await txt('#dk-who') !== '' && await pD.evaluate(() => [...document.querySelectorAll('#dk-who .dk-p')].map((b) => b.textContent).join()) === 'Инженер Тест ✕,ВСЕМ', 'щелчок — крупное окно, «Кому» — этот игрок');
await ph.aA.evaluate(() => { document.querySelector('#view-body').scrollTop = 0; const s = document.querySelector('#view-body'); (s.scrollHeight > s.clientHeight ? s : s.parentNode).scrollTop = 900; });
const topLine = () => ph.aA.evaluate(() => { const f = window.sgPlayer.P.snap({ master: 1 }); return f.items.filter((i) => i[0] === 't').map((i) => i[2] + ':' + i[5]).slice(3, 8).join('|'); });
ok(await waitFor(async () => { const a = await topLine(); return a === await pD.evaluate(() => [...document.querySelectorAll('#dk-big .hk-t')].map((e) => parseFloat(e.style.top) + ':' + e.textContent).slice(3, 8).join('|')); }, 4000), 'игрок листает файл — крупное окно листается за ним');
const a0 = (await w()).asks; let bigAt = [];
await pD.evaluate(() => { window.__big = 0; window.__small = 0; const d = window.SGNet.peers.find((p) => p.acc === 'aA').dev; window.SGNet.on('scr', (o) => { if (o.dev === d) window.__big++; else window.__small++; }); });
await sleep(8000);
const [nb, ns] = await pD.evaluate(() => [window.__big, window.__small]);
ok(nb >= 5 && nb <= 9 && ns >= 8 && ns <= 16, 'за 8 с: крупное — ' + nb + ' раз, шесть маленьких вместе — ' + ns);
ok(await pD.evaluate(() => { const s = document.querySelector('#dk-big .sw-st').getBoundingClientRect(); return [...document.querySelectorAll('#dk-big .hk-t')].every((e) => { const r = e.getBoundingClientRect(); return r.width <= s.width + 2 && r.height < 80; }); }), 'строки в крупном окне — своего размера');
await pD.screenshot({ path: shots + '/scr-1920-big.png' });
const m2 = await meter('восемь окон и крупное, игрок ничего не делает');
const mover = setInterval(() => { ph.aA.evaluate(() => { const s = document.querySelector('#view-body'), e = s.scrollHeight > s.clientHeight ? s : s.parentNode; e.scrollTop = (e.scrollTop + 120) % 2500; }).catch(() => {}); }, 500);
const m3 = await meter('крупное, игрок всё время листает');
clearInterval(mover);
if (LONG) {   // худший случай: у всех всё время новый экран
  await ph.aG.evaluate((x) => window.sgPlayer.enter(x, 'pad'), '888888'); await sleep(1500); await clear(ph.aG);
  let k = 0; const tabs = ['data', 'chat', 'code', 'notes', 'menu'];
  await ph.aB.evaluate(() => window.sgPlayer.P.closeTop());
  const all = setInterval(() => { k++; Object.entries(ph).forEach(([id, p]) => { if (id !== 'aA') p.evaluate((t) => window.sgPlayer.P.setTab(t), tabs[k % 5]).catch(() => {}); else p.evaluate(() => { const s = document.querySelector('#view-body'), e = s.scrollHeight > s.clientHeight ? s : s.parentNode; e.scrollTop = (e.scrollTop + 120) % 2500; }).catch(() => {}); }); }, 700);
  await meter('худший случай: восемь телефонов, у всех экран меняется всё время, один — крупно');
  clearInterval(all);
}

// только просмотр
const before = await ph.aD.evaluate(() => document.body.innerText.length + ':' + window.sgPlayer.P.tab);
await pD.locator(win('aD')).click(); await sleep(500);
await waitFor(async () => (await pD.locator('#dk-big .hk-t').count()) > 3);
const bx = await pD.locator('#dk-big .sw-b').boundingBox();
for (const [x, y] of [[0.3, 0.5], [0.5, 0.7], [0.5, 0.97]]) await pD.mouse.click(bx.x + bx.width * x, bx.y + bx.height * y);
await pD.keyboard.type('123'); await sleep(600);
ok(await ph.aD.evaluate(() => document.body.innerText.length + ':' + window.sgPlayer.P.tab) === before, 'щелчки и набор по копии на телефон не уходят — только просмотр');

console.log('Что не показывается');
await ph.aE.evaluate(() => { const i = document.createElement('input'); i.type = 'password'; i.id = 'tpw'; i.value = 'СЕКРЕТ'; i.style.cssText = 'position:fixed;left:20px;top:200px;width:200px;z-index:99'; document.body.appendChild(i); });
const pw = await ph.aE.evaluate(() => JSON.stringify(window.sgPlayer.P.snap({ master: 1 }).items) + JSON.stringify(window.sgPlayer.P.snap().items));
ok(!/СЕКРЕТ/.test(pw) && /••••••/.test(pw), 'набранный пароль — точками (и у взломщика тоже)');
await ph.aE.evaluate(() => document.getElementById('tpw').remove());
ok(await ph.aE.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:20px;top:300px;width:200px;height:30px;z-index:99;background:linear-gradient(#ff0000, #ff0000)'; document.body.appendChild(d); const P = window.sgPlayer.P, t = P.snapHtml(P.snap({ master: 1 })); d.remove(); return /background:linear-gradient\(rgb\(255, 0, 0\)/.test(t); }), 'цвет переходом (провод в мини-игре) — виден');
await ph.aT.evaluate(() => { const v = document.createElement('video'); v.id = 'tvid'; v.muted = true; v.style.cssText = 'position:fixed;left:0;top:100px;width:300px;height:300px;z-index:99'; document.body.appendChild(v); return navigator.mediaDevices.getUserMedia({ video: true }).then((s) => { v.srcObject = s; return v.play(); }); });
const camSnap = await ph.aT.evaluate(() => JSON.stringify(window.sgPlayer.P.snap({ master: 1 })));
ok(/КАМЕРА/.test(camSnap) && camSnap.length < 30000 && !/data:image/.test(camSnap), 'камера игрока — подписью «КАМЕРА», без картинки');
await ph.aT.evaluate(() => { const v = document.getElementById('tvid'); v.srcObject.getTracks().forEach((t) => t.stop()); v.remove(); });

console.log('Копию получает только мастер');
await ph.aB.evaluate(() => { window.__scr = []; });
const devs = await pM.evaluate(() => { const o = {}; window.SGNet.peers.forEach((p) => { if (p.acc) o[p.acc] = p.dev; }); return o; });
const sentC = await ph.aC.evaluate(() => window.sgPlayer.P.scrStat().sent);
await ph.aB.evaluate((d) => { window.SGNet.send({ t: 'scr', to: d, id: 77, have: '' }); window.SGNet.send({ t: 'scr', to: d, ask: 78, by: window.sgPlayer.P.state.dev, at: window.SGNet.now() }); }, devs.aC);
await sleep(1200);
ok(!(await ph.aB.evaluate((d) => window.__scr.some((o) => o.f || o.dev === d), devs.aC)) && await ph.aC.evaluate(() => window.__scr.every((o) => o.ask !== 77 && o.ask !== 78)), 'игрок просит чужой экран — центр не передаёт');
ok((await Promise.all(Object.values(ph).map((p) => p.evaluate(() => window.__scr.some((o) => o.f || o.dev))))).every((x) => !x), 'ни на один телефон игрока чужая копия не пришла');
ok(await pM.evaluate(() => window.__scr.length) === 0, 'второй пульт не смотрит — ему копии не идут');
ok(sentC >= 0 && !Object.keys(await pM.evaluate(() => window.SGNet.state)).some((k) => /scr/.test(k)) && !/"scr"/.test(readFileSync(file, 'utf8')), 'в состоянии и в файле центра копий нет');

console.log('Погашен, пропал, слабая связь');
await ph.aC.evaluate(() => { window.__hid = true; });
ok(await waitFor(async () => /ПОГАШЕН/.test(await txt(win('aC') + ' .sw-m'))) && await pD.locator(win('aC') + '.old').count() === 1, 'экран погашен — сказано, последняя копия — бледно');
await ph.aC.evaluate(() => { window.__hid = false; });
ok(await waitFor(async () => (await txt(win('aC') + ' .sw-m')) === ''), 'включил — снова виден');
via.aF.cut();
ok(await waitFor(async () => /НЕТ СВЯЗИ/.test(await txt(win('aF') + ' .sw-m'))), 'телефон без связи — сказано');
via.aF.heal();
ok(await waitFor(async () => (await txt(win('aF') + ' .sw-m')) === '', 15000), 'вернулся — копия снова идёт');
// слабая связь: 3 КБ/с у телефона с крупным окном
await pD.locator(win('aA')).click(); await sleep(1500);
const sA = await ph.aA.evaluate(() => window.sgPlayer.P.scrStat().sent);
via.aA.slow(3000);
const mv = setInterval(() => { ph.aA.evaluate(() => { const s = document.querySelector('#view-body'), e = s.scrollHeight > s.clientHeight ? s : s.parentNode; e.scrollTop = (e.scrollTop + 200) % 2500; }).catch(() => {}); }, 400);
await sleep(9000);
const sB = await ph.aA.evaluate(() => window.sgPlayer.P.scrStat().sent);
const t0 = Date.now();
await ph.aA.evaluate(() => window.SGNet.msg(['acc:aB'], 'chat', { text: 'Проверка связи по слабому каналу' }));
const came = await waitFor(() => ph.aB.evaluate(() => { const s = window.sgPlayer.state(); return (s.byAccount[s.account].chat || []).some((m) => /по слабому каналу/.test(m.text || (m.body || {}).text)); }), 12000), dt = Date.now() - t0;
clearInterval(mv); via.aA.slow(0);
ok(sB - sA <= 4, 'слабая связь — копий меньше: за 9 с ' + (sB - sA) + ' вместо девяти');
ok(came && dt < 8000, 'и сообщение игры проходит (' + (dt / 1000).toFixed(1) + ' с)');

console.log('Пульт перестал смотреть');
const still = async (what) => { await sleep(600); const x = (await w()).asks; await sleep(5000); ok((await w()).asks === x, what); };
await pD.evaluate(() => window.__seen(false)); await still('программу свернули — просьб нет');
await pD.evaluate(() => window.__seen(true));
ok(await waitFor(async () => { const x = (await w()).asks; await sleep(1500); return (await w()).asks > x; }), 'развернули — снова идут');
await pD.keyboard.press('Escape');
ok(await pD.locator('#dk-big .sw').count() === 0 && await txt('#dk-who') === 'Кому:всемщелчок по карточке — только этому игроку', 'Esc — крупное закрыто, «Кому» — снова всем');
await pD.locator('#dk-mode button', { hasText: 'Обзор' }).click();
ok(await pD.locator('#dk-cards').isVisible() && await pD.locator('.ovc').count() === 8, '«Обзор» — карточки на месте');
await still('на «Обзоре» просьб нет');
await pD.locator('.ovc[data-acc=aB] .ov-sc').click();
ok(await waitFor(async () => /Схема шлюза/.test(await txt('#dk-big'))), 'строка «на экране: …» на карточке — сразу его экран крупно');

console.log('Телефон мастера');
await pD.locator('#dk-mode button', { hasText: 'Обзор' }).click();
await clear(pM);
await pM.evaluate(() => { window.sgPlayer.P.console(); window.sgPlayer.P.consoleGo('over'); });
await pM.locator('.ov-mode button', { hasText: 'Экраны' }).click();
ok(await waitFor(async () => { const x = (await w(pM)).w; return Object.values(x).filter((v) => v.f).length === 7; }) && await pM.locator('.sw-grid .sw').count() === 8, 'ОБЗОР → «Экраны телефонов»: те же восемь окон');
await sleep(400); await pM.screenshot({ path: shots + '/scr-phone-grid.png' });
await pM.locator('.sw-grid .sw[data-scr=aB]').click();
ok(await waitFor(async () => /Схема шлюза/.test(await txt('#scrlay', pM))) && (await w(pM)).big === 'aB', 'щелчок — крупно, на весь экран');
await sleep(1200);
const g0 = await pM.evaluate(() => { const W = window.sgPlayer.P.scrWatch().w; return Object.keys(W).filter((k) => k !== 'aB').map((k) => W[k].askAt); });
await sleep(4500);
ok(JSON.stringify(g0) === JSON.stringify(await pM.evaluate(() => { const W = window.sgPlayer.P.scrWatch().w; return Object.keys(W).filter((k) => k !== 'aB').map((k) => W[k].askAt); })), 'закрытые им маленькие окна не обновляются');
await pM.screenshot({ path: shots + '/scr-phone-big.png' });
await pM.evaluate(() => window.sgPlayer.P.closeTop());
ok(!(await w(pM)).big && await pM.locator('.sw-grid .sw').count() === 8, '«назад» — снова восемь');
await pM.evaluate(() => { while (window.sgPlayer.P.stack.length) window.sgPlayer.P.closeTop(); });
await sleep(400); const n0 = (await w(pM)).asks; await sleep(5000);
ok((await w(pM)).asks === n0, 'пульт закрыли — просьб нет');
await pM.evaluate(() => { window.sgPlayer.P.console(); window.sgPlayer.P.consoleGo('phones'); }); await sleep(600);
ok((await w(pM)).asks === n0, 'другая вкладка пульта — просьб нет');

console.log('Экран 1366×768');
await pD.setViewportSize({ width: 1366, height: 768 });
await pD.locator('#dk-mode button', { hasText: 'Экраны' }).click();
await waitFor(async () => Object.values((await w()).w).filter((v) => v.f && v.st === 'ok').length >= 7);
await sleep(1500);
const fits = () => pD.evaluate(() => {
  const bad = [], d = document.documentElement, r = (e) => e.getBoundingClientRect();
  if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) bad.push('страница');
  document.querySelectorAll('.sw').forEach((s) => { const a = r(s), b = r(s.querySelector('.sw-st')), k = b.width / s.querySelector('.sw-st').offsetWidth; if (a.bottom > innerHeight + 1 || a.right > innerWidth + 1) bad.push('окно ' + s.dataset.scr); if (s.querySelector('.hk-t') && (b.bottom > a.bottom + 1 || b.right > a.right + 1 || b.left < a.left - 1 || k < 0.2)) bad.push('экран ' + s.dataset.scr); });
  const n = r(document.querySelector('.dk-net')), o = r(document.getElementById('dk-on')), m = r(document.getElementById('dk-mode')); if (o.right > n.left + 1 || m.right > n.left) bad.push('шапка');
  return bad.join(', ');
});
for (const [x, y] of [[1366, 768], [1280, 720], [1920, 1080]]) {
  await pD.setViewportSize({ width: x, height: y }); await sleep(300);
  await pD.keyboard.press('Escape'); await sleep(200); const b1 = await fits();
  if (x === 1366) await pD.screenshot({ path: shots + '/scr-1366-grid.png' });
  await pD.locator(win('aA')).click(); await sleep(1500); const b2 = await fits();
  ok(!b1 && !b2, x + '×' + y + ' — всё помещается' + (b1 || b2 ? ': ' + b1 + ' / ' + b2 : ''));
  if (x === 1366) await pD.screenshot({ path: shots + '/scr-1366-big.png' });
}

console.log('Нагрузка');
const cost = await Promise.all(Object.entries(ph).map(async ([id, p]) => { const s = await p.evaluate(() => window.sgPlayer.P.scrStat()); return { id, ms: s.cost, size: s.size }; }));
console.log('  · одна копия: ' + cost.filter((c) => c.size).map((c) => c.id + ' ' + (c.size / 1024).toFixed(1) + ' КБ, ' + c.ms.toFixed(1) + ' мс').join('; '));
ok(cost.every((c) => c.size < 40000), 'копия экрана — меньше 40 КБ');
ok(m1.phones - m0.phones < 40 && m3.phones - m0.phones < 80, 'трафик: восемь окон — меньше 40 КБ/с со всех телефонов, с крупным и листанием — меньше 80');
ok(m3.cpu - m0.cpu < 10, 'центр: меньше 10 % одного ядра (здесь — ' + (m3.cpu - m0.cpu).toFixed(1) + ' %)');
ok(!errors.length, 'ошибок на страницах нет' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

await browser.close();
Object.values(via).concat([vM, vD]).forEach((v) => v.close());
web.kill(); center.kill();
console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
