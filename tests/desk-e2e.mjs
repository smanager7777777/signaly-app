// СИГНАЛЫ — ЦУ-1: центр управления мастера на ноутбуке (dist/desk/index.html) — настоящий центр (Java), телефоны игроков, пульт в
// телефоне мастера и ноутбук в Chromium одновременно.
// Проверяет: вход мастерским кодом (неверный — нет); центр находится сам (window.sgDesk.find — в программе это desk/finder.js; здесь
// же — finder.js отдельно, с настоящим центром); восемь карточек: связь, заряд, задание и сколько длится, непрочитанное, что на экране,
// сбой, доза, авторежим; внимание — нет связи, садится заряд, без дела, ждёт назначения, написал мастеру; вкладки пульта — все, что на
// телефоне; действия — всем и выбранному игроку (сообщение, сбой, задание, переменная, авария, глава); два пульта — одно и то же
// почти разом выполняется один раз, на обоих видно, кто сделал; окно «ВКЛЮЧИТЬ АВТОРЕЖИМ?» закрывается ответом на другом пульте;
// обрыв — действие с ноутбука отменяется, игра идёт дальше, связь и лента возвращаются; ноутбук закрыт и открыт снова; центр
// переехал на другой адрес; другой пакет на ноутбуке — предупреждение, правила центра не перебиты; уведомления игроков, сирена,
// камера и микрофон на ноутбуке не включаются. Снимки — desk-*.png (1920×1080 и 1366×768): ничего не обрезано и не наезжает.
// node tests/desk-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { g, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const finder = require('../desk/finder.js');
const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-desk';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 8000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };

const game = JSON.parse(JSON.stringify(g));
const tk = (o) => Object.assign({ chapter: 1, who: [], mode: 'one', view: 'open', after: [], open: '', openEvent: '', openMin: 0, doneEvent: '', actions: [], text: '', reward: '', note: '' }, o);
game.blocks = game.blocks.filter((b) => !b.story);
game.blocks.push({ id: 'fD', title: 'Сводка для связиста', section: 'Документы', story: true, start: true, who: ['aD'], readSec: 600, items: [{ type: 'text', text: 'Проба.' }] });
game.tasks = [
  tk({ id: 't1', title: 'Осмотр шлюза и насосной станции с длинным названием', who: ['aA'] }),
  tk({ id: 't2', title: 'Проверка давления', who: ['aA'], opt: true }),
  tk({ id: 't3', title: 'Общий ремонт', who: ['aA', 'aB'], open: 'manual' }),
  tk({ id: 't4', title: 'Беседа', who: ['aC'], after: ['t1'] }),
];
game.taskBoss = 'aC';
game.influence = { idle: 0.05, hold: 1, wait: 5, rest: 0 };
game.chapters[0].limit = 240;
game.accounts.find((a) => a.id === 'aE').name = 'Штурман Константинопольская';   // длинное имя: кнопки «ДНЯ» не должны выйти за рамку
const pack = await makePack(game);
const pack2 = await makePack(Object.assign(JSON.parse(JSON.stringify(game)), { version: 9, rules: [] }));

