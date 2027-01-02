// СИГНАЛЫ — С3-5: вопрос ассистенту на экране — настоящий центр (Java), телефон игрока, пульт мастера в телефоне и на ноутбуке,
// редактор, выдуманный «Свет». Строка в СВЗ, окно, «в очереди» → «обдумывает» → ответ, «подождите», без связи вопрос остаётся в поле;
// карточка «АССИСТЕНТ»: чего он не знает — сверху, ответить его голосом, снять, замолчать; внимание на пульте.
// node tests/ask-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, python3)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJava, startCenter } from './net-test.mjs';
import { Light } from './light-test.mjs';
import { g, makePack } from './net-pack.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const shots = resolve(process.argv[3] || '/tmp/sg-shots'); mkdirSync(shots, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what, more) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what, more === undefined ? '' : JSON.stringify(more).slice(0, 400)); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 8000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(80); } return false; };
class Desk extends Light { constructor(...a) { super(...a); this.asks = []; this.replies = []; this.hushed = 0; const was = this.on; this.on = (m) => { if (m.t === 'ask') this.asks.push(m); else if (m.t === 'reply') this.replies.push(m); else if (m.t === 'hush') this.hushed++; else was(m); }; } }

const game = JSON.parse(JSON.stringify(g));
game.rules = []; game.notices = []; game.votes = []; game.tasks = [];
game.light = { moments: [{ key: 'scene', name: 'Сцена' }] };
game.assist = { on: true, name: 'ГОЛОС КОРАБЛЯ', hint: 'Коротко и по делу.', max: 120, pause: 0, hush: ['scene'] };
const pack = await makePack(game);
buildJava();
const file = '/tmp/sg-ask-e2e.json', PORT = 18872; if (existsSync(file)) rmSync(file);
let center = await startCenter(PORT, file);
const web = spawn('python3', ['-m', 'http.server', '8783', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist'), stdio: 'ignore' }); await sleep(700);
const browser = await chromium.launch(), errors = [];
const watch = (p, n) => { p.on('pageerror', (e) => errors.push(n + ': ' + e.message)); };
async function phone(name, code) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true }), p = await ctx.newPage(); watch(p, name);
  await p.goto('http://127.0.0.1:8783/www/'); await p.locator('#scr-boot.on').waitFor(); await p.setInputFiles('#file', { name: 't.sgpack', mimeType: 'application/zip', buffer: pack }); await p.locator('#scr-login.on').waitFor();
  await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), 'SGNET:ws://127.0.0.1:' + PORT);
  if (code) { await p.evaluate((x) => window.sgPlayer.enter(x, 'pad'), code); await waitFor(() => p.evaluate(() => window.SGNet.up && !!window.sgPlayer.P.acc())); }
  await clear(p); return p;
}
const clear = (p) => p.evaluate(() => { const P = window.sgPlayer.P; for (let i = 0; i < 12 && P.stack.length && P.stack[P.stack.length - 1].id === 'dlg'; i++) P.closeTop(); });

console.log('Редактор');
const pE = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); watch(pE, 'редактор');
await pE.goto('http://127.0.0.1:8783/editor.html'); await pE.waitForFunction(() => window.sgEditor && window.sgEditor.project);
await pE.evaluate((o) => { const E = window.sgEditor; E.project().game = window.SG.normalize(o); E.setTab('events'); }, JSON.parse(JSON.stringify(Object.assign({}, game, { assist: undefined }))));
await pE.locator('.subnav button', { hasText: 'Свет' }).click();
const A = () => pE.evaluate(() => window.sgEditor.project().game.assist), ed = pE.locator('#assist-ed');
ok(await ed.count() === 1 && (await A()).on === false && await ed.locator('input').count() === 1, 'карточка «Ассистент»: в прежнем пакете выключен, лишнего не видно');
await ed.locator('input[type=checkbox]').first().check();
await ed.locator('.grid2 input').first().fill('ОРАКУЛ ПРОБЫ'); await ed.locator('label', { hasText: 'Сцена' }).locator('input').check();
ok(JSON.stringify(await A()).includes('"hush":["scene"]') && (await A()).name === 'ОРАКУЛ ПРОБЫ' && (await A()).on, 'имя и сцены, на которых молчит, — в пакете');
await ed.locator('.f', { hasText: 'Музыка терминала, пока он говорит' }).locator('input').fill('15'); await ed.locator('label', { hasText: 'Не говорить разом с терминалом' }).locator('input').uncheck();
ok((await A()).duck === 15 && (await A()).turn === false, 'тише музыка терминала и «не говорить разом» — в пакете');
await ed.scrollIntoViewIfNeeded(); await pE.screenshot({ path: shots + '/ask-editor.png' }); await pE.close();

