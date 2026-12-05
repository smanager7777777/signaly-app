// СИГНАЛЫ — П32, блок К2: сюжетные файлы — настоящий центр (Java) + «телефоны» в Chromium.
// Запись того же текста, точка «новое», «Прочтено» под таймером (идёт только в открытом тексте), переменные storyOpened / storyRead,
// П33: тишина ≤ quietMin и не при заблокированном экране (06, 592), квадратные видео (593), запись — в таймер «Прочтено» (631),
// действия после «Прочтено», вспышка и каталог видео, файл «М», тишина при первом чтении (уведомление ждёт, зависимость молчит),
// реклама и строка скрыты, напоминания 1 и 2, подпапка «Документы/Досье».
// П34 (06, 644–646): readDelay по умолчанию 15 с, повтор окна каждые remindEvery мин (одно на все непрочитанные, голос — один раз;
// открыто другое окно — ждёт), записи голосового — по очереди (одна очередь на телефон) и случайно, «М» без поля mOf — обычный файл.
// node tests/story-e2e.mjs <playwright> <папка для снимков>     (нужны dist/, javac/java, ffmpeg, python3)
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
const shots = resolve(process.argv[3] || '/tmp/sg-shots');
const tmp = '/tmp/sg-story';
mkdirSync(shots, { recursive: true });
mkdirSync(tmp, { recursive: true });
let passed = 0, failed = 0;
function ok(c, what) { if (c) { passed++; console.log('  ✓', what); } else { failed++; console.log('  ✗', what); } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// короткие для проверки: «Прочтено» — через 3 с чтения, действия — через 1 с; напоминания выключены (включаются в конце);
// реклама — каждые 3 с; два уведомления от другого телефона: обычное и «зависимость»
const game = JSON.parse(JSON.stringify(g));
for (const b of game.blocks) if (b.story) { b.readSec = 3; if (b.readDelay) b.readDelay = 1; }
game.blocks.find((b) => b.id === 'bdos').audio = 'ev.mp3';   // П33 (06, 631): запись у непрочитанного файла
game.story = Object.assign({}, g.story, { remind1: 0, remind2: 0 });   // П34: записи голосового (ev.mp3, win.mp3) и повтор — из тестового пакета
game.ticker.adsEvery = 0.05;
game.codes.push({ id: 'kPing', code: 'PING', actions: [{ type: 'notify', title: 'ПРОВЕРКА ТИШИНЫ', text: 'Пришло во время чтения.', to: ['aT'] }] },
  { id: 'kDep', code: 'PINGDEP', actions: [{ type: 'notify', title: 'ЗАВИСИМОСТЬ', text: 'Это молчит при первом чтении.', to: ['aT'], dep: true }] });
const pack = await makePack(game);

buildJava();
const centerFile = tmp + '/center.json';
if (existsSync(centerFile)) rmSync(centerFile);
const PORT = 18806;
const center = await startCenter(PORT, centerFile);
const NET = 'SGNET:ws://127.0.0.1:' + PORT;
const web = spawn('python3', ['-m', 'http.server', '8768', '--bind', '127.0.0.1'], { cwd: resolve(root, 'dist/www'), stdio: 'ignore' });
await sleep(700);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|navigator.vibrate/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  await p.goto('http://127.0.0.1:8768/');
  await p.locator('#scr-boot.on').waitFor();
  await p.setInputFiles('#file', { name: 'test.sgpack', mimeType: 'application/zip', buffer: pack });
  await p.locator('#scr-login.on').waitFor();
  return p;
}
const enter = (p, code) => p.evaluate((c) => window.sgPlayer.enter(c, 'pad'), code);
const title = (p) => p.locator('#dlg.on .dlg-title').textContent({ timeout: 4000 }).catch(() => '');
const text = (p) => p.locator('#dlg.on .dlg-text').textContent({ timeout: 1000 }).catch(() => '');
const closeDlg = async (p) => { for (let i = 0; i < 12 && await p.locator('#dlg.on').count(); i++) { await p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); }); await sleep(110); } };
const closeOne = (p) => p.evaluate(() => { const b = document.querySelectorAll('#dlg .dlg-btns .btn'); b[b.length - 1].click(); });
const waitFor = async (fn, ms = 6000) => { const t = Date.now() + ms; while (Date.now() < t) { if (await fn()) return true; await sleep(100); } return false; };
const stat = (p) => p.evaluate(() => window.sgPlayer.P.storyStat());
const vars = (p) => p.evaluate(() => window.sgPlayer.state().vars || {});
const back = (p) => p.evaluate(() => document.getElementById('view-back').click());
const openItem = (p, t) => p.evaluate((t) => [...document.querySelectorAll('#tab-data .item')].find((e) => e.textContent.includes(t)).click(), t);