buildJava();
const file = tmp + '/center.json';
if (existsSync(file)) rmSync(file);
const PORT = 18861, PORT2 = 18862;
let center = await startCenter(PORT, file);
const web = spawn('python3', ['-m', 'http.server', '8776', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist'), stdio: 'ignore' });
await sleep(700);

console.log('Поиск центра (desk/finder.js)');
ok(await finder.find([], { port: PORT, ips: [] }) === 'ws://127.0.0.1:' + PORT, 'центр найден без адреса — по ответу SIGNALY CENTER');
ok(await finder.find(['ws://127.0.0.1:' + PORT], { port: PORT, ips: [] }) === null, 'центр, который уступил другому, не предлагается');
ok(await finder.find([], { port: 8776, ips: [] }) === null, 'чужой сервис на том же порту — не центр');
const cd = finder.candidates(['192.168.43.77', '10.0.5.9']);
ok(cd.first[0] === '192.168.43.1' && cd.first.includes('10.0.5.1') && cd.rest.length > 500 && cd.rest.includes('10.0.5.200'), 'порядок: сначала шлюзы, потом все адреса каждой сети');

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errors = [];
function watch(p, name) {
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate|favicon|404/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
}
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 380, height: 760 }, hasTouch: true });
  const p = await ctx.newPage();
  watch(p, name);
  await p.goto('http://127.0.0.1:8776/www/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const ent = (p, c) => p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), c);
const clear = (p) => p.evaluate(() => { const P = window.sgPlayer.P; for (let i = 0; i < 12 && P.stack.length && P.stack[P.stack.length - 1].id === 'dlg'; i++) P.closeTop(); });
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const ph = {};
for (const [id, c] of [['aA', '111111'], ['aB', '222222'], ['aC', '333333'], ['aD', '444444']]) {
  const p = ph[id] = await phone(id);
  await ent(p, NET); await ent(p, c);
  await waitFor(() => p.evaluate(() => window.SGNet.up && !!window.sgPlayer.P.acc()));
  await clear(p);
}
const pM = await phone('мастер');
await ent(pM, NET);
await pM.evaluate(() => { const P = window.sgPlayer.P; P.state.masterDev = true; P.save(); P.helloNet(); });
await waitFor(() => pM.evaluate(() => window.SGNet.up && window.SGNet.peers.length >= 5));
await clear(pM);
await pM.evaluate(() => window.sgPlayer.P.console());

/* ноутбук: window.sgDesk — как в программе; кто звал камеру и микрофон — считаем */
const dctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await dctx.addInitScript(() => {
  window.__finds = 0; window.__media = 0;
  window.sgDesk = { version: 'проба', find: () => { window.__finds++; return Promise.resolve(localStorage.getItem('sg-find') || null); } };
  const md = navigator.mediaDevices; if (md) md.getUserMedia = () => { window.__media++; return Promise.reject(new Error('нет')); };
});
async function desk(first) {
  const p = await dctx.newPage();
  watch(p, 'ноутбук');
  await p.goto('http://127.0.0.1:8776/desk/');
  if (first) { await p.locator('#scr-boot.on').waitFor(); await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: first }); }
  await p.locator('#dk-login').waitFor();
  return p;
}
const over = (id) => pD.evaluate((x) => window.sgPlayer.P.over(x), id);
const flags = async (id) => (await over(id)).flags.map((f) => f.k).join();
const text = (s) => pD.evaluate((x) => (document.querySelector(x) || {}).textContent || '', s);
const feed = () => pD.evaluate(() => window.sgPlayer.P.deskFeed().map((x) => x.who + ' ' + x.text).join('\n'));
const card = (id) => '.ovc[data-acc=' + id + ']';

console.log('Вход и поиск');
let pD = await desk(pack);
await pD.evaluate((u) => localStorage.setItem('sg-find', u), 'ws://127.0.0.1:' + PORT);
await pD.fill('#dk-code', '1111'); await pD.click('#dk-in');
ok(await pD.locator('#dk-bad').isVisible() && !(await pD.locator('#desk').isVisible()) && !(await pD.evaluate(() => window.SGNet.url)), 'неверный код — не вошёл, к сети не подключался');
await pD.screenshot({ path: shots + '/desk-login.png' });
await pD.fill('#dk-code', '98765432'); await pD.keyboard.press('Enter');
ok(await waitFor(() => pD.evaluate(() => window.SGNet.up)) && await pD.locator('#desk').isVisible(), 'мастерский код — вошёл, центр найден сам, без адреса');
ok(await waitFor(() => pM.evaluate(() => window.SGNet.peers.some((p) => p.name === 'Ноутбук мастера' && p.role === 'master'))), 'центр и телефон мастера видят ноутбук как второй пульт');
const tabs = (p) => p.evaluate(() => [...document.querySelectorAll('#console-tabs button')].map((b) => b.textContent));
ok((await tabs(pD)).join() === (await tabs(pM)).filter((t) => t !== 'ОБЗОР').join() && (await tabs(pM)).includes('ОБЗОР'), 'вкладки пульта — те же, что на телефоне (ОБЗОР на ноутбуке — весь экран)');