console.log('Телефон');
const pM = await phone('мастер', '');
await pM.evaluate(() => { const P = window.sgPlayer.P; P.state.masterDev = true; P.save(); P.helloNet(); }); await waitFor(() => pM.evaluate(() => window.SGNet.up && window.SGNet.peers.length >= 1)); await sleep(300); await clear(pM);
await pM.evaluate(() => { window.sgPlayer.P.console(); window.sgPlayer.P.consoleGo('effects', 'АССИСТЕНТ'); });
await pM.evaluate(() => { const P = window.sgPlayer.P; window.SGNet.send({ t: 'rules', ver: 'e2e', list: window.SG.centerRules(P.game) }); window.SGNet.send({ t: 'admin', op: 'light', gen: true }); });
ok(await waitFor(() => pM.evaluate(() => /АССИСТЕНТ «ГОЛОС КОРАБЛЯ»/.test((document.getElementById('casst-box') || {}).textContent || '') && /не на связи/.test(document.getElementById('casst-box').textContent))), 'карточка на пульте: «Свет» не на связи');
const kept = () => pM.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sg-lightkey/.test(x)); return k ? JSON.parse(localStorage.getItem(k)).key : ''; }); await waitFor(kept); const KEY = await kept();
const p1 = await phone('игрок', '111111'), a = await p1.evaluate(() => window.sgPlayer.P.acc());
await p1.evaluate(() => { const b = document.querySelector('#tabs button[data-tab=chat]'); b.click(); window.sgPlayer.P.renderChat(); });
ok(await waitFor(() => p1.locator('#asst-row').isVisible()), 'строка в СВЗ'); await p1.screenshot({ path: shots + '/ask-chat.png' });
await p1.locator('#asst-row').click();
ok(await p1.locator('#asw').isVisible() && /ГОЛОС КОРАБЛЯ/.test(await p1.locator('#asw').innerText()) && /Коротко и по делу/.test(await p1.locator('#asw').innerText()), 'окно: имя и подсказка');
const say = async (t) => { await p1.evaluate((x) => { const e = document.querySelector('#asw textarea'); e.value = x; e.dispatchEvent(new Event('input')); }, t); await p1.locator('#asw .let-go').click(); };
await say('Где запасной шлюз?');
ok(await waitFor(async () => /Вопрос принят/.test(await p1.locator('#asw').innerText())) && await p1.locator('#asw textarea').inputValue() === '' && await p1.locator('#asw .let-go').isDisabled(), '«Света» нет: вопрос принят, поле пустое, второй пока нельзя');
ok(await waitFor(() => pM.evaluate(() => (window.sgPlayer.P.assistSum() || {}).lv === 1)), 'пульт: вопросы стоят — внимание');
const L = new Desk(PORT, KEY, 'Ноутбук'); await L.is(() => true); await waitFor(() => L.asks.length === 1); const id = L.asks[0].id;
ok(L.asks[0].from === a.name && await waitFor(async () => /В очереди/.test(await p1.locator('#asw').innerText())), '«Свет» взял — «в очереди»');
L.send({ t: 'ask', id, st: 'think' }); ok(await waitFor(async () => /Обдумывает/.test(await p1.locator('#asw').innerText())), '«обдумывает»');
L.send({ t: 'ask', id, st: 'done', kind: 'no', say: 'Доступ ограничен.' });
ok(await waitFor(async () => /Доступ ограничен/.test(await p1.locator('#asw').innerText())), 'ответ буквами'); await p1.screenshot({ path: shots + '/ask-phone.png' });
console.log('Пульт');
ok(await waitFor(() => pM.evaluate(() => /не знает/.test((window.sgPlayer.P.assistSum() || {}).t || ''))) && await waitFor(async () => /в записях нет/.test(await pM.locator('#casst-box').innerText())), 'чего он не знает — внимание и карточка');
await pM.locator('#casst-box').scrollIntoViewIfNeeded(); await pM.screenshot({ path: shots + '/ask-master.png' });
await pM.locator('#casst-box .as-one input').first().fill('Спросите у Инженера.'); await pM.locator('#casst-box .as-one button', { hasText: 'Сказать' }).first().click();
ok(await waitFor(() => L.replies.length === 1 && L.replies[0].id === id) && await waitFor(async () => /Спросите у Инженера/.test(await p1.locator('#asw').innerText())), 'мастер ответил его голосом; у игрока — новый ответ');
ok(await waitFor(() => pM.evaluate(() => !window.sgPlayer.P.assistSum())), 'внимания больше нет');
const now = (desk) => L.send({ t: 'now', mine: true, owner: '', who: 'game', key: '', alarm: '', bri: 100, unknown: [], desk });
await pM.evaluate(() => window.SGNet.set('chapter', { n: 1, at: window.SGNet.now() })); now({ on: false, able: false });
ok(await waitFor(() => pM.evaluate(() => /выключен/.test((window.sgPlayer.P.assistSum() || {}).long || ''))) && await waitFor(async () => /Ассистент на ноутбуке выключен/.test(await pM.locator('#casst-box').innerText())), 'ассистент на ноутбуке выключен — пульт говорит, где включить');
ok(await waitFor(() => pM.evaluate(() => /Ноутбук — управляет лентой.*ассистент выключен/.test([...document.querySelectorAll('.cl-pc')].map((x) => x.textContent).join()))), 'и на карточке «Свет» у ноутбука');
now({ on: true, able: true }); ok(await waitFor(() => pM.evaluate(() => !window.sgPlayer.P.assistSum())), 'включили — внимания нет');
await say('Мне плохо, помогите'); await waitFor(() => L.asks.length === 2); L.send({ t: 'ask', id: L.asks[1].id, st: 'done', kind: 'alarm', say: 'Зову мастера.' });
ok(await waitFor(() => pM.evaluate(() => (window.sgPlayer.P.assistSum() || {}).lv === 2)), 'похоже на беду — срочно');
await pM.locator('#casst-box .as-one.u button', { hasText: 'Подошли' }).click(); ok(await waitFor(() => pM.evaluate(() => !window.sgPlayer.P.assistSum())), '«Подошли» — снято');
await pM.locator('#casst-box button', { hasText: 'ЗАМОЛЧАТЬ' }).click(); ok(await waitFor(() => L.hushed === 1), '«Замолчать сейчас»');
await pM.locator('#casst-say').fill('Всем собраться.'); await pM.locator('#casst-box .row2 button', { hasText: 'Сказать' }).first().click(); ok(await waitFor(() => L.replies.some((r) => r.text === 'Всем собраться.' && !r.id)), 'сказать в зал его голосом');
// центр упал, пока вопрос ждал: телефон задаёт его сам ещё раз, под тем же id
L.send({ t: 'say', on: false }); await say('Кто открыл шлюз?'); ok(await waitFor(() => L.asks.some((m) => /открыл шлюз/.test(m.text))), 'вопрос у «Света»'); const lostId = L.asks.find((m) => /открыл шлюз/.test(m.text)).id;
await sleep(2600); center.kill('SIGKILL'); await sleep(600); center = await startCenter(PORT, file); await waitFor(() => p1.evaluate(() => window.SGNet.up), 20000); const L2 = new Desk(PORT, KEY, 'Ноутбук'); await L2.is(() => true);
ok(await waitFor(() => L2.asks.some((m) => m.id === lostId), 15000), 'центр перезапустился — тот же вопрос ушёл «Свету» снова'); L2.send({ t: 'ask', id: lostId, st: 'done', kind: 'say', say: 'Никто.' }); ok(await waitFor(async () => /Никто\./.test(await p1.locator('#asw').innerText())), 'и ответ пришёл'); L2.close();
// связь
await p1.evaluate(() => { window.SGNet.up = false; }); await say('Без связи?'); ok(/НЕТ СВЯЗИ/.test(await p1.locator('#asw').innerText()) && await p1.locator('#asw textarea').inputValue() === 'Без связи?', 'нет связи — вопрос остался в поле'); await p1.evaluate(() => { window.SGNet.up = true; });
await p1.locator('#asw .let-no').click(); ok(await p1.locator('#asw').isHidden(), 'закрыл');
await p1.locator('#asst-row').click(); ok(await p1.locator('#asw textarea').inputValue() === 'Без связи?', 'открыл снова — черновик на месте');
ok(!errors.length, 'ошибок на страницах нет', errors);
await browser.close(); web.kill(); center.kill ? center.kill() : center.stop && center.stop(); L.close();
console.log(failed ? 'НЕ ПРОШЛО: ' + failed : 'ВСЁ ХОРОШО (' + passed + ')'); process.exit(failed ? 1 : 0);