console.log('Сюжетные файлы (П32, К2: 06 — 171, 172, 178, 185, 198, 364, 534, 552)');
const pT = await phone('T'), pB = await phone('B');
for (const [p, login] of [[pT, '555555'], [pB, '222222']]) {
  await enter(p, NET);
  await closeDlg(p);
  await enter(p, login);
  await p.locator('#scr-main.on').waitFor();
  await closeDlg(p);
}
ok(await waitFor(async () => (await pT.locator('#bar-net.up').count()) && (await pB.locator('#bar-net.up').count())), 'телефоны на связи');
{
  const sh = await pT.evaluate(() => window.sgPlayer.game().shared.filter((v) => /^story/.test(v.name)).map((v) => v.name + (v.personal ? '@' : '')).join(','));
  ok(sh === 'storyOpened@,storyRead@', 'пакет с сюжетным файлом — личные переменные «открыто» и «прочтено» добавлены сами: ' + sh);
}

// файлы пришли кодом
await enter(pT, 'FILES');
ok(await waitFor(async () => (await pT.locator('#dlg.on #dlg-list .item').count()) === 2), 'код FILES — окно с двумя файлами');
await closeDlg(pT);
ok(await pT.locator('#tab-data .item.folder', { hasText: 'Документы' }).locator('.new').count() === 1, 'папка «Документы» — «НОВОЕ»');
await openItem(pT, 'Документы');
ok(await waitFor(async () => (await pT.locator('#tab-data .item.story', { hasText: 'Журнал смены 1' }).locator('.dot').count()) === 1), 'у непрочитанного сюжетного файла — точка «новое»');
ok(await pT.locator('#tab-data .item.folder', { hasText: 'Досье' }).count() === 1, 'подпапка «Досье» внутри «Документов» (06, 544)');
await pT.screenshot({ path: `${shots}/story-1-list.png` });
ok(await waitFor(async () => (await pT.locator('#ticker:not([hidden])').count()) === 1, 8000), 'реклама в бегущей строке (до файла)');