console.log('Карточки и внимание');
ok(await pD.locator('.ovc').count() === 8, 'восемь карточек');
await pM.evaluate(() => window.SGNet.set('chapter', { n: 1, at: window.SGNet.now() - 100 * 60000, force: true }));
await ph.aA.evaluate(() => window.SGNet.send({ t: 'stat', bat: { l: 8, c: false } }));
ok(await waitFor(async () => { const o = await over('aA'); return o.tasks.length === 2 && o.tasks[0].id === 't1' && o.bat && o.bat.l === 8; }), 'задание и сколько длится, необязательное — ниже, заряд');
ok(/bat/.test(await flags('aA')) && /stuck/.test(await flags('aA')) && await waitFor(async () => /1 ч (39|40|41) мин/.test(await text(card('aA') + ' .ov-tk'))), 'внимание: садится заряд, долго на одном деле');
ok(await waitFor(async () => (await over('aD')).files === 1) && (await over('aD')).fileNames[0] === 'Сводка для связиста' && !/idle/.test(await flags('aD')), 'непрочитанный файл — с названием; кому есть что читать — не «без дела»');
await pM.evaluate(() => window.SGNet.set('rest:aC', { ch: 1, at: window.SGNet.now() - 20 * 60000 }));
ok(await waitFor(async () => /idle/.test(await flags('aC')) && /БЕЗ ДЕЛА 20 мин/.test(await text(card('aC')))), 'внимание: без дела дольше 15 минут');
ok(/НЕ ВХОДИЛ/.test(await text(card('aE'))), 'кто не вошёл — видно');
await pM.evaluate(() => window.SGNet.set('taskopen:t3', { at: window.SGNet.now() }));
ok(await waitFor(async () => /wait/.test(await flags('aB'))) && await waitFor(async () => /Ждут назначения \(1\)/.test(await text('#dk-warn'))), 'внимание: ждёт назначения — у кандидата и общей строкой');
await ph.aB.evaluate(() => window.SGNet.msg(['role:master'], 'extra', { text: 'Дверь не открывается', acc: 'aB', name: 'Медик Тест', help: true }));
ok(await waitFor(async () => /wrote/.test(await flags('aB'))) && await waitFor(async () => await pD.locator('#dlg.on').count() === 1 && await pM.locator('#dlg.on').count() === 1), 'написал мастеру — на карточке и окном, на обоих пультах');
await clear(pD); await clear(pM);
await pD.evaluate(() => window.sgPlayer.P.extraReply('aB'));
await pD.fill('.extra-reply', 'Сейчас подойду'); await pD.evaluate(() => [...document.querySelectorAll('#dlg .btn')].find((b) => b.textContent === 'ОТПРАВИТЬ').click());
ok(await waitFor(async () => !/wrote/.test(await flags('aB'))) && await waitFor(() => pM.evaluate(() => !window.sgPlayer.P.over('aB').wrote)), 'ответили с ноутбука — пометка пропала на обоих пультах');
await ph.aD.evaluate(() => window.sgPlayer.P.setTab('chat'));
ok(await waitFor(async () => { const o = await over('aD'); return o.ui && o.ui.sc !== '' && !/ФАЙЛ/.test(o.ui.sc); }), 'что на экране телефона — на карточке');
await clear(pD);
await pD.screenshot({ path: shots + '/desk-1920.png' });

