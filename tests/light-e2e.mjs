// СИГНАЛЫ — С3-2: свет на пульте мастера и в редакторе — настоящий центр (Java), телефон игрока, пульт в телефоне мастера, ноутбук,
// выдуманный «Свет» (light-test.mjs, Light). Проверяет: вкладка «Свет» редактора (главы, моменты, системы, прогресс, действие) и
// проверки пакета; карточка «СВЕТ»: ключ создать, показать, убрать, свой; кто управляет лентой, что на ней, системы цветами; показать
// момент, вернуть, включить поверх, событие, убрать; внимание — «Свет» не на связи, перехвачен, аварийный, незнакомый момент;
// код игрока с действием «Свет»; центр подняли без ключа — пульт вернул ключ сам; ключ убран — не возвращает.
// node tests/light-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { Light } from './light-test.mjs';
import { g, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const shots = resolve(process.argv[3] || '/tmp/sg-shots'), tmp = '/tmp/sg-light';
mkdirSync(shots, { recursive: true }); mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 8000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(80); } return false; };

const game = JSON.parse(JSON.stringify(g));
game.shared = [{ name: 'pump', label: 'Насос', value: 1 }, { name: 'valve', label: 'Клапан', value: 0 }, { name: 'crash', label: 'Сбой, минут', value: 0 }];
game.cascade = { rows: [{ name: 'НАСОС', code: '7001' }, { name: 'КЛАПАН', code: '7002' }], who: [], miss: 'miss' };
game.rules = []; game.notices = []; game.votes = []; game.tasks = [];
game.codes = (game.codes || []).concat([{ id: 'kLight', code: '616161', note: 'свет', answer: 'мигнуло', actions: [{ type: 'light', op: 'flash', key: 'spark' }] }]);
game.light = { moments: [{ key: 'failure', name: 'Сбой не устранён', when: [{ var: 'crash', op: '>=', value: '5' }] }, { key: 'spark', name: 'Искра' }],
  systems: [{ key: 'sys1', name: 'Насос', v: 'pump', row: 'НАСОС', urgent: [{ var: 'crash', op: '>', value: 0 }] }, { key: 'sys2', name: 'Клапан', v: 'valve', row: 'КЛАПАН' }], total: { by: 'systems' } };
const pack = await makePack(game);

buildJava();
const file = tmp + '/center.json'; if (existsSync(file)) rmSync(file);
const PORT = 18868;
let center = await startCenter(PORT, file);
const web = spawn('python3', ['-m', 'http.server', '8781', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch(), errors = [];
const watch = (p, n) => { p.on('pageerror', (e) => errors.push(n + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|vibrate|favicon|404/.test(m.text())) errors.push(n + ' console: ' + m.text()); }); };
const load = (p) => p.setInputFiles('#file', { name: 't.sgpack', mimeType: 'application/zip', buffer: pack });
const clear = (p) => p.evaluate(() => { const P = window.sgPlayer.P; for (let i = 0; i < 12 && P.stack.length && P.stack[P.stack.length - 1].id === 'dlg'; i++) P.closeTop(); });
async function phone(name, code) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }), p = await ctx.newPage(); watch(p, name);
  await p.goto('http://127.0.0.1:8781/www/'); await p.locator('#scr-boot.on').waitFor(); await load(p); await p.locator('#scr-login.on').waitFor();
  await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), 'SGNET:ws://127.0.0.1:' + PORT);
  if (code) { await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), code); await waitFor(() => p.evaluate(() => window.SGNet.up && !!window.sgPlayer.P.acc())); }
  await clear(p); return p;
}