// первое открытие: запись, кнопка закрыта таймером, «открыто» +1
await openItem(pT, 'Журнал смены 1');
await pT.locator('#view.on').waitFor();
ok(await pT.locator('#view-body .story-audio .a-title').textContent() === 'ПРОСЛУШАТЬ ЗАПИСЬ', 'в файле — кнопка записи того же текста');
ok(await pT.locator('#view-body .story-read-btn:disabled').count() === 1 && /ПРОЧТЕНО · 0:0\d/.test(await pT.locator('#view-body .story-read-btn').textContent()), '«Прочтено» закрыта таймером');
ok(await waitFor(async () => (await vars(pT))['storyOpened@aT'] === 1), 'первое открытие — storyOpened у персонажа 1 (центр)');
ok((await stat(pT)).quiet, 'первое чтение — тихий режим');
// реклама и строка скрыты
ok(await waitFor(async () => (await pT.locator('#ticker[hidden]').count()) === 1), 'пока открыт файл, строка скрыта');
// уведомления: обычное ждёт, зависимость молчит
await enter(pB, 'PING');
await enter(pB, 'PINGDEP');
ok(await waitFor(async () => { const s = await stat(pT); return s.held === 1 && s.dropped === 1; }), 'уведомление отложено до конца чтения, «зависимость» промолчала');
ok(await pT.locator('#dlg.on').count() === 0 && (await pT.locator('#view-held').textContent()) === '✉ 1', 'окна поверх файла нет, в шапке файла — значок ✉ 1');
await pT.screenshot({ path: `${shots}/story-2-reading.png` });
// таймер не идёт, пока файл закрыт
await back(pT);
ok(await waitFor(async () => (await title(pT)) === 'ПРОВЕРКА ТИШИНЫ'), 'файл закрыт — отложенное уведомление показано');
await closeDlg(pT);
await sleep(600);
ok(!(await pT.locator('#dlg.on').count()), 'уведомление «зависимости» не пришло');
ok(await waitFor(async () => (await pT.locator('#ticker:not([hidden])').count()) === 1), 'файл закрыт — строка снова видна');
const t1 = (await stat(pT)).t.bst1 || 0;
await sleep(1500);
ok(((await stat(pT)).t.bst1 || 0) === t1, 'файл закрыт — таймер стоит (' + t1.toFixed(1) + ' с)');
ok(await pT.locator('#tab-data .item.story', { hasText: 'Журнал смены 1' }).locator('.dot').count() === 1, 'открыт, но не прочитан — точка остаётся');
await openItem(pT, 'Журнал смены 1');
await pT.locator('#view.on').waitFor();
ok(await waitFor(async () => (await pT.locator('#view-body .story-read-btn:not(:disabled)').count()) === 1, 6000), 'время дочитано — «Прочтено» открыта');
ok((await vars(pT))['storyOpened@aT'] === 1, 'второе открытие «открыто» не прибавляет');
await pT.evaluate(() => document.querySelector('#view-body .story-read-btn').click());
ok(await waitFor(async () => (await vars(pT))['storyRead@aT'] === 1), '«Прочтено» — storyRead у персонажа 1 (центр)');
ok(await pT.locator('#view-body .story-done').count() === 1 && !(await stat(pT)).quiet, 'кнопка сменилась на «✓ ПРОЧТЕНО», тишина снята');
// через 1 с — действия после «Прочтено»: следующий файл (и его «М») и уведомление
ok(await waitFor(async () => (await pT.locator('#dlg.on #dlg-list .item').count()) === 2), 'после «Прочтено» — следующий файл вместе с файлом «М»');
const got = await pT.evaluate(() => [...document.querySelectorAll('#dlg.on #dlg-list .item .t')].map((e) => e.textContent).join('|'));
ok(got === 'Журнал смены 2|Журнал смены 2М', 'в окне: ' + got);
await closeOne(pT);   // за ним в очереди — уведомление: закрывать по одному
ok(await waitFor(async () => (await title(pT)) === 'НОВОЕ ЗАДАНИЕ'), 'и уведомление «новое задание»');
await closeDlg(pT);
await back(pT);
ok(await pT.locator('#tab-data .item.story', { hasText: 'Журнал смены 1' }).locator('.dot').count() === 0, 'прочитан — точки нет');

// вспышка
await openItem(pT, 'Журнал смены 2');
await pT.locator('#view.on').waitFor();
ok((await stat(pT)).flash && await pT.locator('#view-body .story-flash video').count() === 1 && await pT.locator('#view-body .story-main[hidden]').count() === 1 &&
  await pT.locator('#view-body .story-flash-go:not([hidden])').count() === 0, 'первое открытие — сначала видео, текст скрыт, пропустить нельзя');