console.log('Действия: всем и выбранному');
await pD.locator(card('aA') + ' .ov-n').click();
ok(await pD.evaluate(() => document.querySelectorAll('#dk-who .dk-p').length) === 2 && await pD.locator(card('aA') + '.picked').count() === 1, 'щелчок по карточке — «Кому» только он');
await pD.locator('#dk-btns button', { hasText: 'Задания' }).click();
ok(await pD.evaluate(() => [...document.querySelectorAll('#console .ctask')].map((x) => x.dataset.task).join()) === 't3,t1,t2', 'задания — только выбранного');
await pD.evaluate(() => document.querySelector('.ctask[data-task=t2]').querySelector('.tbtns .btn').click());
await pD.locator('#dlg.on .btn', { hasText: 'Выполнено' }).click();
ok(await waitFor(() => ph.aA.evaluate(() => (window.SGNet.state['task:t2'] || {}).st === 'done')), 'задание засчитано с ноутбука');
ok(await waitFor(() => pM.evaluate(() => window.SGNet.acts.some((a) => a.by.name === 'Ноутбук мастера' && /ЗАДАНИЯ · Проверка давления · Выполнено/.test(a.n)))), 'телефон мастера знает: сделано с ноутбука, что именно');
await pD.locator('#dk-btns button', { hasText: 'Сбой' }).click();
await pD.evaluate(() => { const c = [...document.querySelectorAll('#console .ccard')].find((x) => /^СБОЙ/.test(x.firstChild.textContent)); const s = c.querySelector('select'); s.selectedIndex = [...s.options].findIndex((o) => /сбой/.test(o.textContent)); s.dispatchEvent(new Event('change')); });
await pD.evaluate(() => { const c = [...document.querySelectorAll('#console .ccard')].find((x) => /^СБОЙ/.test(x.firstChild.textContent)); [...c.querySelectorAll('.btn')].find((b) => b.textContent === 'Запустить').click(); });
ok(await waitFor(async () => (await over('aA')).gl.length === 1) && (await over('aB')).gl.length === 0, 'сбой — только выбранному, на карточке — его название');
await pD.locator('#dk-fix').click(); await pD.locator('#dlg.on .btn', { hasText: 'Снять' }).click();
ok(await waitFor(async () => (await over('aA')).gl.length === 0), '«Снять сбои» — с подтверждением');
await pD.locator('#dk-btns button', { hasText: 'Сообщение' }).click();
await pD.fill('#clog-text', 'Личное с ноутбука'); await pD.click('#clog-send');
ok(await waitFor(async () => /Личное с ноутбука/.test(await feed())), 'сообщение ушло, в ленте — видно');
const chats = (p) => p.evaluate(() => (window.sgPlayer.state().byAccount[window.sgPlayer.state().account].chat || []).map((m) => m.text || (m.body || {}).text).join('|'));
ok(await waitFor(async () => /Личное с ноутбука/.test(await chats(ph.aA))) && !/Личное/.test(await chats(ph.aB)), 'получил только выбранный');
await pD.evaluate(() => { const c = [...document.querySelectorAll('#console-tabs button')].find((b) => b.textContent === 'ПЕРЕМЕННЫЕ'); c.click(); });
ok(await pD.evaluate(() => [...document.querySelectorAll('.pv-table input')].filter((i) => i.checked).map((i) => i.dataset.acc).join()) === 'aA', 'личные переменные — отмечен выбранный');
await pD.locator('#dk-all').click();
await pD.evaluate(() => window.sgPlayer.P.consoleGo('effects', 'АВАРИЙНЫЙ РЕЖИМ'));
await pD.evaluate(() => [...document.querySelectorAll('#console .btn')].find((b) => b.textContent === 'ВКЛЮЧИТЬ').click());
ok(await waitFor(() => ph.aB.evaluate(() => (window.SGNet.state.alarm || {}).on === true)) && await waitFor(async () => /АВАРИЯ/.test(await text('#dk-on'))), 'авария всем — в шапке ноутбука');
ok(!(await pD.locator('#alarm').isVisible()) && await pD.evaluate(() => !document.querySelector('#alarm.on') || getComputedStyle(document.getElementById('alarm')).display === 'none'), 'красный экран аварии на ноутбуке не закрывает пульт');
await waitFor(() => pD.locator('#dk-aloff').count()); await pD.locator('#dk-aloff').click();
ok(await waitFor(() => ph.aB.evaluate(() => !(window.SGNet.state.alarm || {}).on)), 'и выключается одной кнопкой');

console.log('Два пульта сразу');
const say = (p, t) => p.evaluate((x) => { const P = window.sgPlayer.P; P.consoleGo('log', 'СООБЩЕНИЕ'); const i = document.getElementById('clog-text'); i.value = x; i.dispatchEvent(new Event('input')); document.getElementById('clog-send').click(); }, t);
await Promise.all([say(pD, 'Общий сбор'), say(pM, 'Общий сбор')]);
await sleep(700);
const nMsg = (t) => ph.aC.evaluate((x) => { const s = window.sgPlayer.state(); return (s.byAccount[s.account].chat || []).filter((m) => (m.text || (m.body || {}).text) === x).length; }, t);
ok(await nMsg('Общий сбор') === 1, 'одно и то же с двух пультов — игрокам пришло один раз');
ok(await waitFor(async () => /УЖЕ СДЕЛАНО/.test(await pD.evaluate(() => (document.querySelector('.toast.warn') || {}).textContent || '')) || /УЖЕ СДЕЛАНО/.test(await pM.evaluate(() => (document.querySelector('.toast.warn') || {}).textContent || '')), 3000), 'второму — «УЖЕ СДЕЛАНО» и с какого пульта');
await Promise.all([say(pD, 'С ноутбука'), say(pM, 'С телефона')]); await sleep(600);
ok(await nMsg('С ноутбука') === 1 && await nMsg('С телефона') === 1, 'разное — выполнено оба');
ok(await pM.evaluate(() => { window.sgPlayer.P.consoleGo('log'); return [...document.querySelectorAll('.cl.act')].some((x) => /НОУТБУК/.test(x.textContent)); }) && /ТЕЛЕФОН МАСТЕРА СООБЩЕНИЕ/.test(await feed()), 'на телефоне — что сделал ноутбук, в ленте ноутбука — что сделал телефон');
await clear(pD); await clear(pM);