console.log('Редактор');
const pE = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); watch(pE, 'редактор');
await pE.goto('http://127.0.0.1:8781/editor.html'); await pE.waitForFunction(() => window.sgEditor && window.sgEditor.project);
await pE.evaluate((o) => { const E = window.sgEditor; E.project().game = window.SG.normalize(o); E.setTab('events'); }, JSON.parse(JSON.stringify(Object.assign({}, game, { light: undefined }))));
const ed = (fn, a) => pE.evaluate(fn, a); await pE.locator('.subnav button', { hasText: 'Свет' }).click();
ok(await pE.locator('.light-card').count() === 5 && /Список пуст: центр берёт строки каскада/.test(await pE.locator('.light-card').nth(3).innerText()), 'вкладка «Свет»: пакет без раздела — всё уже со значениями по умолчанию');
await pE.locator('.light-card button', { hasText: 'Взять системы каскада' }).click();
ok(await pE.locator('.light-sys').count() === 2 && await ed(() => window.sgEditor.project().game.light.systems.map((s) => s.key + s.row).join()) === 'sys1НАСОС,sys2КЛАПАН', 'системы — из каскада одной кнопкой');
await pE.locator('.light-sys').nth(0).locator('select').nth(0).selectOption('pump');
await pE.locator('.light-sys').nth(0).locator('button', { hasText: '+ Условие' }).click();
await pE.locator('.light-card button', { hasText: '+ Момент' }).click();
await pE.locator('.light-mom').locator('input').nth(0).fill('Сбой'); await pE.locator('.light-mom').locator('input').nth(1).fill('плохой ключ');
const bad = await ed(() => window.SG.problems(window.sgEditor.project().game).filter((x) => /Свет/.test(x.text)).map((x) => x.level + ':' + x.text).join('\n'));
ok(/error:Свет, момент «Сбой»: в ключе лишние знаки/.test(bad), 'проверка пакета: негодный ключ момента');
await pE.locator('.light-mom').locator('input').nth(1).fill('failure');
await pE.locator('.light-card').nth(0).locator('.grid3 input').nth(0).fill('first');
ok(await ed(() => { const r = window.SG.lightRule(window.sgEditor.project().game); return r.base[0] + r.sys[0].k + r.sys[0].u.length + r.sys[1].k; }) === 'firstvar:pump1', 'ключ главы, переменная и условие — в том, что получит центр');
await pE.screenshot({ path: shots + '/light-editor.png', fullPage: true });
await ed(() => { const E = window.sgEditor, c = E.project().game.codes.filter((x) => x.id === 'kLight')[0]; c.actions = [{ type: 'light' }, { type: 'light', op: 'flash', key: 'нет-такого' }]; E.setTab('codes'); }); await pE.locator('.list button, .list div', { hasText: '616161' }).first().click();
ok(await pE.locator('.item-ed', { hasText: 'Свет (лента)' }).count() >= 2, 'действие «Свет (лента)» в списке действий кода');
const bad2 = await ed(() => window.SG.problems(window.sgEditor.project().game).map((x) => x.level + ':' + x.text).filter((t) => /Действие «Свет/.test(t)).join('\n'));
ok(/error:.*не выбран момент/.test(bad2) && /warn:.*«нет-такого» нет на вкладке/.test(bad2), 'проверка пакета: момент не выбран; момента нет на вкладке');
await pE.close();

console.log('Ключ');
const pA = await phone('aA', '111111'), pM = await phone('мастер', '');
await pM.evaluate(() => { const P = window.sgPlayer.P; P.state.masterDev = true; P.save(); P.helloNet(); });
await waitFor(() => pM.evaluate(() => window.SGNet.up && window.SGNet.peers.length >= 2)); await clear(pM);
await pM.evaluate(() => { window.sgPlayer.P.console(); window.sgPlayer.P.consoleGo('effects', 'СВЕТ'); });
const C = (p) => p.evaluate(() => (document.querySelector('#clight-box') || {}).innerText || ''), dlg = (p) => p.evaluate(() => { const d = document.querySelector('#dlg.on'); return d ? d.innerText : ''; });
const btn = (p, t) => p.locator('#clight-box button', { hasText: t }).first().click();
await waitFor(async () => /По ходу игры/.test(await C(pM)));
ok(/создать ключ/i.test(await C(pM)) && /По ходу игры: Пролог/.test(await C(pM)) && !(await pM.evaluate(() => window.sgPlayer.P.lightSum())), 'ключа нет — карточка предлагает создать; внимания не требует');
let knock = new Light(PORT, 'ABCDEFGH', 'Сосед'); await waitFor(() => pM.evaluate(() => !!window.sgPlayer.P.lightSum()));
ok(/стучится в центр, а ключа у центра нет/.test(await C(pM)), '«Свет» стучится без ключа — подсказка');
await btn(pM, 'Создать ключ'); await waitFor(async () => /КЛЮЧ СВЕТА/.test(await dlg(pM)));
const KEY = (/(\w{4}-\w{4}-\w{4})/.exec(await dlg(pM)) || [])[1];
ok(!!KEY && !(await C(pM)).includes(KEY), 'ключ — в окне, на карточке его нет'); await clear(pM);
ok(await waitFor(async () => /не на связи/.test(await C(pM))), 'ключ есть, «Света» нет — «не на связи»');