await pT.screenshot({ path: `${shots}/story-3-flash.png` });
const tf = (await stat(pT)).t.bst2 || 0;
// видео кончилось (или не играет в этом Chromium — тогда кнопка «К ТЕКСТУ»)
ok(await waitFor(async () => !(await stat(pT)).flash || (await pT.locator('#view-body .story-flash-go:not([hidden])').count()) === 1, 8000), 'видео кончилось или есть «К ТЕКСТУ»');
const viaBtn = (await stat(pT)).flash;
if (viaBtn) await pT.evaluate(() => document.querySelector('#view-body .story-flash-go').click());
ok(await waitFor(async () => !(await stat(pT)).flash) && await pT.locator('#view-body .story-main:not([hidden])').count() === 1, 'после видео — текст' + (viaBtn ? ' (по кнопке)' : ''));
ok(tf === 0, 'пока идёт видео, таймер чтения стоит');
ok(await pT.locator('#view-body .story-flash').count() === 0, 'видео убрано');
await back(pT);
await openItem(pT, 'Журнал смены 2');
await pT.locator('#view.on').waitFor();
ok(!(await stat(pT)).flash && await pT.locator('#view-body .story-flash').count() === 0, 'второе открытие — без видео');
await back(pT);
await pT.evaluate(() => window.sgPlayer.folderUp());
ok(await waitFor(async () => (await pT.locator('#tab-data .item.folder', { hasText: 'Видео' }).count()) === 1), 'ролик — в папке «Видео»');
await openItem(pT, 'Видео');
ok(await waitFor(async () => (await pT.locator('#tab-data .item', { hasText: 'Журнал смены 2' }).count()) === 1) &&
  await pT.locator('#tab-data .item', { hasText: 'Журнал смены 2' }).locator('.new').count() === 0, 'в каталоге видео — без «НОВОЕ» (уже просмотрен)');
await pT.evaluate(() => window.sgPlayer.folderUp());

// файл «М»: другим не попадает, передать нельзя
{
  const r = await pB.evaluate(() => {
    const G = window.sgPlayer.game(), SG = window.SG;
    const m = SG.byId(G.blocks, 'bst2m'), p = SG.byId(G.blocks, 'bst2');
    return { pair: SG.mPair(G, m) && SG.mPair(G, m).id, other: SG.visibleBlocks(G, { account: 'aB', chapter: 1, unlocked: ['bst2', 'bst2m'], received: ['bst2m'] }).some((b) => b.id === 'bst2m'),
      share: SG.canShare(G, Object.assign({}, p, { share: true })) || SG.canShare(G, Object.assign({}, m, { share: true })),
      gift: SG.resolveCode(G, { account: 'aB', chapter: 1, unlocked: [] }, 'SGB:bst2m').kind };
  });
  ok(r.pair === 'bst2', 'пара «М» — по полю mOf');
  ok(!r.other, 'другому персонажу «М» не виден, даже если открыт или передан');
  ok(!r.share && r.gift === 'wrong', 'сюжетный файл и «М» по QR не передаются');
}
ok(await pB.locator('#tab-data .item', { hasText: 'Журнал смены' }).count() === 0, 'у Медика сюжетных файлов тестировщика нет');
// П34 (06, 646; Т49-10 а): без поля mOf «…М» — обычный файл, по названию пара не угадывается
{
  const r = await pB.evaluate(() => {
    const G = JSON.parse(JSON.stringify(window.sgPlayer.game())), SG = window.SG, m = SG.byId(G.blocks, 'bst2m');
    m.mOf = '';
    return { pair: SG.mPair(G, m), seen: SG.visibleBlocks(G, { account: 'aB', chapter: 1, unlocked: ['bst2m'] }).some((b) => b.id === 'bst2m'),
      alone: SG.visibleBlocks(G, { account: 'aT', chapter: 1, unlocked: ['bst2m'] }).some((b) => b.id === 'bst2m') };
  });
  ok(r.pair === null && r.seen && r.alone, '«М» без поля «пара» — обычный файл: пары нет, открывается сам и виден по правам');
}