console.log('Уведомления игроков, сирена, камера');
await pM.evaluate(() => window.SGNet.msg(['all'], 'notify', { title: 'ВСЕМ', text: 'проба' }));
await waitFor(() => ph.aC.evaluate(() => document.querySelector('#dlg.on') && /ВСЕМ/.test(document.getElementById('dlg-title').textContent)));
ok(await waitFor(async () => /\[уведомление\] ВСЕМ/.test(await feed())) && await pD.locator('#dlg.on').count() === 0, 'уведомление игрокам — в ленте, а не окном на ноутбуке');
ok(await pD.evaluate(() => window.__media) === 0, 'камеру и микрофон ноутбук не трогал');

console.log('Обрывы');
center.kill(); await waitFor(() => pD.evaluate(() => !window.SGNet.up));
ok(/Нет связи с центром/.test(await text('#dk-warn')) && await pD.locator('.ovc').count() === 8, 'связь пропала — сказано, последнее состояние на экране');
await pD.locator('#dk-btns button', { hasText: 'Авария' }).click();
await pD.evaluate(() => [...document.querySelectorAll('#console .btn')].find((b) => b.textContent === 'ВКЛЮЧИТЬ').click());
ok(await waitFor(() => pD.evaluate(() => /НЕТ СВЯЗИ/.test(document.getElementById('dlg-title').textContent) && !!document.querySelector('#dlg.on'))), 'действие без связи не копится: «не выполнено»');
await clear(pD);
center = await startCenter(PORT, file);
ok(await waitFor(() => pD.evaluate(() => window.SGNet.up), 15000) && await waitFor(() => ph.aA.evaluate(() => window.SGNet.up), 15000), 'центр вернулся — ноутбук подключился сам');
await sleep(800);
ok(!(await ph.aA.evaluate(() => (window.SGNet.state.alarm || {}).on)), 'отменённое действие после возврата связи не сработало');
ok(await waitFor(async () => /связь с центром пропала/.test(await feed()) && /связь с центром есть/.test(await feed())), 'обрыв — в ленте');
// ноутбук закрыли посреди главы — игра идёт; открыли — код, и всё на месте
await pD.close();
await pM.evaluate(() => window.sgPlayer.P.asAct('Проба без ноутбука', () => window.SGNet.set('task:t1', { st: 'done', acc: 'aA', at: window.SGNet.now(), by: 'master' })));
ok(await waitFor(() => ph.aC.evaluate(() => window.sgPlayer.P.game && window.SG.taskStatus(window.sgPlayer.P.game, window.SG.byId(window.sgPlayer.P.game.tasks, 't4'), 'aC', window.SGNet.state, 1) === 'now')), 'ноутбук закрыт — игра идёт дальше');
pD = await desk(null);
ok(await pD.evaluate(() => !window.SGNet.url), 'после перезапуска — снова мастерский код (пакет помнит)');
await pD.fill('#dk-code', '98765432'); await pD.click('#dk-in');
ok(await waitFor(async () => (await over('aC')).tasks.some((t) => t.id === 't4')), 'состояние — то же, что у центра');
ok(await waitFor(async () => { const f = await feed(); return /Проба без ноутбука/.test(f) && /Личное с ноутбука/.test(f) && /выполнено: «Проверка давления»/.test(f); }), 'лента собрана заново: действия, сообщения и ход игры');
await sleep(600);
ok(await pD.locator('#dlg.on').count() === 0, 'старые сообщения мастеру окнами не всплывают');
// центр переехал
await pD.evaluate((u) => localStorage.setItem('sg-find', u), 'ws://127.0.0.1:' + PORT2);
center.kill(); await sleep(300);
center = await startCenter(PORT2, file);
ok(await waitFor(() => pD.evaluate((u) => window.SGNet.up && window.SGNet.url === u, 'ws://127.0.0.1:' + PORT2), 40000), 'центр на другом адресе — найден сам');