console.log('Ноутбук со «Светом»');
const L = new Light(PORT, KEY, 'Сцена'); ok(await L.is((s) => s.chapter === 'prologue'), '«Свет» вошёл');
L.send({ t: 'now', mine: true, owner: 'Сцена', who: 'game', key: 'prologue', alarm: '', bri: 80, unknown: [] });
ok(await waitFor(async () => /● Сцена — управляет лентой; горит «Пролог», яркость 80 %/.test(await C(pM))) && await pM.evaluate(() => window.sgPlayer.P.lightSum().lv) === 0, 'кто управляет, что горит, яркость');
ok(await pM.locator('.cl-s.broken', { hasText: 'Насос' }).count() === 1 && await pM.locator('.cl-s.closed', { hasText: 'Клапан' }).count() === 1 && /прогресс 0 %/.test(await C(pM)), 'системы цветами и общий прогресс');
await pM.evaluate(() => { window.SGNet.set('chapter', { n: 1, at: window.SGNet.now(), force: true }); window.SGNet.set('var:crash', 7); });
ok(await waitFor(async () => /По ходу игры: Глава 1, поверх — Сбой не устранён/.test(await C(pM))) && await pM.locator('.cl-s.broken.u').count() === 1, 'глава и сбой поверх неё; срочная поломка отмечена');
await pM.screenshot({ path: shots + '/light-phone.png' });
await pM.selectOption('#clight-key', 'finale'); await btn(pM, 'Показать'); ok(await L.is((s) => s.scene === 'finale'), '«Показать» — именно этот свет');
await waitFor(async () => /Показывается «Финал»/.test(await C(pM))); await btn(pM, 'Вернуть ходу игры'); ok(await L.is((s) => s.scene === ''), '«Вернуть ходу игры»');
await pM.evaluate(() => document.activeElement.blur()); await pM.selectOption('#clight-key', 'spark'); await btn(pM, 'Включить поверх главы'); ok(await L.is((s) => s.on.has('spark')), 'включить поверх главы');
await pM.evaluate(() => document.activeElement.blur()); ok(await waitFor(async () => /убрать: искра/i.test(await C(pM))), 'включённое рукой видно'); await btn(pM, 'Убрать: Искра'); ok(await L.is((s) => !s.on.has('spark')), 'и убирается');
const n0 = L.ev.length; await pA.evaluate(() => window.sgPlayer.enter('616161', 'pad')); ok(await L.is((s, l) => l.ev.length === n0 + 1 && l.ev[n0].key === 'spark'), 'код игрока с действием «Свет» — событие дошло до «Света»'); await clear(pA);
ok(await pA.evaluate(() => !window.sgPlayer.P.lightInfo()) , 'телефон игрока о двери не знает');