// напоминания: «Памятка» не открыта
await pT.evaluate(() => { const P = window.sgPlayer.P, n0 = P.notice; window.__nt = []; P.notice = function (t, x) { window.__nt.push([Date.now() % 100000, x]); return n0.apply(this, arguments); }; });
await pT.evaluate(() => { const P = window.sgPlayer.P, m = P.mine(); P.game.story.remind1 = 0.05; P.game.story.remind2 = 0.1; Object.keys(m.storyAt).forEach((k) => { if (m.seen.indexOf(k) < 0) { m.storyAt[k] = Date.now(); delete m.storyRem[k]; } });
  // П33: и файлы, которым время прихода ещё не записано (иначе их напоминания — на 1 с позже, отдельным окном: под нагрузкой проверка ловила его как «повтор»)
  window.SG.visibleBlocks(P.game, P.flatState()).forEach((b) => { if (b.story && m.seen.indexOf(b.id) < 0) { m.storyAt[b.id] = Date.now(); delete m.storyRem[b.id]; } }); });
ok(await waitFor(async () => (await title(pT)) === 'НАПОМИНАНИЕ' && /непрочитанный файл/.test(await text(pT)), 8000), 'не открыт N мин — «У вас непрочитанный файл»');
await closeDlg(pT);
ok(await waitFor(async () => (await pT.evaluate(() => window.sgPlayer.P.lastRemind)) === 2 && (await title(pT)) === 'НАПОМИНАНИЕ', 8000), 'дольше — второе (голосовое) напоминание');
await closeDlg(pT);
await sleep(1500);
{ const on = await pT.locator('#dlg.on').count(); ok(!on, 'напоминания не повторяются' + (on ? ' — окно «' + (await title(pT)) + '»: ' + (await text(pT)) + ' ' + JSON.stringify((await stat(pT)).rem) + ' ' + JSON.stringify(await pT.evaluate(() => window.__nt)) : '')); }
await pT.screenshot({ path: `${shots}/story-4-remind.png` });