console.log('Другой пакет');
const rv = await pD.evaluate(() => window.SGNet.rulesVer);
await pD.setInputFiles('#file', { name: 'other.sgpack', mimeType: 'application/zip', buffer: pack2 });
await waitFor(() => pD.evaluate(() => window.sgPlayer.game().version === 9));
await pM.evaluate((u) => { window.sgPlayer.P.joinNet(u); }, 'ws://127.0.0.1:' + PORT2);
await waitFor(() => pM.evaluate(() => window.SGNet.up), 15000);
await pD.evaluate(() => window.sgPlayer.P.startNet());
ok(await waitFor(async () => /Пакет на ноутбуке другой/.test(await text('#dk-warn')), 15000), 'пакет не тот, что у телефона мастера, — предупреждение');
ok(rv && await waitFor(() => pD.evaluate((x) => window.SGNet.up && window.SGNet.rulesVer === x, rv)), 'правила центра ноутбук со своим пакетом не перебил');

console.log('Экран');
await clear(pM);
await pM.evaluate(() => window.sgPlayer.P.consoleGo('over')); await sleep(400);
ok(await pM.locator('.ov-list .ovc').count() === 8, 'ОБЗОР есть и в телефоне мастера');
await pM.screenshot({ path: shots + '/desk-phone-over.png' });
/* ничего не вылезает: у страницы нет прокрутки, у шапки, кнопок и карточек содержимое внутри */
const fits = () => pD.evaluate(() => {
  const bad = [], d = document.documentElement;
  if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) bad.push('страница');
  const r = (e) => e.getBoundingClientRect();
  ['dk-head', 'dk-main', 'dk-side', 'dk-low', 'dk-cards'].forEach((id) => { const b = r(document.getElementById(id)); if (b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.width < 100) bad.push(id); });
  document.querySelectorAll('.ovc').forEach((c) => { const b = r(c); c.querySelectorAll('.ov-h,.ov-t,.ov-b').forEach((x) => { const y = r(x); if (y.bottom > b.bottom + 1 || y.right > b.right + 1) bad.push(c.dataset.acc + ' ' + x.className); }); });
  const net = r(document.querySelector('.dk-net')), on = r(document.getElementById('dk-on')); if (on.right > net.left + 1) bad.push('шапка');
  if (r(document.getElementById('dk-list')).height < 80) bad.push('лента');
  document.querySelectorAll('#console-tabs button').forEach((b) => { b.click(); const c = document.getElementById('console-body'); if (c.scrollWidth > c.clientWidth + 1) bad.push('вкладка ' + b.textContent);
    c.querySelectorAll('.ccard').forEach((k) => { const w = r(k).right; k.querySelectorAll('table,.btn,select,input').forEach((x) => { for (let e = x.parentElement; e !== k; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return;   /* широкая таблица листается вбок в своей рамке */ if (r(x).width && r(x).right > w - 3) bad.push(b.textContent + ': за рамкой — ' + (x.textContent || x.tagName).slice(0, 20)); }); }); });
  return bad.join(', ');
});
await clear(pD);
await pM.evaluate(() => { const N = window.SGNet; ['aA', 'aB', 'aE'].forEach((a) => { N.set('dayleft:' + a, { ch: 1, f: 12 }); N.set('rest:' + a, { ch: 1, at: N.now() - 125 * 60000 }); }); N.set('dayend:aB', { ch: 1, at: N.now(), by: 'master' }); });
await waitFor(() => pD.evaluate(() => !!window.SGNet.state['dayend:aB']));
for (const [w, hh] of [[1920, 1080], [1600, 900], [1366, 768], [1280, 720]]) {
  await pD.setViewportSize({ width: w, height: hh }); await sleep(250);
  const b = await fits();
  ok(!b, w + '×' + hh + ' — всё помещается' + (b ? ': ' + b : ''));
  if (w === 1366) await pD.screenshot({ path: shots + '/desk-1366.png' });
}
ok(!errors.length, 'ошибок на страницах нет' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

await browser.close();
web.kill(); center.kill();
console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