console.log('Центр управления на ноутбуке');
const dctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await dctx.addInitScript((u) => { window.sgDesk = { version: 'проба', find: () => Promise.resolve(u), save: () => Promise.resolve({ where: '/x' }), folder: () => {} }; }, 'ws://127.0.0.1:' + PORT);
const pD = await dctx.newPage(); watch(pD, 'ноутбук');
await pD.goto('http://127.0.0.1:8781/desk/'); await pD.locator('#scr-boot.on').waitFor(); await load(pD); await pD.locator('#dk-login').waitFor(); await pD.fill('#dk-code', '98765432'); await pD.keyboard.press('Enter'); await waitFor(() => pD.evaluate(() => window.SGNet.up));
ok(await waitFor(() => pD.evaluate(() => document.querySelector('#dk-light').textContent === 'свет ●')), 'шапка: свет в порядке');
L.send({ t: 'now', mine: true, owner: 'Сцена', who: 'master', key: 'ch1', alarm: '', bri: 80, unknown: [] });
ok(await waitFor(() => pD.evaluate(() => document.querySelector('#dk-light').textContent === 'свет: мастер' && /Вернуть игре/.test(document.querySelector('#dk-warn').textContent))), 'перехвачен на ноутбуке — внимание и как вернуть');
L.send({ t: 'now', mine: true, owner: 'Сцена', who: 'alarm', key: '', alarm: 'light', bri: 80, unknown: [] });
ok(await waitFor(() => pD.evaluate(() => document.querySelector('#dk-light').className === 'bad' && /аварийный свет/.test(document.querySelector('#dk-warn').textContent))), 'аварийный свет — красным'); await pD.screenshot({ path: shots + '/light-desk.png' });
await pD.locator('#dk-light').click(); ok(await waitFor(() => pD.evaluate(() => !!document.querySelector('#dk-side #clight-box'))), 'нажали — карточка «СВЕТ»');
await pD.setViewportSize({ width: 1366, height: 768 }); await sleep(300); await pD.screenshot({ path: shots + '/light-desk-small.png' });
ok(await pD.evaluate(() => { const a = document.querySelector('.dk-net').getBoundingClientRect(); return a.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), 'шапка помещается на 1366');
L.send({ t: 'now', mine: true, owner: 'Сцена', who: 'game', key: '', alarm: '', bri: 80, unknown: ['ch1'] });
ok(await waitFor(() => pD.evaluate(() => /не знает: Глава 1/.test(document.querySelector('#dk-warn').textContent))), 'момент, которого нет в «Свете», назван');
await pM.evaluate(() => window.sgPlayer.P.consoleGo('over')); ok(await waitFor(() => pM.evaluate(() => /не знает/.test((document.querySelector('.ov-light') || {}).textContent || ''))), 'и в ОБЗОРЕ телефона мастера');

console.log('Обрыв и запасной центр');
await sleep(2600); center.kill(); await sleep(300);
{ const d = JSON.parse(readFileSync(file, 'utf8')); delete d.light; writeFileSync(file, JSON.stringify(d)); }   // как после подъёма из копии: ключа нет
center = await startCenter(PORT, file);
const back = () => { const l = new Light(PORT, KEY, 'Сцена'); return l.is((s) => s.chapter === 'ch1' && s.on.has('failure'), 1200).then((r) => (r ? l : null)); };
let L2 = null; ok(await waitFor(async () => !!(L2 = await back()), 15000), 'центр без ключа — пульт вернул ключ сам, «Свет» вошёл на то же место');
await pM.evaluate(() => window.sgPlayer.P.consoleGo('effects', 'СВЕТ')); await waitFor(() => pM.evaluate(() => window.SGNet.up)); await btn(pM, 'Убрать ключ'); await pM.locator('#dlg.on .btn', { hasText: 'Убрать' }).first().click();
ok(await waitFor(async () => L2.closed && /создать ключ/i.test(await C(pM))), 'ключ убран — «Свет» отключён');
await sleep(2600); center.kill(); await sleep(300); center = await startCenter(PORT, file);
await waitFor(() => pM.evaluate(() => window.SGNet.up)); await sleep(1500);
ok(!(await pM.evaluate(() => window.sgPlayer.P.lightInfo().key)), 'убранный ключ пульты не возвращают');
await clear(pM); await pM.fill('#clight-own', 'мой key 12 34-AB'); await btn(pM, 'Поставить свой'); ok(await waitFor(async () => /KEY1-234A-B/.test(await dlg(pM))), 'свой ключ: лишнее отброшено, показан как записан');
ok(!errors.length, 'ошибок в консоли нет' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

await browser.close(); web.kill(); center.kill();
console.log(failed ? `${passed}/${passed + failed} проверок пройдено` : `ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