// П34 (06, 645; Т49-8 а, Т49-9 а): окно повторяется, пока файл не открыт, — одно на все; голос — один раз; записи по очереди и случайно
console.log('П34: повтор окна-напоминания и записи голосового (06, 645)');
await closeDlg(pT);
{
  const s0 = await stat(pT), late = Object.keys(s0.rem).filter((k) => s0.rem[k] === 2).length;
  ok(s0.voices === 1 && s0.voiceLast === 'ev.mp3' && s0.voiceN === 1, 'второе напоминание — первая запись (remind2Mp3), голос один раз на ' + late + ' файла: ' + s0.voices + ', ' + s0.voiceLast);
  await pT.evaluate(() => { window.__nt = []; window.sgPlayer.P.game.story.remindEvery = 0.05; });   // 3 с вместо 15 мин
  ok(await waitFor(async () => (await stat(pT)).remN >= 1 && (await title(pT)) === 'НАПОМИНАНИЕ', 8000) &&
    await pT.evaluate(() => window.sgPlayer.P.lastRemind) === 3, 'после второго — окно снова (в проверке 3 с вместо 15 мин)');
  await sleep(5000);   // дольше remindEvery (3 с) с запасом 2 с
  ok((await stat(pT)).remN === 1 && await pT.locator('#dlg.on').count() === 1, 'окно не закрыто — повтор ждёт, в очередь не копится');
  await closeDlg(pT);
  ok(await waitFor(async () => (await stat(pT)).remN >= 2 && (await title(pT)) === 'НАПОМИНАНИЕ', 8000), 'и ещё раз, пока файл не открыт');
  await closeDlg(pT);
  const nt = await pT.evaluate(() => window.__nt.length), s1 = await stat(pT);
  ok(late >= 2 && nt === s1.remN, 'одно окно на все непрочитанные (' + late + ' файла: окон ' + nt + ', повторов ' + s1.remN + ')');
  ok(s1.voices === 1, 'при повторах голоса нет');
  await pT.evaluate(() => { window.sgPlayer.P.game.story.remindEvery = 0; });
  const n0 = (await stat(pT)).remN; await sleep(4000);
  ok((await stat(pT)).remN === n0 && !(await pT.locator('#dlg.on').count()), 'remindEvery 0 — повторов нет');
  // записи: одна очередь на телефон — следующий файл продолжает очередь, а не начинает с первой
  const again2 = (ids) => pT.evaluate((ids) => { const P = window.sgPlayer.P, m = P.mine();
    ids.forEach((k) => { delete m.storyRem[k]; m.storyAt[k] = Date.now() - P.game.story.remind2 * 60000 - 1000; }); }, ids);
  const voiceAfter = async (ids) => { const v = (await stat(pT)).voices; await again2(ids);
    const done = await waitFor(async () => (await stat(pT)).voices === v + 1 && (await title(pT)) === 'НАПОМИНАНИЕ', 6000); await closeDlg(pT);
    return done ? (await stat(pT)).voiceLast : '(нет голоса)'; };
  const q = [await voiceAfter(['bdos']), await voiceAfter(['bst2m']), await voiceAfter(['bdos', 'bst2m'])];
  ok(q.join(',') === 'win.mp3,ev.mp3,win.mp3' && (await stat(pT)).voices === 4, 'по очереди, одна очередь на телефон (два файла сразу — один голос): ' + q.join(', '));
  await pT.evaluate(() => { const s = window.sgPlayer.P.game.story; s.remind2Pick = 'random'; s.remind2More = ['win.mp3', 'radio.mp3']; });
  const r = [], vn = (await stat(pT)).voiceN;
  for (let i = 0; i < 5; i++) r.push(await voiceAfter(['bdos']));
  ok(r.every((f) => ['ev.mp3', 'win.mp3', 'radio.mp3'].includes(f)) && r.every((f, i) => !i || f !== r[i - 1]) && (await stat(pT)).voiceN === vn,
    'случайно — из всех записей, не та же два раза подряд, очередь не двигается: ' + r.join(', '));
  await pT.evaluate(() => { const s = window.sgPlayer.P.game.story; s.remind1 = 0; s.remind2 = 0; });
}

// П33 (К2 по ответам 05.12.2026): тишина ≤ 10 мин и при заблокированном экране — нет (592), видео квадратные (593), запись — в таймер (631)
console.log('П33: тишина первого чтения, квадратные видео, запись в таймере (06: 592, 593, 631)');
const hide = (p, on) => p.evaluate((on) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
await closeDlg(pT);
await pT.evaluate(() => { const G = window.sgPlayer.game(); G.story.quietMin = 0.05; G.blocks.find((b) => b.id === 'bdos').readSec = 60; });   // тишина 3 с, «Прочтено» — 60 с
await pT.locator('#tabs button[data-tab=data]').click();
await openItem(pT, 'Документы');
await waitFor(async () => (await pT.locator('#tab-data .item.folder', { hasText: 'Досье' }).count()) === 1);
await openItem(pT, 'Досье');
await waitFor(async () => (await pT.locator('#tab-data .item', { hasText: 'Памятка экипажа' }).count()) === 1);
await openItem(pT, 'Памятка экипажа');
await pT.locator('#view.on').waitFor();
ok((await stat(pT)).quiet, 'Памятка: первое чтение — тихо');
await enter(pB, 'PING');
ok(await waitFor(async () => (await stat(pT)).held === 1), 'уведомление отложено');
ok(await waitFor(async () => !(await stat(pT)).quiet && (await stat(pT)).held === 0, 8000), '592: тишина кончилась (в проверке 3 с вместо 10 мин) — тихо больше не')
ok(await waitFor(async () => (await title(pT)) === 'ПРОВЕРКА ТИШИНЫ') && await pT.locator('#view.on').count() === 1, '592: отложенное пришло, файл не закрыт');
ok(((await stat(pT)).q.bdos || 0) >= 2.5, '592: время тишины копится у файла (' + ((await stat(pT)).q.bdos || 0).toFixed(1) + ' с)');
await closeDlg(pT);
await pT.evaluate(() => { window.sgPlayer.game().story.quietMin = 10; });
ok(await waitFor(async () => (await stat(pT)).quiet), 'тишина снова (предел 10 мин не вышел)');
await enter(pB, 'PING');
ok(await waitFor(async () => (await stat(pT)).held === 1), 'уведомление снова отложено');
await hide(pT, true);
ok(await waitFor(async () => (await stat(pT)).held === 0 && !(await stat(pT)).quiet), '592: экран заблокирован — не тихо, отложенное — сразу');
await hide(pT, false);
ok(await waitFor(async () => (await title(pT)) === 'ПРОВЕРКА ТИШИНЫ'), 'уведомление показано');
await closeDlg(pT);
// 631: запись идёт в таймер «Прочтено» и под окном; заблокирован экран — пауза
const tq = () => pT.evaluate(() => (window.sgPlayer.P.storyStat().t.bdos || 0));
await pT.evaluate(() => window.sgPlayer.P.dialog({ title: 'ОКНО ПОВЕРХ', text: 'проверка' }));
ok(await waitFor(async () => (await title(pT)) === 'ОКНО ПОВЕРХ'), 'окно поверх файла');
const t0 = await tq(); await sleep(1500);
ok((await tq()) === t0, 'под окном без записи таймер стоит (' + t0.toFixed(1) + ' с)');
const played = await pT.evaluate(() => { const w = document.querySelector('#view-body .story-audio'); w.audio.loop = true; w.querySelector('.a-play').click(); return true; });   // запись в проверке — 1 с: по кругу
ok(played && await waitFor(async () => (await stat(pT)).playing, 5000), 'запись файла играет');
const t1b = await tq(); await sleep(2000);
ok((await tq()) >= t1b + 1.5, '631: пока играет запись — таймер идёт и под окном (' + t1b.toFixed(1) + ' → ' + (await tq()).toFixed(1) + ' с)');
await hide(pT, true);
ok(await waitFor(async () => !(await stat(pT)).playing), '631: экран заблокирован — запись на паузе');
const t2b = await tq(); await sleep(1500);
ok((await tq()) === t2b, 'заблокирован — таймер стоит');
await hide(pT, false);
await closeDlg(pT);
// 593: видео — квадрат на всю ширину, кнопки и шкала под ним
await back(pT);
await pT.evaluate(() => { window.sgPlayer.folderUp(); window.sgPlayer.folderUp(); });
ok(await waitFor(async () => (await pT.locator('#tab-data .item.folder', { hasText: 'Видео' }).count()) === 1), 'папка «Видео»');
await openItem(pT, 'Видео');
await waitFor(async () => (await pT.locator('#tab-data .item', { hasText: 'Журнал смены 2' }).count()) === 1);
await openItem(pT, 'Журнал смены 2');
await pT.locator('#view.on video.media-video').waitFor();
await sleep(300);
{
  const r = await pT.evaluate(() => { const v = document.querySelector('#view-body video.media-video'), c = document.querySelector('#view-body .media-ctl'), body = document.getElementById('view-body');
    const a = v.getBoundingClientRect(), b = c && c.getBoundingClientRect(), w = body.getBoundingClientRect();
    return { w: a.width, h: a.height, bw: w.width, controls: v.controls, ctlTop: b ? b.top : -1, vBottom: a.bottom, play: !!(c && c.querySelector('.a-play')), bar: !!(c && c.querySelector('.a-bar')) }; });
  ok(Math.abs(r.w - r.h) <= 2 && r.w >= r.bw * 0.85, '593: видео — квадрат на всю ширину (' + Math.round(r.w) + '×' + Math.round(r.h) + ', ширина окна ' + Math.round(r.bw) + ')');
  ok(!r.controls && r.play && r.bar && r.ctlTop >= r.vBottom - 1, '593: кнопка и шкала — строкой под квадратом, не поверх видео');
  await pT.evaluate(() => document.querySelector('#view-body .media-ctl .a-play').click());
  ok(await waitFor(async () => await pT.evaluate(() => !document.querySelector('#view-body video.media-video').paused) || /❚❚/.test(await pT.locator('#view-body .media-ctl .a-play').textContent())), 'кнопка под видео — пуск');
  const f = await pT.evaluate(() => { const w = document.createElement('div'); w.className = 'story-flash'; const v = document.createElement('video'); w.appendChild(v); document.getElementById('view-body').appendChild(w);
    const a = v.getBoundingClientRect(); w.remove(); return { w: a.width, h: a.height }; });
  ok(Math.abs(f.w - f.h) <= 2 && f.w > 200, '593: вспышка — тоже квадрат на всю ширину (' + Math.round(f.w) + '×' + Math.round(f.h) + ')');
}
await pT.screenshot({ path: `${shots}/story-5-video-square.png` });
await back(pT);

// проверка пакета
{
  const pr = await pT.evaluate(() => { const G = JSON.parse(JSON.stringify(window.sgPlayer.game())); G.blocks.find((b) => b.id === 'bst1').audio = 'нет.mp3'; G.blocks.find((b) => b.id === 'bst2m').mOf = 'zzz';
    G.story.remind2More = ['win.mp3', 'нет2.mp3']; return window.SG.problems(G, { 'ev.mp3': 1, 'ev.mp4': 1, 'win.mp3': 1 }).map((p) => p.text).join('\n'); });
  ok(/запись: нет файла нет\.mp3/.test(pr) && /пары для «М» нет/.test(pr), '«Проверка»: нет файла записи, пара «М» удалена');
  ok(/голосовое напоминание \(запись 3\): нет файла нет2\.mp3/.test(pr) && !/нет файла win\.mp3/.test(pr), 'П34: «Проверка» — файлы всех записей голосового напоминания');
  // П34 (06, 644, 645): значения по умолчанию
  const n = await pT.evaluate(() => { const g = window.SG.normalize({ blocks: [{ id: 'x', title: 'X', story: true }],
    story: { remind2Mp3: 'a.mp3', remind2More: ['a.mp3', '', 'b.mp3', 'b.mp3', 5], remind2Pick: 'что-то' } });
    const d = window.SG.normalize({}).story;
    return { delay: g.blocks[0].readDelay, more: g.story.remind2More.join(','), pick: g.story.remind2Pick, every: g.story.remindEvery,
      voices: window.SG.storyVoices(g.story).join(','), raw: window.SG.storyVoices({ remind2More: 'не список' }).length, d: [d.remindEvery, d.remind2Pick, d.remind2More.length].join(',') }; });
  ok(n.delay === 15, 'П34 (644): действия после «Прочтено» — через 15 с по умолчанию');
  ok(n.every === 15 && n.pick === 'seq' && n.d === '15,seq,0', 'П34 (645): окно каждые 15 мин, по очереди — по умолчанию');
  ok(n.more === 'b.mp3' && n.voices === 'a.mp3,b.mp3' && n.raw === 0, 'П34: записи — без пустых и повторов, сырые поля не роняют: ' + n.voices);
}

web.kill();
center.kill();
await browser.close();
ok(errors.length === 0, 'ошибок на страницах нет' + (errors.length ? ':\n    ' + errors.join('\n    ') : ''));
console.log(failed ? `${passed}/${passed + failed} проверок сюжетных файлов пройдено` : `СЮЖЕТНЫЕ ФАЙЛЫ: ВСЁ ХОРОШО (${passed})`);
process.exit(failed ? 1 : 0);
